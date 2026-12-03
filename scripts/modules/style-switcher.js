/**
 * Style switcher: the small paint button in the top-right corner of the
 * Friends list header, where Messenger 2009 kept its scene/colour button.
 *
 * It opens a short menu (Messenger 2009 / 2026 Evolution / 7.5). Choosing a
 * style applies it at once in every open Steam window (scripts/core/
 * style-live.js) and saves the theme's own "Style" setting through
 * Millennium's settings API (the same setting Millennium → Themes →
 * Configure changes), so it is still chosen after Steam restarts. No reload.
 * It never touches any other theme, plugin or Steam setting.
 */
import { SEL } from '../core/compat.js';
import { asset, el, observe, onDispose, settings, t } from '../core/runtime.js';
import { setLiveStyle } from '../core/style-live.js';

// Values of the "Style" condition in skin.json (tools/validate.mjs checks
// that every value here exists there).
export const STYLES = [
	{ value: 'Messenger 2009', variant: 'messenger-2009', label: 'style2009' },
	{ value: 'Messenger 2026 Evolution', variant: 'messenger-2026', label: 'style2026' },
	{ value: 'Messenger 7.5 (preview)', variant: 'messenger-75', label: 'style75' },
];
const CONDITION = 'Style';

// The theme's folder name, as Millennium serves it: .../v1/themes/<name>/...
function themeName() {
	return new URL('../../', import.meta.url).pathname.match(/\/themes\/([^/]+)\/?$/)?.[1] ?? 'steam-live-messenger';
}

// Millennium's API lives in Steam's main UI context, which opened this
// window. Same origin, so it is reachable through window.opener.
function millenniumApi() {
	try {
		const m = window.Millennium ?? window.opener?.Millennium;
		return typeof m?.callServerMethod === 'function' ? m : null;
	} catch {
		return null;
	}
}

// Apply now everywhere; save for next time. Returns false if it could only
// be applied for this session (Millennium's API not reachable).
async function applyStyle(style) {
	setLiveStyle(style.variant);
	const api = millenniumApi();
	if (!api) return false;
	await api.callServerMethod('core', 'Core_ChangeCondition', { theme: themeName(), newData: style.value, condition: CONDITION });
	return true;
}

export function startStyleSwitcher(root) {
	let button = null;
	let menu = null;

	const close = () => {
		menu?.remove();
		menu = null;
		button?.setAttribute('aria-expanded', 'false');
	};

	const open = () => {
		const current = settings().variant;
		const status = el('div', { class: 'slm-stylemenu__status', role: 'status' });
		const items = STYLES.map((s) =>
			el(
				'button',
				{
					class: 'slm-stylemenu__item',
					type: 'button',
					role: 'menuitemradio',
					'aria-checked': String(s.variant === current),
					onclick: async () => {
						if (s.variant === current) return close();
						let saved = false;
						try {
							saved = await applyStyle(s);
						} catch (e) {
							console.warn('[SLM] saving the style failed:', e);
						}
						// Applied either way; if it couldn't be saved, say where to.
						if (saved) close();
						else if (menu) status.textContent = t('styleUnavailable');
					},
				},
				el('span', { class: 'slm-stylemenu__check', 'aria-hidden': 'true' }),
				el('span', { class: 'slm-stylemenu__label' }, t(s.label)),
			),
		);
		menu = el('div', { class: 'slm-stylemenu', role: 'menu', 'aria-label': t('styleHeading') }, el('div', { class: 'slm-stylemenu__heading' }, t('styleHeading')), ...items, status);
		document.body.append(menu);
		const r = button.getBoundingClientRect();
		const w = menu.offsetWidth;
		menu.style.top = `${Math.round(r.bottom + 4)}px`;
		menu.style.left = `${Math.round(Math.max(6, Math.min(r.right - w, innerWidth - w - 6)))}px`;
		button.setAttribute('aria-expanded', 'true');
		(menu.querySelector('[aria-checked="true"]') ?? items[0]).focus();
	};

	const toggle = (e) => {
		e.stopPropagation();
		if (menu) close();
		else open();
	};

	const onDocDown = (e) => {
		if (menu && !menu.contains(e.target) && e.target !== button && !button?.contains(e.target)) close();
	};
	const onKey = (e) => {
		if (!menu) return;
		if (e.key === 'Escape') {
			close();
			button?.focus();
		} else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			const list = [...menu.querySelectorAll('.slm-stylemenu__item')];
			const i = list.indexOf(document.activeElement);
			list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length]?.focus();
			e.preventDefault();
		}
	};
	document.addEventListener('pointerdown', onDocDown, true);
	document.addEventListener('keydown', onKey, true);
	window.addEventListener('blur', close);

	// (Re)insert the button whenever Steam re-renders the header.
	const ensure = () => {
		const header = root.querySelector(SEL.selfContainer);
		if (!header) return;
		if (button?.isConnected && button.parentElement === header) return;
		button = el(
			'button',
			{
				class: 'slm-stylebtn',
				type: 'button',
				title: t('changeStyle'),
				'aria-label': t('changeStyle'),
				'aria-haspopup': 'menu',
				'aria-expanded': 'false',
				onclick: toggle,
			},
			el('span', { class: 'slm-stylebtn__icon', style: `background-image:url("${asset('icons/style.svg')}")` }),
		);
		header.append(button);
	};
	observe(root, ensure, { minInterval: 300, attributes: false });
	ensure();

	return onDispose(() => {
		close();
		button?.remove();
		document.removeEventListener('pointerdown', onDocDown, true);
		document.removeEventListener('keydown', onKey, true);
		window.removeEventListener('blur', close);
	});
}
