/**
 * Lightweight Real-Time Broadcasting Server (Connected Mode)
 * Ponytail principles: Built with standard Node.js HTTP and lightweight WebSocket.
 * Zero bloat, multi-device sync, LAN discovery, REST API, state persistence.
 */

const http = require('http');
const fs = require('fs');
const path = require('path');
const os = require('os');
const { BlockList } = require('node:net');

let WebSocket;
try {
    WebSocket = require('ws');
} catch (e) {
    console.warn('ws module not found. Run `npm install` for WebSocket support.');
}

const PORT = Number(process.env.PORT || 8080);
const MAX_BYTES = 32 * 1024 * 1024;
const privateIPv4 = new BlockList();
privateIPv4.addSubnet('10.0.0.0', 8);
privateIPv4.addSubnet('172.16.0.0', 12);
privateIPv4.addSubnet('192.168.0.0', 16);
const lans = new Map();
for (const nic of Object.values(os.networkInterfaces()).flat()) {
    if (nic.internal || nic.family !== 'IPv4' || !nic.cidr || !privateIPv4.check(nic.address)) continue;
    const subnet = new BlockList();
    subnet.addSubnet(nic.address, Number(nic.cidr.split('/')[1]));
    lans.set(nic.address, subnet);
}
const PUBLIC_DIR = path.resolve(__dirname, '..');
const STATE_FILE = path.join(__dirname, 'server_state.json');

// MIME types for static files
const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.woff2': 'font/woff2',
    '.avif': 'image/avif',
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
        throw new Error('Cannot load saved match. Restore the state file before starting.', { cause: e });
    }
}

function persistServerData(nextState, nextDB) {
    const tmp = STATE_FILE + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify({ serverState: nextState, tournamentDB: nextDB }), { mode: 0o600 });
    fs.renameSync(tmp, STATE_FILE);
    serverState = nextState;
    tournamentDB = nextDB;
}

loadPersistedServerData();

function allowed(req) {
    const port = req.socket.localPort;
    const host = req.headers.host;
    if (req.headers.origin && req.headers.origin !== 'http://' + host) return false;
    const {localAddress, remoteAddress} = req.socket;
    if (localAddress === '127.0.0.1') {
        return remoteAddress === '127.0.0.1' && (host === 'localhost:' + port || host === '127.0.0.1:' + port);
    }
    return host === localAddress + ':' + port && privateIPv4.check(remoteAddress) &&
        lans.get(localAddress)?.check(remoteAddress);
}

function validObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
}

const server = http.createServer(async (req, res) => {
    if (!allowed(req)) return res.writeHead(403).end();
    let pathname;
    try {
        pathname = decodeURIComponent(req.url.split('?')[0]);
    } catch {
        return res.writeHead(400).end();
    }
    if (pathname === '/api/state' || pathname === '/api/tournaments') {
        const match = pathname === '/api/state';
        if (req.method === 'GET') {
            res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
            return res.end(JSON.stringify((match ? serverState : tournamentDB) || {}));
        }
        if (req.method !== 'POST') return res.writeHead(405).end();
        let data;
        try {
            const chunks = [];
            let size = 0;
            for await (const chunk of req) {
                size += chunk.length;
                if (size > MAX_BYTES) return res.writeHead(413).end();
                chunks.push(chunk);
            }
            data = JSON.parse(Buffer.concat(chunks).toString());
            if (!validObject(data)) return res.writeHead(400).end();
        } catch {
            return res.writeHead(400).end();
        }
        try {
            persistServerData(match ? data : serverState, match ? tournamentDB : data);
        } catch (error) {
            console.error('Save failed:', error.message);
            return res.writeHead(500).end();
        }
        if (match) broadcastWebSocket({ type: 'SYNC_STATE', payload: serverState });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: true }));
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') return res.writeHead(405).end();
    if (pathname === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ status: 'ok', uptime: process.uptime() }));
    }
    const relativePath = pathname === '/' ? 'index.html' : pathname.slice(1);
    const publicFile = /^(?:(?:index|control|scoreboard)\.html|css\/[\w-]+\.css|fonts\/[\w-]+\.woff2|js\/(?:core|ui|modules)\/[\w-]+\.js|(?:Logo|Sponsors)\/[\w .-]+\.(?:png|jpg|avif|svg))$/;
    if (!publicFile.test(relativePath)) return res.writeHead(404).end();
    const filePath = path.join(PUBLIC_DIR, relativePath);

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
    wss = new WebSocket.Server({ noServer: true, maxPayload: MAX_BYTES });

    server.on('upgrade', (request, socket, head) => {
        if (!allowed(request)) return socket.destroy();
        if (request.url === '/ws') {
            wss.handleUpgrade(request, socket, head, (ws) => {
                wss.emit('connection', ws, request);
            });
        } else {
            socket.destroy();
        }
    });

    wss.on('connection', (ws) => {
        ws.on('error', err => console.warn('[WebSocket]', err.message));
        // Send initial state to new connection
        if (serverState) {
            ws.send(JSON.stringify({ type: 'SYNC_STATE', payload: serverState }));
        }

        ws.on('message', (message) => {
            try {
                const data = JSON.parse(message);
                if (data.type === 'STATE_UPDATE' && validObject(data.payload)) {
                    persistServerData(data.payload, tournamentDB);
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

server.on('error', error => {
    if (error.code === 'EADDRINUSE') {
        console.error(`Port ${PORT} is already in use. Stop the existing ScorePulse server or set PORT to use a different port.`);
        process.exitCode = 1;
        return;
    }
    throw error;
});

server.listen(PORT, lans.size ? '0.0.0.0' : '127.0.0.1', () => {
    const port = server.address().port;
    console.log(`Control Room: http://localhost:${port}/control.html`);
    console.log(`OBS Overlay: http://localhost:${port}/scoreboard.html`);
    for (const ip of lans.keys()) {
        console.log(`LAN Control: http://${ip}:${port}/control.html`);
        console.log(`LAN Overlay: http://${ip}:${port}/scoreboard.html`);
    }
    if (lans.size) console.log('No password. Devices on these subnets can control the match.');
    else console.log('Local access only. Connect to a private LAN and restart for mobile access.');
});
