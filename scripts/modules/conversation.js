/**
 * Conversation window chrome for 1:1 chats: contact header with action
 * toolbar, display-picture column (contact + you) and the status bar
 * ("Last message received at …" / "… is typing").
 *
 * Every action button forwards to Steam's own control, so sending files,
 * inviting and voice keep using Steam's native flows.
 */
import { SEL, lastIncomingTime, ownAvatarFromChat, readActiveChat, typingState } from '../core/compat.js';
import { asset, bus, el, observe, presenceLabel, t } from '../core/runtime.js';

const PLACEHOLDER = () => asset('icons/dp-placeholder.svg');

const roster = new Map(); // name -> {presence, game, label, avatar}
let self = null;
let statusOverride = null; // {text, until}

bus.on('roster', ({ friends }) => {
	roster.clear();
	for (const f of friends ?? []) roster.set(f.name, f);
	scheduleUpdate?.();
});
bus.on('self', (m) => {
	self = m.self;
	scheduleUpdate?.();
});

let scheduleUpdate = null;

// Ask the Friends list window for data at most every few seconds.
const asked = new Map();
function ask(type, everyMs = 5000) {
	const now = Date.now();
	if (now - (asked.get(type) ?? 0) < everyMs) return;
	asked.set(type, now);
	bus.post(type);
}

export function setStatusOverride(text, ms = 4000) {
	statusOverride = { text, until: Date.now() + ms };
	scheduleUpdate?.();
	setTimeout(() => scheduleUpdate?.(), ms + 50);
}

function actionButton(id, icon, label, onClick) {
	return el(
		'button',
		{ class: 'slm-tbtn', type: 'button', title: label, 'aria-label': label, dataset: { slm: id }, onclick: onClick },
		el('span', { class: 'slm-tbtn__icon', style: `background-image:url("${asset(icon)}")` }),
		el('span', { class: 'slm-tbtn__label' }, label),
	);
}

function buildHeader(win) {
	const forward = (sel) => () => win.querySelector(sel)?.click();
	return el(
		'div',
		{ class: 'slm-convo-header' },
		el(
			'div',
			{ class: 'slm-convo-header__who' },
			el('span', { class: 'slm-orb slm-convo-header__orb' }),
			el(
				'div',
				{ class: 'slm-convo-header__text' },
				el('div', {}, el('span', { class: 'slm-convo-header__name' }), el('span', { class: 'slm-convo-header__status' })),
				el('div', { class: 'slm-convo-header__activity' }),
			),
		),
		el(
			'div',
			{ class: 'slm-actionbar', role: 'toolbar' },
			actionButton('invite', 'icons/invite.svg', t('invite'), forward(SEL.inviteButton)),
			actionButton('files', 'icons/send-file.svg', t('sendFiles'), forward(SEL.chatFileInput)),
			actionButton('voice', 'icons/sound-on.svg', t('voice'), forward(SEL.voiceToggle)),
		),
	);
}

function buildDpColumn() {
	const img = (cls) => el('span', { class: `slm-dp ${cls}` }, el('img', { alt: '', src: PLACEHOLDER(), onerror: (e) => (e.target.src = PLACEHOLDER()) }));
	return el('div', { class: 'slm-dp-column', 'aria-hidden': 'true' }, img('slm-dp--contact'), img('slm-dp--self'));
}

function setText(node, value) {
	if (node && node.textContent !== value) node.textContent = value;
}

function setImg(img, src) {
	const want = src || PLACEHOLDER();
	if (img && img.getAttribute('src') !== want) img.setAttribute('src', want);
}

function update(doc) {
	const chat = readActiveChat(doc);
	if (!chat) return;
	const { win } = chat;

	// Status bar for every conversation (1:1 and group).
	let bar = win.querySelector(':scope > .slm-statusbar');
	if (!bar) {
		bar = el('div', { class: 'slm-statusbar', role: 'status', 'aria-live': 'polite' });
		win.append(bar);
	}
	const typing = typingState(win);
	if (statusOverride && Date.now() < statusOverride.until) {
		bar.dataset.kind = 'info';
		setText(bar, statusOverride.text);
	} else if (typing) {
		bar.dataset.kind = 'typing';
		setText(bar, typing);
	} else {
		const time = lastIncomingTime(win);
		bar.dataset.kind = 'idle';
		setText(bar, time ? t('lastReceived', { time }) : '');
	}

	if (chat.kind !== 'friend') {
		win.querySelector(':scope > .slm-convo-header')?.remove();
		win.querySelector(':scope > .slm-dp-column')?.remove();
		return;
	}

	let header = win.querySelector(':scope > .slm-convo-header');
	if (!header) {
		header = buildHeader(win);
		win.prepend(header);
	}
	let column = win.querySelector(':scope > .slm-dp-column');
	if (!column) {
		column = buildDpColumn();
		header.after(column);
	}

	const info = roster.get(chat.name);
	if (!info) ask('roster-request');
	const presence = info?.presence ?? chat.presence;

	setText(header.querySelector('.slm-convo-header__name'), chat.name);
	setText(header.querySelector('.slm-convo-header__status'), `(${presenceLabel(presence)})`);
	header.querySelector('.slm-orb').dataset.presence = presence;
	const activity = header.querySelector('.slm-convo-header__activity');
	const playing = presence === 'ingame' && info?.game;
	activity.dataset.playing = String(!!playing);
	setText(activity, playing ? info.game : info?.label && info.label !== chat.name ? info.label : '');

	const voice = win.querySelector(SEL.voiceToggle);
	const voiceBtn = header.querySelector('[data-slm="voice"]');
	voiceBtn.disabled = !voice || voice.classList.contains(SEL.voiceDisabledClass);
	// Steam explains why voice is unavailable (e.g. the friend is offline).
	const voiceTip = voiceBtn.disabled ? voice?.getAttribute('title') || t('voice') : t('voice');
	if (voiceBtn.title !== voiceTip) voiceBtn.title = voiceTip;
	header.querySelector('[data-slm="invite"]').hidden = !win.querySelector(SEL.inviteButton);
	header.querySelector('[data-slm="files"]').hidden = !win.querySelector(SEL.chatFileInput);

	const contactDp = column.querySelector('.slm-dp--contact');
	contactDp.dataset.presence = presence;
	setImg(contactDp.querySelector('img'), chat.avatar);

	const selfDp = column.querySelector('.slm-dp--self');
	if (!self) ask('self-request');
	selfDp.dataset.presence = self?.presence ?? 'online';
	setImg(selfDp.querySelector('img'), self?.avatar || ownAvatarFromChat(win));
}

export function startConversation(root) {
	const doc = root.ownerDocument;
	let queued = false;
	scheduleUpdate = () => {
		if (queued) return;
		queued = true;
		requestAnimationFrame(() => {
			queued = false;
			update(doc);
		});
	};
	// One observer for the whole chat frame: tabs, history, typing state.
	observe(root, scheduleUpdate, { minInterval: 150, characterData: true });
	ask('self-request', 0);
	ask('roster-request', 0);
	update(doc);
}
