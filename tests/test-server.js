const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { test } = require('node:test');
const WebSocket = require('ws');

test('isolated OBS server and match recovery', { timeout: 10000 }, async t => {
    const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'scorepulse-test-'));
    fs.mkdirSync(path.join(dir, 'server'));
    const file = path.join(dir, 'server', 'server.js');
    fs.copyFileSync('server/server.js', file);
    fs.copyFileSync('control.html', path.join(dir, 'control.html'));
    fs.copyFileSync('scoreboard.html', path.join(dir, 'scoreboard.html'));
    let child;
    t.after(() => {
        child?.kill();
        fs.rmSync(dir, { recursive: true, force: true });
    });
    async function start() {
        child = spawn(process.execPath, [file], {
            env: { ...process.env, PORT: '0', NODE_PATH: path.resolve('node_modules') },
            stdio: ['ignore', 'pipe', 'inherit']
        });
        let origin;
        const links = [];
        for await (const line of require('node:readline').createInterface({ input: child.stdout })) {
            if (line.startsWith('Control Room:')) origin = new URL(line.slice(13).trim()).origin;
            if (line.startsWith('LAN Control:') || line.startsWith('LAN Overlay:')) links.push(new URL(line.split(' ')[2]));
            if (line.startsWith('No password.') || line.startsWith('Local access only.')) return {origin, links};
        }
        throw new Error('Server exited before listening');
    }
    const {origin:base, links} = await start();
    const lan = [...new Set(links.map(url=>url.origin))];
    assert.equal(links.length,lan.length*2);
    for (const origin of lan) {
        for (const page of ['/control.html','/scoreboard.html']) {
            assert.ok(links.some(url=>url.href===origin+page));
            const response = await fetch(origin+page);
            assert.equal(response.status,200);
            assert.equal(response.headers.has('www-authenticate'),false);
        }
        assert.equal((await fetch(origin+'/health',{headers:{origin:'https://example.com'}})).status,403);
    }
    const get = (url, opts) => fetch(base + url, opts);
    for (const url of ['/server/server_state.json', '/.git/config', '/List%20of%20player/cse.docx', '/package.json']) {
        assert.equal((await get(url)).status, 404);
    }
    assert.equal((await get('/scoreboard.html?scene=scorebug')).status, 200);
    assert.equal((await get('/health')).status, 200);
    assert.equal((await get('/api/state', {headers:{origin:'https://example.com'}})).status, 403);
    assert.equal((await get('/api/state', {method:'POST', body:'null'})).status, 400);
    const wsUrl = base.replace('http:', 'ws:') + '/ws';
    const denied = new WebSocket(wsUrl, {origin:'https://example.com'});
    await once(denied, 'error');
    const viewer = new WebSocket(wsUrl, {origin:base});
    await once(viewer, 'open');
    const controller = lan[0] || base;
    const control = new WebSocket(controller.replace('http:', 'ws:') + '/ws', {origin:controller});
    await once(control, 'open');
    const next = once(viewer, 'message');
    const payload = {homeScore:2, awayScore:1};
    control.send(JSON.stringify({type:'STATE_UPDATE', payload}));
    const [msg] = await next;
    assert.deepEqual(JSON.parse(msg).payload, payload);
    viewer.close();
    control.close();
    child.kill();
    await once(child, 'exit');
    assert.deepEqual(await (await fetch((await start()).origin + '/api/state')).json(), payload);
});
