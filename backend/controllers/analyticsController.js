const { supabase } = require('../services/pgClient');
const logger = require('../utils/logger');
const { rankTopUsers, normalizePlatform, normalizeLimit } = require('../services/topUsersRanking');

// 📊 1. Engagement stats per platform
exports.getEngagementStats = async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_platform_engagement_stats');
    if (error) throw error;
    res.json({ platforms: data });
  } catch (err) {
    logger.error(`[ANALYTICS] Engagement stats error: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch engagement stats' });
  }
};

// 🪙 2. Reward breakdown by type
exports.getRewardStats = async (req, res) => {
  try {
    const { data, error } = await supabase.rpc('get_reward_stats_by_type');
    if (error) throw error;
    res.json(data); // Return array directly
  } catch (err) {
    logger.error(`[ANALYTICS] Reward stats error: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch reward stats' });
  }
};

// 🧑‍💼 3. Top users by total engagement.
// Optional ?platform=<name>&limit=<1-50>: the platform filter runs on
// the server, before aggregation and before the top-N slice, so a user
// who is 11th overall but 1st on one platform is not silently dropped
// the way client-side filtering of a global top 10 would drop them.
exports.getTopUsers = async (req, res) => {
  try {
    const platform = normalizePlatform(req.query.platform);
    const limit = normalizeLimit(req.query.limit);

    let query = supabase
      .from('engagements')
      .select('user_id, platform, likes, shares, comments, views')
      .not('user_id', 'is', null);
    if (platform) query = query.ilike('platform', platform);

    const { data, error } = await query;
    if (error) throw error;

    res.json({ top_users: rankTopUsers(data, { platform, limit }), platform, limit });
  } catch (err) {
    logger.error(`[ANALYTICS] Top users error: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch top users', detail: err.message });
  }
};

// 🎁 4. Full reward list
exports.getAllRewards = async (req, res) => {
  try {
    const { data, error } = await supabase
      .from('rewards')
      .select('*')
      .order('issued_at', { ascending: false });

    if (error) throw error;
    res.json({ rewards: data });
  } catch (err) {
    logger.error(`[ANALYTICS] Fetch all rewards error: ${err.message}`);
    res.status(500).json({ error: 'Failed to fetch all rewards' });
  }
};
