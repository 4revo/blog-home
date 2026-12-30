'use strict';

const http = require('node:http');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');

const PORT = Number(process.env.PORT) || 8000;
const ROOT = __dirname;
const PUBLIC_DIR = path.join(ROOT, 'public');
const SEED_FILE = path.join(ROOT, 'data', 'visits-seed.json');
const STORE_DIR = path.join(process.env.TMPDIR || '/tmp', 'zidian-visits');
const STORE_FILE = path.join(STORE_DIR, 'visits.json');

const dayFormat = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
});

const MIME = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'text/javascript; charset=utf-8',
    '.mjs': 'text/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.webmanifest': 'application/manifest+json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.gif': 'image/gif',
    '.webp': 'image/webp',
    '.avif': 'image/avif',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
    '.ttf': 'font/ttf',
    '.otf': 'font/otf',
    '.eot': 'application/vnd.ms-fontobject',
    '.mp3': 'audio/mpeg',
    '.txt': 'text/plain; charset=utf-8',
    '.xml': 'application/xml; charset=utf-8',
    '.map': 'application/json; charset=utf-8'
};

function todayKey() {
    return dayFormat.format(new Date());
}

const state = { total: 0, days: {} };
let saveTimer = null;

function readJson(file) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return null;
    }
}

function mergeState(target, source) {
    if (!source || typeof source !== 'object') return;
    if (Number.isFinite(source.total) && source.total > target.total) {
        target.total = Math.round(source.total);
    }
    const days = source.days && typeof source.days === 'object' ? source.days : {};
    for (const day of Object.keys(days)) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) continue;
        const count = Math.round(Number(days[day]));
        if (!Number.isFinite(count) || count <= 0) continue;
        target.days[day] = Math.max(target.days[day] || 0, count);
    }
    const sum = Object.keys(target.days).reduce((acc, day) => acc + target.days[day], 0);
    if (sum > target.total) target.total = sum;
}

mergeState(state, readJson(SEED_FILE));
mergeState(state, readJson(STORE_FILE));

async function persist() {
    const payload = JSON.stringify({ total: state.total, days: state.days });
    try {
        await fsp.mkdir(STORE_DIR, { recursive: true });
        const tmp = STORE_FILE + '.tmp';
        await fsp.writeFile(tmp, payload);
        await fsp.rename(tmp, STORE_FILE);
    } catch (err) {
        console.error('[visits] persist failed:', err.message);
    }
}

function schedulePersist() {
    if (saveTimer) return;
    saveTimer = setTimeout(() => {
        saveTimer = null;
        persist();
    }, 1000);
}

function sendJson(res, status, body) {
    const data = JSON.stringify(body);
    res.writeHead(status, {
        'Content-Type': MIME['.json'],
        'Content-Length': Buffer.byteLength(data),
        'Cache-Control': 'no-store'
    });
    res.end(data);
}

function handleApi(req, res) {
    const url = new URL(req.url, 'http://localhost');

    if (req.method === 'OPTIONS') {
        res.writeHead(204, { 'Allow': 'GET, POST, OPTIONS' });
        res.end();
        return;
    }

    if (url.pathname === '/api/visit') {
        if (req.method !== 'POST') {
            sendJson(res, 405, { error: 'method_not_allowed' });
            return;
        }
        const day = todayKey();
        state.days[day] = (state.days[day] || 0) + 1;
        state.total += 1;
        schedulePersist();
        sendJson(res, 200, { date: day, today: state.days[day], total: state.total });
        return;
    }

    if (url.pathname === '/api/visits') {
        if (req.method !== 'GET') {
            sendJson(res, 405, { error: 'method_not_allowed' });
            return;
        }
        const day = todayKey();
        sendJson(res, 200, {
            total: state.total,
            today: state.days[day] || 0,
            days: state.days
        });
        return;
    }

    sendJson(res, 404, { error: 'not_found' });
}

function resolveStatic(urlPath) {
    let decoded;
    try {
        decoded = decodeURIComponent(urlPath);
    } catch {
        return null;
    }
    if (decoded.indexOf('\0') !== -1) return null;
    const relative = path.normalize(decoded).replace(/^([/\\]|\.\.([/\\]|$))+/, '');
    const full = path.join(PUBLIC_DIR, relative);
    if (full !== PUBLIC_DIR && !full.startsWith(PUBLIC_DIR + path.sep)) return null;
    return full;
}

function serveFile(req, res, file, status) {
    fs.stat(file, (err, stat) => {
        if (err || !stat.isFile()) {
            res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
            res.end('404 Not Found');
            return;
        }
        const ext = path.extname(file).toLowerCase();
        const base = path.basename(file);
        const noCache = ext === '.html' || base === 'sw.js' || base === 'setting.json';
        res.writeHead(status, {
            'Content-Type': MIME[ext] || 'application/octet-stream',
            'Content-Length': stat.size,
            'Cache-Control': noCache ? 'no-cache' : 'public, max-age=3600'
        });
        if (req.method === 'HEAD') {
            res.end();
            return;
        }
        fs.createReadStream(file).pipe(res);
    });
}

function handleStatic(req, res) {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('405 Method Not Allowed');
        return;
    }
    const urlPath = req.url.split('?')[0].split('#')[0];
    const target = resolveStatic(urlPath);
    if (!target) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('400 Bad Request');
        return;
    }
    const file = urlPath.endsWith('/') ? path.join(target, 'index.html') : target;
    serveFile(req, res, file, 200);
}

const server = http.createServer((req, res) => {
    const pathname = req.url.split('?')[0];
    if (pathname === '/api' || pathname.startsWith('/api/')) {
        handleApi(req, res);
        return;
    }
    handleStatic(req, res);
});

server.listen(PORT, '0.0.0.0', () => {
    console.log('[visits] listening on 0.0.0.0:' + PORT + ', total=' + state.total);
});

function shutdown(signal) {
    console.log('[visits] shutting down on ' + signal);
    if (saveTimer) {
        clearTimeout(saveTimer);
        saveTimer = null;
    }
    persist().finally(() => process.exit(0));
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
