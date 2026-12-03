#!/usr/bin/env node
/**
 * Record a real Steam window with the DevTools screencast while running a
 * scripted demo. Writes JPEG frames + frames.txt (ffmpeg concat list).
 *
 *   node tools/dev/record.mjs <titleRegex> <outDir> <demo.json>
 *
 * demo.json: { "width": 380, "height": 330, "setup": ["<js>", ...],
 *              "steps": [{ "wait": 1500 }, { "eval": "<js>" }, ...] }
 * Only works while Steam runs with -dev. Nothing here ships with the theme.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [sel, outDir, demoFile] = process.argv.slice(2);
const demo = JSON.parse(readFileSync(demoFile, 'utf8'));
mkdirSync(outDir, { recursive: true });

const list = (await (await fetch('http://127.0.0.1:8080/json/list')).json()).filter((t) => t.type === 'page' && new RegExp(sel, 'i').test(t.title));
if (!list.length) throw new Error(`no window matches ${sel}`);
const ws = new WebSocket(list[0].webSocketDebuggerUrl);
let id = 0;
const pending = new Map();
const frames = [];
ws.onmessage = async (ev) => {
	const m = JSON.parse(ev.data);
	if (m.id && pending.has(m.id)) {
		pending.get(m.id)(m);
		pending.delete(m.id);
	} else if (m.method === 'Page.screencastFrame') {
		const n = frames.length;
		const file = `f${String(n).padStart(5, '0')}.jpg`;
		writeFileSync(join(outDir, file), Buffer.from(m.params.data, 'base64'));
		frames.push({ file, t: m.params.metadata.timestamp });
		send('Page.screencastFrameAck', { sessionId: m.params.sessionId });
	}
};
const send = (method, params = {}) =>
	new Promise((res) => {
		const mid = ++id;
		pending.set(mid, res);
		ws.send(JSON.stringify({ id: mid, method, params }));
	});
const evaluate = async (expression) => {
	const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
	if (r.result?.exceptionDetails) console.error('eval error:', r.result.exceptionDetails.text);
	return r.result?.result?.value;
};
await new Promise((r) => (ws.onopen = r));

await send('Emulation.setDeviceMetricsOverride', { width: demo.width, height: demo.height, deviceScaleFactor: demo.scale ?? 1, mobile: false });
await send('Emulation.setFocusEmulationEnabled', { enabled: true });
for (const js of demo.setup ?? []) await evaluate(js);
await new Promise((r) => setTimeout(r, 600));
await send('Page.startScreencast', { format: 'jpeg', quality: 92, everyNthFrame: 1 });

for (const step of demo.steps) {
	if (step.wait) await new Promise((r) => setTimeout(r, step.wait));
	if (step.eval) console.log('step:', await evaluate(step.eval));
}

await send('Page.stopScreencast');
await send('Emulation.clearDeviceMetricsOverride');
await send('Emulation.setFocusEmulationEnabled', { enabled: false });

// ffmpeg concat list with real frame durations.
const lines = [];
for (let i = 0; i < frames.length; i++) {
	const dur = i + 1 < frames.length ? frames[i + 1].t - frames[i].t : 1.0;
	lines.push(`file '${frames[i].file}'`, `duration ${Math.max(0.02, dur).toFixed(3)}`);
}
if (frames.length) lines.push(`file '${frames[frames.length - 1].file}'`);
writeFileSync(join(outDir, 'frames.txt'), lines.join('\n') + '\n');
console.log(`recorded ${frames.length} frames over ${frames.length ? (frames.at(-1).t - frames[0].t).toFixed(1) : 0}s`);
ws.close();
setTimeout(() => process.exit(0), 50);
