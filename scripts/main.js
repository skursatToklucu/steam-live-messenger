/**
 * Steam Live Messenger — JavaScript entry.
 *
 * Loaded by Millennium as an ES module in every Friends/Chat window. Each
 * feature module is optional: if Steam's markup changes and a module can't
 * find what it needs, it simply does nothing and the CSS skin still works.
 */
import { SEL } from './core/compat.js';
import { disposeAll, onDispose, waitFor } from './core/runtime.js';

const VERSION = '1.0.1';

async function safe(name, fn) {
	try {
		await fn();
	} catch (e) {
		console.warn(`[SLM] module "${name}" disabled:`, e);
	}
}

export async function boot() {
	// One instance per window, even if Millennium re-injects the script.
	if (window.__slm) return;
	window.__slm = { version: VERSION, modules: [] };
	window.addEventListener('pagehide', disposeAll, { once: true });
	onDispose(() => delete window.__slm);

	const started = window.__slm.modules;

	// Every themed window (friends, chats, menus, dialogs) follows a style
	// picked with the style button, without reloading Steam's UI.
	await safe('style-live', async () => {
		const { startStyleLive } = await import('./core/style-live.js');
		startStyleLive();
		started.push('style-live');
	});

	// Friends list (also present when chats are docked into it).
	const friends = await waitFor(SEL.friendsRoot, document, 8000);
	if (friends) {
		await safe('friends-chrome', async () => {
			const { startFriendsChrome } = await import('./modules/friends-chrome.js');
			onDispose(startFriendsChrome(friends));
			started.push('friends-chrome');
		});
		await safe('style-switcher', async () => {
			const { startStyleSwitcher } = await import('./modules/style-switcher.js');
			startStyleSwitcher(friends);
			started.push('style-switcher');
		});
		await safe('presence-watch', async () => {
			const { startPresenceWatch } = await import('./modules/presence-watch.js');
			startPresenceWatch(friends);
			started.push('presence-watch');
		});
		await safe('music', async () => {
			const { startMusic } = await import('./modules/music.js');
			startMusic(friends);
			started.push('music');
		});
	}

	// Conversations (pop-up chat windows or docked chats).
	const chat = friends ? document.querySelector(SEL.chatRoot) : await waitFor(SEL.chatRoot, document, 8000);
	if (chat) {
		for (const [name, mod, fn] of [
			['conversation', './modules/conversation.js', 'startConversation'],
			['nudge', './modules/nudge.js', 'startNudge'],
			['emoticons', './modules/emoticons.js', 'startEmoticons'],
			['incoming', './modules/incoming.js', 'startIncoming'],
		]) {
			await safe(name, async () => {
				(await import(mod))[fn](chat);
				started.push(name);
			});
		}
	}

	console.info(`[SLM] Steam Live Messenger ${VERSION} ready:`, started.join(', ') || 'css only');
}
