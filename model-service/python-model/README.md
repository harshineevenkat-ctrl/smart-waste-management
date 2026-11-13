# Isolated Real Python ML Model Inference Service

This service provides a real-time TensorFlow/Keras inference API for the Smart Waste Management System, exposing the trained MobileNetV2 waste classification model over HTTP.

---

## 1. Directory Structure

```
model-service/
├── fixtures/
│   └── responses.json
├── models/
│   └── best_mobilenet_waste_model.keras   <-- Trained TensorFlow/Keras model file
├── package.json
├── README.md                              <-- Mock service docs
├── server.mjs                             <-- Preserved Mock model service (Node.js)
└── python-model/                          <-- Isolated Real Inference Service
    ├── .gitignore
    ├── app.py                             <-- FastAPI application & Keras inference pipeline
    ├── README.md                          <-- This documentation
    ├── requirements.txt                   <-- Python dependencies
    └── venv/                              <-- Virtual environment (ignored in git)
```

---

## 2. Python Virtual Environment Setup on Windows

### Prerequisites
- Python 3.10+ (Python 3.13 supported)
- Windows PowerShell or Command Prompt

### Step-by-Step Setup:
```powershell
# Navigate to the python-model directory
cd model-service\python-model

# Create a local virtual environment named 'venv'
python -m venv venv

# Activate the virtual environment
# In PowerShell:
.\venv\Scripts\Activate.ps1
# Or in Command Prompt:
.\venv\Scripts\activate.bat
```

### Dependency Installation:
```powershell
pip install --upgrade pip
pip install -r requirements.txt
```

---

## 3. Model File Location

The service loads the Keras model once during startup from:
```
model-service/models/best_mobilenet_waste_model.keras
```
*(Path resolution automatically checks `../models/best_mobilenet_waste_model.keras` relative to `app.py`, or the `MODEL_PATH` environment variable if specified).*

---

## 4. How to Start the Real Model Service

With the virtual environment activated:
```powershell
uvicorn app:app --host 127.0.0.1 --port 8000
```
Or directly using Python:
```powershell
python app.py
```

The service will bind exclusively to `127.0.0.1:8000`.

---

## 5. Health Check & Validation

### Health Test URL:
```
GET http://127.0.0.1:8000/health
```

### Example Curl Command:
```bash
curl http://127.0.0.1:8000/health
```

### Health Response Schema:
```json
{
  "status": "ready",
  "model_version": "best_mobilenet_waste_model",
  "input_shape": [224, 224, 3],
  "supported_classes": [
    "Bouteille_plastique",
    "Brique_en_carton",
    "Emballage_metallique",
    "Ordure_ménagère",
    "Papier_Carton",
    "Verre",
    "organic"
  ],
  "classes_verified_from_metadata": false,
  "verification_note": "Input shape (224, 224, 3) and 7 output units verified from model architecture. Class order preserved from project requirements as training metadata was unavailable."
}
```

---

## 6. Class-Order Verification Requirement & Preprocessing

### Architecture Verification:
- **Input Shape**: Verified from the model's Keras config (`input_layer_3`: `[None, 224, 224, 3]`).
- **Output Units**: Verified from the model's final dense layer (`dense_5`: `units=7`, `activation='softmax'`).
- **Normalization**: Standard MobileNetV2 preprocessing is applied (`tf.keras.applications.mobilenet_v2.preprocess_input`, scaling input pixel values from `[0, 255]` to `[-1.0, 1.0]`).

### Class Order Assumption Note:
The model archive (`best_mobilenet_waste_model.keras`) does not bundle an embedded label mapping dictionary, nor was training code/metadata provided in the repository. As a result, the following 7 classes are mapped strictly according to project specifications:
1. `Bouteille_plastique`
2. `Brique_en_carton`
3. `Emballage_metallique`
4. `Ordure_ménagère`
5. `Papier_Carton`
6. `Verre`
7. `organic`

> **Note**: This index ordering is a **documented assumption**. If your original training generator (e.g. `ImageDataGenerator.class_indices` or `image_dataset_from_directory`) used a different alphabetical sorting (for example, case-sensitive vs case-insensitive or accented character collation), verify with your original training script and adjust the `CLASS_NAMES` list in `app.py` accordingly.

---

## 7. Expected API Request and Response

### POST /predict Contract

- **Method**: `POST`
- **URL**: `http://127.0.0.1:8000/predict`
- **Content-Type**: `multipart/form-data`
- **Field Name**: `image`
- **Allowed MIME Types**: `image/jpeg`, `image/png`, `image/webp`
- **Max File Size**: 5 MB

### Example Curl Request:
```bash
curl -X POST http://127.0.0.1:8000/predict \
  -F "image=@sample_item.jpg;type=image/jpeg"
```

### Successful Response Schema (HTTP 200):
```json
{
  "predicted_class": "Bouteille_plastique",
  "confidence": 0.9421,
  "model_version": "best_mobilenet_waste_model",
  "processing_time_ms": 115.4
}
```

### Error Responses:
- **HTTP 415**: `{"error": "Unsupported media type 'application/pdf'. Allowed types: image/jpeg, image/png, image/webp."}`
- **HTTP 413**: `{"error": "Image file size (6.12 MB) exceeds maximum allowed 5 MB limit."}`
- **HTTP 400**: `{"error": "Corrupt or invalid image file. Could not decode into RGB image."}`
- **HTTP 500**: `{"error": "Internal error occurred during model inference."}` *(Stack traces are securely caught and logged server-side only)*

---

## 8. Connecting the Next.js Dashboard

The Next.js dashboard server-side model client (`src/lib/ml/model-client.ts`) communicates with the model service. The browser never calls the Python API directly.

### To use the Real Python Service:
In the project root `.env.local`:
```env
MODEL_MODE=http
MODEL_API_URL=http://127.0.0.1:8000
```
Restart the Next.js development server:
```bash
npm run dev
```

### To switch back to Mock Mode:
In the project root `.env.local`:
```env
MODEL_MODE=mock
```
*(Or run the mock service `node model-service/server.mjs`)*.

---

## 9. Waste Class to Bin Prototype Mapping & Safety Rules

The physical bin prototype has two compartments: **ORGANIC** and **RECYCLABLE**.

### Mapping:
| Model Predicted Class | Prototype Bin | Servo Lid Action | Safety Guard |
| :--- | :--- | :--- | :--- |
| `organic` | **ORGANIC** (`bin-001-organic`) | `OPEN_ORGANIC_BIN` (D5) | Actuates if confidence &ge; 70% |
| `Bouteille_plastique` | **RECYCLABLE** (`bin-002-recycle`) | `OPEN_RECYCLABLE_BIN` (D6) | Actuates if confidence &ge; 70% |
| `Brique_en_carton` | **RECYCLABLE** (`bin-002-recycle`) | `OPEN_RECYCLABLE_BIN` (D6) | Actuates if confidence &ge; 70% |
| `Emballage_metallique` | **RECYCLABLE** (`bin-002-recycle`) | `OPEN_RECYCLABLE_BIN` (D6) | Actuates if confidence &ge; 70% |
| `Papier_Carton` | **RECYCLABLE** (`bin-002-recycle`) | `OPEN_RECYCLABLE_BIN` (D6) | Actuates if confidence &ge; 70% |
| `Verre` | **RECYCLABLE** (`bin-002-recycle`) | `OPEN_RECYCLABLE_BIN` (D6) | Actuates if confidence &ge; 70% |
| `Ordure_ménagère` | **MANUAL SORTING** | `NO_ACTION` | **Lids remain locked** (Mixed household waste) |

### Safety Rules:
- **Confidence < 0.70**: Servos locked, manual verification required.
- **`Ordure_ménagère`**: Servos locked, manual verification required.
- **Target bin fill &ge; 80%**: Servos locked, lid held closed to avoid overflow.
- **Hardware Offline**: No false actuation.

---

## 10. Troubleshooting

| Issue | Cause | Solution |
| :--- | :--- | :--- |
| `ModuleNotFoundError: No module named 'tensorflow'` | Virtual environment not active or dependencies not installed. | Activate `venv` (`.\venv\Scripts\activate.ps1`) and run `pip install -r requirements.txt`. |
| Model file not found at startup | Model file is missing from `model-service/models/`. | Ensure `best_mobilenet_waste_model.keras` exists in `model-service/models/` or set `MODEL_PATH`. |
| Port 8000 conflict (`[Errno 10048] address already in use`) | The mock Node service (`server.mjs`) or another process is running on port 8000. | Stop the conflicting process: `Get-Process -Id (Get-NetTCPConnection -LocalPort 8000).OwningProcess \| Stop-Process` or use an alternative port and set `MODEL_API_URL` accordingly. |
| Invalid image / 415 error | File format is unsupported (e.g. SVG, PDF, TIFF). | Ensure the file is a JPEG, PNG, or WebP. |
| 413 Payload Too Large | Image exceeds 5 MB. | Compress or resize the image before uploading. |
| Dashboard cannot reach Python model | Next.js server cannot reach `http://127.0.0.1:8000`. | Check that `app.py` is running and verify `curl http://127.0.0.1:8000/health`. |
