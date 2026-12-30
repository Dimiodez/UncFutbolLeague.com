import {sameOrigin} from './auth.js';
import {zonedTimestamp} from '../../league-suite-runtime/league-engine.js';

import {EA_TRIAL_ID} from '../../league-suite-runtime/league-ea-trial.js';
import {EA_TEN_TRIAL_ID} from '../../league-suite-runtime/league-ea-ten-trial.js';

const managedCalendars={'s2-6v6':EA_TRIAL_ID,'s2-10v10':EA_TEN_TRIAL_ID};
export const editableCalendars = new Set(Object.keys(managedCalendars));
const zone = 'America/New_York';
const dateLabel = seconds => seconds === null ? 'Postponed · date to be confirmed' :
  new Intl.DateTimeFormat('en-US', {
    timeZone: zone, weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  }).format(seconds * 1000);

// Round and fixture identities remain stable even when two ballots play on one night.
const identity = day => day.rounds.map(round => round.roundId).join(',') + ':' +
  day.matches.map(m => m.slice(0, 3).join('/')).sort().join(',');
const playable = day => day.rounds?.length && day.matches.length && day.matches.every(m => m[3] === null && m[4] === null);
const slots = day => (day.rounds || []).map((round, index) => {
  const first = day.rounds[0];
  const original = first.scheduledAt ?? first.providerScheduledAt;
  const kickoff = round.scheduledAt ?? round.providerScheduledAt;
  return Number.isFinite(original) && Number.isFinite(kickoff) ? kickoff - original : index * 1800;
});

export async function readMatchdayCalendar(db, competition) {
  if (!db || !editableCalendars.has(competition)) return {revision: 0, overrides: {}};
  let row;
  try {
    row = await db.prepare('SELECT revision, overrides_json FROM matchday_calendar WHERE competition_key = ?').bind(competition).first();
  } catch (error) {
    // Existing deployments have no rows or table until staff first publishes a change.
    if (!/no such table:\s*matchday_calendar\b/i.test(String(error))) throw error;
  }
  return row ? {revision: row.revision, overrides: JSON.parse(row.overrides_json)} : {revision: 0, overrides: {}};
}

export function applyMatchdayCalendar(season, calendar) {
  if (!calendar.revision) return season;
  const weeks = season.weeks.map(day => {
    if (!day.rounds?.length) return day;
    const correction = calendar.overrides[identity(day)];
    if (!correction) return day;
    const {kickoff, offsets, reason, lockedAt} = correction;
    const rounds = day.rounds.map((round, index) => {
      const scheduledAt = kickoff === null ? null : kickoff + offsets[index];
      return {...round, scheduledAt, date: dateLabel(scheduledAt), datePending: kickoff === null};
    });
    const roundByNumber = new Map(rounds.map(round => [round.round, round]));
    return {
      ...day, scheduledAt: kickoff, date: dateLabel(kickoff), datePending: kickoff === null, scheduleReason: reason, calendarOverride: true,
      ...(lockedAt !== null ? {pickemLocksAt: lockedAt} : {}),
      rounds,
      matches: day.matches.map(match => [...match.slice(0, 5), roundByNumber.get(match[6]).scheduledAt, ...match.slice(6)]),
      byes: (day.byes || []).map(bye => {
        const round = roundByNumber.get(bye.round);
        return {...bye, scheduledAt: round.scheduledAt, date: round.date};
      }),
    };
  });
  return {...season, weeks, calendarRevision: calendar.revision};
}

function overlappingFixture(season, editedWeek) {
  const edited = season.weeks.find(day => day.week === editedWeek).matches;
  const other = season.weeks.filter(day => day.week !== editedWeek).flatMap(day => day.matches);
  return edited.some(match => match[5] > 0 && other.some(candidate => candidate[5] > 0 &&
    Math.abs(candidate[5] - match[5]) < 1800 && candidate.slice(1, 3).some(team => team === match[1] || team === match[2])));
}

const reply = (body, status = 200) => Response.json(body, {status, headers: {'cache-control': 'private, no-store'}});
export async function matchdayCalendarApi(request, env, loadBase, now = Date.now()) {
  if (!['owner', 'admin'].includes(env.SUITE_ACTOR?.role)) return reply({error: 'League Suite staff access required.'}, 403);
  if (!['GET', 'POST'].includes(request.method)) return reply({error: 'Method not allowed.'}, 405);
  if (request.method === 'POST' && !sameOrigin(request)) return reply({error: 'Same-origin request required.'}, 403);

  const competition = new URL(request.url).searchParams.get('competition');
  if (!editableCalendars.has(competition)) return reply({error: 'Choose the current 6v6 or 10v10 competition.'}, 400);
  const db = env.PUBLIC_DB || env.DB;
  try {
    const managed=await env.LEAGUE_SUITE_DB?.prepare("SELECT json_extract(draft_json,'$.archivedAt') AS archivedAt FROM preview_league_results WHERE id=?").bind(managedCalendars[competition]).first();
    if(managed?.archivedAt)return reply({error:'This season is archived. Its public schedule is read-only.'},409);
    const [base, calendar] = await Promise.all([loadBase(env, competition), readMatchdayCalendar(db, competition)]);
    const current = applyMatchdayCalendar(base, calendar);
    if (request.method === 'GET') return reply({revision: calendar.revision, weeks: current.weeks.filter(playable).map(day => {
      const firstKickoff = day.pickemLocksAt ?? day.scheduledAt;
      const offsets = calendar.overrides[identity(day)]?.offsets ?? slots(day);
      return {
        week: day.week, scheduledAt: day.scheduledAt, date: day.date, roundCount: day.rounds.length,
        fixtureCount: day.matches.length, identity: identity(day),
        votingLocked: firstKickoff > 0 && firstKickoff * 1000 <= now,
        rounds: day.rounds.map((round, index) => ({
          number: round.round, offset: offsets[index], scheduledAt: round.scheduledAt,
          fixtures: day.matches.filter(match => match[6] === round.round)
            .map(match => [current.teams[match[1]][0], current.teams[match[2]][0]]),
        })),
      };
    })});

    let input;
    try {
      const raw = await request.text();
      if (raw.length > 2400) throw new Error();
      input = JSON.parse(raw);
    } catch { return reply({error: 'Invalid calendar update.'}, 400); }
    if (!input || input.revision !== calendar.revision) return reply({code:'stale_calendar',error: 'The schedule changed while you were editing. Review the latest dates before publishing.'}, 409);
    const day = current.weeks.find(item => item.week === input.week);
    if (!day || !playable(day) || input.identity !== identity(day)) return reply({code:'stale_calendar',error: 'This matchday changed or has a recorded result. Review the latest dates.'}, 409);
    const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
    if (!reason || reason.length > 180) return reply({error: 'Enter a public reason of 180 characters or fewer.'}, 400);
    let kickoff = null;
    if (input.mode === 'move' && typeof input.date === 'string' && typeof input.time === 'string') {
      try { kickoff = zonedTimestamp(input.date, input.time, zone) / 1000; }
      catch (error) { return reply({error: error.message}, 400); }
      if (kickoff * 1000 <= now || kickoff * 1000 > now + 366 * 86400000) return reply({error: 'Choose a future kickoff within the next year.'}, 400);
    } else if (input.mode !== 'postpone') return reply({error: 'Choose a new kickoff or mark the date to be confirmed.'}, 400);

    const priorLock = day.pickemLocksAt ?? day.scheduledAt;
    const key = identity(day);
    const correction = {
      kickoff, reason, offsets: calendar.overrides[key]?.offsets ?? slots(day), lockedAt: priorLock > 0 && priorLock * 1000 <= now ? priorLock : null,
      updatedBy: String(env.SUITE_ACTOR.discord_id), updatedAt: new Date(now).toISOString(),
    };
    const next = {revision: calendar.revision + 1, overrides: {...calendar.overrides, [key]: correction}};
    const updated = applyMatchdayCalendar(base, next);
    if (overlappingFixture(updated, day.week)) return reply({code:'kickoff_overlap',error: 'A team has another game within 30 minutes of one of these kickoffs. Try a later slot or a different date.'}, 409);

    await db.prepare(`CREATE TABLE IF NOT EXISTS matchday_calendar (
      competition_key TEXT PRIMARY KEY, revision INTEGER NOT NULL, overrides_json TEXT NOT NULL
    )`).run();
    const saved = await db.prepare(`INSERT INTO matchday_calendar (competition_key, revision, overrides_json) VALUES (?, ?, ?)
      ON CONFLICT(competition_key) DO UPDATE SET revision=excluded.revision, overrides_json=excluded.overrides_json
      WHERE matchday_calendar.revision = ?`).bind(competition, next.revision, JSON.stringify(next.overrides), calendar.revision).run();
    if (saved.meta.changes !== 1) return reply({code:'stale_calendar',error: 'Another staff member changed the schedule. Review the latest dates before publishing.'}, 409);
    return reply({week: day.week, date: dateLabel(kickoff), revision: next.revision});
  } catch {
    return reply({error: 'The calendar is temporarily unavailable. Refresh before trying again.'}, 503);
  }
}
