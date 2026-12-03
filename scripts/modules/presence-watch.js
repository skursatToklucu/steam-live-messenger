/**
 * Watches the Friends list for presence changes and raises the nostalgia
 * events: sign-in sound + pop-up, "is now playing" pop-up, and the message
 * sound for unread conversations that have no open chat window.
 *
 * Only state transitions we have *seen* trigger events, so expanding a
 * collapsed group, the first render, or scrolling never causes a flood.
 */
import { SEL, readFriendRows, unreadCountOf } from '../core/compat.js';
import { bus, observe } from '../core/runtime.js';
import { play, messageRecentlyClaimed } from './sounds.js';
import { showPopup, popupText } from './popups.js';

const WARMUP_MS = 5000;
const ONLINE = new Set(['online', 'ingame', 'away']);

export function startPresenceWatch(root) {
	const known = new Map(); // key (name + avatar hash) -> {presence, game}
	const unread = new Map(); // key -> count
	const startedAt = Date.now();
	const warm = () => Date.now() - startedAt > WARMUP_MS;

	const scan = () => {
		const rows = readFriendRows(document);
		const events = [];
		for (const r of rows) {
			const prev = known.get(r.key);
			known.set(r.key, { presence: r.presence, game: r.game, avatar: r.avatar });

			const count = unreadCountOf(r.row);
			const prevCount = unread.get(r.key) ?? 0;
			unread.set(r.key, count);
			if (warm() && count > prevCount) events.push({ type: 'unread', r });

			if (!prev || !warm()) continue;
			if (!ONLINE.has(prev.presence) && ONLINE.has(r.presence)) events.push({ type: 'signin', r });
			if (r.presence === 'ingame' && r.game && r.game !== prev.game) events.push({ type: 'playing', r });
		}
		publishRoster(rows);
		dispatch(events);
	};

	// Chat windows ask for contact details (status, game) by name. Post the
	// roster only when it changed or when a window asks; in-memory only.
	let lastRoster = '';
	const publishRoster = (rows, force = false) => {
		const friends = rows.map(({ row, key, ...info }) => info);
		const sig = JSON.stringify(friends);
		if (!force && sig === lastRoster) return;
		lastRoster = sig;
		bus.post('roster', { friends });
	};

	const dispatch = (events) => {
		let soundOnline = false;
		for (const e of events) {
			if (e.type === 'signin') {
				soundOnline = true;
				showPopup({ key: `in:${e.r.name}`, name: e.r.name, text: popupText.signedIn(e.r.name), avatar: e.r.avatar, presence: e.r.presence });
				if (e.r.presence === 'ingame' && e.r.game) {
					showPopup({ key: `play:${e.r.name}:${e.r.game}`, name: e.r.name, text: popupText.nowPlaying(e.r.name, e.r.game), avatar: e.r.avatar, presence: 'ingame' });
				}
			} else if (e.type === 'playing') {
				showPopup({ key: `play:${e.r.name}:${e.r.game}`, name: e.r.name, text: popupText.nowPlaying(e.r.name, e.r.game), avatar: e.r.avatar, presence: 'ingame' });
			} else if (e.type === 'unread') {
				// A chat window that shows the message claims the sound first.
				setTimeout(() => {
					if (!messageRecentlyClaimed()) play('message');
				}, 450);
			}
		}
		if (soundOnline) play('online');
	};

	bus.on('roster-request', () => publishRoster(readFriendRows(document), true));
	observe(root.querySelector(SEL.friendsListContainer) ?? root, scan, { minInterval: 400, characterData: true });
	scan();
	return { known };
}
