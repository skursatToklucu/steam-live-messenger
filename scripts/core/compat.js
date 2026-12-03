/**
 * Steam compatibility layer.
 *
 * EVERY Steam DOM selector and every assumption about Steam's markup used by
 * the JavaScript modules lives in this file. When a Steam client update
 * breaks something, this is the only file that should need changes.
 *
 * Verified against Steam client build 1794536281 (Nov 2026) with
 * Millennium 3.6.3. See docs/COMPATIBILITY.md for the full table.
 *
 * Rules:
 *  - Prefer Steam's readable, long-lived class names (e.g. `friendlist`,
 *    `chatWindow`). Never depend on hashed CSS-module names (`_3xUpb5…`).
 *  - Never read text that Steam localises to make decisions; use classes.
 *  - Every helper must tolerate missing nodes and return null/[]/defaults.
 */

export const SEL = Object.freeze({
	// Friends list window
	friendsRoot: '.friendlist',
	friendsListContainer: '.friendlistListContainer',
	selfContainer: '.currentUserContainer',
	selfName: '.currentUserContainer .playerName',
	selfAvatarImg: '.currentUserAvatar img.avatar',
	selfLabelHolder: '.currentUserContainer .labelHolder',
	friendsHeader: '.friendListHeaderContainer',
	selfDnd: '.SVGIcon_DoNotDisturb',
	friendRow: '.friendlistListContainer .friend',
	rowName: '.playerName',
	rowAvatarImg: 'img.avatar',
	rowAvatarHolder: '.avatarHolder',
	rowGameName: '.richPresenceLabel.gameName',
	rowPresenceLabel: '.richPresenceLabel',
	unreadRow: '.unreadFriend',
	unreadCount: '.FriendMessageCount',
	footer: '.friendListFooter',
	addFriendButton: '.friendListButton.addFriendButton',
	createGroupChatButton: '.createChatRoomButton',
	groupChatSection: '.FriendsListChatSection',
	groupChatTitle: '.FriendsListChatSection .groupChatSectionTitle',
	groupChatToggle: '.ToggleGroupChatList', // Steam's collapse button; adds .Collapsed to the section

	// Chat windows (pop-up or docked)
	chatRoot: '.multiChatDialog',
	chatDialogs: '.chatDialogs',
	chatWindow: '.chatWindow',
	chatTab: '.ChatTab',
	chatTabActive: '.ChatTab.Active',
	chatTabFriendContent: '.ChatTabContent_Friend',
	chatTabRoomContent: '.ChatTabContent_ChatRoom',
	chatContents: '.ChatRoomGroupDialog_contents',
	chatHistory: '.chatHistory',
	messageBlock: '.ChatMessageBlock',
	messageSpeaker: '.ChatSpeaker',
	selfSpeakerClass: 'isCurrentUser',
	message: '.msg:not(.timeDivision)',
	messageText: '.msgText',
	messageTextSpan: ':scope > span[bbcode-text]',
	speakerTimeStamp: '.speakerTimeStamp',
	typingNotification: '.FriendChatTypingNotification',
	typingActiveClass: 'FriendIsTyping',
	chatEntry: '.chatEntry',
	chatForm: 'form.chatEntryControls',
	chatFileInput: 'form.chatEntryControls input[type="file"]',
	chatTextarea: '.chatTextarea',
	inviteButton: '.inviteAnotherFriendButton',
	voiceToggle: '.VoiceToggle',
	voiceDisabledClass: 'Disabled',
});

/**
 * Presence from Steam's class names. Steam marks rows / avatar holders with
 * `online`, `ingame`, `offline` and `awayOrSnooze` (combined with the first
 * two). Do-Not-Disturb is only exposed for *your own* status.
 * @returns {'online'|'ingame'|'away'|'offline'}
 */
export function presenceFromClassList(el) {
	if (!el?.classList) return 'offline';
	const c = el.classList;
	if (c.contains('awayOrSnooze')) return 'away';
	if (c.contains('ingame')) return 'ingame';
	if (c.contains('online')) return 'online';
	return 'offline';
}

export function selfPresence(doc = document) {
	const box = doc.querySelector(SEL.selfContainer);
	if (!box) return null;
	if (box.querySelector(SEL.selfDnd)) return 'busy';
	const holder = box.querySelector(SEL.rowAvatarHolder);
	const p = presenceFromClassList(holder);
	if (p === 'away') return 'away';
	return presenceFromClassList(box);
}

const text = (el) => (el?.textContent ?? '').replace(/\s+/g, ' ').trim();

/**
 * Steam avatar URLs: https://avatars.<cdn>.steamstatic.com/<hash>[_medium|_full].jpg
 * Returns the 184px variant when the pattern matches, otherwise the input.
 */
export function fullAvatarUrl(src) {
	if (!src) return '';
	return /\/[0-9a-f]{40}(_medium|_full)?\.jpg(\?.*)?$/i.test(src) ? src.replace(/(_medium|_full)?\.jpg/i, '_full.jpg') : src;
}

/** Snapshot of one contact row in the Friends list. */
export function readFriendRow(row) {
	const name = text(row.querySelector(SEL.rowName));
	if (!name) return null;
	const presence = presenceFromClassList(row);
	const game = row.classList.contains('ingame') ? text(row.querySelector(SEL.rowGameName)) : '';
	const label = text(row.querySelector(SEL.rowPresenceLabel));
	const avatar = row.querySelector(SEL.rowAvatarImg)?.src ?? '';
	// Display names are not unique; the avatar hash disambiguates friends
	// who share a name. (Steam exposes no SteamID in the list markup.)
	const key = `${name}|${avatar.match(/[0-9a-f]{40}/i)?.[0] ?? ''}`;
	return { key, name, presence, game, label, avatar };
}

export function readFriendRows(doc = document) {
	const out = [];
	for (const row of doc.querySelectorAll(SEL.friendRow)) {
		const info = readFriendRow(row);
		if (info) out.push({ row, ...info });
	}
	return out;
}

export function readSelf(doc = document) {
	const name = text(doc.querySelector(SEL.selfName));
	if (!name) return null;
	return {
		name,
		presence: selfPresence(doc),
		avatar: fullAvatarUrl(doc.querySelector(SEL.selfAvatarImg)?.src ?? ''),
	};
}

export function findFriendRowByName(name, doc = document) {
	for (const row of doc.querySelectorAll(SEL.friendRow)) {
		if (text(row.querySelector(SEL.rowName)) === name) return row;
	}
	return null;
}

/** Steam opens a conversation on double-click of a contact row. */
export function openConversation(row) {
	row?.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: row.ownerDocument.defaultView }));
}

export function unreadCountOf(row) {
	const n = parseInt(text(row.closest(SEL.unreadRow)?.querySelector(SEL.unreadCount)), 10);
	return Number.isFinite(n) ? n : 0;
}

/* ---- Chat windows ---------------------------------------------------- */

/** Info about the active tab in a chat window, or null. */
export function readActiveChat(doc = document) {
	const tab = doc.querySelector(SEL.chatTabActive);
	const win = [...doc.querySelectorAll(SEL.chatWindow)].find((w) => w.childElementCount > 0 && w.offsetParent !== null);
	if (!win) return null;
	const friendTab = tab?.querySelector(SEL.chatTabFriendContent);
	if (friendTab) {
		const f = friendTab.querySelector('.friend');
		return {
			kind: 'friend',
			win,
			tab,
			name: text(friendTab.querySelector(SEL.rowName)),
			presence: presenceFromClassList(f),
			avatar: fullAvatarUrl(friendTab.querySelector(SEL.rowAvatarImg)?.src ?? ''),
		};
	}
	// No tab strip (single docked chat) or a group chat.
	return { kind: tab?.querySelector(SEL.chatTabRoomContent) ? 'room' : 'unknown', win, tab, name: '', presence: 'online', avatar: '' };
}

export function isOwnBlock(block) {
	return !!block.querySelector(`${SEL.messageSpeaker}.${SEL.selfSpeakerClass}`) || !!block.querySelector(`.msg.${SEL.selfSpeakerClass}`);
}

export function lastIncomingTime(win) {
	const blocks = win.querySelectorAll(SEL.messageBlock);
	for (let i = blocks.length - 1; i >= 0; i--) {
		if (!isOwnBlock(blocks[i])) return text(blocks[i].querySelector(SEL.speakerTimeStamp));
	}
	return '';
}

export function ownAvatarFromChat(win) {
	const img = win?.querySelector(`${SEL.messageSpeaker}.${SEL.selfSpeakerClass} img.avatar`);
	return fullAvatarUrl(img?.src ?? '');
}

export function typingState(win) {
	const n = win?.querySelector(SEL.typingNotification);
	return n && n.classList.contains(SEL.typingActiveClass) ? text(n) : '';
}
