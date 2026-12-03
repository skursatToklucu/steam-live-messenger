/**
 * Nudge — LOCAL ONLY.
 *
 * Shakes your own conversation window (or flashes its frame when reduced
 * motion is on) and plays the nudge sound. Nothing is sent to the other
 * person: Steam has no supported, opt-in way to deliver a nudge, and this
 * project does not disguise control payloads as chat messages.
 * See docs/LIMITATIONS.md#nudge.
 */
import { SEL } from '../core/compat.js';
import { asset, el, observe, settings, t } from '../core/runtime.js';
import { play } from './sounds.js';
import { setStatusOverride } from './conversation.js';

const COOLDOWN_MS = 4000;
const SHAKE_MS = 750;
let lastNudge = 0;

export function nudge() {
	const s = settings();
	if (!s.nudge) return false;
	const now = Date.now();
	if (now - lastNudge < COOLDOWN_MS) {
		setStatusOverride(t('nudgeWait'), 2500);
		return false;
	}
	lastNudge = now;
	const root = document.documentElement;
	const cls = s.reducedMotion ? 'slm-nudge-flash' : 'slm-nudge-shake';
	root.classList.remove('slm-nudge-flash', 'slm-nudge-shake');
	void root.offsetWidth; // restart the animation
	root.classList.add(cls);
	setTimeout(() => root.classList.remove(cls), SHAKE_MS + 50);
	play('nudge');
	setStatusOverride(t('nudgeSent'), 4000);
	return true;
}

function ensureButton(entry) {
	let bar = entry.querySelector(':scope > .slm-formatbar');
	if (!bar) {
		bar = el('div', { class: 'slm-formatbar' });
		entry.append(bar);
	}
	if (!bar.querySelector('[data-slm="nudge"]')) {
		bar.append(
			el(
				'button',
				{ class: 'slm-tbtn slm-nudge-button', type: 'button', title: t('nudge'), 'aria-label': t('nudge'), dataset: { slm: 'nudge' }, onclick: () => nudge() },
				el('span', { class: 'slm-tbtn__icon', style: `background-image:url("${asset('icons/nudge.svg')}")` }),
			),
		);
	}
}

export function startNudge(root) {
	const scan = () => {
		for (const entry of root.querySelectorAll(SEL.chatEntry)) ensureButton(entry);
	};
	observe(root, scan, { minInterval: 300, attributes: false });
	scan();
}
