const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');
const os = require('os');
const GameServer = require('./gameServer');

const CLIENT_DIR = path.join(__dirname, '..', 'client');

const MIME = {
  '.html': 'text/html',
  '.css':  'text/css',
  '.js':   'application/javascript',
  '.json': 'application/json',
  '.png':  'image/png',
  '.ico':  'image/x-icon',
  '.webp': 'image/webp',
};

function getLocalIPs() {
  const interfaces = os.networkInterfaces();
  const ips = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push(iface.address);
      }
    }
  }
  return ips;
}

function startServer(port) {
  const httpServer = http.createServer((req, res) => {
    let urlPath = req.url.split('?')[0];
    if (urlPath === '/') urlPath = '/index.html';

    const filePath = path.join(CLIENT_DIR, urlPath);
    const ext = path.extname(filePath);

    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      res.end(data);
    });
  });

  httpServer.on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`Port ${port} is busy, trying ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error('Server error:', err);
    }
  });

  const wss = new WebSocketServer({ server: httpServer });
  const gameServer = new GameServer();

  wss.on('connection', (ws) => {
    gameServer.handleConnection(ws);
  });

  httpServer.listen(port, '0.0.0.0', () => {
    const ips = getLocalIPs();
    console.log('\n💣 BOMBERMAN SERVER STARTED!');
    console.log('================================');
    console.log(`📡 Local:   http://localhost:${port}`);
    ips.forEach(ip => {
      console.log(`🌐 Network: http://${ip}:${port}  ← Share this with friends!`);
    });
    console.log('================================\n');
  });
}

startServer(3000);
