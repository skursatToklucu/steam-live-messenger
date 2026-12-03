// Unit tests for the provider-neutral media model.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Lru, controlsFor, formatTime, formatTrack, pickSession, progressAt, subtitle } from '../scripts/core/media-model.js';

const S = (id, kind, status, extra = {}) => ({
	id,
	kind,
	status,
	title: `${id} title`,
	artist: `${id} artist`,
	album: `${id} album`,
	controls: { play: true, pause: true, toggle: true, next: true, previous: true, seek: true },
	timeline: { position: 0, start: 0, end: 200000, rate: 1, updatedAt: 0 },
	...extra,
});

test('auto: playing OS-current session wins', () => {
	const st = { current: 'b', sessions: [S('a', 'browser', 'playing'), S('b', 'spotify', 'playing')] };
	assert.equal(pickSession(st).id, 'b');
});

test('auto: a playing session beats a paused current one', () => {
	const st = { current: 'b', sessions: [S('a', 'browser', 'playing'), S('b', 'spotify', 'paused')] };
	assert.equal(pickSession(st).id, 'a');
});

test('preferred source wins when present, falls back otherwise', () => {
	const st = { current: 'a', sessions: [S('a', 'browser', 'playing'), S('b', 'spotify', 'paused')] };
	assert.equal(pickSession(st, 'spotify').id, 'b');
	assert.equal(pickSession(st, 'vlc').id, 'a');
});

test('closed or empty sessions are ignored', () => {
	assert.equal(pickSession({ sessions: [S('a', 'spotify', 'closed')] }), null);
	assert.equal(pickSession({ sessions: [S('a', 'spotify', 'playing', { title: '', artist: '' })] }), null);
	assert.equal(pickSession(null), null);
});

test('display formats', () => {
	const s = { title: 'Ghost of Perdition', artist: 'Opeth', album: 'Ghost Reveries' };
	assert.equal(formatTrack(s, 'artist-track'), 'Opeth — Ghost of Perdition');
	assert.equal(formatTrack(s, 'track-artist'), 'Ghost of Perdition — Opeth');
	assert.equal(formatTrack(s, 'artist-track-album'), 'Opeth — Ghost of Perdition (Ghost Reveries)');
	assert.equal(formatTrack({ title: 'Only title' }), 'Only title');
	assert.equal(subtitle(s), 'Opeth — Ghost Reveries');
});

test('untrusted text is returned as-is for textContent (no HTML handling)', () => {
	const s = { title: '<img src=x onerror=alert(1)>', artist: 'A&B' };
	assert.equal(formatTrack(s), 'A&B — <img src=x onerror=alert(1)>');
});

test('progress extrapolates while playing and clamps', () => {
	const s = S('a', 'spotify', 'playing', { timeline: { position: 60000, start: 0, end: 200000, rate: 1, updatedAt: 1000 } });
	assert.equal(progressAt(s, 11000).positionMs, 70000);
	assert.equal(progressAt(s, 999999999).fraction, 1);
	const paused = { ...s, status: 'paused' };
	assert.equal(progressAt(paused, 11000).positionMs, 60000);
	assert.equal(progressAt({ ...s, timeline: { ...s.timeline, end: 0 } }), null);
});

test('time formatting', () => {
	assert.equal(formatTime(0), '0:00');
	assert.equal(formatTime(196133), '3:16');
	assert.equal(formatTime(3723000), '1:02:03');
	assert.equal(formatTime(NaN), '0:00');
});

test('controls follow capabilities', () => {
	const c = controlsFor(S('a', 'spotify', 'playing', { controls: { play: true, pause: false, toggle: false, next: false, previous: true, seek: false } }));
	assert.equal(c.next, false);
	assert.equal(c.previous, true);
	assert.equal(c.toggle, false); // playing but cannot pause or toggle
	const d = controlsFor(S('a', 'spotify', 'paused', { controls: { play: true, pause: false, toggle: true, next: true, previous: true, seek: true } }));
	assert.equal(d.toggle, true);
	assert.equal(d.toggleAction, 'toggle');
});

test('LRU stays bounded', () => {
	const l = new Lru(2);
	l.set('a', 1);
	l.set('b', 2);
	l.get('a');
	l.set('c', 3);
	assert.equal(l.size, 2);
	assert.equal(l.get('b'), undefined);
	assert.equal(l.get('a'), 1);
});
