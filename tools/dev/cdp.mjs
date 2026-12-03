#!/usr/bin/env node
/**
 * Steam Live Messenger — developer helper for Steam's CEF DevTools endpoint.
 *
 * Only works while Steam runs in developer mode (`steam.exe -dev`), which
 * serves the Chrome DevTools Protocol on 127.0.0.1:8080. Nothing here is
 * shipped with the theme; it exists so contributors can inspect the live
 * Friends/Chat DOM and capture real screenshots.
 *
 * Usage:
 *   node tools/dev/cdp.mjs list
 *   node tools/dev/cdp.mjs eval  <titleRegex> "<js expression>"
 *   node tools/dev/cdp.mjs evalfile <titleRegex> <file.js>
 *   node tools/dev/cdp.mjs shot  <titleRegex> <out.png>
 *
 * <titleRegex> is matched (case-insensitive) against the window title, or
 * use "@friends" / "@chat" to pick windows by their Millennium breadcrumb
 * class (language independent).
 */
import { readFileSync, writeFileSync } from 'node:fs';

const HOST = process.env.STEAM_CDP ?? 'http://127.0.0.1:8080';

async function targets() {
	const res = await fetch(`${HOST}/json/list`);
	return (await res.json()).filter((t) => t.type === 'page');
}

function connect(wsUrl) {
	return new Promise((resolve, reject) => {
		const ws = new WebSocket(wsUrl);
		let id = 0;
		const pending = new Map();
		ws.onmessage = (ev) => {
			const msg = JSON.parse(ev.data);
			if (msg.id && pending.has(msg.id)) {
				const { res, rej } = pending.get(msg.id);
				pending.delete(msg.id);
				msg.error ? rej(new Error(JSON.stringify(msg.error))) : res(msg.result);
			}
		};
		ws.onerror = (e) => reject(e);
		ws.onopen = () =>
			resolve({
				send(method, params = {}) {
					return new Promise((res, rej) => {
						const mid = ++id;
						pending.set(mid, { res, rej });
						ws.send(JSON.stringify({ id: mid, method, params }));
					});
				},
				close() {
					ws.close();
				},
			});
	});
}

const withTimeout = (p, ms, what) =>
	Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error(`timeout: ${what}`)), ms))]);

async function evaluate(client, expression, ms = Number(process.env.CDP_TIMEOUT ?? 30000)) {
	const r = await withTimeout(
		client.send('Runtime.evaluate', {
			expression,
			awaitPromise: true,
			returnByValue: true,
		}),
		ms,
		'Runtime.evaluate',
	);
	if (r.exceptionDetails) {
		throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
	}
	return r.result.value;
}

async function pick(selector) {
	const list = await targets();
	if (selector.startsWith('@')) {
		const want = { '@friends': 'MillenniumWindow_FriendsList', '@chat': 'MillenniumWindow_FriendChatWindow' }[selector];
		const found = [];
		for (const t of list) {
			if (!t.url.startsWith('about:blank')) continue;
			const c = await connect(t.webSocketDebuggerUrl);
			try {
				const has = await evaluate(c, `document.documentElement.classList.contains(${JSON.stringify(want)}) || document.body?.className?.includes?.('friendsui-container') && ${JSON.stringify(selector)} === '@any'`);
				if (has) found.push(t);
			} finally {
				c.close();
			}
		}
		if (!found.length) throw new Error(`no window with breadcrumb ${want}`);
		return found;
	}
	const re = new RegExp(selector, 'i');
	const found = list.filter((t) => re.test(t.title));
	if (!found.length) throw new Error(`no target matches /${selector}/`);
	return found;
}

const [cmd, sel, arg] = process.argv.slice(2);

try {
	if (cmd === 'list') {
		for (const t of await targets()) console.log(`${t.title}\t${t.url.slice(0, 80)}`);
	} else if (cmd === 'eval' || cmd === 'evalfile') {
		const code = cmd === 'evalfile' ? readFileSync(arg, 'utf8') : arg;
		for (const t of await pick(sel)) {
			let c;
			try {
				c = await withTimeout(connect(t.webSocketDebuggerUrl), 5000, 'connect');
				const v = await evaluate(c, code);
				console.log(typeof v === 'string' ? v : JSON.stringify(v, null, 2));
			} catch (e) {
				console.error(`[${t.title}] ${e.message}`);
			} finally {
				c?.close();
			}
		}
	} else if (cmd === 'reload') {
		// reload <sel> — re-fetch the theme's CSS (and optionally JS) without
		// restarting Steam's UI. Disables the HTTP cache for the duration.
		for (const t of await pick(sel ?? '.')) {
			if (!t.url.startsWith('about:blank')) continue;
			const c = await connect(t.webSocketDebuggerUrl);
			try {
				await c.send('Network.enable');
				await c.send('Network.setCacheDisabled', { cacheDisabled: true });
				const n = await evaluate(
					c,
					`(() => {
						const links = [...document.querySelectorAll('link[rel=stylesheet]')].filter(l => l.href.includes('/themes/steam-live-messenger/'));
						for (const l of links) {
							const u = new URL(l.href); u.searchParams.set('t', Date.now());
							const n = l.cloneNode(); n.href = u.href; n.onload = () => l.remove(); l.after(n);
						}
						return links.length;
					})()`,
				);
				await new Promise((r) => setTimeout(r, 1200));
				if (n) console.log(`reloaded ${n} stylesheet(s) in "${t.title}"`);
			} finally {
				c.close();
			}
		}
	} else if (cmd === 'console') {
		// console <sel> — print buffered console errors/warnings and SLM logs
		for (const t of await pick(sel)) {
			const c = await connect(t.webSocketDebuggerUrl);
			const lines = [];
			const ws = c;
			const origSend = ws.send;
			// Collect events by wrapping the socket's message handler.
			await new Promise((resolve) => {
				const sock = new WebSocket(t.webSocketDebuggerUrl);
				sock.onopen = () => {
					sock.send(JSON.stringify({ id: 1, method: 'Runtime.enable' }));
					setTimeout(() => (sock.close(), resolve()), 1500);
				};
				sock.onmessage = (ev) => {
					const m = JSON.parse(ev.data);
					if (m.method === 'Runtime.consoleAPICalled') {
						const text = m.params.args.map((a) => a.value ?? a.description ?? '').join(' ');
						if (m.params.type === 'error' || m.params.type === 'warning' || text.includes('[SLM]')) lines.push(`${m.params.type}: ${text.slice(0, 300)}`);
					} else if (m.method === 'Runtime.exceptionThrown') {
						const d = m.params.exceptionDetails;
						lines.push(`exception: ${(d.exception?.description ?? d.text).slice(0, 300)} @ ${d.url ?? ''}`);
					}
				};
			});
			void origSend;
			c.close();
			console.log(`--- ${t.title} (${lines.length})\n${lines.join('\n')}`);
		}
	} else if (cmd === 'perf') {
		// perf <sel> <seconds> — script/layout time spent while idle
		const [t] = await pick(sel);
		const c = await connect(t.webSocketDebuggerUrl);
		try {
			await c.send('Performance.enable');
			const read = async () => Object.fromEntries((await c.send('Performance.getMetrics')).metrics.map((m) => [m.name, m.value]));
			const a = await read();
			const secs = Number(arg ?? 20);
			await new Promise((r) => setTimeout(r, secs * 1000));
			const b = await read();
			const d = (k) => ((b[k] - a[k]) * 1000).toFixed(1);
			console.log(`"${t.title}" over ${secs}s idle: script ${d('ScriptDuration')} ms, layout ${d('LayoutDuration')} ms, style ${d('RecalcStyleDuration')} ms, task ${d('TaskDuration')} ms, nodes ${b.Nodes}, listeners ${b.JSEventListeners}, heap ${(b.JSHeapUsedSize / 1048576).toFixed(1)} MiB`);
		} finally {
			c.close();
		}
	} else if (cmd === 'click') {
		// click <sel> <x> <y> — a trusted mouse click (like a real user) at
		// CSS-pixel coordinates inside the window. Does not move the OS cursor.
		const [t] = await pick(sel);
		const c = await connect(t.webSocketDebuggerUrl);
		try {
			const [x, y] = [Number(arg), Number(process.argv[5])];
			// FOCUS=1: pretend the window is focused (menus close on blur).
			if (process.env.FOCUS) await c.send('Emulation.setFocusEmulationEnabled', { enabled: true });
			for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
				await withTimeout(c.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: 1 }), 5000, type);
			}
			console.log(`clicked ${x},${y} in "${t.title}"`);
			if (process.env.FOCUS) await new Promise((r) => setTimeout(r, Number(process.env.FOCUS_MS ?? 2500)));
		} finally {
			c.close();
		}
	} else if (cmd === 'raw') {
		// raw <sel> <Method> '<json params>' — send one CDP command, print result
		const [t] = await pick(sel);
		const c = await connect(t.webSocketDebuggerUrl);
		try {
			const params = process.argv[5] ? JSON.parse(process.argv[5]) : {};
			console.log(JSON.stringify(await c.send(arg, params)));
		} finally {
			c.close();
		}
	} else if (cmd === 'shotx') {
		// shotx <sel> <out.png> '<json {scale,width,height,lang}>' — emulate
		// DPI/size/language for one screenshot, then restore everything.
		const [t] = await pick(sel);
		const opts = process.argv[5] ? JSON.parse(process.argv[5]) : {};
		const c = await connect(t.webSocketDebuggerUrl);
		try {
			const size = await evaluate(c, '({w: innerWidth, h: innerHeight, lang: document.documentElement.lang})');
			await c.send('Emulation.setDeviceMetricsOverride', {
				width: opts.width ?? size.w,
				height: opts.height ?? size.h,
				deviceScaleFactor: opts.scale ?? 1,
				mobile: false,
			});
			if (opts.lang) await evaluate(c, `document.documentElement.lang = ${JSON.stringify(opts.lang)}`);
			await new Promise((r) => setTimeout(r, 700));
			if (opts.eval) console.log(JSON.stringify(await evaluate(c, opts.eval), null, 1));
			const { data } = await withTimeout(c.send('Page.captureScreenshot', { format: 'png' }), 15000, 'captureScreenshot');
			writeFileSync(arg, Buffer.from(data, 'base64'));
			if (opts.lang) await evaluate(c, `document.documentElement.lang = ${JSON.stringify(size.lang)}`);
			await withTimeout(c.send('Emulation.clearDeviceMetricsOverride'), 5000, 'clear emulation').catch(() => {});
			console.log(`saved ${arg} from "${t.title}" with ${JSON.stringify(opts)}`);
		} finally {
			c.close();
			setTimeout(() => process.exit(0), 50);
		}
	} else if (cmd === 'shot') {
		const [t] = await pick(sel);
		const c = await connect(t.webSocketDebuggerUrl);
		try {
			const { data } = await withTimeout(c.send('Page.captureScreenshot', { format: 'png' }), 15000, 'captureScreenshot');
			writeFileSync(arg, Buffer.from(data, 'base64'));
			console.log(`saved ${arg} from "${t.title}"`);
		} finally {
			c.close();
		}
	} else {
		console.log('usage: cdp.mjs list | eval <sel> <js> | evalfile <sel> <file> | shot <sel> <out.png>');
		process.exit(2);
	}
} catch (e) {
	console.error(String(e?.message ?? e));
	process.exit(1);
}

// Sockets to Steam can linger after close(); never keep the CLI alive.
setTimeout(() => process.exit(process.exitCode ?? 0), 20);
