#!/usr/bin/env node
/**
 * Static validation for Steam Live Messenger. Runs in CI and before every
 * release; needs only Node 20+ (no dependencies).
 *
 * Checks:
 *  - skin.json parses, has the fields Millennium and the theme database
 *    require, and every TargetCss / TargetJs it names exists
 *  - every CSS @import and url(...) resolves to a file in the repo
 *  - every relative JS import resolves; no remote imports anywhere
 *  - no remote CSS/JS (Millennium guideline: the theme must be local)
 *  - CSS rules that touch Steam markup are scoped to the friends UI
 *    (html.friendsui-container, or body.friendsui-container for the menu and
 *    dialog windows opened from it)
 *  - scripts/generated/sounds.js matches assets/sounds/*.wav byte for byte
 *  - the version in skin.json, CHANGELOG.md and scripts/main.js agrees
 */
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const errors = [];
const warn = [];
const fail = (m) => errors.push(m);
const rel = (p) => relative(ROOT, p).replaceAll('\\', '/');

function walk(dir, out = []) {
	for (const name of readdirSync(dir)) {
		if (['.git', 'node_modules', 'dist', 'screenshots'].includes(name)) continue;
		const p = join(dir, name);
		if (statSync(p).isDirectory()) walk(p, out);
		else out.push(p);
	}
	return out;
}

const files = walk(ROOT);

/** Split a selector list on commas that are not inside (), e.g. :is(a, b). */
function splitTopLevel(list) {
	const out = [];
	let depth = 0;
	let cur = '';
	for (const ch of list) {
		if (ch === '(') depth++;
		if (ch === ')') depth--;
		if (ch === ',' && depth === 0) {
			out.push(cur);
			cur = '';
		} else cur += ch;
	}
	out.push(cur);
	return out;
}

// ---- skin.json ---------------------------------------------------------
let skin;
try {
	skin = JSON.parse(readFileSync(join(ROOT, 'skin.json'), 'utf8'));
} catch (e) {
	fail(`skin.json does not parse: ${e.message}`);
}
if (skin) {
	for (const k of ['name', 'author', 'description', 'version', 'github', 'header_image', 'splash_image']) {
		if (!skin[k]) fail(`skin.json: missing "${k}"`);
	}
	if (skin.UseDefaultPatches && skin.Patches) fail('skin.json: do not combine UseDefaultPatches with Patches (Millennium docs)');
	const refs = [];
	for (const p of skin.Patches ?? []) {
		if (!p.MatchRegexString) fail('skin.json: patch without MatchRegexString');
		for (const k of ['TargetCss', 'TargetJs']) if (p[k]) refs.push([`Patches ${p.MatchRegexString} ${k}`, p[k]]);
	}
	for (const [name, cond] of Object.entries(skin.Conditions ?? {})) {
		if (!cond.values || !(cond.default in cond.values)) fail(`skin.json: condition "${name}" default "${cond.default}" is not one of its values`);
		for (const [val, patch] of Object.entries(cond.values ?? {})) {
			for (const k of ['TargetCss', 'TargetJs']) {
				if (!patch[k]) continue;
				if (!Array.isArray(patch[k].affects) || !patch[k].affects.length) fail(`skin.json: "${name}" → "${val}" ${k} has no affects`);
				for (const src of [patch[k].src].flat()) refs.push([`Conditions "${name}" → "${val}"`, src]);
			}
		}
	}
	for (const [where, src] of refs) if (!existsSync(join(ROOT, src))) fail(`skin.json: ${where} points to missing file ${src}`);
}

// ---- CSS ----------------------------------------------------------------
const cssFiles = files.filter((f) => f.endsWith('.css'));
for (const f of cssFiles) {
	const css = readFileSync(f, 'utf8');
	const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
	for (const m of noComments.matchAll(/@import\s+url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
		if (/^[a-z]+:/i.test(m[1])) fail(`${rel(f)}: remote @import ${m[1]}`);
		else if (!existsSync(resolve(dirname(f), m[1]))) fail(`${rel(f)}: @import of missing ${m[1]}`);
	}
	for (const m of noComments.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
		const u = m[1];
		if (u.startsWith('data:')) continue;
		if (/^https?:/i.test(u)) fail(`${rel(f)}: remote url(${u}) — themes must be fully local`);
		else if (!existsSync(resolve(dirname(f), u))) fail(`${rel(f)}: url() to missing ${u}`);
	}
	// Scoping: every rule that targets Steam markup must be inside the friends UI.
	if (!f.includes(`${'styles'}`) || f.endsWith('tokens.css') || f.endsWith('i18n.css')) continue;
	for (const m of noComments.matchAll(/(^|})\s*([^{}@]+)\{/g)) {
		const selectors = splitTopLevel(m[2]).map((s) => s.trim()).filter(Boolean);
		for (const s of selectors) {
			if (/^(from|to|\d+%)/.test(s)) continue; // keyframes
			// Friends/chat windows carry the class on <html>; the menu and dialog
			// windows Steam opens from them carry it on <body>.
			const ok =
				s.startsWith('html.friendsui-container') ||
				s.startsWith('body.friendsui-container') ||
				s.startsWith(':is(html, body).friendsui-container') ||
				s.startsWith('html.slm-') ||
				s.startsWith('.slm-') ||
				s.startsWith(':root') ||
				s.startsWith(':where(:root');
			if (!ok) fail(`${rel(f)}: unscoped selector "${s.slice(0, 80)}"`);
		}
	}
}

// ---- JavaScript -----------------------------------------------------------
const jsFiles = files.filter((f) => f.endsWith('.js') || f.endsWith('.mjs'));
for (const f of jsFiles) {
	if (rel(f).startsWith('tools/dev/')) continue;
	const js = readFileSync(f, 'utf8');
	for (const m of js.matchAll(/(?:import|export)\s[^'"]*?from\s+['"]([^'"]+)['"]|import\(\s*['"]([^'"]+)['"]\s*\)/g)) {
		const spec = m[1] ?? m[2];
		if (/^https?:/i.test(spec)) fail(`${rel(f)}: remote import ${spec}`);
		else if (spec.startsWith('.') && !existsSync(resolve(dirname(f), spec))) fail(`${rel(f)}: import of missing ${spec}`);
	}
	if (/\bfetch\(\s*['"]https?:/.test(js) || /XMLHttpRequest|navigator\.sendBeacon/.test(js)) {
		if (!rel(f).startsWith('tools/')) fail(`${rel(f)}: network call found — the theme must not phone home`);
	}
}

// ---- Media Bridge plugin + helper ------------------------------------------
{
	const pj = join(ROOT, 'plugin/plugin.json');
	if (!existsSync(pj)) fail('plugin/plugin.json missing');
	else {
		try {
			const p = JSON.parse(readFileSync(pj, 'utf8'));
			if (p.name !== 'steam-live-messenger-media') fail('plugin.json: name must be steam-live-messenger-media (the frontend and theme use it)');
			if (p.backendType !== 'lua') fail('plugin.json: backendType must be "lua" (Millennium 3 dropped Python backends)');
			if (skin && p.version !== skin.version) fail(`plugin.json version ${p.version} differs from skin.json ${skin.version}`);
		} catch (e) {
			fail(`plugin.json does not parse: ${e.message}`);
		}
	}
	const lua = join(ROOT, 'plugin/backend/main.lua');
	if (!existsSync(lua)) fail('plugin/backend/main.lua missing');
	else {
		const src = readFileSync(lua, 'utf8');
		if (!/^function get_endpoint\(\)/m.test(src)) fail('main.lua must define the global get_endpoint() RPC');
		if (/require\(["']http["']\)/.test(src)) fail('main.lua must not use the http module (no network)');
		if (!src.includes('QueryFullProcessImageNameW') || /\bpid_alive\(/.test(src)) {
			fail('main.lua must check the image name before trusting a recorded process id (helper_alive), not a bare pid check');
		}
	}
	const fe = join(ROOT, 'plugin/.millennium/Dist/index.js');
	if (!existsSync(fe)) fail('plugin/.millennium/Dist/index.js missing');
	else {
		const src = readFileSync(fe, 'utf8');
		try {
			new (await import('node:vm')).Script(src, { filename: 'index.js' });
		} catch (e) {
			fail(`plugin frontend does not parse: ${e.message}`);
		}
		for (const m of src.matchAll(/wss?:\/\/([^/:`'"]+)/g)) if (m[1] !== '127.0.0.1') fail(`plugin frontend connects to ${m[1]}; only 127.0.0.1 is allowed`);
		if (/\bfetch\(|XMLHttpRequest|sendBeacon/.test(src)) fail('plugin frontend must not make HTTP requests');
	}
	const csFiles = files.filter((f) => rel(f).startsWith('helper/src/') && f.endsWith('.cs'));
	if (!csFiles.length) fail('helper/src/*.cs missing');
	for (const f of csFiles) {
		const src = readFileSync(f, 'utf8');
		if (/HttpClient|WebClient|WebRequest|Dns\.|UdpClient|IPAddress\.Any|IPAddress\.IPv6Any/.test(src)) fail(`${rel(f)}: outbound or non-loopback networking is not allowed in the helper`);
		if ([0x2028, 0x2029, 0x08].some((c) => src.includes(String.fromCharCode(c)))) fail(`${rel(f)}: contains a control/line-separator character (breaks the C# 5 compiler)`);
	}
}

// ---- Sounds ----------------------------------------------------------------
const gen = join(ROOT, 'scripts/generated/sounds.js');
if (!existsSync(gen)) fail('scripts/generated/sounds.js missing — run python tools/build-sounds.py');
else {
	const js = readFileSync(gen, 'utf8');
	for (const m of js.matchAll(/(\w+): 'data:audio\/wav;base64,([^']+)'/g)) {
		const wav = join(ROOT, 'assets/sounds', `${m[1]}.wav`);
		if (!existsSync(wav)) fail(`sounds.js has "${m[1]}" but assets/sounds/${m[1]}.wav is missing`);
		else if (!readFileSync(wav).equals(Buffer.from(m[2], 'base64'))) fail(`sounds.js "${m[1]}" is out of date — run python tools/build-sounds.py`);
	}
}

// ---- Version agreement ----------------------------------------------------
const version = skin?.version;
const mainJs = readFileSync(join(ROOT, 'scripts/main.js'), 'utf8');
if (version && !mainJs.includes(`'${version}'`)) fail(`scripts/main.js VERSION differs from skin.json ${version}`);
const changelog = existsSync(join(ROOT, 'CHANGELOG.md')) ? readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8') : '';
if (version && !changelog.includes(`[${version}]`)) fail(`CHANGELOG.md has no [${version}] entry`);
const pkgJson = existsSync(join(ROOT, 'package.json')) ? JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')) : null;
if (version && pkgJson && pkgJson.version !== version) fail(`package.json version ${pkgJson.version} differs from skin.json ${version}`);
const helperMain = join(ROOT, 'helper/src/Program.cs');
if (version && existsSync(helperMain) && !readFileSync(helperMain, 'utf8').includes(`Version = "${version}"`)) {
	fail(`helper/src/Program.cs Version differs from skin.json ${version}`);
}
// The style switcher writes the "Style" setting: its values must exist there.
const switcher = existsSync(join(ROOT, 'scripts/modules/style-switcher.js')) ? readFileSync(join(ROOT, 'scripts/modules/style-switcher.js'), 'utf8') : '';
const styleValues = Object.keys(skin?.Conditions?.Style?.values ?? {});
for (const m of switcher.matchAll(/value: '([^']+)'/g)) {
	if (!styleValues.includes(m[1])) fail(`style-switcher.js: "${m[1]}" is not a value of the Style setting in skin.json`);
}
if (skin?.github?.owner === 'CHANGE-ME') warn.push('skin.json github.owner is still a placeholder (set it before submitting to the theme database)');

for (const w of warn) console.log(`warn: ${w}`);
if (errors.length) {
	for (const e of errors) console.error(`error: ${e}`);
	console.error(`\n${errors.length} problem(s) found.`);
	process.exit(1);
}
console.log(`ok: ${cssFiles.length} CSS, ${jsFiles.length} JS files, skin.json and sounds validated (version ${version}).`);
