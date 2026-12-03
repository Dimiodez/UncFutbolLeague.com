import {fixtureCandidates,zonedTimestamp} from '../../league-engine.js';
import {collectionWindow} from '../../league-collection-window.js';
import {fixtureResultFromEA,standardTrial} from '../../league-results.js';
import {needsResultReview,correctFixture} from '../../league-result-corrections.js';
import {archiveMatches,preferredMatch} from './ea-match-archive.js';
import {readCollectedMatchType} from './ea-hosted-feed.js';
import {readMatchType} from './ea-match-feed.js';

export function reviewWindow(draft, fixture) {
  if (fixture.datePending) throw Error('Confirm the league night before checking EA.');
  const tomorrow = new Date(fixture.date + 'T12:00:00Z');
  tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
  const zone = draft.settings.timeZone;
  return {
    from: zonedTimestamp(fixture.date, '00:00', zone),
    to: Math.max(zonedTimestamp(tomorrow.toISOString().slice(0, 10), '00:00', zone) - 1, collectionWindow(draft, fixture).to),
  };
}

const clubIds = fixture => [String(fixture.home.eaClubId || ''), String(fixture.away.eaClubId || '')];
const timestamp = game => game.playedAt ?? Number(game.timestamp) * 1000;
function belongsToNight(game, fixture, window) {
  const clubs = Object.keys(game?.clubs || {}), played = timestamp(game || {});
  const id = String(game?.matchId ?? game?.id ?? '');
  return /^\d{1,30}$/.test(id) && clubs.length === 2 && clubIds(fixture).every(club => clubs.includes(club)) &&
    Number.isFinite(played) && played >= window.from && played <= window.to;
}

export function leagueNightCandidates(draft, fixture, games) {
  const night = reviewWindow(draft, fixture);
  const used = new Map((draft.acceptedResults || []).map(result => [String(result.matchId),result.fixtureId]));
  const unique = new Map();
  for (const game of games) {
    if (!belongsToNight(game, fixture, night)) continue;
    const id = String(game.matchId ?? game.id);
    unique.set(id, preferredMatch(unique.get(id), game));
  }
  const normal = new Set(fixtureCandidates(fixture, [...unique.values()], {timeZone:draft.settings.timeZone}).candidates.map(game => String(game.matchId ?? game.id)));
  const canDraw = standardTrial(draft);
  const candidates = [];
  for (const game of unique.values()) {
    try {
      const result = fixtureResultFromEA(fixture, game, canDraw ? 'standard' : 'regular', canDraw);
      const usedBy = used.get(result.matchId) || null;
      candidates.push({...result, usedBy, outsideKickoff:!normal.has(result.matchId), flagged:needsResultReview(game)});
    } catch { /* Incomplete EA scores cannot fill a review ballot. */ }
  }
  return candidates.sort((a,b) => a.timestamp - b.timestamp || a.matchId.localeCompare(b.matchId));
}

async function refreshFriendly(env,id,type,eaType) {
  const direct = await readMatchType(id,type,eaType);
  if (direct.available) return direct;
  return readCollectedMatchType(env,id,type,eaType,{readDirect:async()=>direct});
}

export async function readLeagueNightGames(env, leagueId, draft, fixture, {refresh=false, readFeed=refreshFriendly}={}) {
  const [home,away] = clubIds(fixture);
  if (home === away || ![home,away].every(id => /^\d{1,20}$/.test(id))) throw Error('Link the registered EA club IDs for both teams first.');
  const window = reviewWindow(draft, fixture);
  if (refresh) {
    const observations = await Promise.allSettled([home,away].map(id => readFeed(env,id,'friendly','friendlyMatch')));
    const feeds = observations.map(result => result.status==='fulfilled' ? result.value : {available:false,matches:[]});
    const games = feeds.flatMap(feed => feed.matches || []).filter(game => belongsToNight(game,fixture,window));
    if (games.length) await archiveMatches(env.DB,leagueId,games);
    const archived = await readLeagueNightGames(env,leagueId,draft,fixture);
    return {...archived, feedsChecked:feeds.filter(feed => feed.available).length};
  }
  const rows = await env.DB.prepare(`SELECT game_json FROM preview_ea_match_archive WHERE league_id=?
    AND json_type(game_json,?) IS NOT NULL AND json_type(game_json,?) IS NOT NULL
    AND CAST(json_extract(game_json,'$.timestamp') AS INTEGER) BETWEEN ? AND ?`)
    .bind(leagueId,'$.clubs."'+home+'"','$.clubs."'+away+'"',Math.floor(window.from/1000),Math.floor(window.to/1000)).all();
  return {candidates:leagueNightCandidates(draft,fixture,rows.results.map(row => JSON.parse(row.game_json)))};
}

export function acceptLeagueNightCandidate(draft, fixture, candidates, matchId, values, options) {
  if ((draft.acceptedResults || []).some(result => result.fixtureId === fixture.id)) throw Error('This fixture already has an accepted result. Refresh before reviewing.');
  const selected = candidates.find(candidate => candidate.matchId === String(matchId));
  if (!selected || selected.usedBy) throw Error('This EA record is unavailable or already assigned to a fixture. Refresh the review list.');
  const {usedBy,outsideKickoff,flagged,...candidate} = selected;
  const corrected = correctFixture({...draft,acceptedResults:[...(draft.acceptedResults || []),candidate]},fixture.id,values,options);
  return {...corrected,pendingResults:(draft.pendingResults || []).filter(result => result.fixtureId !== fixture.id)};
}
