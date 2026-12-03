/**
 * Classic notification pop-ups ("Geralt has just signed in.") shown in the
 * bottom-right corner of the Friends list window.
 *
 * These are purely visual and local. Clicking one opens the conversation
 * through Steam's own double-click handler on the contact row.
 */
import { asset, el, onDispose, settings, t } from '../core/runtime.js';
import { findFriendRowByName, openConversation } from '../core/compat.js';

const SHOW_MS = 6000;
const MAX_VISIBLE = 3;
const DEDUPE_MS = 60000;

let stack = null;
const recent = new Map();

function ensureStack() {
	if (stack?.isConnected) return stack;
	stack = el('div', { class: 'slm-popups', role: 'status', 'aria-live': 'polite' });
	document.body.append(stack);
	onDispose(() => stack?.remove());
	return stack;
}

/**
 * @param {{key: string, name: string, text: string, avatar?: string, presence?: string}} n
 * @returns {HTMLElement|null}
 */
export function showPopup(n) {
	if (!settings().notifications) return null;
	const now = Date.now();
	for (const [k, ts] of recent) if (now - ts > DEDUPE_MS) recent.delete(k);
	if (recent.has(n.key)) return null;
	recent.set(n.key, now);

	const host = ensureStack();
	while (host.childElementCount >= MAX_VISIBLE) host.firstElementChild.remove();

	const close = () => {
		popup.classList.add('slm-popup--leaving');
		setTimeout(() => popup.remove(), settings().reducedMotion ? 0 : 260);
	};

	const popup = el(
		'div',
		{ class: 'slm-popup', dataset: { presence: n.presence ?? 'online' } },
		el(
			'div',
			{ class: 'slm-popup__title' },
			el('img', { class: 'slm-popup__brand', src: asset('icons/brand.svg'), alt: '' }),
			el('span', { class: 'slm-popup__app' }, 'Steam Live Messenger'),
			el('button', { class: 'slm-popup__close', type: 'button', title: t('close'), 'aria-label': t('close'), onclick: (e) => (e.stopPropagation(), close()) }),
		),
		el(
			'div',
			{ class: 'slm-popup__body' },
			el('span', { class: 'slm-popup__dp' }, el('img', { src: n.avatar || asset('icons/dp-placeholder.svg'), alt: '' })),
			el('span', { class: 'slm-popup__text' }, n.text),
		),
	);
	popup.addEventListener('click', () => {
		openConversation(findFriendRowByName(n.name));
		close();
	});
	host.append(popup);
	setTimeout(close, SHOW_MS);
	return popup;
}

export const popupText = {
	signedIn: (name) => t('signedIn', { name }),
	nowPlaying: (name, game) => t('nowPlaying', { name, game }),
};
