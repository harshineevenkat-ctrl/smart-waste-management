/*
 * ==============================================================================
 * SMART WASTE MANAGEMENT SYSTEM - ARDUINO UNO HARDWARE CONTROLLER
 * Prototype Firmware: Phase 1 & 2 Test Bench
 * ==============================================================================
 * Hardware Pin Mapping:
 * - Organic Servo Signal:     Pin D5 (SG90)
 * - Recyclable Servo Signal:  Pin D6 (SG90)
 * - Organic HC-SR04 TRIG:     Pin D8
 * - Organic HC-SR04 ECHO:     Pin D9
 * - Recyclable HC-SR04 TRIG:  Pin D10
 * - Recyclable HC-SR04 ECHO:  Pin D11
 * - Green Status LED:         Pin D12
 * - Red Status LED:           Pin D13
 * - Active Buzzer:            Pin A0
 *
 * Serial Protocol (@ 9600 baud, newline-terminated):
 * - Commands received:
 *     "ORGANIC"    -> Opens organic lid (D5 to 90 deg, holds 5s, closes to 0 deg)
 *     "RECYCLABLE" -> Opens recyclable lid (D6 to 90 deg, holds 5s, closes to 0 deg)
 *     "MANUAL"     -> Opens both lids to 90 deg for manual servicing
 *     "ALERT"      -> Pulses buzzer on A0 and red LED on D13
 *
 * - Telemetry output (Periodic every 3 seconds):
 *     BIN1:<distance_cm>,BIN2:<distance_cm>
 *     Example: "BIN1:35,BIN2:12"
 * ==============================================================================
 */

#include <Servo.h>

// --- PIN DEFINITIONS ---
const int PIN_ORGANIC_SERVO    = 5;
const int PIN_RECYCLE_SERVO    = 6;

const int PIN_ORGANIC_TRIG     = 8;
const int PIN_ORGANIC_ECHO     = 9;

const int PIN_RECYCLE_TRIG     = 10;
const int PIN_RECYCLE_ECHO     = 11;

const int PIN_GREEN_LED        = 12;
const int PIN_RED_LED          = 13;
const int PIN_BUZZER           = A0;

// --- SERVO OBJECTS ---
Servo organicServo;
Servo recycleServo;

// --- TIMING & TELEMETRY CONSTANTS ---
const unsigned long TELEMETRY_INTERVAL_MS = 3000;
unsigned long lastTelemetryTime = 0;

// Buffer for incoming serial commands
String inputBuffer = "";

// Helper to measure distance in cm using HC-SR04
long measureDistanceCm(int trigPin, int echoPin) {
  // Ensure trigger is low
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2);

  // Send 10 microsecond pulse
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // Read pulse duration with a 30ms timeout (max ~5 meters)
  long duration = pulseIn(echoPin, HIGH, 30000);

  if (duration == 0) {
    return -1; // Sensor timeout / out of range
  }

  // Speed of sound is ~343 m/s = 0.0343 cm/microsecond.
  // Distance = (duration * 0.0343) / 2
  long distanceCm = duration * 0.0343 / 2;
  return distanceCm;
}

void openOrganicBin() {
  Serial.println(F("[ACK] Actuating Organic Bin Lid (Servo D5)..."));
  digitalWrite(PIN_GREEN_LED, HIGH);
  organicServo.write(90);
  delay(5000);
  organicServo.write(0);
  digitalWrite(PIN_GREEN_LED, LOW);
  Serial.println(F("[ACK] Organic Bin Lid Closed"));
}

void openRecyclableBin() {
  Serial.println(F("[ACK] Actuating Recyclable Bin Lid (Servo D6)..."));
  digitalWrite(PIN_GREEN_LED, HIGH);
  recycleServo.write(90);
  delay(5000);
  recycleServo.write(0);
  digitalWrite(PIN_GREEN_LED, LOW);
  Serial.println(F("[ACK] Recyclable Bin Lid Closed"));
}

void openManualMaintenance() {
  Serial.println(F("[ACK] Manual Servicing Mode: Opening Both Lids..."));
  organicServo.write(90);
  recycleServo.write(90);
  digitalWrite(PIN_GREEN_LED, HIGH);
  delay(7000);
  organicServo.write(0);
  recycleServo.write(0);
  digitalWrite(PIN_GREEN_LED, LOW);
  Serial.println(F("[ACK] Servicing Finished: Both Lids Closed"));
}

void triggerHardwareAlert() {
  Serial.println(F("[ALERT] Triggering Buzzer & Red LED Warning..."));
  for (int i = 0; i < 3; i++) {
    digitalWrite(PIN_RED_LED, HIGH);
    digitalWrite(PIN_BUZZER, HIGH);
    delay(250);
    digitalWrite(PIN_RED_LED, LOW);
    digitalWrite(PIN_BUZZER, LOW);
    delay(150);
  }
}

void processCommand(String cmd) {
  cmd.trim();
  cmd.toUpperCase();

  if (cmd == "ORGANIC") {
    openOrganicBin();
  } else if (cmd == "RECYCLABLE") {
    openRecyclableBin();
  } else if (cmd == "MANUAL") {
    openManualMaintenance();
  } else if (cmd == "ALERT") {
    triggerHardwareAlert();
  } else if (cmd.length() > 0) {
    Serial.print(F("[ERR] Unknown command: "));
    Serial.println(cmd);
  }
}

void setup() {
  Serial.begin(9600);
  inputBuffer.reserve(64);

  // Pin Configurations
  pinMode(PIN_ORGANIC_TRIG, OUTPUT);
  pinMode(PIN_ORGANIC_ECHO, INPUT);

  pinMode(PIN_RECYCLE_TRIG, OUTPUT);
  pinMode(PIN_RECYCLE_ECHO, INPUT);

  pinMode(PIN_GREEN_LED, OUTPUT);
  pinMode(PIN_RED_LED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  // Initial Pin States
  digitalWrite(PIN_GREEN_LED, LOW);
  digitalWrite(PIN_RED_LED, LOW);
  digitalWrite(PIN_BUZZER, LOW);

  // Attach & Reset Servos to 0 degrees
  organicServo.attach(PIN_ORGANIC_SERVO);
  recycleServo.attach(PIN_RECYCLE_SERVO);
  organicServo.write(0);
  recycleServo.write(0);

  // Startup Flash
  digitalWrite(PIN_GREEN_LED, HIGH);
  delay(300);
  digitalWrite(PIN_GREEN_LED, LOW);

  Serial.println(F("SYSTEM_READY:Smart Waste Controller v1.0"));
}

void loop() {
  // 1. Process Serial Commands
  while (Serial.available() > 0) {
    char inChar = (char)Serial.read();
    if (inChar == '\n' || inChar == '\r') {
      if (inputBuffer.length() > 0) {
        processCommand(inputBuffer);
        inputBuffer = "";
      }
    } else {
      inputBuffer += inChar;
    }
  }

  // 2. Periodic Ultrasonic Telemetry Output
  unsigned long currentMillis = millis();
  if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTime = currentMillis;

    long distOrganic = measureDistanceCm(PIN_ORGANIC_TRIG, PIN_ORGANIC_ECHO);
    long distRecycle = measureDistanceCm(PIN_RECYCLE_TRIG, PIN_RECYCLE_ECHO);

    // Format output exactly matching the contract:
    // BIN1:<distance_cm>,BIN2:<distance_cm>
    Serial.print(F("BIN1:"));
    Serial.print(distOrganic >= 0 ? distOrganic : 40);
    Serial.print(F(",BIN2:"));
    Serial.println(distRecycle >= 0 ? distRecycle : 40);
  }
}
