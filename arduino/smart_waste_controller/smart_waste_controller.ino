/*
 * ==============================================================================
 * SMART WASTE MANAGEMENT SYSTEM - ARDUINO UNO HARDWARE CONTROLLER
 * Firmware Phase 3: Dual SG90 Servos, Dual HC-SR04 Ultrasonic Telemetry,
 * Non-Blocking Strobe/Buzzer & Serial Diagnostic ACK Protocol
 * ==============================================================================
 *
 * HARDWARE PIN MAPPING:
 * - Organic Servo Motor Signal:    Pin D5 (SG90 PWM)
 * - Recyclable Servo Motor Signal: Pin D6 (SG90 PWM)
 * - Organic HC-SR04 TRIG:          Pin D8
 * - Organic HC-SR04 ECHO:          Pin D9
 * - Recyclable HC-SR04 TRIG:       Pin D10
 * - Recyclable HC-SR04 ECHO:       Pin D11
 * - Green Status LED:              Pin D12
 * - Red Alert LED:                 Pin D13
 * - Active Buzzer:                 Pin A0
 *
 * SERIAL PROTOCOL:
 * - Baud rate: 9600 baud, 8N1, newline-terminated ('\n')
 * - Inbound Commands:
 *     ORGANIC        -> Actuates Servo 1 (D5) to 90 deg, holds, returns to 0 deg
 *     RECYCLABLE     -> Actuates Servo 2 (D6) to 90 deg, holds, returns to 0 deg
 *     MANUAL         -> Maintenance acknowledgment (SERVOS REMAIN STATIONARY)
 *     ALERT          -> Non-blocking buzzer/LED strobe pattern
 *     STATUS         -> Forces immediate telemetry transmission
 *     TEST_GREEN_LED -> Illuminates Green LED (D12) for 2s (servos stationary)
 *     TEST_RED_LED   -> Illuminates Red LED (D13) for 2s (servos stationary)
 *     TEST_BUZZER    -> Sounds Buzzer (A0) for 500ms (servos stationary)
 *
 * - Outbound Acknowledgements:
 *     ACK:ORGANIC
 *     ACK:RECYCLABLE
 *     ACK:MANUAL
 *     ACK:ALERT
 *     ACK:STATUS
 *     ACK:TEST_GREEN_LED
 *     ACK:TEST_RED_LED
 *     ACK:TEST_BUZZER
 *     ERR:UNKNOWN_COMMAND:<cmd>
 *
 * - Outbound Periodic Telemetry (every 3000ms):
 *     BIN1:<number>,BIN2:<number>
 *     Example: "BIN1:35.0,BIN2:12.0"
 *     If sensor echo times out: -1
 *
 * POWER NOTE:
 * SG90 micro-servo motors can draw peak surge currents exceeding 500mA-1A during
 * initial motor movement. Operating two servos simultaneously from the Arduino
 * 5V onboard regulator pin will cause brown-out resets and serial instability.
 * ALWAYS power servos using an external regulated 5V power supply (e.g. 5V 2A).
 * The external power supply Ground (GND) MUST be tied to the Arduino GND pin
 * to maintain a common signal ground reference.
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

// Servo hold times (non-blocking timer state machine)
const unsigned long SERVO_HOLD_MS = 4000;
unsigned long organicServoCloseTime = 0;
unsigned long recycleServoCloseTime = 0;
bool organicServoActive = false;
bool recycleServoActive = false;

// Non-blocking Alert state machine
bool alertActive = false;
unsigned long alertStartTime = 0;
const unsigned long ALERT_DURATION_MS = 1500;
unsigned long lastAlertToggleTime = 0;
bool alertToggleState = false;

// Non-blocking Diagnostic test state machine
bool diagGreenLedActive = false;
unsigned long diagGreenLedOffTime = 0;

bool diagRedLedActive = false;
unsigned long diagRedLedOffTime = 0;

bool diagBuzzerActive = false;
unsigned long diagBuzzerOffTime = 0;

// Serial Line Buffer
String inputBuffer = "";

// Sequential distance measurement using HC-SR04 with pulse timeout (30000UL)
float measureDistanceCm(int trigPin, int echoPin) {
  // Ensure trigger line starts clean LOW
  digitalWrite(trigPin, LOW);
  delayMicroseconds(4);

  // Send 10 microsecond trigger pulse
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10);
  digitalWrite(trigPin, LOW);

  // Read pulse duration with a 30000UL microsecond timeout (~5 meters range)
  unsigned long duration = pulseIn(echoPin, HIGH, 30000UL);

  // Convert pulse timeout 0 to distance -1
  if (duration == 0) {
    return -1.0;
  }

  // Speed of sound: 343 m/s = 0.0343 cm/us -> Distance = (duration * 0.0343) / 2
  float distanceCm = (duration * 0.0343) / 2.0;

  // Sanity check physical ultrasonic capabilities (2cm to 400cm)
  if (distanceCm < 2.0 || distanceCm > 400.0) {
    return -1.0;
  }

  return distanceCm;
}

// Transmit structured telemetry string: BIN1:<number>,BIN2:<number>
void sendTelemetry() {
  // Read sensors sequentially with 50ms inter-sensor interval to prevent acoustic crosstalk
  float dist1 = measureDistanceCm(PIN_ORGANIC_TRIG, PIN_ORGANIC_ECHO);
  delay(50); // Inter-sensor settling interval
  float dist2 = measureDistanceCm(PIN_RECYCLE_TRIG, PIN_RECYCLE_ECHO);

  Serial.print(F("BIN1:"));
  if (dist1 < 0) {
    Serial.print(F("-1"));
  } else {
    Serial.print(dist1, 1);
  }

  Serial.print(F(",BIN2:"));
  if (dist2 < 0) {
    Serial.println(F("-1"));
  } else {
    Serial.println(dist2, 1);
  }
}

// Execute Inbound Command
void processCommand(String cmd) {
  cmd.trim();
  cmd.toUpperCase();

  if (cmd == "ORGANIC") {
    Serial.println(F("ACK:ORGANIC"));
    digitalWrite(PIN_GREEN_LED, HIGH);
    organicServo.write(90);
    organicServoCloseTime = millis() + SERVO_HOLD_MS;
    organicServoActive = true;
  }
  else if (cmd == "RECYCLABLE") {
    Serial.println(F("ACK:RECYCLABLE"));
    digitalWrite(PIN_GREEN_LED, HIGH);
    recycleServo.write(90);
    recycleServoCloseTime = millis() + SERVO_HOLD_MS;
    recycleServoActive = true;
  }
  else if (cmd == "MANUAL") {
    // SAFETY RULE: MANUAL does NOT actuate either servo
    Serial.println(F("ACK:MANUAL"));
  }
  else if (cmd == "ALERT") {
    Serial.println(F("ACK:ALERT"));
    alertActive = true;
    alertStartTime = millis();
    lastAlertToggleTime = millis();
    alertToggleState = true;
    digitalWrite(PIN_RED_LED, HIGH);
    digitalWrite(PIN_BUZZER, HIGH);
  }
  else if (cmd == "STATUS") {
    Serial.println(F("ACK:STATUS"));
    sendTelemetry();
  }
  else if (cmd == "TEST_GREEN_LED") {
    Serial.println(F("ACK:TEST_GREEN_LED"));
    digitalWrite(PIN_GREEN_LED, HIGH);
    diagGreenLedActive = true;
    diagGreenLedOffTime = millis() + 2000;
  }
  else if (cmd == "TEST_RED_LED") {
    Serial.println(F("ACK:TEST_RED_LED"));
    digitalWrite(PIN_RED_LED, HIGH);
    diagRedLedActive = true;
    diagRedLedOffTime = millis() + 2000;
  }
  else if (cmd == "TEST_BUZZER") {
    Serial.println(F("ACK:TEST_BUZZER"));
    digitalWrite(PIN_BUZZER, HIGH);
    diagBuzzerActive = true;
    diagBuzzerOffTime = millis() + 500;
  }
  else if (cmd.length() > 0) {
    Serial.print(F("ERR:UNKNOWN_COMMAND:"));
    Serial.println(cmd);
  }
}

void setup() {
  Serial.begin(9600);
  while (!Serial && millis() < 3000) {
    // Wait for native USB serial port readiness on Leonardo / Uno R4
  }

  // Configure Sensor Pins
  pinMode(PIN_ORGANIC_TRIG, OUTPUT);
  pinMode(PIN_ORGANIC_ECHO, INPUT);
  digitalWrite(PIN_ORGANIC_TRIG, LOW);

  pinMode(PIN_RECYCLE_TRIG, OUTPUT);
  pinMode(PIN_RECYCLE_ECHO, INPUT);
  digitalWrite(PIN_RECYCLE_TRIG, LOW);

  // Configure Indicator Pins
  pinMode(PIN_GREEN_LED, OUTPUT);
  pinMode(PIN_RED_LED, OUTPUT);
  pinMode(PIN_BUZZER, OUTPUT);

  digitalWrite(PIN_GREEN_LED, LOW);
  digitalWrite(PIN_RED_LED, LOW);
  digitalWrite(PIN_BUZZER, LOW);

  // Attach & Initialize Servos to Closed Position (0 deg)
  organicServo.attach(PIN_ORGANIC_SERVO);
  recycleServo.attach(PIN_RECYCLE_SERVO);
  organicServo.write(0);
  recycleServo.write(0);

  // Initial Startup Diagnostic Blink
  digitalWrite(PIN_GREEN_LED, HIGH);
  delay(150);
  digitalWrite(PIN_GREEN_LED, LOW);

  inputBuffer.reserve(32);
  lastTelemetryTime = millis();
}

void loop() {
  unsigned long currentMillis = millis();

  // 1. Process Inbound Serial Stream (Newline Buffered)
  while (Serial.available() > 0) {
    char inChar = (char)Serial.read();
    if (inChar == '\n' || inChar == '\r') {
      if (inputBuffer.length() > 0) {
        processCommand(inputBuffer);
        inputBuffer = "";
      }
    } else {
      if (inputBuffer.length() < 30) {
        inputBuffer += inChar;
      }
    }
  }

  // 2. Non-blocking Organic Servo Return (90 deg -> 0 deg)
  if (organicServoActive && currentMillis >= organicServoCloseTime) {
    organicServo.write(0);
    organicServoActive = false;
    if (!recycleServoActive && !diagGreenLedActive) {
      digitalWrite(PIN_GREEN_LED, LOW);
    }
  }

  // 3. Non-blocking Recyclable Servo Return (90 deg -> 0 deg)
  if (recycleServoActive && currentMillis >= recycleServoCloseTime) {
    recycleServo.write(0);
    recycleServoActive = false;
    if (!organicServoActive && !diagGreenLedActive) {
      digitalWrite(PIN_GREEN_LED, LOW);
    }
  }

  // 4. Non-blocking Diagnostic Indicator Turn-off Timers
  if (diagGreenLedActive && currentMillis >= diagGreenLedOffTime) {
    if (!organicServoActive && !recycleServoActive) {
      digitalWrite(PIN_GREEN_LED, LOW);
    }
    diagGreenLedActive = false;
  }

  if (diagRedLedActive && currentMillis >= diagRedLedOffTime) {
    if (!alertActive) {
      digitalWrite(PIN_RED_LED, LOW);
    }
    diagRedLedActive = false;
  }

  if (diagBuzzerActive && currentMillis >= diagBuzzerOffTime) {
    if (!alertActive) {
      digitalWrite(PIN_BUZZER, LOW);
    }
    diagBuzzerActive = false;
  }

  // 5. Non-blocking Alert Pulsing Routine
  if (alertActive) {
    if (currentMillis - alertStartTime >= ALERT_DURATION_MS) {
      alertActive = false;
      digitalWrite(PIN_RED_LED, LOW);
      digitalWrite(PIN_BUZZER, LOW);
    } else {
      // Toggle LED & Buzzer every 120ms for strobe alert
      if (currentMillis - lastAlertToggleTime >= 120) {
        lastAlertToggleTime = currentMillis;
        alertToggleState = !alertToggleState;
        digitalWrite(PIN_RED_LED, alertToggleState ? HIGH : LOW);
        digitalWrite(PIN_BUZZER, alertToggleState ? HIGH : LOW);
      }
    }
  }

  // 6. Periodic Ultrasonic Telemetry Dispatch
  if (currentMillis - lastTelemetryTime >= TELEMETRY_INTERVAL_MS) {
    lastTelemetryTime = currentMillis;
    sendTelemetry();
  }
}
