'use strict';

/**
 * Server-side top-users ranking.
 *
 * The platform filter is applied BEFORE aggregation and BEFORE the
 * top-N slice. Filtering a global top-10 on the client silently drops
 * users who rank highly on one platform but outside the global top 10
 * (e.g. 11th overall, 1st on Forum) — that bug is what this prevents.
 *
 * Deterministic: score descending, ties broken by user_id ascending,
 * so row order never changes between identical requests. Rows with a
 * null/empty user_id are excluded.
 */

const MAX_LIMIT = 50;
const DEFAULT_LIMIT = 10;

function normalizePlatform(platform) {
  if (typeof platform !== 'string') return null;
  const trimmed = platform.trim().toLowerCase();
  return trimmed.length ? trimmed : null;
}

function normalizeLimit(limit) {
  const parsed = Number.parseInt(limit, 10);
  if (!Number.isFinite(parsed) || parsed < 1) return DEFAULT_LIMIT;
  return Math.min(parsed, MAX_LIMIT);
}

function scoreOf(row) {
  const n = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  return n(row.likes) + n(row.shares) + n(row.comments) + n(row.views);
}

function rankTopUsers(rows, options = {}) {
  const platform = normalizePlatform(options.platform);
  const limit = normalizeLimit(options.limit);
  const totals = new Map();

  for (const row of Array.isArray(rows) ? rows : []) {
    if (!row || row.user_id == null || row.user_id === '') continue;
    if (platform && normalizePlatform(row.platform) !== platform) continue;
    const id = String(row.user_id);
    totals.set(id, (totals.get(id) || 0) + scoreOf(row));
  }

  return [...totals.entries()]
    .map(([user_id, total_engagement]) => ({ user_id, total_engagement }))
    .sort(
      (a, b) =>
        b.total_engagement - a.total_engagement ||
        (a.user_id < b.user_id ? -1 : a.user_id > b.user_id ? 1 : 0),
    )
    .slice(0, limit);
}

module.exports = { rankTopUsers, normalizePlatform, normalizeLimit, MAX_LIMIT, DEFAULT_LIMIT };
