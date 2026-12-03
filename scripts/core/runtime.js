/**
 * Small runtime helpers shared by all modules:
 *  - settings(): reads the Millennium settings bridge (CSS custom properties
 *    set by styles/settings/** files that Millennium injects per condition)
 *  - observe(): one throttled MutationObserver with automatic teardown
 *  - bus: a BroadcastChannel between Friends/Chat windows (in-memory only)
 *  - t(): JavaScript strings in English and Turkish
 *
 * Nothing here persists data except the optional session mute flag.
 */

const disposers = new Set();

export function onDispose(fn) {
	disposers.add(fn);
	return () => disposers.delete(fn);
}

export function disposeAll() {
	for (const fn of [...disposers]) {
		try {
			fn();
		} catch (e) {
			console.warn('[SLM] dispose failed', e);
		}
	}
	disposers.clear();
}

/* ---- Settings bridge ------------------------------------------------ */

const FLAG = {
	sounds: '--slm-opt-sounds',
	notifications: '--slm-opt-notifications',
	nudge: '--slm-opt-nudge',
	emoticons: '--slm-opt-emoticons',
	reducedMotion: '--slm-opt-reduced-motion',
	compact: '--slm-opt-compact',
};

export function settings() {
	const cs = getComputedStyle(document.documentElement);
	const on = (v) => cs.getPropertyValue(v).trim() !== '0';
	const val = (v, fallback) => cs.getPropertyValue(v).trim().replace(/^["']|["']$/g, '') || fallback;
	return {
		variant: val('--slm-variant', 'messenger-2009'),
		music: {
			scope: val('--slm-music-scope', 'evolution'), // evolution | all | off
			status: on('--slm-music-status'),
			hidePaused: val('--slm-music-hide-paused', '0') === '1',
			artwork: on('--slm-music-artwork'),
			controls: on('--slm-music-controls'),
			progress: on('--slm-music-progress'),
			hideIdle: on('--slm-music-hide-idle'),
			source: val('--slm-music-source', 'auto'),
			format: val('--slm-music-format', 'artist-track'),
		},
		sounds: on(FLAG.sounds) && localStorage.getItem('slm.muted') !== '1',
		notifications: on(FLAG.notifications),
		nudge: on(FLAG.nudge),
		emoticons: on(FLAG.emoticons),
		reducedMotion: cs.getPropertyValue(FLAG.reducedMotion).trim() === '1' || matchMedia('(prefers-reduced-motion: reduce)').matches,
		compact: cs.getPropertyValue(FLAG.compact).trim() === '1',
	};
}

export function isMuted() {
	return localStorage.getItem('slm.muted') === '1';
}

export function setMuted(muted) {
	if (muted) localStorage.setItem('slm.muted', '1');
	else localStorage.removeItem('slm.muted');
}

/* ---- Observation ---------------------------------------------------- */

/**
 * Observe `root` and call `fn` at most once per animation frame (and at
 * most every `minInterval` ms). Returns a stop function; also registered
 * for global disposal.
 */
export function observe(root, fn, { minInterval = 0, attributes = true, attributeFilter = ['class'], characterData = false } = {}) {
	if (!root) return () => {};
	let scheduled = false;
	let last = 0;
	let timer = 0;
	const run = () => {
		scheduled = false;
		last = performance.now();
		try {
			fn();
		} catch (e) {
			console.warn('[SLM] observer callback failed', e);
		}
	};
	const schedule = () => {
		if (scheduled) return;
		scheduled = true;
		const wait = Math.max(0, minInterval - (performance.now() - last));
		if (wait > 0) timer = setTimeout(() => requestAnimationFrame(run), wait);
		else requestAnimationFrame(run);
	};
	const mo = new MutationObserver(schedule);
	mo.observe(root, { childList: true, subtree: true, attributes, attributeFilter: attributes ? attributeFilter : undefined, characterData });
	const stop = () => {
		mo.disconnect();
		clearTimeout(timer);
	};
	onDispose(stop);
	return stop;
}

/** Resolve when `selector` exists under `root` (MutationObserver, no polling). */
export function waitFor(selector, root = document, timeout = 15000) {
	const hit = root.querySelector(selector);
	if (hit) return Promise.resolve(hit);
	return new Promise((resolve) => {
		const mo = new MutationObserver(() => {
			const el = root.querySelector(selector);
			if (el) {
				mo.disconnect();
				clearTimeout(t);
				resolve(el);
			}
		});
		const t = setTimeout(() => {
			mo.disconnect();
			resolve(null);
		}, timeout);
		mo.observe(root === document ? document.documentElement : root, { childList: true, subtree: true });
		onDispose(() => {
			mo.disconnect();
			clearTimeout(t);
		});
	});
}

/* ---- Cross-window bus ------------------------------------------------ */

const channel = typeof BroadcastChannel === 'function' ? new BroadcastChannel('steam-live-messenger') : null;
channel?.unref?.(); // Node (unit tests) only; browsers have no unref
const handlers = new Map();
if (channel) {
	channel.onmessage = (ev) => {
		const msg = ev.data;
		for (const fn of handlers.get(msg?.type) ?? []) {
			try {
				fn(msg);
			} catch (e) {
				console.warn('[SLM] bus handler failed', e);
			}
		}
	};
	onDispose(() => channel.close());
}

export const bus = {
	post(type, payload = {}) {
		channel?.postMessage({ type, ...payload });
	},
	on(type, fn) {
		if (!handlers.has(type)) handlers.set(type, new Set());
		handlers.get(type).add(fn);
		return onDispose(() => handlers.get(type)?.delete(fn));
	},
};

/* ---- Strings -------------------------------------------------------- */

const STRINGS = {
	en: {
		signedIn: '{name} has just signed in.',
		nowPlaying: '{name} is now playing {game}.',
		addContact: 'Add a contact',
		newGroup: 'New group chat',
		mute: 'Mute sounds',
		unmute: 'Turn sounds back on',
		sounds: 'Sounds',
		invite: 'Invite',
		sendFiles: 'Send files',
		voice: 'Voice',
		nudge: 'Send a nudge (only you will see it)',
		nudgeSent: 'You have just sent a nudge! (Only you can see it.)',
		nudgeWait: 'Please wait a moment before sending another nudge.',
		lastReceived: 'Last message received at {time}.',
		close: 'Close',
		available: 'Available',
		away: 'Away',
		busy: 'Busy',
		offline: 'Offline',
		playing: 'Playing {game}',
		nowPlaying: 'Now playing',
		listening: 'Listening to {track}',
		nothingPlaying: 'Nothing is playing',
		nothingPlayingHint: 'Start music in Spotify or another player',
		play: 'Play',
		pause: 'Pause',
		next: 'Next track',
		previous: 'Previous track',
		collapse: 'Collapse the music player',
		expand: 'Expand the music player',
		seek: 'Playback position',
		source: 'Playing in {app}',
		unsupported: '{app} does not allow this',
		paused: 'Paused',
		changeStyle: 'Change style',
		styleHeading: 'Style',
		style2009: 'Messenger 2009',
		style2026: 'Messenger 2026 Evolution',
		style75: 'Messenger 7.5 (preview)',
		styleApplying: 'Applying…',
		styleUnavailable: 'Change it in Steam ▸ Millennium ▸ Themes ▸ ▾ ▸ Configure',
	},
	tr: {
		signedIn: '{name} az önce oturum açtı.',
		nowPlaying: '{name} şu anda {game} oynuyor.',
		addContact: 'Kişi ekle',
		newGroup: 'Yeni grup sohbeti',
		mute: 'Sesleri kapat',
		unmute: 'Sesleri aç',
		sounds: 'Sesler',
		invite: 'Davet et',
		sendFiles: 'Dosya gönder',
		voice: 'Sesli',
		nudge: 'Titreşim gönder (yalnızca sen görürsün)',
		nudgeSent: 'Az önce titreşim gönderdin! (Yalnızca sen görebilirsin.)',
		nudgeWait: 'Yeni bir titreşim göndermeden önce biraz bekle.',
		lastReceived: 'Son ileti {time} saatinde alındı.',
		close: 'Kapat',
		available: 'Çevrimiçi',
		away: 'Dışarıda',
		busy: 'Meşgul',
		offline: 'Çevrimdışı',
		playing: '{game} oynuyor',
		nowPlaying: 'Şimdi çalıyor',
		listening: 'Dinliyor: {track}',
		nothingPlaying: 'Şu anda bir şey çalmıyor',
		nothingPlayingHint: "Spotify'da veya başka bir oynatıcıda müzik başlat",
		play: 'Oynat',
		pause: 'Duraklat',
		next: 'Sonraki parça',
		previous: 'Önceki parça',
		collapse: 'Müzik çaları daralt',
		expand: 'Müzik çaları genişlet',
		seek: 'Çalma konumu',
		source: '{app} üzerinde çalıyor',
		unsupported: '{app} buna izin vermiyor',
		paused: 'Duraklatıldı',
		changeStyle: 'Stili değiştir',
		styleHeading: 'Stil',
		style2009: 'Messenger 2009',
		style2026: 'Messenger 2026 Evolution',
		style75: 'Messenger 7.5 (önizleme)',
		styleApplying: 'Uygulanıyor…',
		styleUnavailable: "Steam ▸ Millennium ▸ Temalar ▸ ▾ ▸ Configure'dan değiştir",
	},
};

export function t(key, vars = {}) {
	const lang = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
	const table = STRINGS[lang] ?? STRINGS.en;
	const s = table[key] ?? STRINGS.en[key] ?? key;
	return s.replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
}

export function presenceLabel(p) {
	return t({ online: 'available', ingame: 'available', away: 'away', busy: 'busy', offline: 'offline' }[p] ?? 'available');
}

/* ---- DOM building ---------------------------------------------------- */

export function el(tag, props = {}, ...children) {
	const node = document.createElement(tag);
	for (const [k, v] of Object.entries(props)) {
		if (v == null || v === false) continue;
		if (k === 'class') node.className = v;
		else if (k === 'dataset') Object.assign(node.dataset, v);
		else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
		else node.setAttribute(k, v === true ? '' : v);
	}
	for (const c of children.flat()) if (c != null) node.append(c);
	return node;
}

export function asset(path) {
	return new URL(`../../assets/${path}`, import.meta.url).href;
}
