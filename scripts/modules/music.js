/**
 * Music: the Messenger-style player and "♫ What I'm listening to".
 *
 * Data comes ONLY from the optional media bridge plugin (plugin/) over the
 * theme's BroadcastChannel:
 *   in : media-bridge {status} · media-state {state} · media-artwork {key, src} · media-result {id, result}
 *   out: media-hello · media-command {id, session, action, position}
 * Without the plugin nothing is shown and nothing changes in Steam.
 *
 * Everything here is local: the status line is only visible to you and
 * never touches Steam's presence or game activity. Metadata is untrusted
 * text and is only ever written with textContent.
 */
import { SEL } from '../core/compat.js';
import { Lru, controlsFor, formatTime, formatTrack, pickSession, progressAt, subtitle } from '../core/media-model.js';
import { bus, el, observe, onDispose, settings, t } from '../core/runtime.js';

const COLLAPSE_KEY = 'slm.music.collapsed';
const SVG_NS = 'http://www.w3.org/2000/svg';

// Original transport glyphs (CC0), drawn on a 16×16 grid.
const GLYPHS = {
	previous: 'M3 3h2v10H3zM14 3v10L6 8z',
	next: 'M11 3h2v10h-2zM2 3v10l8-5z',
	play: 'M5 2.5v11l9-5.5z',
	pause: 'M4 3h3v10H4zM9 3h3v10H9z',
	collapse: 'M4 10l4-4 4 4',
	expand: 'M4 6l4 4 4-4',
};

function glyph(name) {
	const svg = document.createElementNS(SVG_NS, 'svg');
	svg.setAttribute('viewBox', '0 0 16 16');
	svg.setAttribute('aria-hidden', 'true');
	svg.classList.add('slm-music__glyph');
	const path = document.createElementNS(SVG_NS, 'path');
	path.setAttribute('d', GLYPHS[name]);
	svg.append(path);
	return svg;
}

function visibleFor(cfg) {
	if (cfg.music.scope === 'off') return false;
	if (cfg.music.scope === 'all') return true;
	return cfg.variant === 'messenger-2026';
}

export function startMusic(root) {
	const art = new Lru(8);
	let bridge = 'absent'; // absent | starting | connecting | connected
	let state = null;
	let pending = null; // last command id, for "unsupported" feedback
	let panel = null;
	let status = null;
	let collapsed = localStorage.getItem(COLLAPSE_KEY) === '1';
	let clock = 0; // 1 Hz elapsed-time tick, only while playing & visible

	const cfg = () => settings();

	/* ---- DOM ---------------------------------------------------------- */

	function button(cls, label, glyphName, onClick) {
		const b = el('button', { class: `slm-music__btn ${cls}`, type: 'button', title: label, 'aria-label': label, onclick: onClick });
		b.append(glyph(glyphName));
		return b;
	}

	function buildPanel() {
		const p = el(
			'section',
			{ class: 'slm-music', 'aria-label': t('nowPlaying'), dataset: { status: 'idle' } },
			el(
				'div',
				{ class: 'slm-music__card' },
				el('span', { class: 'slm-music__art' }, el('img', { alt: '', draggable: 'false' })),
				el(
					'div',
					{ class: 'slm-music__meta' },
					el('div', { class: 'slm-music__title' }),
					el('div', { class: 'slm-music__sub' }),
					el(
						'div',
						{ class: 'slm-music__bar' },
						el('div', { class: 'slm-music__controls', role: 'group' },
							button('slm-music__prev', t('previous'), 'previous', () => send('previous')),
							button('slm-music__toggle', t('play'), 'play', () => send('toggle')),
							button('slm-music__next', t('next'), 'next', () => send('next')),
						),
						el('span', { class: 'slm-music__time' }),
						el('span', { class: 'slm-music__source' }, el('span', { class: 'slm-music__note', 'aria-hidden': 'true' }, '♫'), el('span', { class: 'slm-music__app' })),
					),
					el(
						'div',
						{ class: 'slm-music__progress', role: 'progressbar', 'aria-label': t('seek'), 'aria-valuemin': '0', 'aria-valuemax': '100', tabindex: '-1', onclick: onSeek, onkeydown: onSeekKey },
						el('div', { class: 'slm-music__fill' }),
					),
				),
				button('slm-music__collapse', collapsed ? t('expand') : t('collapse'), collapsed ? 'expand' : 'collapse', toggleCollapsed),
			),
		);
		p.querySelector('.slm-music__art img').addEventListener('error', (e) => (e.target.closest('.slm-music__art').dataset.empty = 'true'));
		return p;
	}

	function mount() {
		const c = cfg();
		const header = root.querySelector(SEL.friendsHeader);
		const self = root.querySelector(SEL.selfContainer);
		const want = bridge !== 'absent' && visibleFor(c);

		if (want && header && self) {
			if (!panel) panel = buildPanel();
			if (panel.previousElementSibling !== self) self.after(panel);
		} else if (panel) {
			panel.remove();
			clearInterval(clock);
			clock = 0;
		}

		const holder = root.querySelector(SEL.selfLabelHolder);
		if (want && c.music.status && holder) {
			if (!status) status = el('div', { class: 'slm-listening', 'aria-live': 'off' }, el('span', { class: 'slm-listening__note', 'aria-hidden': 'true' }, '♫'), el('span', { class: 'slm-listening__text' }));
			if (status.parentElement !== holder) holder.append(status);
		} else if (status) {
			status.remove();
		}
	}

	/* ---- Rendering ---------------------------------------------------- */

	function render() {
		mount();
		const c = cfg();
		const s = pickSession(state, c.music.source);
		const idle = !s;
		const paused = s && s.status !== 'playing';

		if (status) {
			const hide = idle || (paused && c.music.hidePaused);
			status.hidden = !!hide;
			if (!hide) {
				const text = formatTrack(s, c.music.format);
				setText(status.querySelector('.slm-listening__text'), text);
				status.title = t('listening', { track: text });
				status.dataset.status = s.status;
				status.dataset.kind = s.kind;
			}
		}

		if (!panel) return;
		panel.dataset.status = idle ? 'idle' : s.status;
		panel.dataset.kind = s?.kind ?? 'none';
		panel.dataset.collapsed = String(collapsed);
		panel.dataset.controls = String(c.music.controls);
		panel.dataset.artwork = String(c.music.artwork);
		panel.dataset.progress = String(c.music.progress);
		panel.hidden = idle && c.music.hideIdle;

		setText(panel.querySelector('.slm-music__title'), idle ? t('nothingPlaying') : s.title || s.artist);
		setText(panel.querySelector('.slm-music__sub'), idle ? t('nothingPlayingHint') : subtitle(s));
		panel.querySelector('.slm-music__title').title = idle ? '' : formatTrack(s, 'artist-track-album');
		setText(panel.querySelector('.slm-music__app'), idle ? '' : s.app);
		panel.querySelector('.slm-music__source').title = idle ? '' : t('source', { app: s.app });

		// Artwork
		const box = panel.querySelector('.slm-music__art');
		const img = box.querySelector('img');
		const src = s?.artwork ? art.get(s.artwork) : undefined;
		if (src) {
			if (img.getAttribute('src') !== src) img.setAttribute('src', src);
			box.dataset.empty = 'false';
		} else {
			img.removeAttribute('src');
			box.dataset.empty = 'true';
		}

		// Controls follow the session's capabilities.
		const ctl = controlsFor(s);
		setDisabled(panel.querySelector('.slm-music__prev'), idle || !ctl.previous);
		setDisabled(panel.querySelector('.slm-music__next'), idle || !ctl.next);
		const toggle = panel.querySelector('.slm-music__toggle');
		setDisabled(toggle, idle || !ctl.toggle);
		const label = ctl.playing ? t('pause') : t('play');
		if (toggle.title !== label) {
			toggle.title = label;
			toggle.setAttribute('aria-label', label);
			toggle.replaceChildren(glyph(ctl.playing ? 'pause' : 'play'));
		}

		renderProgress(s, ctl);
		syncClock(s);
	}

	// The bar animates with CSS; only the "0:42 / 3:16" text needs a tick.
	function syncClock(s) {
		const want = !!(s && s.status === 'playing' && panel && !panel.hidden && !collapsed && cfg().music.progress && document.visibilityState === 'visible');
		if (want && !clock) {
			clock = setInterval(() => {
				if (!panel?.isConnected) return;
				const cur = pickSession(state, cfg().music.source);
				const p = cur && progressAt(cur);
				if (p) setText(panel.querySelector('.slm-music__time'), `${formatTime(p.positionMs)} / ${formatTime(p.durationMs)}`);
			}, 1000);
		} else if (!want && clock) {
			clearInterval(clock);
			clock = 0;
		}
	}

	// Progress animates with ONE CSS transition to the end of the track;
	// it is re-synced on every state event. No timers run while idle.
	function renderProgress(s, ctl) {
		const bar = panel.querySelector('.slm-music__progress');
		const fill = bar.querySelector('.slm-music__fill');
		const time = panel.querySelector('.slm-music__time');
		const p = s ? progressAt(s) : null;
		bar.hidden = !p;
		bar.dataset.seekable = String(!!(p && ctl.seek));
		bar.tabIndex = p && ctl.seek ? 0 : -1;
		if (!p) {
			setText(time, '');
			return;
		}
		bar.setAttribute('aria-valuenow', String(Math.round(p.fraction * 100)));
		setText(time, `${formatTime(p.positionMs)} / ${formatTime(p.durationMs)}`);
		fill.style.transition = 'none';
		fill.style.transform = `scaleX(${p.fraction})`;
		if (s.status === 'playing' && p.remainingMs > 0 && !settings().reducedMotion) {
			void fill.offsetWidth; // commit the start position
			fill.style.transition = `transform ${Math.round(p.remainingMs)}ms linear`;
			fill.style.transform = 'scaleX(1)';
		}
	}

	/* ---- Commands ----------------------------------------------------- */

	function send(action, position) {
		const s = pickSession(state, cfg().music.source);
		if (!s) return;
		let a = action;
		if (action === 'toggle') a = controlsFor(s).toggleAction;
		pending = `m${Date.now().toString(36)}`;
		bus.post('media-command', { id: pending, session: s.id, action: a, position });
	}

	function onSeek(e) {
		const bar = e.currentTarget;
		if (bar.dataset.seekable !== 'true') return;
		const s = pickSession(state, cfg().music.source);
		const p = s && progressAt(s);
		if (!p) return;
		const r = bar.getBoundingClientRect();
		const x = Math.min(Math.max((e.clientX - r.left) / r.width, 0), 1);
		send('seek', (s.timeline.start ?? 0) + x * p.durationMs);
	}

	function onSeekKey(e) {
		if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
		const s = pickSession(state, cfg().music.source);
		const p = s && progressAt(s);
		if (!p || e.currentTarget.dataset.seekable !== 'true') return;
		e.preventDefault();
		const delta = e.key === 'ArrowLeft' ? -5000 : 5000;
		send('seek', (s.timeline.start ?? 0) + Math.min(Math.max(p.positionMs + delta, 0), p.durationMs));
	}

	function toggleCollapsed() {
		collapsed = !collapsed;
		if (collapsed) localStorage.setItem(COLLAPSE_KEY, '1');
		else localStorage.removeItem(COLLAPSE_KEY);
		const b = panel?.querySelector('.slm-music__collapse');
		if (b) {
			b.title = collapsed ? t('expand') : t('collapse');
			b.setAttribute('aria-label', b.title);
			b.replaceChildren(glyph(collapsed ? 'expand' : 'collapse'));
		}
		render();
	}

	/* ---- Bus ---------------------------------------------------------- */

	bus.on('media-bridge', (m) => {
		const next = ['starting', 'connecting', 'connected'].includes(m.status) ? m.status : 'absent';
		if (next === bridge) return;
		bridge = next;
		if (bridge !== 'connected') state = null;
		render();
	});
	bus.on('media-state', (m) => {
		state = m.state && Array.isArray(m.state.sessions) ? m.state : null;
		if (bridge === 'absent') bridge = 'connected';
		render();
	});
	bus.on('media-artwork', (m) => {
		if (typeof m.key !== 'string' || typeof m.src !== 'string' || !/^data:image\/(jpeg|png|webp|gif|bmp);base64,/.test(m.src)) return;
		art.set(m.key, m.src);
		render();
	});
	bus.on('media-result', (m) => {
		if (m.id !== pending || m.result === 'ok') return;
		const s = pickSession(state, cfg().music.source);
		if (panel && s && (m.result === 'unsupported' || m.result === 'refused')) {
			panel.dataset.flash = 'unsupported';
			panel.title = t('unsupported', { app: s.app });
			setTimeout(() => {
				if (panel) {
					delete panel.dataset.flash;
					panel.title = '';
				}
			}, 1800);
		}
	});

	// Re-mount when Steam re-renders the header (childList only, throttled).
	observe(root, () => {
		if ((panel && !panel.isConnected) || (status && !status.isConnected) || (!panel && bridge !== 'absent')) render();
	}, { minInterval: 300, attributes: false });

	// Re-sync progress when the window comes back (CSS transitions pause in
	// background windows on some systems).
	const onVisible = () => document.visibilityState === 'visible' && render();
	// A live style change can show or hide the player (Evolution-only scope).
	window.addEventListener('slm-style-changed', render);
	onDispose(() => window.removeEventListener('slm-style-changed', render));
	document.addEventListener('visibilitychange', onVisible);
	onDispose(() => {
		clearInterval(clock);
		document.removeEventListener('visibilitychange', onVisible);
		panel?.remove();
		status?.remove();
	});

	bus.post('media-hello');
	render();
}

function setText(node, value) {
	if (node && node.textContent !== value) node.textContent = value;
}

function setDisabled(btn, disabled) {
	if (btn && btn.disabled !== disabled) btn.disabled = disabled;
}

