/**
 * Alegio.js Real-Time Edge & Database Sync Server
 * Powered by Node.js Native HTTP & Server-Sent Events (SSE)
 */

import http from 'http';
import fs from 'fs';
import path from 'path';

const PORT = 8085;
const PUBLIC_DIR = process.cwd();

// In-Memory Database Engine (Simulating Edge DB / SQLite)
let dbState = {
  nexus_tasks_state: [
    { id: '1', title: 'Rancang Arsitektur Engine Alegio.js', priority: 'High', status: 'done' },
    { id: '2', title: 'Implementasi LiveSignal & Local-First Sync', priority: 'Medium', status: 'done' },
    { id: '3', title: 'Uji Coba Real-Time SSE Multi-Client Broadcast', priority: 'High', status: 'progress' },
    { id: '4', title: 'Optimasi Resumability Compiler & Package npm', priority: 'Low', status: 'todo' }
  ],
  pos_products_state: [
    { id: 'p1', name: 'Espresso Single Origin', category: 'coffee', price: 25000, stock: 45, icon: '☕' },
    { id: 'p2', name: 'Caramel Macchiato Ice', category: 'coffee', price: 38000, stock: 30, icon: '🧋' },
    { id: 'p3', name: 'Matcha Oat Latte', category: 'coffee', price: 42000, stock: 18, icon: '🍵' },
    { id: 'p4', name: 'Croissant Butter Cream', category: 'food', price: 28000, stock: 12, icon: '🥐' },
    { id: 'p5', name: 'Smoked Beef Sandwich', category: 'food', price: 45000, stock: 8, icon: '🥪' },
    { id: 'p6', name: 'Alegio Tumbler Limited', category: 'merch', price: 150000, stock: 5, icon: '🥤' }
  ]
};

// Connected SSE Clients Pool
const sseClients = new Set();

const MIME_TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  // CORS Headers for Multi-Origin Sync
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // 1. Server-Sent Events (SSE) Real-Time Stream Endpoint
  if (url.pathname === '/api/stream') {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    });

    res.write(`data: ${JSON.stringify({ type: 'CONNECTED', message: 'Real-Time Sync Stream Established' })}\n\n`);
    sseClients.add(res);

    req.on('close', () => {
      sseClients.delete(res);
    });
    return;
  }

  // 2. Fetch LiveSignal State API
  if (url.pathname === '/api/state' && req.method === 'GET') {
    const key = url.searchParams.get('key') || 'nexus_tasks_state';
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ key, data: dbState[key] || [] }));
    return;
  }

  // 3. Mutate LiveSignal State API (Updates DB + Broadcasts SSE to all clients)
  if (url.pathname === '/api/state' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => { body += chunk.toString(); });
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const { key, data, clientId } = payload;
        
        dbState[key] = data;
        console.log(`[DB COMMIT] Updated key '${key}' (${data.length} items). Broadcasting to ${sseClients.size} SSE clients.`);

        // Broadcast to all connected clients
        const eventMessage = `data: ${JSON.stringify({ type: 'STATE_UPDATE', key, data, sender: clientId })}\n\n`;
        sseClients.forEach(client => client.write(eventMessage));

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, count: data.length }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // 4. Static Asset Server
  let reqPath = url.pathname;
  if (reqPath === '/docs') reqPath = '/docs.html';
  if (reqPath === '/nexus') reqPath = '/nexus.html';
  if (reqPath === '/pos') reqPath = '/pos.html';
  let filePath = path.join(PUBLIC_DIR, reqPath === '/' ? 'nexus.html' : reqPath);
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || 'text/plain';

  fs.readFile(filePath, (err, content) => {
    if (err) {
      if (err.code === 'ENOENT') {
        res.writeHead(404, { 'Content-Type': 'text/plain' });
        res.end('404 Not Found');
      } else {
        res.writeHead(500);
        res.end(`Server Error: ${err.code}`);
      }
    } else {
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(content, 'utf-8');
    }
  });
});

server.listen(PORT, () => {
  console.log(`\n⚡ Alegio Nexus Application running on http://localhost:${PORT}`);
  console.log(`🛒 Alegio POS Hub running on http://localhost:${PORT}/pos.html`);
  console.log(`📖 Docs Portal running on http://localhost:${PORT}/docs.html`);
  console.log(`📡 SSE Stream active at http://localhost:${PORT}/api/stream\n`);
});
