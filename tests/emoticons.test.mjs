// Unit tests for the emoticon tokenizer (pure logic, no Steam needed).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { EMOTICONS, tokenize } from '../scripts/modules/emoticons.js';

const codes = (text) => tokenize(text).filter((p) => typeof p !== 'string').map((p) => p.code);

test('replaces standalone codes', () => {
	assert.deepEqual(codes(':) hello :D'), [':)', ':D']);
	assert.deepEqual(codes('nice (Y)'), ['(Y)']);
	assert.deepEqual(codes('<3'), ['<3']);
});

test('keeps surrounding text intact', () => {
	const parts = tokenize('see you :) bye');
	assert.equal(parts.map((p) => (typeof p === 'string' ? p : p.code)).join(''), 'see you :) bye');
});

test('allows trailing punctuation', () => {
	assert.deepEqual(codes('great :)!'), [':)']);
	assert.deepEqual(codes('ok ;).'), [';)']);
});

test('does not touch URLs, times or code', () => {
	assert.deepEqual(codes('https://example.com/:p'), []);
	assert.deepEqual(codes('meet at 12:30'), []);
	assert.deepEqual(codes('a:)b'), []);
	assert.deepEqual(codes('f(x) = (y)z'), []);
	assert.deepEqual(codes('array[:D]'), []);
});

test('prefers the longest code', () => {
	assert.deepEqual(codes(':-) </3'), [':-)', '</3']);
});

test('adjacent codes separated by spaces', () => {
	assert.deepEqual(codes(':) :) :)'), [':)', ':)', ':)']);
});

test('every emoticon has an image', () => {
	for (const name of new Set(Object.values(EMOTICONS))) {
		const file = fileURLToPath(new URL(`../assets/emoticons/${name}.svg`, import.meta.url));
		assert.ok(existsSync(file), `missing ${name}.svg`);
	}
});
