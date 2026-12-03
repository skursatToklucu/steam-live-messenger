// Evaluated in a Steam Friends/Chat window before taking README screenshots.
// Replaces every persona name and avatar with fictional ones, and every
// message body with a neutral sample line, so published screenshots never
// show real people or real conversations. Purely in-memory: reload the Steam
// UI (or restart Steam) afterwards and everything is back.
(() => {
	const FAKE = ['Geralt', 'Arthur', 'Ellie', 'Lara', 'Gordon', 'Alyx', 'Samus', 'Kratos', 'Aloy', 'Joel', 'Ciri', 'Yennefer', 'Marcus', 'Jill', 'Leon', 'Claire', 'Nathan', 'Chloe', 'Max', 'Faith', 'Corvo', 'Emily', 'Garrus', 'Tali', 'Liara', 'Shepard', 'Dante', 'Vergil', 'Bayek', 'Kassandra', 'Ezio', 'Altair', 'Edward', 'Connor', 'Isaac', 'Ellen', 'Adam', 'Eve', 'Talon', 'Nova', 'Rex', 'Kai', 'Mira', 'Zed', 'Ivy', 'Otto'];
	const SELF = 'You';
	const map = (globalThis.__slmAnon ??= new Map());
	const colors = ['#4a90d9', '#5cb85c', '#e8a23a', '#d9534f', '#8e6bc7', '#3bb3b3', '#c7578f', '#7a8b99'];
	// Names already handed out (so a second run is a no-op) and real names
	// on screen (so a fake never collides with a real person's name).
	const handedOut = () => new Set(map.values());
	const realNames = new Set([...document.querySelectorAll('.playerName, .speakerName')].map((e) => e.textContent.trim()));
	let cursor = 0;
	const nameFor = (real) => {
		if (map.has(real)) return map.get(real);
		if (handedOut().has(real)) return real;
		let fake;
		do fake = FAKE[cursor++ % FAKE.length] + (cursor > FAKE.length ? ` ${Math.ceil(cursor / FAKE.length)}` : '');
		while (realNames.has(fake) || handedOut().has(fake));
		map.set(real, fake);
		return fake;
	};
	const avatar = (seed) => {
		let h = 0;
		for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
		const c1 = colors[h % colors.length];
		const c2 = colors[(h >> 3) % colors.length];
		const letter = seed[0] ?? '?';
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient></defs><rect width="64" height="64" fill="url(#g)"/><circle cx="32" cy="26" r="12" fill="#fff" opacity=".85"/><path d="M10 64c0-14 10-22 22-22s22 8 22 22z" fill="#fff" opacity=".85"/><text x="58" y="60" font-family="Segoe UI" font-size="14" text-anchor="end" fill="#fff" opacity=".9">${letter}</text></svg>`;
		return 'data:image/svg+xml,' + encodeURIComponent(svg);
	};

	// You: from the Friends header, or from your own messages in a chat window.
	const selfName = (document.querySelector('.currentUserContainer .playerName') ?? document.querySelector('.ChatSpeaker.isCurrentUser .speakerName'))?.textContent.trim();
	if (selfName) map.set(selfName, SELF);

	// Every text node inside el (names can sit in nested spans, e.g. the
	// profile card's .personaName).
	const setText = (el, fn) => {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		const nodes = [];
		while (walker.nextNode()) nodes.push(walker.currentNode);
		for (const n of nodes) if (n.textContent.trim()) n.textContent = fn(n.textContent.trim());
	};
	const replaceNamesIn = (s) => {
		let out = s;
		for (const [real, fake] of [...map.entries()].sort((a, b) => b[0].length - a[0].length)) out = out.split(real).join(fake);
		return out;
	};

	// Pass 1: learn names from persona elements (contact rows, messages,
	// conversation header, profile hover card, dialog text).
	// (.nameWidthLabel: Steam's hidden copy of names it uses to measure them.)
	const PERSONA = '.playerName, .speakerName, .slm-convo-header__name, .miniProfile .personaName, .DialogHighlight, .nameWidthLabel';
	for (const el of document.querySelectorAll(PERSONA)) {
		const t = el.textContent.trim();
		if (t) nameFor(t);
	}
	// Pass 2: replace text.
	for (const el of document.querySelectorAll(PERSONA)) setText(el, (t) => nameFor(t));
	// Group chat names: "A, B ve C" / "A, B and 2 more" -> every person replaced.
	const listSep = /(, | ve | and | \+ )/;
	for (const el of document.querySelectorAll('.chatRoomName, .ChatTabContent_ChatRoomName, .chatRoomGroupHeaderName')) {
		setText(el, (t) => t.split(listSep).map((part) => (listSep.test(part) || /^\d+ (daha|more)$/.test(part) ? part : nameFor(part))).join(''));
	}
	for (const el of document.querySelectorAll('.slm-popup__text, .FriendChatTypingNotification, .chatRoomGroupHeaderTagline')) setText(el, (t) => replaceNamesIn(t));
	for (const el of document.querySelectorAll('.ChatRoomGroupAvatar_initials')) setText(el, () => 'Gr');
	// Third-party artwork (album covers, game icons) is swapped for neutral
	// project-made art, so published images only show what the project owns.
	// A watcher keeps doing it when the track (and its cover) changes.
	const cover = (seed) => {
		let h = 7;
		for (const ch of seed) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
		const hues = [[205, 265], [160, 210], [20, 330], [280, 200], [35, 190]][h % 5];
		const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="a" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hues[0]},70%,62%)"/><stop offset="1" stop-color="hsl(${hues[1]},65%,38%)"/></linearGradient></defs><rect width="64" height="64" fill="url(#a)"/><circle cx="${18 + (h % 28)}" cy="${20 + ((h >> 4) % 24)}" r="${14 + (h % 9)}" fill="#fff" opacity=".22"/><circle cx="46" cy="44" r="${8 + ((h >> 3) % 10)}" fill="#fff" opacity=".16"/><path d="M0 ${40 + (h % 12)}Q32 ${28 + ((h >> 2) % 16)} 64 ${44 + ((h >> 5) % 10)}V64H0z" fill="#000" opacity=".14"/></svg>`;
		return 'data:image/svg+xml,' + encodeURIComponent(svg);
	};
	const gameIcon = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#3d6a99"/><path d="M9 12h14a5 5 0 0 1 4.6 7l-1.3 3a2.5 2.5 0 0 1-4.2.6L20 20h-8l-2.1 2.6a2.5 2.5 0 0 1-4.2-.6l-1.3-3A5 5 0 0 1 9 12z" fill="#fff"/><path d="M10.5 15.5v3M9 17h3" stroke="#3d6a99" stroke-width="1.6" stroke-linecap="round"/><circle cx="21.5" cy="16" r="1.2" fill="#3d6a99"/><circle cx="23.5" cy="18.2" r="1.2" fill="#3d6a99"/></svg>');
	const swapArt = () => {
		const title = document.querySelector('.slm-music__title')?.textContent || 'cover';
		const c = cover(title);
		for (const img of document.querySelectorAll('.slm-music__art img')) {
			if (img.getAttribute('src') !== c) img.setAttribute('src', c);
			// The player marks the art "empty" while it waits for a new cover.
			const box = img.closest('.slm-music__art');
			if (box && box.dataset.empty !== 'false') box.dataset.empty = 'false';
		}
		for (const img of document.querySelectorAll('img.groupIcon')) if (img.getAttribute('src') !== gameIcon) img.setAttribute('src', gameIcon);
	};
	swapArt();
	if (!globalThis.__slmArtWatch) {
		globalThis.__slmArtWatch = new MutationObserver(swapArt);
		globalThis.__slmArtWatch.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['src'] });
	}
	// Profile card: a friend's showcased badge (name, XP) is a detail of a real
	// profile, so it is hidden; the generic Steam Level row stays.
	for (const el of document.querySelectorAll('.miniProfile .favoriteBadgeIcon')) {
		const box = el.closest('.miniProfileFeaturedContainer');
		if (box) box.style.display = 'none';
	}
	// Message bodies: never publish a real conversation. Each message is
	// replaced by a neutral sample line (emoticon codes render as usual).
	const SAMPLES = ['Hey! Long time no see :)', 'Up for a game tonight?', 'Sure, after dinner (Y)', 'I found my old Messenger display picture, lol', 'Nudge me when you are online!', 'Haha, 2009 called :D'];
	let sample = 0;
	for (const el of document.querySelectorAll('.ChatMessageBlock .msgText')) {
		if (el.dataset.slmAnon) continue;
		el.dataset.slmAnon = '1';
		el.textContent = SAMPLES[sample++ % SAMPLES.length];
	}
	// Avatars.
	for (const img of document.querySelectorAll('img.avatar, img.MultiAvatar, .slm-dp img, .slm-popup__dp img, img.avatarFrameImg')) {
		if (img.classList.contains('avatarFrameImg')) {
			img.style.visibility = 'hidden';
			continue;
		}
		const row = img.closest('.friend, .ChatMessageBlock, .currentUserContainer, .ChatTab, .slm-dp, .slm-popup, .ChatRoomListGroupItem, .miniProfileHoverInner');
		const label = row?.querySelector('.playerName, .speakerName, .chatRoomName, .slm-popup__text, .personaName')?.textContent.trim() ?? img.src;
		img.src = avatar((label || 'x') + (img.className.includes('Index') ? img.className : ''));
		img.removeAttribute('srcset');
	}
	return [...map.values()].length + ' names anonymized';
})();
