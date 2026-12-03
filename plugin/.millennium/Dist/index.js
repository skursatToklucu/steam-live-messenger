/**
 * Steam Live Messenger — Media Bridge (Millennium plugin frontend)
 *
 * Hand-written, no build step. Follows the loader contract Millennium uses
 * for loose-file ("v1") plugins: register in window.PLUGIN_LIST, run the
 * module's default(), then tell the backend the frontend is up.
 *
 * Runs once, in Steam's SharedJSContext. It:
 *   1. asks the Lua backend for the helper's loopback endpoint,
 *   2. keeps ONE WebSocket to 127.0.0.1 (token-authenticated) with back-off,
 *   3. relays media state/artwork to Friends & Chat windows over the
 *      BroadcastChannel the theme already uses, and relays their commands
 *      back to the helper.
 * Nothing is stored; artwork is kept in a bounded in-memory LRU (8 images).
 * MIT License.
 */
const MILLENNIUM_IS_CLIENT_MODULE = true;
const pluginName = 'steam-live-messenger-media';
(window.PLUGIN_LIST ||= {})[pluginName] ||= {};
window.MILLENNIUM_SIDEBAR_NAVIGATION_PANELS ||= {};

let PluginEntryPointMain = function () {
	const CHANNEL = 'steam-live-messenger';
	const ART_MAX = 8;
	const MAX_BACKOFF = 30000;

	const str = (v, max = 512) => (typeof v === 'string' ? v.slice(0, max) : '');
	const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
	const bool = (v) => v === true;
	const STATUSES = new Set(['playing', 'paused', 'stopped', 'changing', 'opened', 'closed']);
	const KINDS = new Set(['spotify', 'mediaplayer', 'browser', 'applemusic', 'vlc', 'other']);

	/** Media metadata is untrusted: keep only known fields with known types. */
	function sanitize(state) {
		const sessions = (Array.isArray(state.sessions) ? state.sessions : []).slice(0, 16).map((s) => ({
			id: str(s.id, 256),
			app: str(s.app, 64),
			kind: KINDS.has(s.kind) ? s.kind : 'other',
			title: str(s.title),
			artist: str(s.artist),
			album: str(s.album),
			albumArtist: str(s.albumArtist),
			status: STATUSES.has(s.status) ? s.status : 'closed',
			controls: {
				play: bool(s.controls?.play),
				pause: bool(s.controls?.pause),
				toggle: bool(s.controls?.toggle),
				next: bool(s.controls?.next),
				previous: bool(s.controls?.previous),
				seek: bool(s.controls?.seek),
			},
			timeline: {
				position: num(s.timeline?.position),
				start: num(s.timeline?.start),
				end: num(s.timeline?.end),
				rate: num(s.timeline?.rate) || 1,
				updatedAt: num(s.timeline?.updatedAt),
			},
			artwork: /^[0-9a-f]{16}$/.test(s.artwork ?? '') ? s.artwork : null,
		}));
		return { seq: num(state.seq), current: str(state.current, 256) || null, sessions };
	}

	function startBridge() {
		const bus = new BroadcastChannel(CHANNEL);
		const artwork = new Map(); // key -> data: URL, LRU order
		let ws = null;
		let status = 'starting';
		let lastState = null;
		let backoff = 1000;
		let timer = 0;

		const post = (type, payload = {}) => bus.postMessage({ type, ...payload });
		const setStatus = (s) => {
			status = s;
			post('media-bridge', { status: s });
		};
		const remember = (key, url) => {
			artwork.delete(key);
			artwork.set(key, url);
			while (artwork.size > ART_MAX) artwork.delete(artwork.keys().next().value);
		};
		const postArtworkFor = (state) => {
			for (const s of state.sessions) if (s.artwork && artwork.has(s.artwork)) post('media-artwork', { key: s.artwork, src: artwork.get(s.artwork) });
		};

		const retry = () => {
			clearTimeout(timer);
			timer = setTimeout(connect, backoff);
			backoff = Math.min(backoff * 2, MAX_BACKOFF);
		};

		async function connect() {
			let info = null;
			try {
				const text = await Millennium.callServerMethod(pluginName, 'get_endpoint', {});
				info = text ? JSON.parse(text) : null;
			} catch {
				info = null;
			}
			if (!info || !Number.isInteger(info.port) || typeof info.token !== 'string') return retry();
			const socket = new WebSocket(`ws://127.0.0.1:${info.port}/?token=${encodeURIComponent(info.token)}`);
			ws = socket;
			socket.onopen = () => {
				backoff = 1000;
				setStatus('connected');
			};
			socket.onmessage = (ev) => {
				let m;
				try {
					m = JSON.parse(ev.data);
				} catch {
					return;
				}
				if (m.type === 'artwork') {
					if (!/^[0-9a-f]{16}$/.test(m.key ?? '') || !/^image\/(jpeg|png|webp|gif|bmp)$/.test(m.mime ?? '') || typeof m.data !== 'string' || m.data.length > 1100000) return;
					if (!/^[A-Za-z0-9+/=]+$/.test(m.data)) return;
					const url = `data:${m.mime};base64,${m.data}`;
					remember(m.key, url);
					post('media-artwork', { key: m.key, src: url });
				} else if (m.type === 'state') {
					lastState = sanitize(m);
					post('media-state', { state: lastState });
				} else if (m.type === 'result') {
					post('media-result', { id: str(m.id, 64), result: str(m.result, 32) });
				}
			};
			socket.onclose = () => {
				if (ws === socket) ws = null;
				lastState = null;
				post('media-state', { state: null });
				setStatus('connecting');
				retry();
			};
		}

		bus.onmessage = (ev) => {
			const m = ev.data;
			if (m?.type === 'media-hello') {
				post('media-bridge', { status });
				if (lastState) {
					postArtworkFor(lastState);
					post('media-state', { state: lastState });
				}
			} else if (m?.type === 'media-command' && ws?.readyState === WebSocket.OPEN) {
				const action = str(m.action, 16);
				if (!['play', 'pause', 'toggle', 'next', 'previous', 'seek'].includes(action)) return;
				ws.send(JSON.stringify({ type: 'command', id: str(String(m.id ?? ''), 64), session: str(m.session, 256), action, position: num(m.position) }));
			}
		};

		post('media-bridge', { status });
		connect();
	}

	const millennium_main = {
		default: async function () {
			startBridge();
		},
	};
	return millennium_main;
};

(async () => {
	const PluginModule = PluginEntryPointMain();
	Object.assign(window.PLUGIN_LIST[pluginName], {
		...PluginModule,
		__millennium_internal_plugin_name_do_not_use_or_change__: pluginName,
	});
	const pluginProps = await PluginModule.default();
	if (pluginProps && pluginProps.content !== undefined && pluginProps.icon !== undefined) {
		window.MILLENNIUM_SIDEBAR_NAVIGATION_PANELS[pluginName] = pluginProps;
	}
	if (MILLENNIUM_IS_CLIENT_MODULE) {
		MILLENNIUM_BACKEND_IPC.postMessage(1, { pluginName: pluginName });
	}
})();
