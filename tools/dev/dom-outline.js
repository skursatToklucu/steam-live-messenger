// Evaluated inside a Steam window via tools/dev/cdp.mjs evalfile.
// Prints a class-only outline of the DOM (no text content, so friend names
// and messages never end up in logs). Repeated sibling structures are
// collapsed to keep the output readable.
(() => {
	const MAX_DEPTH = globalThis.__OUTLINE_DEPTH ?? 40;
	const root = document.querySelector(globalThis.__OUTLINE_ROOT ?? 'body');
	const out = [];
	const sig = (el) => el.tagName + '.' + [...el.classList].join('.');
	function walk(el, depth) {
		if (depth > MAX_DEPTH) return;
		const attrs = [];
		for (const a of ['role', 'type', 'data-tooltip-text', 'contenteditable', 'draggable']) {
			if (el.hasAttribute?.(a) && a !== 'data-tooltip-text') attrs.push(`${a}=${el.getAttribute(a)}`);
		}
		const cls = [...el.classList].join('.');
		const r = el.getBoundingClientRect();
		out.push(`${'  '.repeat(depth)}${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}${attrs.length ? ' [' + attrs.join(' ') + ']' : ''} ${Math.round(r.width)}x${Math.round(r.height)}`);
		const kids = [...el.children];
		let i = 0;
		while (i < kids.length) {
			const s = sig(kids[i]);
			let j = i + 1;
			while (j < kids.length && sig(kids[j]) === s) j++;
			walk(kids[i], depth + 1);
			if (j - i > 1) out.push(`${'  '.repeat(depth + 1)}... x${j - i - 1} more ${s.toLowerCase()}`);
			i = j;
		}
	}
	if (root) walk(root, 0);
	return out.join('\n');
})();
