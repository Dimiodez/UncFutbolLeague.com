import {fixtureCandidates,zonedTimestamp} from '../../league-engine.js';
import {collectionWindow} from '../../league-collection-window.js';
import {fixtureResultFromEA,standardTrial} from '../../league-results.js';
import {needsResultReview,correctFixture} from '../../league-result-corrections.js';
import {archiveMatches,preferredMatch,eaPayloadHash} from './ea-match-archive.js';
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
const inReviewWindow = (played, night) => played >= night.from && played <= night.to;
function matchesClubPair(game, fixture) {
  const clubs = Object.keys(game?.clubs || {}), played = timestamp(game || {});
  const id = String(game?.matchId ?? game?.id ?? '');
  return /^\d{1,30}$/.test(id) && clubs.length === 2 && clubIds(fixture).every(club => clubs.includes(club)) &&
    Number.isFinite(played);
}

export function leagueNightCandidates(draft, fixture, games, {preferredHashes=new Map(),observations=[],includeOtherDates=false}={}) {
  const night = reviewWindow(draft, fixture);
  const canReview = game => matchesClubPair(game,fixture) && (includeOtherDates || inReviewWindow(timestamp(game),night));
  const used = new Map((draft.acceptedResults || []).map(result => [String(result.matchId),result.fixtureId]));
  const unique = new Map();
  for (const game of games) {
    if (!canReview(game)) continue;
    const id = String(game.matchId ?? game.id);
    unique.set(id, preferredMatch(unique.get(id), game));
  }
  const canDraw = standardTrial(draft);
  const candidates = [],seen = new Set();
  const gamesToReview = [...Array.from(unique,([id,game])=>({game,hash:preferredHashes.get(id)})),...observations];
  for (const {game,hash,observedAt} of gamesToReview) {
    if(!canReview(game))continue;
    try {
      const result = fixtureResultFromEA(fixture, game, canDraw ? 'auto' : 'regular', canDraw);
      const flagged=needsResultReview(game);
      const appearances=[...result.appearances].sort((a,b)=>(a.teamId+'/'+a.playerId).localeCompare(b.teamId+'/'+b.playerId));
      const signature=JSON.stringify([result.matchId,result.timestamp,result.homeScore,result.awayScore,flagged,appearances]);
      if(seen.has(signature))continue;
      seen.add(signature);
      const usedBy = used.get(result.matchId) || null;
      const playerCounts=[fixture.home,fixture.away].map(team=>appearances.filter(player=>player.teamId===team.id).length);
      const outsideKickoff=!fixtureCandidates(fixture,[game],{timeZone:draft.settings.timeZone}).candidates.length;
      const outsideLeagueNight=!inReviewWindow(timestamp(game),night);
      candidates.push({...result,outsideLeagueNight,reviewKey:hash?`${result.matchId}:${hash}`:result.matchId,observedAt:observedAt||null,playerCounts,usedBy,outsideKickoff,flagged});
    } catch { /* Incomplete EA scores cannot fill a review ballot. */ }
  }
  return candidates.sort((a,b) => Number(a.outsideLeagueNight)-Number(b.outsideLeagueNight) || a.timestamp-b.timestamp || a.matchId.localeCompare(b.matchId));
}

async function refreshFriendly(env,id,type,eaType) {
  const direct = await readMatchType(id,type,eaType);
  if (direct.available) return direct;
  return readCollectedMatchType(env,id,type,eaType,{readDirect:async()=>direct});
}

export async function readLeagueNightGames(env, leagueId, draft, fixture, {refresh=false,includeOtherDates=false,matchId=null,readFeed=refreshFriendly}={}) {
  const [home,away] = clubIds(fixture);
  if (home === away || ![home,away].every(id => /^\d{1,20}$/.test(id))) throw Error('Link the registered EA club IDs for both teams first.');
  const window = reviewWindow(draft, fixture);
  if (refresh) {
    const observations = await Promise.allSettled([home,away].map(id => readFeed(env,id,'friendly','friendlyMatch')));
    const feeds = observations.map(result => result.status==='fulfilled' ? result.value : {available:false,matches:[]});
    const games = feeds.flatMap(feed => feed.matches || []).filter(game => matchesClubPair(game,fixture) && (includeOtherDates || inReviewWindow(timestamp(game),window)));
    if (games.length) await archiveMatches(env.DB,leagueId,games);
    const archived = await readLeagueNightGames(env,leagueId,draft,fixture,{includeOtherDates,matchId});
    return {...archived, feedsChecked:feeds.filter(feed => feed.available).length};
  }
  const filters=[
    'SELECT match_id,game_json FROM preview_ea_match_archive WHERE league_id=?',
    'AND json_type(game_json,?) IS NOT NULL AND json_type(game_json,?) IS NOT NULL',
  ];
  const params=[leagueId,'$.clubs."'+home+'"','$.clubs."'+away+'"'];
  if(!includeOtherDates){
    filters.push("AND COALESCE(json_extract(game_json,'$.playedAt'), CAST(json_extract(game_json,'$.timestamp') AS INTEGER)*1000) BETWEEN ? AND ?");
    params.push(window.from,window.to);
  }
  if(matchId){filters.push('AND match_id=?');params.push(matchId);}
  const rows=await env.DB.prepare(filters.join(' ')).bind(...params).all();
  const games=rows.results.map(row=>JSON.parse(row.game_json));
  if(!games.length)return {candidates:[]};
  const ids=rows.results.map(row=>row.match_id);
  const batches=[];
  for(let i=0;i<ids.length;i+=70)batches.push(ids.slice(i,i+70));
  const results=await Promise.all(batches.map(batch=>env.DB.prepare(`SELECT payload_hash,observed_at,game_json FROM preview_ea_match_observations
    WHERE league_id=? AND match_id IN (${batch.map(()=>'?').join(',')}) ORDER BY observed_at DESC`).bind(leagueId,...batch).all()));
  const observations=results.flatMap(result=>result.results.map(row=>({game:JSON.parse(row.game_json),hash:row.payload_hash,observedAt:row.observed_at})));
  const preferredHashes=new Map(await Promise.all(games.map(async game=>[String(game.matchId??game.id),await eaPayloadHash(game)])));
  return {candidates:leagueNightCandidates(draft,fixture,games,{preferredHashes,observations,includeOtherDates})};
}

export function acceptLeagueNightCandidate(draft, fixture, candidates, matchId, values, options) {
  if ((draft.acceptedResults || []).some(result => result.fixtureId === fixture.id)) throw Error('This fixture already has an accepted result. Refresh before reviewing.');
  const selected = candidates.find(candidate => candidate.matchId === String(matchId) && (!options?.reviewKey || candidate.reviewKey === options.reviewKey));
  if (!selected || selected.usedBy) throw Error('This EA record is unavailable or already assigned to a fixture. Refresh the review list.');
  const {usedBy,outsideKickoff,outsideLeagueNight,flagged,reviewKey,observedAt,playerCounts,...candidate} = selected;
  const corrected = correctFixture({...draft,acceptedResults:[...(draft.acceptedResults || []),candidate]},fixture.id,values,{...options,initialReview:true});
  return {...corrected,pendingResults:(draft.pendingResults || []).filter(result => result.fixtureId !== fixture.id)};
}
