/**
 * Media model — pure functions, no DOM, no Steam (unit-tested in
 * tests/media-model.test.mjs).
 *
 * The bridge (plugin/) delivers provider-neutral snapshots:
 *   { seq, current, sessions: [{ id, app, kind, title, artist, album,
 *     status, controls: {play,pause,toggle,next,previous,seek},
 *     timeline: {position,start,end,rate,updatedAt}, artwork }] }
 * Any provider (Windows GSMTC today, MPRIS on Linux later) can feed it.
 */

export const SOURCES = ['auto', 'spotify', 'mediaplayer', 'browser', 'applemusic', 'vlc'];

const isLive = (s) => s && s.status !== 'closed' && (s.title || s.artist);

/**
 * Pick the session to show.
 * - preferred source first (playing beats paused), when present;
 * - otherwise: playing & OS-current > playing > OS-current > first.
 */
export function pickSession(state, preferred = 'auto') {
	const sessions = (state?.sessions ?? []).filter(isLive);
	if (!sessions.length) return null;
	const playing = (s) => s.status === 'playing';
	if (preferred && preferred !== 'auto') {
		const mine = sessions.filter((s) => s.kind === preferred);
		const hit = mine.find(playing) ?? mine[0];
		if (hit) return hit;
	}
	return (
		sessions.find((s) => playing(s) && s.id === state.current) ??
		sessions.find(playing) ??
		sessions.find((s) => s.id === state.current) ??
		sessions[0]
	);
}

/** "Artist — Track", "Track — Artist" or "Artist — Track (Album)". */
export function formatTrack(s, format = 'artist-track') {
	if (!s) return '';
	const title = (s.title ?? '').trim();
	const artist = (s.artist ?? '').trim();
	const album = (s.album ?? '').trim();
	if (!title) return artist;
	if (!artist) return title;
	if (format === 'track-artist') return `${title} — ${artist}`;
	if (format === 'artist-track-album' && album && album !== title) return `${artist} — ${title} (${album})`;
	return `${artist} — ${title}`;
}

/** Second line of the player: "Artist — Album" (or just the artist). */
export function subtitle(s) {
	if (!s) return '';
	const artist = (s.artist ?? '').trim();
	const album = (s.album ?? '').trim();
	return artist && album && album !== s.title ? `${artist} — ${album}` : artist || album;
}

/**
 * Progress at time `now` (ms): { fraction 0..1, remainingMs, durationMs }.
 * Extrapolates from the last sample while playing, so the UI can animate
 * with a single CSS transition instead of a timer.
 */
export function progressAt(s, now = Date.now()) {
	const t = s?.timeline;
	if (!t) return null;
	const duration = Math.max(0, (t.end ?? 0) - (t.start ?? 0));
	if (duration < 1000) return null;
	let pos = (t.position ?? 0) - (t.start ?? 0);
	if (s.status === 'playing' && t.updatedAt > 0) pos += Math.max(0, now - t.updatedAt) * (t.rate || 1);
	pos = Math.min(Math.max(pos, 0), duration);
	return { fraction: pos / duration, remainingMs: (duration - pos) / (t.rate || 1), durationMs: duration, positionMs: pos };
}

export function formatTime(ms) {
	if (!Number.isFinite(ms) || ms < 0) return '0:00';
	const total = Math.floor(ms / 1000);
	const h = Math.floor(total / 3600);
	const m = Math.floor((total % 3600) / 60);
	const sec = String(total % 60).padStart(2, '0');
	return h ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** Which transport buttons to show / enable for a session. */
export function controlsFor(s) {
	const c = s?.controls ?? {};
	const playing = s?.status === 'playing';
	return {
		previous: !!c.previous,
		next: !!c.next,
		// The middle button pauses while playing and plays otherwise.
		toggle: playing ? !!(c.pause || c.toggle) : !!(c.play || c.toggle),
		toggleAction: c.toggle ? 'toggle' : playing ? 'pause' : 'play',
		seek: !!c.seek,
		playing,
	};
}

/** Bounded LRU for artwork data: URLs. */
export class Lru {
	constructor(max = 8) {
		this.max = max;
		this.map = new Map();
	}
	get(k) {
		if (!this.map.has(k)) return undefined;
		const v = this.map.get(k);
		this.map.delete(k);
		this.map.set(k, v);
		return v;
	}
	set(k, v) {
		this.map.delete(k);
		this.map.set(k, v);
		while (this.map.size > this.max) this.map.delete(this.map.keys().next().value);
	}
	get size() {
		return this.map.size;
	}
}
