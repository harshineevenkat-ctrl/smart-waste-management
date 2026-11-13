/**
 * SMART WASTE MANAGEMENT SYSTEM - LOCAL CNN MODEL SERVICE (MOCK SERVER)
 * Runs on http://127.0.0.1:8000 and implements the Phase 3 ML Model API Contract
 */

import http from 'http';
import url from 'url';

const PORT = parseInt(process.env.MODEL_PORT || '8000', 10);
const MODEL_VERSION = 'mobilenet_v2_waste_v1.0';

const server = http.createServer(async (req, res) => {
  const parsedUrl = url.parse(req.url, true);
  const pathname = parsedUrl.pathname;
  const method = req.method;

  // Health check
  if (pathname === '/health' && method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      status: 'ready',
      model_version: MODEL_VERSION,
      input_shape: [224, 224, 3],
      supported_classes: ['ORGANIC', 'RECYCLABLE', 'UNKNOWN'],
    }));
  }

  // Model Inference Contract
  // POST /predict (multipart/form-data with field: image)
  if (pathname === '/predict' && method === 'POST') {
    const startTime = Date.now();
    const contentType = req.headers['content-type'] || '';

    // Validate MIME type server-side
    const isMultipart = contentType.includes('multipart/form-data');
    const isAllowedImage =
      contentType.includes('image/jpeg') ||
      contentType.includes('image/png') ||
      contentType.includes('image/webp');

    if (!isMultipart && !isAllowedImage) {
      res.writeHead(415, { 'Content-Type': 'application/json' });
      return res.end(
        JSON.stringify({
          error: 'Unsupported Media Type: Expected image/jpeg, image/png, image/webp or multipart/form-data',
        })
      );
    }

    let bodySize = 0;
    let isTerminated = false;

    req.on('data', chunk => {
      bodySize += chunk.length;
      if (bodySize > 5 * 1024 * 1024 && !isTerminated) {
        isTerminated = true;
        req.destroy();
        res.writeHead(413, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Payload exceeds 5MB limit' }));
      }
    });

    req.on('end', () => {
      if (isTerminated) return;
      // Simulate inference time
      const processingTime = Date.now() - startTime + Math.floor(Math.random() * 60) + 90;

      // Check scenario override header/query param for test bench predictability
      const scenario = req.headers['x-mock-scenario'] || parsedUrl.query.scenario;

      let predictedClass = 'ORGANIC';
      let confidence = 0.94;

      if (scenario === 'high_confidence_organic') {
        predictedClass = 'ORGANIC';
        confidence = 0.96;
      } else if (scenario === 'high_confidence_recyclable') {
        predictedClass = 'RECYCLABLE';
        confidence = 0.93;
      } else if (scenario === 'low_confidence') {
        predictedClass = 'ORGANIC';
        confidence = 0.54; // Below 0.70 safety threshold
      } else if (scenario === 'unknown') {
        predictedClass = 'UNKNOWN';
        confidence = 0.38;
      } else {
        // Balanced random classification
        const roll = Math.random();
        if (roll < 0.45) {
          predictedClass = 'ORGANIC';
          confidence = +(0.80 + Math.random() * 0.16).toFixed(2);
        } else if (roll < 0.85) {
          predictedClass = 'RECYCLABLE';
          confidence = +(0.78 + Math.random() * 0.18).toFixed(2);
        } else {
          predictedClass = 'UNKNOWN';
          confidence = +(0.35 + Math.random() * 0.25).toFixed(2);
        }
      }

      const responsePayload = {
        predicted_class: predictedClass,
        confidence,
        model_version: MODEL_VERSION,
        processing_time_ms: processingTime,
      };

      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(responsePayload));
    });

    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Endpoint not found' }));
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[MODEL-SERVICE] Waste Classification ML Mock Server running on http://127.0.0.1:${PORT}`);
});
