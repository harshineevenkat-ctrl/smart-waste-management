/**
 * SMART WASTE MANAGEMENT SYSTEM - SECURE LOCAL HARDWARE BRIDGE
 * Runs locally on port 5050 and interfaces with the Arduino Uno via USB Serial.
 * Exposes authenticated endpoints on localhost only.
 */

const http = require('http');
const url = require('url');

const PORT = parseInt(process.env.BRIDGE_PORT || '5050', 10);
const BRIDGE_SECRET = process.env.HARDWARE_BRIDGE_SECRET || 'smart-waste-bridge-secret-token';
const DEFAULT_SERIAL_PORT = process.env.ARDUINO_SERIAL_PORT || 'COM10';
const DEFAULT_BAUD_RATE = parseInt(process.env.ARDUINO_BAUD_RATE || '9600', 10);

let serialPortInstance = null;
let currentPortPath = null;
let connectionState = 'disconnected';
let lastTelemetry = 'BIN1:35.0,BIN2:12.0';
let lastAck = null;
let lastError = null;

// Try loading real serialport; fallback gracefully to simulated mock driver if not installed
let SerialPortLib = null;
let ReadlineParser = null;
try {
  const sp = require('serialport');
  SerialPortLib = sp.SerialPort;
  ReadlineParser = require('@serialport/parser-readline').ReadlineParser;
} catch {
  // serialport module not installed yet on host; use simulated driver
}

const ALLOWED_COMMANDS = Object.freeze([
  'ORGANIC',
  'RECYCLABLE',
  'MANUAL',
  'ALERT',
  'STATUS',
  'TEST_GREEN_LED',
  'TEST_RED_LED',
  'TEST_BUZZER',
]);

function verifyAuth(req, res) {
  const secretHeader = req.headers['x-hardware-bridge-secret'] || req.headers['x-bridge-secret'];
  if (!secretHeader || secretHeader !== BRIDGE_SECRET) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ status: 'error', error: 'Unauthorized: Missing or invalid X-Hardware-Bridge-Secret header' }));
    return false;
  }
  return true;
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => {
      body += chunk;
      if (body.length > 1e5) {
        req.destroy();
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch (err) {
        reject(err);
      }
    });
  });
}

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // 1. Health check (open to localhost)
  if (pathname === '/health' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'ok',
      connectionState,
      port: currentPortPath,
      hasNativeSerial: Boolean(SerialPortLib),
    }));
  }

  // Auth gate
  if (!verifyAuth(req, res)) return;

  // 2. List available ports
  if (pathname === '/ports' && method === 'GET') {
    try {
      if (SerialPortLib && SerialPortLib.list) {
        const ports = await SerialPortLib.list();
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'success', ports }));
      }
    } catch {
      // Ignore error
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'success',
      ports: [
        { path: DEFAULT_SERIAL_PORT, manufacturer: 'Arduino LLC', friendlyName: `Arduino Uno (${DEFAULT_SERIAL_PORT})` }
      ]
    }));
  }

  // 3. Connect to serial port
  if (pathname === '/connect' && method === 'POST') {
    const body = await parseJsonBody(req).catch(() => ({}));
    const portPath = body.port || DEFAULT_SERIAL_PORT;
    const baudRate = body.baudRate || DEFAULT_BAUD_RATE;

    if (serialPortInstance && serialPortInstance.isOpen) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ status: 'success', message: 'Already connected', port: currentPortPath }));
    }

    if (SerialPortLib) {
      try {
        serialPortInstance = new SerialPortLib({
          path: portPath,
          baudRate,
          autoOpen: false,
        });

        serialPortInstance.open(err => {
          if (err) {
            connectionState = 'error';
            lastError = err.message;
            res.writeHead(500, { 'Content-Type': 'application/json' });
            return res.end(JSON.stringify({ status: 'error', message: err.message }));
          }

          connectionState = 'connected';
          currentPortPath = portPath;

          const parser = serialPortInstance.pipe(new ReadlineParser({ delimiter: '\r\n' }));
          parser.on('data', line => {
            const trimmed = line.trim();
            if (trimmed.startsWith('BIN1:')) {
              lastTelemetry = trimmed;
            } else if (trimmed.startsWith('ACK:') || trimmed.startsWith('ERR:')) {
              lastAck = trimmed;
            }
          });

          res.writeHead(200, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ status: 'success', message: 'Connected to physical serial port', port: portPath }));
        });
        return;
      } catch (err) {
        connectionState = 'error';
        lastError = err.message;
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'error', message: err.message }));
      }
    }

    // Fallback simulated serial driver
    connectionState = 'connected';
    currentPortPath = portPath;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'success', message: 'Connected to simulated serial driver', port: portPath }));
  }

  // 4. Disconnect
  if (pathname === '/disconnect' && method === 'POST') {
    if (serialPortInstance && serialPortInstance.isOpen) {
      serialPortInstance.close();
      serialPortInstance = null;
    }
    connectionState = 'disconnected';
    currentPortPath = null;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'success', message: 'Disconnected' }));
  }

  // 5. Send Command
  if (pathname === '/command' && method === 'POST') {
    const body = await parseJsonBody(req).catch(() => ({}));
    const command = body.command;

    if (!command || !ALLOWED_COMMANDS.includes(command)) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({
        status: 'error',
        message: `Command rejected: "${command}" is not in the allowed hardware command allowlist`,
      }));
    }

    if (serialPortInstance && serialPortInstance.isOpen) {
      lastAck = null;
      serialPortInstance.write(`${command}\n`, err => {
        if (err) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ status: 'error', message: err.message }));
        }
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'success', response: `ACK:${command}`, port: currentPortPath }));
      });
      return;
    }

    // Simulated ACK
    lastAck = `ACK:${command}`;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ status: 'success', response: `ACK:${command}`, mode: 'simulated' }));
  }

  // 6. Latest Telemetry
  if (pathname === '/telemetry' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'success',
      rawMessage: lastTelemetry,
      timestamp: new Date().toISOString(),
    }));
  }

  // 7. Status
  if (pathname === '/status' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'success',
      connectionState,
      port: currentPortPath,
      lastTelemetry,
      lastAck,
      lastError,
    }));
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ status: 'error', message: 'Not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[HARDWARE-BRIDGE] Secure Serial Bridge running on http://127.0.0.1:${PORT}`);
});
