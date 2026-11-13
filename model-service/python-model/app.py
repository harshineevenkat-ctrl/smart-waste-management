"""
Smart Waste Management - Model + Decision Service
FastAPI + TensorFlow / Keras MobileNetV2 waste classifier, plus a bounded decision loop:

  Observe  -> capture photo, classify, read bin sensors
  Decide   -> sort / retake photo / ask the user / block (full bin, sensor fault)
  Act      -> send an approved command to the hardware bridge
  Check    -> wait for the Arduino's reply (ACK / ERR)
  Escalate -> low confidence or failure -> stop and ask the user

Endpoints:
  POST /sort?dry=true   run the decision loop (dry = never move a servo)
  GET  /state           latest result, pending help request, bin levels, history
  GET  /latest.jpg      photo from the most recent sort
  GET  /pending.jpg     photo that needs the user's help
  POST /resolve         user answers a help request (ORGANIC / RECYCLABLE / REJECT)
  POST /predict         plain classifier (multipart image upload)
  GET  /health
"""

import io
import json
import logging
import os
import re
import shutil
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime
from pathlib import Path
from typing import Optional

import numpy as np
import requests
from fastapi import FastAPI, File, UploadFile, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from PIL import Image
from pydantic import BaseModel
from types import SimpleNamespace

import agent

# Suppress overly verbose TensorFlow logs
os.environ["TF_CPP_MIN_LOG_LEVEL"] = "2"
import tensorflow as tf

logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] [%(levelname)s] [MODEL-SERVICE] %(message)s",
)
logger = logging.getLogger("model_service")

# ---------------- Service constants ----------------
MODEL_VERSION = "best_mobilenet_waste_model"
MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp"}

DEFAULT_MODEL_PATH = (
    Path(__file__).resolve().parent.parent / "models" / "best_mobilenet_waste_model.keras"
)
MODEL_FILE_PATH = Path(os.getenv("MODEL_PATH", str(DEFAULT_MODEL_PATH)))

# ---------------- Camera, bridge and decision settings ----------------
CAMERA_URL = os.getenv("CAMERA_URL", "http://10.89.106.228").rstrip("/")
BRIDGE_URL = os.getenv("BRIDGE_URL", "http://127.0.0.1:5050")
BRIDGE_SECRET = os.getenv("HARDWARE_BRIDGE_SECRET", "smart-waste-bridge-secret-token")
BRIDGE_HEADERS = {"x-hardware-bridge-secret": BRIDGE_SECRET}
CAMERA_HEADERS = {"Bypass-Tunnel-Reminder": "true"}  # harmless for a local IP

MIN_CONFIDENCE = float(os.getenv("MIN_CONFIDENCE", "0.70"))  # below this the bin never opens automatically
MAX_RECAPTURES = 2         # extra pictures taken when the model is unsure
FULL_DISTANCE_CM = 5       # same limit as the Arduino sketch (<= 5 cm = full)
ACK_TIMEOUT_S = 10         # how long to wait for the Arduino's reply

# Model class -> bin command. Classes not listed here open no bin.
BIN_MAP = {
    "organic": "ORGANIC",
    "Bouteille_plastique": "RECYCLABLE",
    "Brique_en_carton": "RECYCLABLE",
    "Emballage_metallique": "RECYCLABLE",
    "Papier_Carton": "RECYCLABLE",
    "Verre": "RECYCLABLE",
}

# Storage for photos and user corrections
DATA_DIR = Path(__file__).resolve().parent / "data"
FEEDBACK_DIR = DATA_DIR / "feedback"
FEEDBACK_DIR.mkdir(parents=True, exist_ok=True)
LATEST_JPG = DATA_DIR / "latest.jpg"
PENDING_JPG = DATA_DIR / "pending.jpg"
FEEDBACK_LOG = DATA_DIR / "feedback.jsonl"

# NOTE: class order was supplied by the project; it is not verified from model metadata.
CLASS_NAMES = [
    "Bouteille_plastique",
    "Brique_en_carton",
    "Emballage_metallique",
    "Ordure_ménagère",
    "Papier_Carton",
    "Verre",
    "organic",
]

model: Optional[tf.keras.Model] = None
model_input_size = (224, 224)

# In-memory state shown on the dashboard
STATE = {"latest": None, "pending": None, "history": []}
SORT_LOCK = threading.Lock()


def load_waste_model() -> Optional[tf.keras.Model]:
    """Load the Keras MobileNetV2 model once at service startup."""
    global model, model_input_size

    if not MODEL_FILE_PATH.exists():
        logger.error("Model file not found at %s", MODEL_FILE_PATH)
        return None

    try:
        logger.info("Loading Keras model from %s...", MODEL_FILE_PATH)
        loaded = tf.keras.models.load_model(str(MODEL_FILE_PATH))
        logger.info("Model loaded successfully. Input shape: %s", loaded.input_shape)
        if loaded.input_shape and len(loaded.input_shape) >= 3:
            h, w = loaded.input_shape[1], loaded.input_shape[2]
            if h is not None and w is not None:
                model_input_size = (int(h), int(w))
        return loaded
    except Exception as exc:
        logger.error("Failed to load model from %s: %s", MODEL_FILE_PATH, exc)
        return None


@asynccontextmanager
async def lifespan(app: FastAPI):
    global model
    model = load_waste_model()
    logger.info("Camera URL: %s | Bridge URL: %s", CAMERA_URL, BRIDGE_URL)
    yield
    model = None


app = FastAPI(
    title="Smart Waste Model + Decision Service",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["*"],
)


# ---------------- Helpers: camera, model, bins, controller ----------------
def now_iso() -> str:
    return datetime.now().isoformat(timespec="seconds")


def capture_image() -> bytes:
    """Take one photo from the ESP32-CAM (3 tries). Raises RuntimeError on failure."""
    try:  # discard one possibly stale buffered frame
        requests.get(f"{CAMERA_URL}/capture", headers=CAMERA_HEADERS, timeout=10)
    except Exception:
        pass

    last = None
    for attempt in range(3):
        try:
            r = requests.get(f"{CAMERA_URL}/capture", headers=CAMERA_HEADERS, timeout=10)
            r.raise_for_status()
            Image.open(io.BytesIO(r.content)).verify()
            return r.content
        except Exception as exc:
            last = exc
            logger.warning("Camera capture attempt %d failed: %s", attempt + 1, exc)
            time.sleep(1)
    raise RuntimeError(f"Camera capture failed: {last}")


def classify_bytes(jpeg: bytes):
    """Return (class_name, confidence, scores_dict) for one JPEG."""
    img = Image.open(io.BytesIO(jpeg)).convert("RGB").resize(model_input_size, Image.Resampling.BILINEAR)
    arr = tf.keras.applications.mobilenet_v2.preprocess_input(np.array(img, dtype=np.float32))
    probs = model.predict(np.expand_dims(arr, axis=0), verbose=0)[0]
    best = int(np.argmax(probs))
    name = CLASS_NAMES[best] if best < len(CLASS_NAMES) else "UNKNOWN"
    scores = {CLASS_NAMES[i]: round(float(p), 3) for i, p in enumerate(probs) if i < len(CLASS_NAMES)}
    return name, float(probs[best]), scores


def read_bins() -> dict:
    """Distance (cm) from each sensor to the waste. None = no valid reading."""
    bins = {"ORGANIC": None, "RECYCLABLE": None}
    try:
        r = requests.get(f"{BRIDGE_URL}/telemetry", headers=BRIDGE_HEADERS, timeout=5)
        m = re.search(r"BIN1:(-?[\d.]+),BIN2:(-?[\d.]+)", r.json().get("rawMessage", ""))
        if m:
            organic, recyclable = float(m.group(1)), float(m.group(2))
            bins["ORGANIC"] = organic if organic > 0 else None
            bins["RECYCLABLE"] = recyclable if recyclable > 0 else None
    except Exception as exc:
        logger.warning("Could not read bin telemetry: %s", exc)
    return bins


def bin_state(cm) -> str:
    if cm is None:
        return "available"  # sensor has no reading: still allow opening
    return "full" if cm <= FULL_DISTANCE_CM else "available"


def wait_for_ack(command: str) -> str:
    """Wait for the Arduino's own reply. Returns 'confirmed', 'refused: ...' or 'no_reply'."""
    deadline = time.time() + ACK_TIMEOUT_S
    while time.time() < deadline:
        try:
            s = requests.get(f"{BRIDGE_URL}/status", headers=BRIDGE_HEADERS, timeout=5).json()
            ack = s.get("lastAck") or ""
            if ack == f"ACK:{command}":
                return "confirmed"
            if ack.startswith("ERR:"):
                return f"refused: {ack}"
        except Exception:
            pass
        time.sleep(0.5)
    return "no_reply"


def send_command(command: str):
    """Send an approved command to the bridge. Returns (ok, ack_status_or_error)."""
    try:
        br = requests.post(
            f"{BRIDGE_URL}/command",
            headers=BRIDGE_HEADERS,
            json={"command": command},
            timeout=15,
        )
        if br.status_code != 200:
            return False, f"bridge error {br.status_code}"
    except Exception as exc:
        return False, f"bridge unreachable: {exc}"
    return True, wait_for_ack(command)


def remember(rec: dict):
    STATE["latest"] = rec
    STATE["history"].insert(0, rec)
    del STATE["history"][50:]


# ---------------- The decision loop ----------------
def run_agent(dry: bool) -> dict:
    steps = []

    # OBSERVE: take pictures until the model is confident (bounded retries)
    best = None
    for attempt in range(1 + MAX_RECAPTURES):
        jpeg = capture_image()
        cls, conf, scores = classify_bytes(jpeg)
        steps.append(f"Picture {attempt + 1}: {cls} at {conf:.0%}")
        if best is None or conf > best["conf"]:
            best = {"jpeg": jpeg, "cls": cls, "conf": conf, "scores": scores}
        if conf >= MIN_CONFIDENCE:
            break
        if attempt < MAX_RECAPTURES:
            steps.append("Not sure enough, taking another picture")
            time.sleep(1)

    LATEST_JPG.write_bytes(best["jpeg"])
    rec = {
        "id": str(int(time.time() * 1000)),
        "time": now_iso(),
        "predicted_class": best["cls"],
        "confidence": round(best["conf"], 4),
        "scores": best["scores"],
        "command": None,
        "bins": read_bins(),
        "ack": None,
        "steps": steps,
        "mode": "rules",
        "status": "",
        "message": "",
    }

    # DECIDE 1: still unsure -> ask the user, never guess
    if best["conf"] < MIN_CONFIDENCE:
        PENDING_JPG.write_bytes(best["jpeg"])
        rec["status"] = "needs_help"
        rec["message"] = (
            f"I am only {best['conf']:.0%} sure (this looks like {best['cls']}). "
            "Please tell me where it belongs."
        )
        steps.append("Still unsure after retakes: asking the user")
        STATE["pending"] = rec
        return rec

    # DECIDE 2: supported class?
    command = BIN_MAP.get(best["cls"])
    if command is None:
        rec["status"] = "rejected"
        rec["message"] = f"{best['cls']} has no bin. Please dispose of it as general waste."
        steps.append("Class has no bin: nothing opened")
        return rec

    # DECIDE 3: is the target bin usable?
    state = bin_state(rec["bins"][command])
    if state == "full":
        rec["status"] = "blocked_full"
        rec["message"] = f"The {command.lower()} bin is full. Please empty it."
        steps.append(f"{command} bin is full: nothing opened")
        return rec
    if state == "sensor_error":
        rec["status"] = "blocked_sensor"
        rec["message"] = f"The {command.lower()} bin sensor gives no valid reading, so I will not open it."
        steps.append(f"{command} sensor has no valid reading: nothing opened")
        return rec

    rec["command"] = command
    if dry:
        rec["status"] = "dry_run"
        rec["message"] = f"Dry run: would open the {command.lower()} bin."
        steps.append("Dry run: no command sent")
        return rec

    # ACT + CHECK: send once, read the controller's reply, never retry the servo
    steps.append(f"Sending {command} to the controller")
    ok, ack = send_command(command)
    rec["ack"] = ack
    if not ok:
        rec["status"] = "hardware_error"
        rec["message"] = f"Could not reach the controller ({ack}). Stopped without moving anything."
        steps.append("Controller unreachable: stopped")
    elif ack == "confirmed":
        rec["status"] = "sorted"
        rec["message"] = f"Opened the {command.lower()} bin."
        steps.append("Controller confirmed the command")
    elif ack.startswith("refused"):
        rec["status"] = "blocked_by_controller"
        rec["message"] = f"The controller refused to open the {command.lower()} bin."
        steps.append("Controller refused the command")
    else:
        rec["status"] = "unconfirmed"
        rec["message"] = "Command sent, but the controller did not reply. Please check the bin."
        steps.append("No reply from the controller")
    return rec


CTX = SimpleNamespace(
    capture_image=capture_image, classify_bytes=classify_bytes, read_bins=read_bins, bin_state=bin_state,
    send_command=send_command, BIN_MAP=BIN_MAP, MIN_CONFIDENCE=MIN_CONFIDENCE, CAMERA_URL=CAMERA_URL,
    CAMERA_HEADERS=CAMERA_HEADERS, LATEST_JPG=LATEST_JPG, PENDING_JPG=PENDING_JPG, now_iso=now_iso, run_rules=run_agent,
)


@app.post("/sort")
def sort_waste(dry: bool = False, mode: str = "auto"):
    """Run the decision loop once. Use /sort?dry=true to test without moving a servo."""
    if model is None:
        return JSONResponse(status_code=503, content={"error": "Model not loaded."})
    if not SORT_LOCK.acquire(blocking=False):
        return JSONResponse(status_code=409, content={"error": "Another sort is already running."})
    try:
        use_llm = mode == "agent" or (mode == "auto" and agent.agent_ready())
        rec = agent.run(CTX, dry) if use_llm else run_agent(dry)
    except RuntimeError as exc:
        logger.error("%s", exc)
        return JSONResponse(status_code=502, content={"error": str(exc)})
    finally:
        SORT_LOCK.release()
    STATE["pending"] = rec if rec["status"] == "needs_help" else None
    remember(rec)
    return rec


# ---------------- Human help ----------------
class Resolution(BaseModel):
    id: str
    decision: str  # ORGANIC, RECYCLABLE or REJECT


@app.post("/resolve")
def resolve(body: Resolution):
    """The user answers a help request. The photo and answer are saved for later learning."""
    pending = STATE["pending"]
    if not pending or pending["id"] != body.id:
        return JSONResponse(status_code=404, content={"error": "No such pending request."})

    decision = body.decision.upper()
    if decision not in ("ORGANIC", "RECYCLABLE", "REJECT"):
        return JSONResponse(status_code=400, content={"error": "decision must be ORGANIC, RECYCLABLE or REJECT"})

    # Save the user's correction (photo + label) so the model can learn from it later
    label_dir = FEEDBACK_DIR / decision.lower()
    label_dir.mkdir(parents=True, exist_ok=True)
    if PENDING_JPG.exists():
        shutil.copy(PENDING_JPG, label_dir / f"{pending['id']}.jpg")
    with open(FEEDBACK_LOG, "a", encoding="utf-8") as f:
        f.write(json.dumps({
            "id": pending["id"],
            "time": now_iso(),
            "model_prediction": pending["predicted_class"],
            "model_confidence": pending["confidence"],
            "scores": pending["scores"],
            "human_label": decision,
        }, ensure_ascii=False) + "\n")

    result = {"id": pending["id"], "time": now_iso(), "human_decision": decision,
              "command": None, "ack": None, "status": "", "message": ""}

    if decision == "REJECT":
        result["status"] = "rejected_by_user"
        result["message"] = "Nothing opened. Your answer was saved."
    else:
        st = bin_state(read_bins()[decision])
        if st != "available":
            result["status"] = "blocked_full" if st == "full" else "blocked_sensor"
            result["message"] = f"The {decision.lower()} bin cannot be used right now ({st})."
        else:
            result["command"] = decision
            ok, ack = send_command(decision)
            result["ack"] = ack
            if ok and ack == "confirmed":
                result["status"] = "sorted"
                result["message"] = f"Opened the {decision.lower()} bin. Your answer was saved."
            else:
                result["status"] = "hardware_error" if not ok else "unconfirmed"
                result["message"] = f"Command sent but not confirmed ({ack})."

    STATE["pending"] = None
    remember({**pending, **result})
    return result


# ---------------- Dashboard data ----------------
def bridge_connected() -> bool:
    try:
        s = requests.get(f"{BRIDGE_URL}/status", headers=BRIDGE_HEADERS, timeout=3).json()
        return s.get("connectionState") == "connected"
    except Exception:
        return False


@app.get("/state")
def get_state():
    return {
        "latest": STATE["latest"],
        "pending": STATE["pending"],
        "bins": read_bins(),
        "bridge_connected": bridge_connected(),
        "full_distance_cm": FULL_DISTANCE_CM,
        "history": STATE["history"][:10],
    }


@app.get("/latest.jpg")
def latest_jpg():
    if not LATEST_JPG.exists():
        return JSONResponse(status_code=404, content={"error": "No picture yet."})
    return FileResponse(LATEST_JPG, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


@app.get("/pending.jpg")
def pending_jpg():
    if not PENDING_JPG.exists():
        return JSONResponse(status_code=404, content={"error": "No pending picture."})
    return FileResponse(PENDING_JPG, media_type="image/jpeg", headers={"Cache-Control": "no-store"})


# ---------------- Original endpoints ----------------
@app.get("/health")
async def health():
    is_ready = model is not None
    return JSONResponse(
        status_code=status.HTTP_200_OK if is_ready else status.HTTP_503_SERVICE_UNAVAILABLE,
        content={
            "status": "ready" if is_ready else "model_unavailable",
            "model_version": MODEL_VERSION,
            "input_shape": [model_input_size[0], model_input_size[1], 3],
            "supported_classes": CLASS_NAMES,
            "classes_verified_from_metadata": False,
        },
    )


@app.post("/predict")
async def predict(image: UploadFile = File(...)):
    """Plain classifier: multipart upload in, class + confidence out."""
    start_time = time.perf_counter()

    if model is None:
        return JSONResponse(status_code=503, content={"error": "Model service is unavailable."})

    content_type = (image.content_type or "").lower().split(";")[0].strip()
    if content_type not in ALLOWED_MIME_TYPES:
        return JSONResponse(status_code=415, content={"error": f"Unsupported media type '{content_type}'."})

    try:
        contents = await image.read()
    except Exception:
        return JSONResponse(status_code=400, content={"error": "Failed to read uploaded image."})

    if len(contents) == 0:
        return JSONResponse(status_code=400, content={"error": "Uploaded image file is empty."})
    if len(contents) > MAX_FILE_SIZE_BYTES:
        return JSONResponse(status_code=413, content={"error": "Image exceeds 5 MB limit."})

    try:
        cls, conf, _ = classify_bytes(contents)
    except Exception as exc:
        logger.error("Inference error: %s", exc, exc_info=True)
        return JSONResponse(status_code=500, content={"error": "Internal error during inference."})

    return {
        "predicted_class": cls,
        "confidence": round(conf, 4),
        "model_version": MODEL_VERSION,
        "processing_time_ms": round((time.perf_counter() - start_time) * 1000, 2),
    }


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="127.0.0.1", port=8000, log_level="info")