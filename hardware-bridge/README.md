# Smart Waste Hardware Bridge

The Hardware Bridge is a local Node.js daemon that interfaces directly with an Arduino Uno over USB Serial and provides an authenticated localhost HTTP interface for the Next.js application.

## Security Architecture
- Listens **strictly on `127.0.0.1` (localhost)**. Never exposed to external network interfaces.
- Requires `x-bridge-secret: <HARDWARE_BRIDGE_SECRET>` on all control and telemetry endpoints.
- Browser clients **never** interact with the bridge or USB serial directly; only authenticated Next.js backend server routes communicate with this service.

## Installation & Running

```bash
cd hardware-bridge
npm install
npm start
```

## Environment Variables
- `BRIDGE_PORT`: Local port (default `5050`)
- `HARDWARE_BRIDGE_SECRET`: Shared authentication token (matches `.env.local`)
- `ARDUINO_SERIAL_PORT`: USB COM/TTY port (default `COM10` on Windows, `/dev/ttyACM0` on Linux)
- `ARDUINO_BAUD_RATE`: Baud rate (default `9600`)

## API Endpoints
| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/health` | Health and connection status (open to localhost) |
| `GET` | `/ports` | Lists available USB serial ports on host machine |
| `POST` | `/connect` | Connects to Arduino Uno serial port |
| `POST` | `/disconnect` | Safely closes serial connection |
| `POST` | `/command` | Dispatches command (`ORGANIC`, `RECYCLABLE`, `MANUAL`, `ALERT`, `STATUS`) |
| `GET` | `/telemetry` | Returns latest `BIN1:XX,BIN2:YY` telemetry line |
| `GET` | `/status` | Complete diagnostic connection snapshot |
