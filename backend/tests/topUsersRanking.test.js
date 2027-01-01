'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { rankTopUsers } = require('../services/topUsersRanking');

const row = (user_id, platform, likes) => ({ user_id, platform, likes, shares: 0, comments: 0, views: 0 });

test('platform filter applies before the top-N slice (11th overall can win a platform)', () => {
  const rows = [];
  for (let i = 1; i <= 10; i += 1) rows.push(row(`global-${i}`, 'video', 1000 - i));
  rows.push(row('mina', 'forum', 360)); // 11th overall, 1st on forum

  const forum = rankTopUsers(rows, { platform: 'forum', limit: 10 });
  assert.equal(forum[0].user_id, 'mina');
  assert.equal(forum[0].total_engagement, 360);

  const global = rankTopUsers(rows, { limit: 10 });
  assert.equal(global.some((u) => u.user_id === 'mina'), false);
});

test('excludes null user ids and aggregates per user', () => {
  const ranked = rankTopUsers([row(null, 'x', 999), row('', 'x', 999), row('a', 'x', 5), row('a', 'y', 7)]);
  assert.deepEqual(ranked, [{ user_id: 'a', total_engagement: 12 }]);
});

test('ties break deterministically by user_id', () => {
  const ranked = rankTopUsers([row('b', 'x', 10), row('a', 'x', 10), row('c', 'x', 10)]);
  assert.deepEqual(ranked.map((u) => u.user_id), ['a', 'b', 'c']);
});

test('limit is clamped and platform matching is case-insensitive', () => {
  const rows = Array.from({ length: 60 }, (_, i) => row(`u${i}`, 'Forum', i));
  assert.equal(rankTopUsers(rows, { platform: 'FORUM', limit: 999 }).length, 50);
  assert.equal(rankTopUsers(rows, { limit: 'nope' }).length, 10);
});
