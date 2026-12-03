/**
 * Live style switching, without reloading Steam's UI.
 *
 * Millennium injects the chosen style's stylesheet (styles/themes/<style>/
 * variant.css) when a window opens, and keeps using the setting it loaded
 * until Steam's UI reloads. To switch instantly, the style switcher:
 *   1. saves the setting in Millennium (so the next start uses it),
 *   2. records the choice on Steam's main UI window (window.opener of every
 *      friends window, menu and dialog), and
 *   3. tells open windows over the bus.
 * Every window then swaps the variant <link> itself. Windows opened later in
 * the same session read the record when they start. When Steam's UI reloads,
 * the record is gone with the main window and Millennium's saved setting
 * takes over again, so the two can never disagree for long.
 */
import { bus, onDispose } from './runtime.js';

// Style id (--slm-variant) → stylesheet, relative to the theme root.
const VARIANT_FILES = {
	'messenger-2009': null,
	'messenger-2026': 'styles/themes/messenger-2026/variant.css',
	'messenger-75': 'styles/themes/messenger-75/variant.css',
};
const ROOT = new URL('../../', import.meta.url).href;

// Steam's main UI context: follow the openers up (a menu is opened by the
// Friends window, which was opened by the main UI context).
function host() {
	let w = window;
	try {
		for (let i = 0; i < 5 && w.opener && w.opener !== w && w.opener.location.origin === location.origin; i++) w = w.opener;
	} catch {}
	return w;
}

export function liveStyle() {
	try {
		return host().__slmStyle ?? null;
	} catch {
		return null;
	}
}

const plain = (href) => href.split(/[?#]/)[0];
const variantLinks = () =>
	[...document.querySelectorAll('link[rel="stylesheet"]')].filter((l) => l.href.startsWith(ROOT) && /\/styles\/themes\/[^/]+\/variant\.css$/.test(plain(l.href)));

/** Make this window use `variant`'s stylesheet (or none for 2009). */
export function applyVariant(variant) {
	if (!(variant in VARIANT_FILES)) return;
	const file = VARIANT_FILES[variant];
	const wantHref = file ? new URL(file, ROOT).href : null;
	const links = variantLinks();
	const wanted = wantHref ? links.find((l) => plain(l.href) === wantHref) : null;
	const others = links.filter((l) => l !== wanted);
	const done = () => {
		for (const l of others) l.remove();
		window.dispatchEvent(new Event('slm-style-changed'));
	};

	if (wantHref && !wanted) {
		// Same place and id as Millennium's own link; drop the old one only
		// once the new one has loaded, so nothing flashes unstyled.
		const main = [...document.querySelectorAll('link[rel="stylesheet"]')].find((l) => l.href.startsWith(ROOT) && /friends\.custom\.css$/.test(plain(l.href)));
		const link = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: wantHref, id: 'millennium-injected' });
		link.addEventListener('load', done, { once: true });
		link.addEventListener('error', () => link.remove(), { once: true });
		document.head.insertBefore(link, main ?? null);
		return;
	}
	if (!others.length) return;
	if (!wanted || wanted.sheet) done();
	else wanted.addEventListener('load', done, { once: true });
}

/** Called by the style switcher after saving the setting. */
export function setLiveStyle(variant) {
	try {
		host().__slmStyle = variant;
	} catch {}
	applyVariant(variant);
	bus.post('style-live', { variant });
}

/** Runs in every themed window (friends, chats, menus, dialogs). */
export function startStyleLive() {
	const sync = () => {
		const v = liveStyle();
		if (v) applyVariant(v);
	};
	sync();
	bus.on('style-live', (m) => applyVariant(m.variant));
	// Millennium may (re)insert its own link later; keep the live choice.
	const mo = new MutationObserver(sync);
	mo.observe(document.head, { childList: true });
	onDispose(() => mo.disconnect());
}
