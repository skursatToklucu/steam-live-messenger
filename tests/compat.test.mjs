// Unit tests for the Steam compatibility helpers that don't need a DOM.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullAvatarUrl, presenceFromClassList } from '../scripts/core/compat.js';

const el = (...classes) => ({ classList: { contains: (c) => classes.includes(c) } });

test('presence from Steam classes', () => {
	assert.equal(presenceFromClassList(el('friend', 'online')), 'online');
	assert.equal(presenceFromClassList(el('friend', 'ingame')), 'ingame');
	assert.equal(presenceFromClassList(el('friend', 'online', 'awayOrSnooze')), 'away');
	assert.equal(presenceFromClassList(el('friend', 'ingame', 'awayOrSnooze')), 'away');
	assert.equal(presenceFromClassList(el('friend', 'offline')), 'offline');
	assert.equal(presenceFromClassList(null), 'offline');
});

test('avatar URLs upgrade to the 184px variant', () => {
	const h = 'a'.repeat(40);
	assert.equal(fullAvatarUrl(`https://avatars.steamstatic.com/${h}.jpg`), `https://avatars.steamstatic.com/${h}_full.jpg`);
	assert.equal(fullAvatarUrl(`https://avatars.fastly.steamstatic.com/${h}_medium.jpg`), `https://avatars.fastly.steamstatic.com/${h}_full.jpg`);
	assert.equal(fullAvatarUrl(`https://avatars.steamstatic.com/${h}_full.jpg`), `https://avatars.steamstatic.com/${h}_full.jpg`);
});

test('non-Steam avatar URLs are left alone', () => {
	assert.equal(fullAvatarUrl('data:image/svg+xml,abc'), 'data:image/svg+xml,abc');
	assert.equal(fullAvatarUrl(''), '');
	assert.equal(fullAvatarUrl(undefined), '');
});
