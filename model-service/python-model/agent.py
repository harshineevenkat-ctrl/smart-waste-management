"""
LLM agent layer for the smart waste system.

A language model (Gemini, free tier) chooses which tool to call next. The tools wrap the
same camera / classifier / bin / controller functions used by the rule-based loop.
ALL safety rules are enforced here in plain code, so the model cannot override them:
  - no bin opens below the confidence threshold
  - the bin must match the classified item, be usable (sensor valid, not full), and open once per run
  - only ORGANIC / RECYCLABLE commands exist; capture count, model calls and time are capped
If there is no API key, or the API fails before anything happened, the rule-based loop runs instead.
"""
import io
import logging
import os
import time

import requests
from PIL import Image, ImageStat

logger = logging.getLogger("model_service")

MODEL = os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite")
MAX_TURNS = 8        # model calls per scan
MAX_CAPTURES = 3     # photos per scan
TIME_LIMIT_S = 60    # seconds per scan
CAMERA_SETTINGS = {"brightness": (-2, 2), "contrast": (-2, 2), "saturation": (-2, 2), "ae_level": (-2, 2)}


def agent_ready() -> bool:
    return bool(os.getenv("GEMINI_API_KEY"))


def _system(ctx) -> str:
    mapping = ", ".join(f"{k} -> {v}" for k, v in ctx.BIN_MAP.items())
    return (
        "You control a waste-sorting bin. Goal: safely route ONE item to the correct available bin, or ask a human for help.\n"
        f"Class to bin: {mapping}. Any other class (for example Ordure_m\u00e9nag\u00e8re) has no bin.\n"
        f"Steps: call capture_and_classify. If confidence is below {ctx.MIN_CONFIDENCE:.2f} or the picture is dark "
        "(brightness under 60 of 255), you may adjust_camera and capture again (at most 3 photos in total). "
        "Call read_bin_levels before opening. Call open_bin only when confidence is high enough, the class has a bin and that bin is available. "
        "If you are still unsure, call ask_human. If the class has no bin, or the bin is full or its sensor is faulty, call finish and explain. "
        "Give a short plain-language reason with every tool call. Safety rules are enforced by the system and you cannot override a refusal."
    )


def _tools(types):
    S = types.Schema

    def decl(name, desc, props=None, required=None):
        props = dict(props or {})
        props["reason"] = S(type="STRING", description="One short plain-language reason for this step")
        return types.FunctionDeclaration(
            name=name, description=desc,
            parameters=S(type="OBJECT", properties=props, required=(required or []) + ["reason"]),
        )

    return types.Tool(function_declarations=[
        decl("capture_and_classify", "Take a photo of the item with the ESP32-CAM and classify it. Returns class, confidence, top scores and image brightness (0-255)."),
        decl("adjust_camera", "Change one camera setting before taking another photo.",
             {"setting": S(type="STRING", enum=list(CAMERA_SETTINGS)), "value": S(type="INTEGER", description="-2 to 2")}, ["setting", "value"]),
        decl("read_bin_levels", "Read both bin sensors. Returns distance in cm and state (available, full or sensor_error) per bin."),
        decl("open_bin", "Open ONE bin lid for the item just classified. The system refuses unsafe requests.",
             {"bin": S(type="STRING", enum=["ORGANIC", "RECYCLABLE"])}, ["bin"]),
        decl("ask_human", "Stop and ask the user where the item belongs. Use when unsure. No lid opens."),
        decl("finish", "End without opening a bin and explain why (no bin for this class, bin full, sensor fault).",
             {"summary": S(type="STRING")}, ["summary"]),
    ])


def run(ctx, dry: bool) -> dict:
    if not agent_ready():
        return ctx.run_rules(dry)
    try:
        from google import genai
        from google.genai import types
    except Exception as exc:  # package missing
        logger.warning("google-genai not available (%s); using rule-based loop", exc)
        return ctx.run_rules(dry)

    R = {"captures": 0, "last": None, "opened": False, "asked": False, "finished": False,
         "summary": "", "ack": None, "command": None, "bins": None, "send_status": None, "steps": [], "error": False}

    # ---------------- tools ----------------
    def t_capture(a):
        if R["captures"] >= MAX_CAPTURES:
            return {"error": "photo limit reached; call ask_human or finish"}
        jpeg = ctx.capture_image()
        cls, conf, scores = ctx.classify_bytes(jpeg)
        bright = round(ImageStat.Stat(Image.open(io.BytesIO(jpeg)).convert("L")).mean[0])
        R["captures"] += 1
        R["last"] = {"cls": cls, "conf": conf, "scores": scores, "jpeg": jpeg}
        R["steps"].append(f"Picture {R['captures']}: {cls} at {conf:.0%} (brightness {bright}/255)")
        top = dict(sorted(scores.items(), key=lambda kv: -kv[1])[:3])
        return {"predicted_class": cls, "confidence": round(conf, 3), "top_scores": top, "brightness": bright}

    def t_adjust(a):
        name, val = str(a.get("setting", "")), a.get("value")
        if name not in CAMERA_SETTINGS or not isinstance(val, (int, float)):
            return {"error": "unsupported setting"}
        lo, hi = CAMERA_SETTINGS[name]
        val = int(max(lo, min(hi, val)))
        r = requests.get(f"{ctx.CAMERA_URL}/control", params={"var": name, "val": val}, headers=ctx.CAMERA_HEADERS, timeout=8)
        R["steps"].append(f"Camera setting {name} = {val}")
        return {"ok": r.status_code == 200, "setting": name, "value": val}

    def t_bins(a):
        raw = ctx.read_bins()
        R["bins"] = raw
        return {b: {"distance_cm": cm, "state": ctx.bin_state(cm)} for b, cm in raw.items()}

    def t_open(a):
        b = str(a.get("bin", "")).upper()
        last = R["last"]
        if b not in ("ORGANIC", "RECYCLABLE"):
            return {"refused": "unknown bin"}
        if R["opened"]:
            return {"refused": "a lid was already opened for this item"}
        if last is None:
            return {"refused": "capture and classify first"}
        if last["conf"] < ctx.MIN_CONFIDENCE:
            return {"refused": f"confidence {last['conf']:.2f} is below {ctx.MIN_CONFIDENCE:.2f}; retake or ask_human"}
        expected = ctx.BIN_MAP.get(last["cls"])
        if expected != b:
            return {"refused": f"class {last['cls']} maps to {expected}, not {b}"}
        raw = ctx.read_bins()
        R["bins"] = raw
        st = ctx.bin_state(raw[b])
        if st != "available":
            return {"refused": f"{b} bin is not usable ({st})"}
        R["command"] = b
        R["opened"] = True
        if dry:
            R["send_status"] = "dry_run"
            R["steps"].append(f"Dry run: would open the {b.lower()} bin")
            return {"status": "dry_run, no servo moved"}
        R["steps"].append(f"Sending {b} to the controller")
        ok, ack = ctx.send_command(b)
        R["ack"] = ack
        R["send_status"] = "hardware_error" if not ok else ("sorted" if ack == "confirmed" else
                           "blocked_by_controller" if str(ack).startswith("refused") else "unconfirmed")
        R["steps"].append({"sorted": "Controller confirmed the command", "hardware_error": "Controller unreachable: stopped",
                           "blocked_by_controller": "Controller refused the command"}.get(R["send_status"], "No reply from the controller"))
        return {"status": R["send_status"], "controller": str(ack)}

    def t_ask(a):
        R["asked"] = True
        R["summary"] = str(a.get("reason", ""))
        return {"status": "request recorded"}

    def t_finish(a):
        R["finished"] = True
        R["summary"] = str(a.get("summary", ""))
        return {"status": "finished"}

    TOOLS = {"capture_and_classify": t_capture, "adjust_camera": t_adjust, "read_bin_levels": t_bins,
             "open_bin": t_open, "ask_human": t_ask, "finish": t_finish}

    # ---------------- model loop ----------------
    try:
        client = genai.Client(api_key=os.environ["GEMINI_API_KEY"])
        config = types.GenerateContentConfig(
            system_instruction=_system(ctx), tools=[_tools(types)], temperature=0.0,
            automatic_function_calling=types.AutomaticFunctionCallingConfig(disable=True))
        contents = [types.Content(role="user", parts=[types.Part(text="A new item is in front of the camera. Handle it now.")])]
        t0 = time.time()
        for _ in range(MAX_TURNS):
            if time.time() - t0 > TIME_LIMIT_S:
                R["steps"].append("Time limit reached")
                break
            resp = client.models.generate_content(model=MODEL, contents=contents, config=config)
            cand = resp.candidates[0] if resp.candidates else None
            if not cand or not cand.content or not cand.content.parts:
                break
            contents.append(cand.content)
            calls = [p.function_call for p in cand.content.parts if getattr(p, "function_call", None)]
            if not calls:
                contents.append(types.Content(role="user", parts=[types.Part(text="Continue by calling a tool.")]))
                continue
            results, ended = [], False
            for fc in calls:
                args = dict(fc.args or {})
                if ended:
                    res = {"error": "run already ended"}
                else:
                    if args.get("reason"):
                        R["steps"].append(f"Agent ({fc.name}): {args['reason']}")
                    try:
                        res = TOOLS[fc.name](args) if fc.name in TOOLS else {"error": "unknown tool"}
                    except Exception as exc:
                        res = {"error": str(exc)}
                results.append(types.Part.from_function_response(name=fc.name, response=res))
                if R["opened"] or R["asked"] or R["finished"]:
                    ended = True
            contents.append(types.Content(role="user", parts=results))
            if ended:
                break
    except Exception as exc:
        logger.warning("Agent error: %s", exc)
        R["error"] = True
        R["steps"].append(f"Agent unavailable ({type(exc).__name__})")
        if R["captures"] == 0 and not R["opened"]:
            return ctx.run_rules(dry)

    # ---------------- final record (facts come from code, not from the model) ----------------
    last = R["last"]
    if last is None:
        return ctx.run_rules(dry)
    ctx.LATEST_JPG.write_bytes(last["jpeg"])
    rec = {"id": str(int(time.time() * 1000)), "time": ctx.now_iso(), "predicted_class": last["cls"],
           "confidence": round(last["conf"], 4), "scores": last["scores"], "command": R["command"],
           "bins": R["bins"] or ctx.read_bins(), "ack": R["ack"], "steps": R["steps"], "status": "", "message": "",
           "mode": "llm_agent"}
    cmd = ctx.BIN_MAP.get(last["cls"])
    if R["opened"]:
        rec["status"] = R["send_status"]
        rec["message"] = {"dry_run": f"Dry run: would open the {R['command'].lower()} bin.",
                          "sorted": f"Opened the {R['command'].lower()} bin."}.get(
            R["send_status"], "The command was sent but not confirmed. Please check the bin.")
    elif R["finished"] and last["conf"] >= ctx.MIN_CONFIDENCE and cmd is None:
        rec["status"] = "rejected"
        rec["message"] = R["summary"] or f"{last['cls']} has no bin. Please dispose of it as general waste."
    elif R["finished"] and last["conf"] >= ctx.MIN_CONFIDENCE and ctx.bin_state(rec["bins"][cmd]) in ("full", "sensor_error"):
        full = ctx.bin_state(rec["bins"][cmd]) == "full"
        rec["status"] = "blocked_full" if full else "blocked_sensor"
        rec["message"] = R["summary"] or (f"The {cmd.lower()} bin is full." if full else f"The {cmd.lower()} bin sensor has no valid reading.")
    else:
        ctx.PENDING_JPG.write_bytes(last["jpeg"])
        rec["status"] = "needs_help"
        why = f" {R['summary']}" if R["summary"] else ""
        rec["message"] = f"I am only {last['conf']:.0%} sure (this looks like {last['cls']}). Please tell me where it belongs.{why}"
        R["steps"].append("Asking the user for help: no bin opened")
    return rec
