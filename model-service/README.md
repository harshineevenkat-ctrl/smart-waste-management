# Waste Classification ML Model Service

This service defines and implements the Local HTTP Waste Classification Model API Contract for the Smart Waste Management System.

## Architecture Contract

```
POST /predict
Content-Type: multipart/form-data
Field: image (Binary file: JPEG, PNG, or WebP; max 5MB)
```

### Response Schema (JSON)
```json
{
  "predicted_class": "ORGANIC" | "RECYCLABLE" | "UNKNOWN",
  "confidence": 0.0 to 1.0,
  "model_version": "string",
  "processing_time_ms": 120
}
```

## Running the Mock Server
```bash
cd model-service
node server.mjs
```
The mock server starts on `http://127.0.0.1:8000`.

## Connecting a Real CNN Service (FastAPI / PyTorch / TensorFlow)
To swap in a production CNN waste classifier (e.g., MobileNetV2, ResNet50, or EfficientNet):
1. Build a FastAPI Python application exposing `POST /predict`.
2. Accept the `image: UploadFile = File(...)` multipart parameter.
3. Preprocess the image (resize to 224x224, normalize pixel values `[-1, 1]`).
4. Run model inference:
   ```python
   predictions = model(input_tensor)
   confidence = float(np.max(predictions))
   class_idx = int(np.argmax(predictions))
   classes = ["ORGANIC", "RECYCLABLE", "UNKNOWN"]
   ```
5. Return the exact JSON schema matching the contract.
6. In your `.env.local`, set:
   ```env
   MODEL_MODE=http
   MODEL_API_URL=http://127.0.0.1:8000
   ```
