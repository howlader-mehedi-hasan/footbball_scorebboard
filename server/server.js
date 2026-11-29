/**
 * Lightweight Real-Time Broadcasting Server (Connected Mode)
 * Ponytail principles: Built with standard Node.js HTTP and lightweight WebSocket.
 * Zero bloat, multi-device sync, LAN discovery, REST API, state persistence.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');

let WebSocket;
try {
    WebSocket = require('ws');
} catch (e) {
    console.warn('ws module not found. Run `npm install` for WebSocket support.');
}

const PORT = process.env.PORT || 8080;
const PUBLIC_DIR = path.resolve(__dirname, '..');
const STATE_FILE = path.join(__dirname, 'server_state.json');

// MIME types for static files
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon'
};

// In-Memory Cached State
let serverState = null;
let tournamentDB = null;

function loadPersistedServerData() {
    try {
        if (fs.existsSync(STATE_FILE)) {
            const raw = fs.readFileSync(STATE_FILE, 'utf-8');
            const parsed = JSON.parse(raw);
            serverState = parsed.serverState || null;
            tournamentDB = parsed.tournamentDB || null;
            console.log('[Server] Loaded persisted state from disk.');
        }
    } catch (e) {
        console.warn('[Server] Failed to read persisted state:', e.message);
    }
}

function persistServerData() {
    try {
        fs.writeFileSync(STATE_FILE, JSON.stringify({ serverState, tournamentDB }, null, 2));
    } catch (e) {
        console.error('[Server] Failed to persist state to disk:', e.message);
    }
}

loadPersistedServerData();

// HTTP Request Handler
const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url, `http://${req.headers.host}`);
    const pathname = urlObj.pathname;

    // CORS Headers for API
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    // --- REST API Endpoints ---
    if (pathname === '/api/state') {
        if (req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(serverState || {}));
            return;
        } else if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
                try {
                    const parsed = JSON.parse(body);
                    serverState = parsed;
                    persistServerData();
                    broadcastWebSocket({ type: 'SYNC_STATE', payload: serverState });
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true }));
                } catch (err) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
    }

    if (pathname === '/api/tournaments') {
        if (req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify(tournamentDB || {}));
            return;
        } else if (req.method === 'POST') {
            let body = '';
            req.on('data', chunk => { body += chunk; });
            req.on('end', () => {
                try {
                    tournamentDB = JSON.parse(body);
                    persistServerData();
                    res.writeHead(200, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ success: true }));
                } catch (err) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Invalid JSON' }));
                }
            });
            return;
        }
    }

    if (pathname === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
        return;
    }

    // --- Static File Serving ---
    let relativePath = pathname === '/' ? 'index.html' : pathname;
    const safePath = path.normalize(decodeURIComponent(relativePath)).replace(/^(\.\.[\/\\])+/, '');
    const filePath = path.join(PUBLIC_DIR, safePath);

    fs.stat(filePath, (err, stats) => {
        if (err || !stats.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }

        const ext = path.extname(filePath).toLowerCase();
        const contentType = MIME_TYPES[ext] || 'application/octet-stream';

        res.writeHead(200, {
            'Content-Type': contentType,
            'Cache-Control': 'no-cache'
        });
        fs.createReadStream(filePath).pipe(res);
    });
});

// WebSocket Server Hub
let wss = null;
if (WebSocket) {
    wss = new WebSocket.Server({ noServer: true });

    server.on('upgrade', (request, socket, head) => {
        const urlObj = new URL(request.url, `http://${request.headers.host}`);
        if (urlObj.pathname === '/ws') {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        } else {
            socket.destroy();
        }
    });

    wss.on('connection', (ws) => {
        // Send initial state to new connection
        if (serverState) {
            ws.send(JSON.stringify({ type: 'SYNC_STATE', payload: serverState }));
        }

        ws.on('message', (message) => {
            try {
                const data = JSON.parse(message);
                if (data.type === 'STATE_UPDATE' && data.payload) {
                    serverState = data.payload;
                    persistServerData();
                    // Broadcast to ALL OTHER connected clients
                    wss.clients.forEach(client => {
                        if (client !== ws && client.readyState === WebSocket.OPEN) {
                            client.send(JSON.stringify({ type: 'SYNC_STATE', payload: serverState }));
                        }
                    });
                } else if (data.type === 'GRAPHIC_TRIGGER' && data.payload) {
                    // Broadcast graphic popup
                    wss.clients.forEach(client => {
                        if (client.readyState === WebSocket.OPEN) {
                            client.send(JSON.stringify({ type: 'GRAPHIC_TRIGGER', payload: data.payload }));
                        }
                    });
                }
            } catch (err) {
                console.error('[WebSocket] Error processing message:', err.message);
            }
        });
    });
}

function broadcastWebSocket(data) {
    if (!wss) return;
    const msg = JSON.stringify(data);
    wss.clients.forEach(client => {
        if (client.readyState === WebSocket.OPEN) {
            client.send(msg);
        }
    });
}

// Find local network IP for mobile/tablet remote access
function getLocalNetworkIp() {
    const interfaces = os.networkInterfaces();
    for (const devName in interfaces) {
        const iface = interfaces[devName];
        for (let i = 0; i < iface.length; i++) {
            const alias = iface[i];
            if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal) {
                return alias.address;
            }
        }
    }
    return 'localhost';
}

server.listen(PORT, () => {
    const localIp = getLocalNetworkIp();
    console.log(`
╔═══════════════════════════════════════════════════════════════════════════════╗
║            ScorePulse Pro - Live Sports Broadcasting Platform Server          ║
╚═══════════════════════════════════════════════════════════════════════════════╝
  🚀 Local Access:         http://localhost:${PORT}
  📱 Mobile / LAN Access:   http://${localIp}:${PORT}
  📡 WebSocket Endpoint:   ws://${localIp}:${PORT}/ws
  
  Primary Portals:
  • Match Control Room:    http://localhost:${PORT}/control.html
  • OBS Scoreboard Overlay: http://localhost:${PORT}/scoreboard.html
  • Tournament Dashboard:  http://localhost:${PORT}/admin.html
═════════════════════════════════════════════════════════════════════════════════
`);
});

process.on('SIGINT', () => {
    persistServerData();
    process.exit(0);
});
