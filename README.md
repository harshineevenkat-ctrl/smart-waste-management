# AI-Based Agentic Smart Waste Management System

An IoT-enabled full-stack web application designed for intelligent waste segregation, real-time ultrasonic fill-level monitoring, municipal fleet collection management, camera-based waste classification, and Arduino Uno actuator integration.

## Project Demo

### Hardware Prototype
![Arduino, ESP32-CAM, ultrasonic sensors and servo wiring](docs/hardware.jpg)

### Dashboard (from an earlier run)
![Dashboard showing a plastic bottle classified as recyclable](docs/dashboard.png)

### System Flow
![Sequence diagram from photo capture to bin opening](docs/sequence.png)

## Highlights

- **Waste classifier:** MobileNetV2 transfer learning, 7 classes
- **Test results:** 95.75% accuracy and 0.96 macro F1 on 1,507 test images
- **Gemini LLM agent:** captures and classifies, adjusts the camera, reads bin levels, opens bins or asks a human
- **Safety first:** safety rules stay in code, with a rule-based fallback if there is no API key
- **Agent setup:** set the `GEMINI_API_KEY` environment variable before starting the model service

> **OPERATING MODE NOTICE**:  
> The system supports both **Simulated / Mock Mode** and **Real Hardware / Serial Mode**.  
> Simulated mock mode allows complete evaluation without physical sensors or microcontrollers connected.  
> Real serial mode activates physical USB serial communication to the Arduino Uno, real SG90 servo motor lids, HC-SR04 ultrasonic rangefinding, and local CNN vision inference.

---
## Technology Stack

### Frontend
- Next.js
- TypeScript
- React

### AI / Machine Learning
- Python
- TensorFlow / Keras
- MobileNetV2
- NumPy
- Pillow (PIL)
- FastAPI
- Pydantic
- Requests

### IoT & Hardware
- Arduino Uno
- ESP32-CAM
- SG90 Servo Motors
- HC-SR04 Ultrasonic Sensors
- C++ (Arduino Firmware)

### Backend & Database
- Node.js
- Supabase
- PostgreSQL
- Gemini API (Agentic AI)
## 1. System Architecture

```mermaid
graph TD
    subgraph Client Browser
        UI[Next.js Web Interface / Household & Corporation]
        Webcam[WebRTC Camera / Image Upload]
    end

    subgraph Next.js Server / App Router
        API_Predict["/api/predict (Classification & Safety Guard)"]
        API_Hardware["/api/hardware/* (Protected Actuator Endpoints)"]
        API_Calibration["/api/calibration (Corporation Calibration)"]
        HardwareService[hardware-service.ts]
        CommandGuard[command-guard.ts - Safety Rules]
        ModelClient[model-client.ts - Model Client]
        TelemetryParser[telemetry-parser.ts]
    end

    subgraph Database & Cloud
        Supabase[(Supabase PostgreSQL + RLS + Realtime)]
    end

    subgraph Local Python / Node ML Service
        ModelAPI["Model Service (FastAPI / Node :8000)"]
    end

    subgraph Physical Hardware Layer
        Bridge["Hardware Bridge (:5050) / Direct Node Serial"]
        Arduino["Arduino Uno (smart_waste_controller.ino)"]
        ServoOrg["SG90 Servo - Organic Lid (D5)"]
        ServoRec["SG90 Servo - Recyclable Lid (D6)"]
        SensorOrg["HC-SR04 Ultrasonic - Organic Bin (D8/D9)"]
        SensorRec["HC-SR04 Ultrasonic - Recyclable Bin (D10/D11)"]
        Indicators["Green LED (D12) / Red LED (D13) / Buzzer (A0)"]
    end

    Webcam -->|Base64 / Multipart| UI
    UI -->|POST /api/predict| API_Predict
    API_Predict -->|Guard Check| CommandGuard
    API_Predict -->|Inference| ModelClient
    ModelClient -->|POST /predict| ModelAPI
    API_Predict -->|Actuation| HardwareService
    HardwareService -->|Auth Token| Bridge
    Bridge -->|USB Serial @ 9600 Baud| Arduino
    Arduino --> ServoOrg
    Arduino --> ServoRec
    Arduino --> SensorOrg
    Arduino --> SensorRec
    Arduino --> Indicators
    Arduino -->|BIN1:x,BIN2:y Telemetry| Bridge
    Bridge --> TelemetryParser
    TelemetryParser --> Supabase
    Supabase -->|PostgreSQL Realtime| UI
```

---

## 2. Hardware Contract & Pin Mapping

The physical prototype connects an **Arduino Uno** to two SG90 servo motors, two HC-SR04 ultrasonic sensors, dual indicator LEDs, and an audible buzzer.

### Arduino Uno Pin Allocation Table

| Component | Pin | Signal / Type | Electrical Notes |
| :--- | :--- | :--- | :--- |
| **Organic Servo (SG90)** | `D5` | PWM Signal | Lid open (90°) for 5s, then returns to 0° |
| **Recyclable Servo (SG90)** | `D6` | PWM Signal | Lid open (90°) for 5s, then returns to 0° |
| **Organic HC-SR04 TRIG** | `D8` | Digital Output | 10µs ultrasonic trigger pulse |
| **Organic HC-SR04 ECHO** | `D9` | Digital Input | Pulse duration return (25ms timeout) |
| **Recyclable HC-SR04 TRIG** | `D10` | Digital Output | 10µs ultrasonic trigger pulse |
| **Recyclable HC-SR04 ECHO** | `D11` | Digital Input | Pulse duration return (25ms timeout) |
| **Green Status LED** | `D12` | Digital Output | 220Ω resistor to ground |
| **Red Status LED** | `D13` | Digital Output | 220Ω resistor to ground |
| **Active Buzzer** | `A0` | Digital Output | Tone alarm on full / alert conditions |

### ⚠️ CRITICAL POWER & WIRING REQUIREMENTS

> [!CAUTION]
> **DO NOT POWER BOTH SG90 SERVOS DIRECTLY FROM THE ARDUINO 5V PIN.**  
> - Under load or during initial stall current, two SG90 servos can pull in excess of 1.0 Ampere. Powering them directly from the Arduino onboard 5V regulator causes brownouts, USB disconnects, and microcontroller resets.  
> - **Required Wiring**: Connect the servos' power leads (Red = VCC, Brown/Black = GND) to a dedicated regulated external 5V (2A) power supply or power pack.  
> - **COMMON GROUND MANDATORY**: Connect the external 5V power supply ground (`GND`) to one of the Arduino's `GND` pins. Without a common ground reference, the servo PWM signals will jitter erratically.

---

## 3. Serial Communication Protocol

### Baud Rate: `9600 Baud`, 8-N-1

### Backend-to-Arduino Commands (Newline-Terminated):
- `ORGANIC\n`: Actuates Servo D5 to 90°, holds for 4000ms, returns to 0°. Returns `ACK:ORGANIC`.
- `RECYCLABLE\n`: Actuates Servo D6 to 90°, holds for 4000ms, returns to 0°. Returns `ACK:RECYCLABLE`.
- `MANUAL\n`: System maintenance signal. **Never actuates servos automatically**. Returns `ACK:MANUAL`.
- `ALERT\n`: Pulses red LED (D13) and sounds buzzer (A0) in a non-blocking strobe. Returns `ACK:ALERT`.
- `STATUS\n`: Forces an immediate ultrasonic telemetry reading output. Returns `ACK:STATUS`.
- `TEST_GREEN_LED\n`: Illuminates Green Status LED (D12) for 2s (servos stationary). Returns `ACK:TEST_GREEN_LED`.
- `TEST_RED_LED\n`: Illuminates Red Alert LED (D13) for 2s (servos stationary). Returns `ACK:TEST_RED_LED`.
- `TEST_BUZZER\n`: Sounds Active Buzzer (A0) for 500ms (servos stationary). Returns `ACK:TEST_BUZZER`.

### Arduino-to-Backend Telemetry Format:
```text
BIN1:<distance_cm>,BIN2:<distance_cm>
```
**Examples:**
- `BIN1:35.0,BIN2:12.5`
- `BIN1:18,BIN2:40`
- `BIN1:-1,BIN2:22.0` (indicates BIN1 sensor echo timeout)

The Arduino firmware sends this telemetry automatically every 3 seconds (configurable in firmware). Sequential HC-SR04 reads employ a 50ms inter-sensor interval and `pulseIn(echoPin, HIGH, 30000UL)`.

---

## 4. Safety Command Guard Rules & Fill Status Hierarchy (Non-Negotiable)

### Fill Status Evaluation Tiers:
- **0% – 50% = Normal**: Nominal capacity; Green LED indicator.
- **51% – 79% = Warning**: Elevated capacity; Amber warning alert generated.
- **80% – 100% = Full**: Overflow threshold; Red indicator & audible alarm.
- **At $\ge 80\%$, block physical servo actuation**.

To prevent equipment damage, waste spillage, or unauthorized actuator dispatch:

1. **Unknown Prediction Refusal**: If predicted class is `UNKNOWN`, no servo is opened. A manual verification card is shown.
2. **Low-Confidence Refusal**: If classification confidence is `< 0.70`, no servo is actuated. A `LOW_PREDICTION_CONFIDENCE` system event is recorded.
3. **Full-Bin Refusal**: If target bin fill level is `≥ 80%` or marked `full`, physical actuation is refused. A `BIN_FULL_REFUSAL` alert is created.
4. **Offline Hardware Handling**: If serial communication is offline or disconnected, no success is claimed. The system notes that no physical action was performed.
5. **No Blind Retries**: Failed serial dispatches never enter tight retry loops that could repeatedly slam servo gears.
6. **Role Authorization**: Household accounts **cannot** directly call actuator API endpoints (`/api/hardware/test` or `/api/hardware/command`). Hardware commands are only dispatches via authenticated backend classification workflows or corporation maintenance roles.
7. **Zero Secret Leakage**: Serial COM port paths, service-role keys, and local model secrets are strictly confined to server-side runtime environments and never sent to the browser.

---

## 5. Environment Variables Configuration

Copy `.env.example` to `.env.local`:
```bash
cp .env.example .env.local
```

### Configuration Parameters:
```env
# Mode selection
HARDWARE_MODE=mock              # Options: 'mock' | 'serial'
MODEL_MODE=mock                 # Options: 'mock' | 'http'

# Serial / Hardware Bridge settings
ARDUINO_SERIAL_PORT=COM10       # Windows: COM10 | Linux: /dev/ttyUSB0 | macOS: /dev/tty.usbmodem14101
ARDUINO_BAUD_RATE=9600
HARDWARE_BRIDGE_URL=http://127.0.0.1:5050
HARDWARE_BRIDGE_SECRET=smart_waste_bridge_secret_key_change_in_production

# Local CNN Model API settings
MODEL_API_URL=http://127.0.0.1:8000

# Sensor Polling and Thresholds
SENSOR_POLL_INTERVAL_MS=3000
LOW_CONFIDENCE_THRESHOLD=0.70
FULL_BIN_THRESHOLD=80

# Supabase Auth & Realtime
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJh...
NEXT_PUBLIC_DEMO_MODE=true      # Set false when using real Supabase backend
```

---

## 6. How to Run: Mock Mode vs Real Serial Mode

### Mode 1: Mock Mode (No Hardware Required)
1. Ensure `.env.local` contains:
   ```env
   HARDWARE_MODE=mock
   MODEL_MODE=mock
   ```
2. Start the application:
   ```bash
   npm run dev
   ```
3. Visit [http://localhost:3000](http://localhost:3000). The camera page (`/household/camera`) includes scenario simulation selectors (Organic, Recyclable, Low Confidence, Full Bin), and mock actuator execution displays clearly.

---

### Mode 2: Real Hardware Mode (Arduino + Camera + CNN)

#### Step 1: Upload Arduino Firmware
1. Open the [Arduino IDE](https://www.arduino.cc/en/software).
2. Open `arduino/smart_waste_controller/smart_waste_controller.ino`.
3. Select **Tools > Board > Arduino Uno**.
4. Select your connected USB Port (**Tools > Port**).
5. Verify and Click **Upload**.
6. Close the Arduino IDE Serial Monitor so the port is free for the bridge.

#### Step 2: Start the Standalone Hardware Bridge
In a new terminal:
```bash
cd hardware-bridge
npm install
npm start
```
The bridge runs on `http://127.0.0.1:5050`, securely interfacing with `serialport`.

#### Step 3: Start the Local Vision Model Service
You can run either the **Real Python MobileNetV2 Service** or the **Mock Node.js Service**:

**Option A: Real Python MobileNetV2 Service (Trained Keras Model)**
```powershell
cd model-service\python-model
.\venv\Scripts\Activate.ps1
uvicorn app:app --host 127.0.0.1 --port 8000
```

**Option B: Mock Simulator Model Service (Node.js)**
```powershell
cd model-service
npm install
npm start
```
Both listen on `http://127.0.0.1:8000` adhering to the `/predict` contract.

#### Step 4: Configure & Start Next.js
In `.env.local`:
```env
MODEL_MODE=http        # 'http' for real/running service, or 'mock' for in-app simulator
MODEL_API_URL=http://127.0.0.1:8000
```
Start Next.js:
```bash
npm run dev
```

---

## 7. Model API Contract (`POST /predict`)

Any replacement CNN model service (FastAPI, Flask, PyTorch, TensorFlow) must implement this contract:

- **Endpoint**: `POST /predict`
- **Content-Type**: `multipart/form-data`
- **Field Name**: `image` (JPEG, PNG, or WEBP; maximum 5 MB)

### Expected JSON Response:
```json
{
  "predicted_class": "ORGANIC",
  "confidence": 0.94,
  "model_version": "mobilenet_v3_waste_v1.0",
  "processing_time_ms": 48
}
```
Supported values for `predicted_class`: `"ORGANIC"`, `"RECYCLABLE"`, `"UNKNOWN"`.

---

## 8. Sensor Calibration & Diagnostic Testing

Corporation officers can manage and test physical hardware at:
**`/corporation/calibration`**

### Calibration Formula:
$$\text{Fill Percentage} = \text{round}\left(\text{clamp}\left(\frac{\text{Empty Distance (cm)} - \text{Measured Distance (cm)}}{\text{Empty Distance (cm)} - \text{Full Distance (cm)}} \times 100,\; 0,\; 100\right)\right)$$

- **Physical Constraint Validation**: `empty_distance_cm` must strictly exceed `full_distance_cm`.
- **Diagnostic Actuator Bench**: Includes modal confirmation dialogs for testing:
  - Test Organic Servo (D5)
  - Test Recyclable Servo (D6)
  - Test Green LED (D12)
  - Test Red LED (D13)
  - Test Buzzer (A0)
  - Poll Organic Sensor (D8/D9)
  - Poll Recyclable Sensor (D10/D11)
  - Request Telemetry (`STATUS`)

---

## 9. Supabase Database Migration (Phase 3)

The Phase 3 database migration adds calibration records, hardware command audit logs, model metadata columns, and performance indexes.

### How to apply:
1. Open your Supabase dashboard at [supabase.com](https://supabase.com).
2. Go to the **SQL Editor**.
3. Execute `supabase/migrations/20261011000000_phase3_hardware_and_calibration.sql`.

---

## 10. Automated Test Suites

Run the complete automated regression and integration test suites:

```bash
# Run Phase 3 automated test suite (20 tests)
npm test

# Run Phase 2.5 readiness audit test suite
npm run test:phase2

# Run ESLint validation
npm run lint

# Run Production Build validation
npm run build
```

---

## 11. Troubleshooting

| Symptom | Probable Cause | Resolution |
| :--- | :--- | :--- |
| **COM port access denied / busy** | Arduino IDE Serial Monitor or Cura is open | Close Arduino IDE Serial Monitor before starting bridge |
| **Servo jittering / Arduino resetting** | Servos drawing power from Arduino 5V pin | Connect external 5V 2A power supply to servos; bridge external GND to Arduino GND |
| **Ultrasonic distance reads -1** | Echo pin timeout or sensor unplugged | Check D8/D9 and D10/D11 jumper connections; ensure obstacle is within 2cm–400cm |
| **Model service connection refused** | Model service not running on port 8000 | Run `cd model-service && npm start` or verify `MODEL_API_URL` |
| **Dashboard does not update live** | Realtime publication not configured | Enable Realtime on tables in Supabase dashboard or allow fallback polling (3s) |
| **Actuator test blocked** | Bin is full or user lacks corporation role | Check calibration threshold or log in with corporation credentials |

---

## 12. Component Status: Confirmed Real vs Simulated

| Feature | In Mock Mode | In Serial Mode |
| :--- | :--- | :--- |
| **Servo Actuation** | Simulated with timer feedback | Real physical SG90 movement via D5/D6 |
| **Distance Sensing** | Simulated telemetry generator | Real HC-SR04 ultrasonic echo timing |
| **Webcam Intake** | Simulated image selection | Real WebRTC camera capture & client canvas compression |
| **Vision Classification** | Configurable scenario fixtures | Real HTTP inference against vision model |
| **Safety Command Guard** | Enforced | Enforced |
| **Database Persistence** | Local mock state | Real Supabase PostgreSQL tables & RLS |
| **Realtime Updates** | Client interval polling | PostgreSQL Realtime streaming with fallback polling |
