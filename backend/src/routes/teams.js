const router = require('express').Router();
const crypto = require('crypto');
const db = require('../db/pool');
const { authenticate } = require('../middleware/auth');
const { validateTeam } = require('../middleware/validate');
const logger = require('../utils/logger');
const { frontendUrl } = require('../utils/frontendUrl');

const generateSlug = (name) => {
  return name.toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    + '-' + crypto.randomBytes(3).toString('hex');
};

// Only the hash is stored, so a leaked database does not hand out working invites
const hashToken = (token) => crypto.createHash('sha256').update(token).digest('hex');

const findInvite = async (slug, token) => {
  if (typeof token !== 'string') return null;
  const result = await db.query(`
    SELECT i.id, i.used, i.expires_at <= datetime('now') AS expired,
      t.id AS team_id, t.name, t.slug, t.description
    FROM team_invite_tokens i
    JOIN teams t ON t.id = i.team_id
    WHERE t.slug = $1 AND i.token = $2
  `, [slug, hashToken(token)]);
  return result.rows[0] || null;
};

// Says why an invite cannot be used, or returns null when it can
const inviteProblem = (invite) => {
  if (!invite) return { status: 404, error: 'This invite link is not valid. Ask the team admin for a new one.' };
  if (invite.used) return { status: 410, error: 'This invite link has already been used. Ask the team admin for a new one.' };
  if (invite.expired) return { status: 410, error: 'This invite link has expired. Ask the team admin for a new one.' };
  return null;
};

const findMemberTeam = async (slug, userId) => {
  const result = await db.query(`
    SELECT t.id, t.name, t.slug, t.description
    FROM teams t
    JOIN team_members tm ON tm.team_id = t.id
    WHERE t.slug = $1 AND tm.user_id = $2
  `, [slug, userId]);
  return result.rows[0] || null;
};

/**
 * @swagger
 * /api/teams:
 *   get:
 *     summary: List the teams the current user belongs to
 *     tags: [Teams]
 */
router.get('/', authenticate, async (req, res) => {
  try {
    const result = await db.query(`
      SELECT t.id, t.name, t.slug, t.description, tm.role,
        (SELECT COUNT(*) FROM team_members m WHERE m.team_id = t.id) AS member_count
      FROM team_members tm
      JOIN teams t ON t.id = tm.team_id
      WHERE tm.user_id = $1
      ORDER BY t.name COLLATE NOCASE
    `, [req.user.id]);

    res.json({ teams: result.rows });
  } catch (error) {
    logger.error('List teams error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch teams' });
  }
});

/**
 * @swagger
 * /api/teams:
 *   post:
 *     summary: Create a new team
 *     tags: [Teams]
 */
router.post('/', authenticate, validateTeam, async (req, res) => {
  try {
    const { name, description } = req.body;
    const slug = generateSlug(name);

    const client = await db.getClient();
    try {
      await client.query('BEGIN');

      const teamResult = await client.query(`
        INSERT INTO teams (name, slug, description, owner_id)
        VALUES ($1, $2, $3, $4)
        RETURNING *
      `, [name, slug, description, req.user.id]);

      // add creator as admin member
      await client.query(`
        INSERT INTO team_members (team_id, user_id, role)
        VALUES ($1, $2, 'admin')
      `, [teamResult.rows[0].id, req.user.id]);

      await client.query('COMMIT');

      res.status(201).json({ team: teamResult.rows[0] });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } catch (error) {
    logger.error('Create team error', { error: error.message });
    res.status(500).json({ error: 'Failed to create team' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}:
 *   get:
 *     summary: Get team with members and aggregate wellness
 *     tags: [Teams]
 */
router.get('/:slug', authenticate, async (req, res) => {
  try {
    const teamResult = await db.query(`
      SELECT t.*, u.username as owner_username
      FROM teams t
      JOIN users u ON t.owner_id = u.id
      WHERE t.slug = $1
    `, [req.params.slug]);

    if (teamResult.rows.length === 0) {
      return res.status(404).json({ error: 'Team not found' });
    }

    const team = teamResult.rows[0];

    const memberCheck = await db.query(
      'SELECT * FROM team_members WHERE team_id = $1 AND user_id = $2',
      [team.id, req.user.id]
    );

    if (memberCheck.rows.length === 0) {
      return res.status(403).json({ error: 'You are not a member of this team' });
    }

    // get members with recent wellness
    const membersResult = await db.query(`
      SELECT u.id, u.username, u.display_name, u.avatar_url, tm.role, tm.joined_at,
        (SELECT ws.score FROM wellness_scores ws WHERE ws.user_id = u.id ORDER BY ws.score_date DESC LIMIT 1) as latest_score,
        (SELECT ws.risk_flag FROM wellness_scores ws WHERE ws.user_id = u.id ORDER BY ws.score_date DESC LIMIT 1) as risk_flag
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      WHERE tm.team_id = $1
      ORDER BY tm.role = 'admin' DESC, tm.joined_at ASC
    `, [team.id]);

    const aggregateResult = await db.query(`
      SELECT ws.score_date, AVG(ws.score) as avg_score
      FROM wellness_scores ws
      JOIN team_members tm ON ws.user_id = tm.user_id
      WHERE tm.team_id = $1 AND ws.score_date >= date('now', '-30 days')
      GROUP BY ws.score_date
      ORDER BY ws.score_date ASC
    `, [team.id]);

    res.json({
      team,
      members: membersResult.rows,
      aggregate_wellness: aggregateResult.rows,
      member_count: membersResult.rows.length,
    });
  } catch (error) {
    logger.error('Get team error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch team' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/invite:
 *   post:
 *     summary: Generate an invite link that works once and expires after 7 days
 *     tags: [Teams]
 */
router.post('/:slug/invite', authenticate, async (req, res) => {
  try {
    const teamResult = await db.query('SELECT * FROM teams WHERE slug = $1', [req.params.slug]);
    if (teamResult.rows.length === 0) return res.status(404).json({ error: 'Team not found' });

    // only owner/admin can invite
    const memberCheck = await db.query(
      "SELECT * FROM team_members WHERE team_id = $1 AND user_id = $2 AND role IN ('admin', 'owner')",
      [teamResult.rows[0].id, req.user.id]
    );

    if (memberCheck.rows.length === 0 && teamResult.rows[0].owner_id !== req.user.id) {
      return res.status(403).json({ error: 'Only admins can invite members' });
    }

    const inviteToken = crypto.randomBytes(16).toString('hex');
    // expires_at is filled in by the schema default
    const inviteResult = await db.query(`
      INSERT INTO team_invite_tokens (team_id, token, created_by)
      VALUES ($1, $2, $3)
      RETURNING expires_at
    `, [teamResult.rows[0].id, hashToken(inviteToken), req.user.id]);

    res.status(201).json({
      inviteUrl: frontendUrl(`/teams/${req.params.slug}/join?token=${inviteToken}`),
      expires_at: inviteResult.rows[0].expires_at,
    });
  } catch (error) {
    logger.error('Invite error', { error: error.message });
    res.status(500).json({ error: 'Failed to generate invite' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/invite/check:
 *   post:
 *     summary: See which team an invite is for, without using it
 *     tags: [Teams]
 */
router.post('/:slug/invite/check', authenticate, async (req, res) => {
  try {
    const memberTeam = await findMemberTeam(req.params.slug, req.user.id);
    if (memberTeam) return res.json({ team: memberTeam, already_member: true });

    const invite = await findInvite(req.params.slug, req.body.token);
    const problem = inviteProblem(invite);
    if (problem) return res.status(problem.status).json({ error: problem.error });

    const { name, slug, description } = invite;
    res.json({ team: { name, slug, description }, already_member: false });
  } catch (error) {
    logger.error('Check invite error', { error: error.message });
    res.status(500).json({ error: 'Failed to check invite' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/join:
 *   post:
 *     summary: Join a team with an invite token
 *     tags: [Teams]
 */
router.post('/:slug/join', authenticate, async (req, res) => {
  try {
    if (await findMemberTeam(req.params.slug, req.user.id)) {
      return res.status(400).json({ error: 'Already a member of this team' });
    }

    const invite = await findInvite(req.params.slug, req.body.token);
    const problem = inviteProblem(invite);
    if (problem) return res.status(problem.status).json({ error: problem.error });

    // Claim the invite before adding the member, so two people cannot use it at the same moment
    const claim = await db.query(
      'UPDATE team_invite_tokens SET used = 1 WHERE id = $1 AND used = 0',
      [invite.id]
    );
    if (claim.rowCount === 0) {
      const { status, error } = inviteProblem({ used: 1 });
      return res.status(status).json({ error });
    }

    try {
      await db.query(`
        INSERT INTO team_members (team_id, user_id, role)
        VALUES ($1, $2, 'member')
      `, [invite.team_id, req.user.id]);
    } catch (err) {
      await db.query('UPDATE team_invite_tokens SET used = 0 WHERE id = $1', [invite.id]);
      throw err;
    }

    res.json({ message: 'Successfully joined team' });
  } catch (error) {
    logger.error('Join team error', { error: error.message });
    res.status(500).json({ error: 'Failed to join team' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/leave:
 *   delete:
 *     summary: Leave a team
 *     tags: [Teams]
 */
router.delete('/:slug/leave', authenticate, async (req, res) => {
  try {
    const teamResult = await db.query('SELECT * FROM teams WHERE slug = $1', [req.params.slug]);
    if (teamResult.rows.length === 0) return res.status(404).json({ error: 'Team not found' });

    // the team would be left without anyone who can invite
    if (teamResult.rows[0].owner_id === req.user.id) {
      return res.status(400).json({ error: 'You own this team, so you cannot leave it. You can delete it instead.' });
    }

    const deleteResult = await db.query(
      'DELETE FROM team_members WHERE team_id = $1 AND user_id = $2',
      [teamResult.rows[0].id, req.user.id]
    );

    if (deleteResult.rowCount === 0) { // add guard
      return res.status(404).json({ error: 'You are not a member of this team' });
    }

    res.json({ message: 'Left team successfully' });
  } catch (error) {
    logger.error('Leave team error', { error: error.message });
    res.status(500).json({ error: 'Failed to leave team' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}:
 *   delete:
 *     summary: Delete a team, its memberships and its invites (owner only)
 *     tags: [Teams]
 */
router.delete('/:slug', authenticate, async (req, res) => {
  try {
    // Memberships and invites go with it through the schema's ON DELETE CASCADE
    const result = await db.query(
      'DELETE FROM teams WHERE slug = $1 AND owner_id = $2',
      [req.params.slug, req.user.id]
    );

    if (result.rowCount === 0) {
      return res.status(403).json({ error: 'Only the team owner can delete it' });
    }

    res.json({ message: 'Team deleted successfully' });
  } catch (error) {
    logger.error('Delete team error', { error: error.message });
    res.status(500).json({ error: 'Failed to delete team' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/leaderboard:
 *   get:
 *     summary: Get team leaderboard
 *     tags: [Teams]
 */
router.get('/:slug/leaderboard', authenticate, async (req, res) => {
  try {
    const team = await findMemberTeam(req.params.slug, req.user.id);
    if (!team) return res.status(403).json({ error: 'You are not a member of this team' });

    const anonymize = req.query.anonymize === 'true';

    const result = await db.query(`
      SELECT
        u.id, u.username, u.display_name, u.avatar_url,
        AVG(ws.score) as avg_score,
        COUNT(DISTINCT ws.score_date) as days_tracked
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      LEFT JOIN wellness_scores ws ON ws.user_id = u.id AND ws.score_date >= date('now', '-30 days')
      WHERE tm.team_id = $1
      GROUP BY u.id, u.username, u.display_name, u.avatar_url
      ORDER BY avg_score DESC NULLS LAST
    `, [team.id]);

    const leaderboard = result.rows.map((row, index) => ({
      rank: index + 1,
      username: anonymize ? `Developer ${index + 1}` : row.username,
      display_name: anonymize ? `Developer ${index + 1}` : row.display_name,
      avatar_url: anonymize ? null : row.avatar_url,
      avg_score: row.avg_score === null ? null : row.avg_score.toFixed(1),
      days_tracked: parseInt(row.days_tracked),
    }));

    res.json({ leaderboard });
  } catch (error) {
    logger.error('Get leaderboard error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch leaderboard' });
  }
});

/**
 * @swagger
 * /api/teams/{slug}/insights:
 *   get:
 *     summary: Get team-level analytics
 *     tags: [Teams]
 */
router.get('/:slug/insights', authenticate, async (req, res) => {
  try {
    const team = await findMemberTeam(req.params.slug, req.user.id);
    if (!team) return res.status(403).json({ error: 'You are not a member of this team' });

    const statsResult = await db.query(`
      SELECT
        COUNT(DISTINCT tm.user_id) as member_count,
        AVG(ws.score) as team_avg_score,
        COUNT(DISTINCT CASE WHEN ws.risk_flag = 'high' THEN ws.user_id END) as at_risk_count,
        SUM(ws.commits_count) as total_commits
      FROM team_members tm
      LEFT JOIN wellness_scores ws ON ws.user_id = tm.user_id AND ws.score_date = date('now')
      WHERE tm.team_id = $1
    `, [team.id]);

    const timelineResult = await db.query(`
      SELECT ws.score_date, AVG(ws.score) as avg_score, COUNT(DISTINCT ws.user_id) as active_members
      FROM wellness_scores ws
      JOIN team_members tm ON ws.user_id = tm.user_id
      WHERE tm.team_id = $1 AND ws.score_date >= date('now', '-30 days')
      GROUP BY ws.score_date
      ORDER BY ws.score_date ASC
    `, [team.id]);

    const heatmapResult = await db.query(`
      SELECT u.username, ws.score_date, ws.score
      FROM team_members tm
      JOIN users u ON tm.user_id = u.id
      JOIN wellness_scores ws ON ws.user_id = u.id
      WHERE tm.team_id = $1 AND ws.score_date >= date('now', '-14 days')
      ORDER BY u.username, ws.score_date
    `, [team.id]);

    res.json({
      stats: statsResult.rows[0],
      timeline: timelineResult.rows,
      heatmap: heatmapResult.rows,
    });
  } catch (error) {
    logger.error('Get team insights error', { error: error.message });
    res.status(500).json({ error: 'Failed to fetch team insights' });
  }
});

module.exports = router;
