/**
 * Friends list chrome:
 *  - the classic bottom toolbar (buttons forward to Steam's own controls)
 *  - publishing your own name / display picture to chat windows (bus)
 */
import { SEL, readSelf } from '../core/compat.js';
import { asset, bus, el, isMuted, observe, setMuted, settings, t } from '../core/runtime.js';

function toolbarButton({ id, icon, label, title, onClick, pressed }) {
	return el(
		'button',
		{ class: 'slm-tbtn', type: 'button', title: title ?? label, 'aria-label': title ?? label, 'aria-pressed': pressed == null ? null : String(pressed), dataset: { slm: id }, onclick: onClick },
		el('span', { class: 'slm-tbtn__icon', style: `background-image:url("${asset(icon)}")` }),
		label ? el('span', { class: 'slm-tbtn__label' }, label) : null,
	);
}

function buildToolbar(root) {
	const click = (sel) => () => root.querySelector(sel)?.click();
	const muteBtn = toolbarButton({
		id: 'mute',
		icon: isMuted() ? 'icons/sound-off.svg' : 'icons/sound-on.svg',
		label: '',
		title: isMuted() ? t('unmute') : t('mute'),
		pressed: isMuted(),
		onClick: () => {
			setMuted(!isMuted());
			muteBtn.setAttribute('aria-pressed', String(isMuted()));
			muteBtn.title = isMuted() ? t('unmute') : t('mute');
			muteBtn.querySelector('.slm-tbtn__icon').style.backgroundImage = `url("${asset(isMuted() ? 'icons/sound-off.svg' : 'icons/sound-on.svg')}")`;
		},
	});
	return el(
		'div',
		{ class: 'slm-toolbar', role: 'toolbar' },
		toolbarButton({ id: 'add', icon: 'icons/add-contact.svg', label: t('addContact'), onClick: click(SEL.addFriendButton) }),
		toolbarButton({ id: 'group', icon: 'icons/group-chat.svg', label: t('newGroup'), onClick: click(SEL.createGroupChatButton) }),
		el('span', { class: 'slm-toolbar__spacer' }),
		muteBtn,
	);
}

export function startFriendsChrome(root) {
	// Toolbar: (re)insert whenever Steam re-renders the footer.
	const ensureToolbar = () => {
		const footer = root.querySelector(SEL.footer);
		if (footer && !footer.querySelector(':scope > .slm-toolbar')) footer.prepend(buildToolbar(root));
	};

	// Presence selector: handled in CSS (styles/friends/header.css) by
	// enlarging Steam's own status button, so no click forwarding is needed.

	// Evolution: clicking the "Group chats" title collapses/expands the list,
	// by clicking Steam's own (small) toggle. Steam also lets you drag that
	// title bar, so a press that moved is a drag, not a click.
	let pressAt = null;
	const onPress = (e) => {
		pressAt = e.target.closest?.(SEL.groupChatTitle) ? [e.clientX, e.clientY] : null;
	};
	const onTitleClick = (e) => {
		const title = e.target.closest?.(SEL.groupChatTitle);
		const from = pressAt;
		pressAt = null;
		if (!title || !from || settings().variant !== 'messenger-2026') return;
		if (Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 4) return;
		title.closest(SEL.groupChatSection)?.querySelector(SEL.groupChatToggle)?.click();
	};
	root.addEventListener('pointerdown', onPress, true);
	root.addEventListener('click', onTitleClick);

	// Own profile → chat windows (display picture in conversations).
	let lastSelf = '';
	const publishSelf = (force = false) => {
		const self = readSelf(document);
		if (!self) return;
		const sig = JSON.stringify(self);
		if (!force && sig === lastSelf) return;
		lastSelf = sig;
		bus.post('self', { self });
	};
	bus.on('self-request', () => publishSelf(true));

	const tick = () => {
		ensureToolbar();
		publishSelf();
	};
	// One observer for the whole Friends list subtree, throttled.
	observe(root, tick, { minInterval: 300, attributeFilter: ['class', 'src'] });
	tick();

	return () => {
		root.removeEventListener('pointerdown', onPress, true);
		root.removeEventListener('click', onTitleClick);
	};
}
