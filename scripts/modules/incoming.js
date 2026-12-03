/**
 * Incoming-message sound for chat windows.
 *
 * Baseline per chat history element: when a tab is opened or switched,
 * Steam mounts a new history with all old messages at once; that is
 * recorded silently. Only messages that arrive afterwards, from someone
 * else, play the sound — and only if the window is in the background or the
 * conversation has been quiet for a while.
 */
import { SEL, isOwnBlock } from '../core/compat.js';
import { observe } from '../core/runtime.js';
import { play } from './sounds.js';

const QUIET_MS = 10000;

export function startIncoming(root) {
	const counts = new WeakMap(); // chatHistory element -> message count
	let lastSoundAt = 0;

	const scan = () => {
		for (const history of root.querySelectorAll(SEL.chatHistory)) {
			const msgs = history.querySelectorAll(SEL.message);
			const prev = counts.get(history);
			counts.set(history, msgs.length);
			if (prev === undefined || msgs.length <= prev) continue;
			const newest = msgs[msgs.length - 1];
			const block = newest.closest(SEL.messageBlock);
			if (!block || isOwnBlock(block) || newest.classList.contains(SEL.selfSpeakerClass)) continue;
			const now = Date.now();
			if (document.hasFocus() && now - lastSoundAt < QUIET_MS) continue;
			lastSoundAt = now;
			play('message', { claim: true });
		}
	};
	observe(root, scan, { minInterval: 200, attributes: false });
	scan();
}
