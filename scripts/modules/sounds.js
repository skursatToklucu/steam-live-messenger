/**
 * Sound pack player.
 *
 * Audio files are embedded as data: URIs in scripts/generated/sounds.js
 * (generated from assets/sounds/*.wav by tools/build-sounds.py) because
 * Millennium's theme file server does not serve audio MIME types.
 * The module is imported lazily, only the first time a sound plays.
 *
 * Anti-spam rules:
 *  - per-kind cooldown (no machine-gun sounds when many events arrive)
 *  - a global minimum gap between any two sounds
 *  - message sounds are "claimed" over the bus so the Friends list window
 *    and a chat window never both play for the same incoming message.
 */
import { bus, settings } from '../core/runtime.js';

const COOLDOWN = { online: 4000, message: 1500, nudge: 1200, notify: 3000 };
const GLOBAL_GAP = 350;
const VOLUME = 0.6;

let lastAny = 0;
const lastByKind = new Map();
let lastMessageClaim = 0;
let pack = null;

bus.on('message-sound-claimed', () => {
	lastMessageClaim = Date.now();
});

async function load() {
	if (!pack) pack = import('../generated/sounds.js').then((m) => m.SOUNDS);
	return pack;
}

/**
 * @param {'online'|'message'|'nudge'|'notify'} kind
 * @param {{claim?: boolean}} opts claim: announce a message sound to other windows
 * @returns {Promise<boolean>} whether a sound was played
 */
export async function play(kind, { claim = false } = {}) {
	if (!settings().sounds) return false;
	const now = Date.now();
	if (now - lastAny < GLOBAL_GAP) return false;
	if (now - (lastByKind.get(kind) ?? 0) < (COOLDOWN[kind] ?? 1000)) return false;
	lastAny = now;
	lastByKind.set(kind, now);
	if (claim) bus.post('message-sound-claimed');
	try {
		const sounds = await load();
		const src = sounds[kind];
		if (!src) return false;
		const audio = new Audio(src);
		audio.volume = VOLUME;
		await audio.play();
		return true;
	} catch (e) {
		// Autoplay or decode failures must never break the UI.
		console.debug('[SLM] sound not played', kind, e?.message);
		return false;
	}
}

/** True if another window played a message sound in the last `ms`. */
export function messageRecentlyClaimed(ms = 2500) {
	return Date.now() - lastMessageClaim < ms;
}
