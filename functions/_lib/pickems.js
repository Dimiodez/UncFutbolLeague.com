import { INTERNATIONAL_PICKEM_KEY, loadInternationalPickemSeason } from './international-pickems.js';
import {loadApprovedSeason} from './approved-results.js';

import {nativeDivision} from './worker-season.js';
export const PICKEM_COMPETITIONS = new Set(['s1-6v6', 's2-6v6', 's2-10v10', 's3-6v6', 's3-10v10', INTERNATIONAL_PICKEM_KEY]);

export function validPickemCompetition(value) {
  const key = typeof value === 'string' && value ? value : 's2-6v6';
  return (PICKEM_COMPETITIONS.has(key)||nativeDivision(key)) ? key : null;
}

export async function syncPickemMatchesFromAsset(request, env, competition) {
  let season;
  if (competition === INTERNATIONAL_PICKEM_KEY) {
    try {
      season = await loadInternationalPickemSeason(env);
    } catch {
      return { available: false, matches: 0 };
    }
  } else if (competition === 's2-6v6' || competition === 's2-10v10' || nativeDivision(competition)) {
    try { season = await loadApprovedSeason(env, competition); }
    catch { return { available: false, matches: 0 }; }
  } else {
    const response = await env.ASSETS.fetch(new URL(`/pickems-app/seasons/${competition}.json`, request.url));
    if (!response.ok) return { available: false, matches: 0 };
    season = await response.json();
  }
  const matches = (season.weeks || []).flatMap(week => (week.matches || []).map(([id, home, away, homeScore, awayScore]) => ({
    id: Number(id),
    week: Number(week.week),
    // One complete matchday ballot locks at the first round, including round two.
    scheduledAt: week.datePending || !(Number(week.scheduledAt)>0) ? null : Number(week.pickemLocksAt ?? week.scheduledAt),
    datePending: week.datePending === true || !(Number(week.scheduledAt)>0),
    home,
    away,
    homeScore,
    awayScore
  }))).filter(match => Number.isInteger(match.id) && match.id > 0 && Number.isInteger(match.week) && match.week > 0 && (match.datePending || Number.isFinite(match.scheduledAt)));
  const scheduledMatches = matches.filter(match => !match.datePending);
  for(let i=0;i<scheduledMatches.length;i+=60) await env.DB.batch(scheduledMatches.slice(i,i+60).map(match => env.DB.prepare(`
    INSERT INTO pickem_matches (id,week,scheduled_at,home_key,away_key,home_score,away_score,competition_key)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET week=excluded.week,scheduled_at=excluded.scheduled_at,home_key=excluded.home_key,
      away_key=excluded.away_key,home_score=excluded.home_score,away_score=excluded.away_score,
      competition_key=excluded.competition_key,updated_at=CURRENT_TIMESTAMP
    WHERE week IS NOT excluded.week OR scheduled_at IS NOT excluded.scheduled_at OR home_score IS NOT excluded.home_score OR away_score IS NOT excluded.away_score OR home_key IS NOT excluded.home_key OR away_key IS NOT excluded.away_key OR competition_key IS NOT excluded.competition_key
  `).bind(match.id, match.week, match.scheduledAt, match.home, match.away, match.homeScore, match.awayScore, competition)));
  return { available: true, matches: matches.length, fixtures: matches, season };
}

export async function ensurePickemCompetitionSchema(env) {
  const columns = await env.DB.prepare('PRAGMA table_info(pickem_matches)').all();
  if (!columns.results.some(column => column.name === 'competition_key')) {
    try {
      await env.DB.prepare("ALTER TABLE pickem_matches ADD COLUMN competition_key TEXT NOT NULL DEFAULT 's1-6v6'").run();
    } catch (error) {
      const refreshed = await env.DB.prepare('PRAGMA table_info(pickem_matches)').all();
      if (!refreshed.results.some(column => column.name === 'competition_key')) throw error;
    }
  }
  await env.DB.batch([
    env.DB.prepare('CREATE INDEX IF NOT EXISTS pickem_matches_by_competition_week ON pickem_matches(competition_key, week)'),
    env.DB.prepare(`CREATE TABLE IF NOT EXISTS pickem_tiebreakers_v2 (
      discord_id TEXT NOT NULL REFERENCES users(discord_id) ON DELETE CASCADE,
      competition_key TEXT NOT NULL,
      week INTEGER NOT NULL,
      goals INTEGER NOT NULL CHECK (goals BETWEEN 0 AND 99),
      created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (discord_id, competition_key, week)
    )`),
    env.DB.prepare(`INSERT OR IGNORE INTO pickem_tiebreakers_v2
      (discord_id,competition_key,week,goals,created_at,updated_at)
      SELECT discord_id,'s1-6v6',week,goals,created_at,updated_at FROM pickem_tiebreakers`)
  ]);
}
