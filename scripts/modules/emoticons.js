/**
 * Emoticon substitution — display only.
 *
 * Messages are never changed: they are sent, stored and copied as plain
 * text. For each rendered message text that contains a smiley code, we add
 * a sibling "render" span showing the pictures and hide Steam's original
 * span with CSS. Steam's own nodes are not modified, so React keeps working
 * and turning the feature off (or a Steam update) simply shows the original.
 *
 * Each picture keeps its text code inside it (visually hidden), so selecting
 * and copying a message still yields ":)" and friends.
 */
import { SEL } from '../core/compat.js';
import { asset, el, observe, settings } from '../core/runtime.js';

// code -> image name. Longer codes are matched first.
export const EMOTICONS = {
	':)': 'smile', ':-)': 'smile',
	':(': 'sad', ':-(': 'sad',
	';)': 'wink', ';-)': 'wink',
	':D': 'grin', ':-D': 'grin',
	':P': 'tongue', ':-P': 'tongue', ':p': 'tongue', ':-p': 'tongue',
	':O': 'surprised', ':-O': 'surprised', ':o': 'surprised', ':-o': 'surprised',
	':@': 'angry', ':-@': 'angry',
	'8-)': 'cool', '(H)': 'cool', '(h)': 'cool',
	':$': 'blush', ':-$': 'blush',
	':S': 'confused', ':-S': 'confused', ':s': 'confused', ':-s': 'confused',
	':|': 'neutral', ':-|': 'neutral',
	":'(": 'crying',
	'(L)': 'heart', '(l)': 'heart', '<3': 'heart',
	'(U)': 'brokenheart', '(u)': 'brokenheart', '</3': 'brokenheart',
	'(Y)': 'thumbsup', '(y)': 'thumbsup',
	'(N)': 'thumbsdown', '(n)': 'thumbsdown',
	'(*)': 'star',
	'(C)': 'coffee', '(c)': 'coffee',
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const CODES = Object.keys(EMOTICONS).sort((a, b) => b.length - a.length);
// A code must stand alone: start of text or whitespace before it, and end
// of text, whitespace or light punctuation after it. This keeps URLs
// (http://…), times (12:30) and code snippets intact.
export const PATTERN = new RegExp(`(^|\\s)(${CODES.map(escape).join('|')})(?=$|\\s|[.,!?])`, 'g');

/** Split text into strings and {code, name} tokens. Exported for tests. */
export function tokenize(text) {
	const out = [];
	let last = 0;
	PATTERN.lastIndex = 0;
	for (let m; (m = PATTERN.exec(text)); ) {
		const start = m.index + m[1].length;
		if (start > last) out.push(text.slice(last, start));
		out.push({ code: m[2], name: EMOTICONS[m[2]] });
		last = start + m[2].length;
	}
	if (last < text.length) out.push(text.slice(last));
	return out;
}

function render(textSpan) {
	const text = textSpan.textContent;
	const parts = tokenize(text);
	if (!parts.some((p) => typeof p !== 'string')) return null;
	return el(
		'span',
		{ class: 'slm-emo-render', dataset: { src: text } },
		parts.map((p) =>
			typeof p === 'string'
				? p
				: el('span', { class: 'slm-emo', title: p.code, role: 'img', 'aria-label': p.code, style: `background-image:url("${asset(`emoticons/${p.name}.svg`)}")` }, p.code),
		),
	);
}

function processMessage(msgText) {
	// Only plain-text spans (no links, mentions or embeds inside).
	const span = msgText.querySelector(SEL.messageTextSpan);
	const existing = msgText.querySelector(':scope > .slm-emo-render');
	if (!span || span.childElementCount > 0) {
		existing?.remove();
		return;
	}
	if (existing && existing.dataset.src === span.textContent) return;
	existing?.remove();
	const out = render(span);
	if (out) span.after(out);
}

export function startEmoticons(root) {
	const scan = () => {
		if (!settings().emoticons) {
			for (const n of root.querySelectorAll('.slm-emo-render')) n.remove();
			return;
		}
		for (const m of root.querySelectorAll(`${SEL.chatHistory} ${SEL.messageText}`)) processMessage(m);
	};
	observe(root, scan, { minInterval: 120, attributes: false, characterData: true });
	scan();
}
