import {buildLeagueSchedule,leagueDivisions} from '../../league-suite-runtime/league-engine.js';
import {leagueStandings,acceptedAppearances} from '../../league-suite-runtime/league-results.js';
import {playerTotals,matchAwardWinner,numeric,DETAIL_FIELDS} from '../../league-suite-runtime/league-player-stats.js';

import {rosterAccounts} from './team-access.js';
import {seasonRosterKeys} from './season-roster-policy.js';
import {readDissolutions,isDissolvedLeagueEntry} from './team-lifecycle.js';

export function nativeDivision(key){return /^s(?:3|league_[\w-]{1,80})-(6v6|10v10)$/.exec(key||'')?.[1]||null;}
export function seasonToken(seasonId,leagueId){return seasonId==='season-3'?'3':'league_'+leagueId;}

export async function activeWorkerLeague(db,key){
 const division=nativeDivision(key);
 if(!division)return null;
 try{const row=await db.prepare(`SELECT p.id,p.season_id,p.payload,r.draft_json,COALESCE(r.revision,p.revision) AS revision,
   COALESCE(r.updated_at,p.updated_at) AS updated_at
   FROM suite_competition_series s JOIN suite_planning_leagues p ON p.id=s.active_league
   LEFT JOIN preview_league_results r ON r.id=p.id WHERE s.series=?`).bind(division).first();
  if(!row||key!=='s'+seasonToken(row.season_id,row.id)+'-'+division)return null;
  const settings=JSON.parse(row.payload).settings;return settings.trialSchedule||settings.vaSchedule||settings.internationalSchedule?null:row;}
 catch(error){if(String(error).includes('no such table: suite_competition_series'))return null;throw error;}
}

async function ballotId(league,fixture){
 // Worker fixture numbers repeat across leagues. Keep the same ballot through date and score edits.
 const identity=[league,fixture.id,fixture.home.id,fixture.away.id];
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity))));
 return 2**50+bytes.slice(0,6).reduce((id,byte)=>id*256+byte,0);
}

async function publicRosters(db,id,settings){
 const linked=settings.teams.filter(t=>t.seasonTeamKey||t.remoteTeamId);
 if(!db||!linked.length)return {};
 const keys=await seasonRosterKeys(db,id,linked,settings.inviteBoardId?'board:'+settings.inviteBoardId:id);
 const rows=await rosterAccounts(db,keys);
 return Object.fromEntries(linked.map((team,i)=>[team.id,rows.filter(r=>r.team_id===keys[i]).map(r=>r.name||r.username)]));
}
async function publicPlayerKey(league,p){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify([league,p.teamId,p.playerId])));
 return Array.from(new Uint8Array(hash).slice(0,12),byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function workerSeason(env,key,match=null){
 const division=nativeDivision(key),token=key.slice(1,-(division.length+1)),url='/standings?season='+token+'&division='+division;
 const row=await activeWorkerLeague(env.LEAGUE_SUITE_DB,key);
 const base={key,division,token,uflSeason:token==='3'?3:null,game:'FC27',scheduleFormat:'matchdays-v1',standingsSource:url,seriesSource:'/season?series='+division,publication:{source:'accepted-worker',url},teams:{},standings:[],players:[],weeks:[]};
 if(!row)return {...base,status:'unpublished'};
 const saved=JSON.parse(row.draft_json||row.payload),settings=saved.settings;
 if(settings.format!==division)throw Error('Competition format mismatch.');
 const fixtures=row.draft_json||saved.scheduleGenerated?buildLeagueSchedule(settings).fixtures:[];
 const fixtureIds=new Set(fixtures.map(f=>f.id));
 const results=new Map((saved.acceptedResults||[]).filter(r=>fixtureIds.has(r.fixtureId)).map(r=>[r.fixtureId,{...r,appearances:r.appearances||[]}]));
 const draft={settings,fixtures,acceptedResults:[...results.values()]};
 const teams=Object.fromEntries(settings.teams.map(t=>[t.id,[t.name,'/assets/ufl-mark.webp']]));
 const standings=leagueStandings(draft).map(t=>[t.id,t.played,t.wins,t.draws||0,t.played-t.wins-(t.draws||0),t.goalsFor,t.goalsAgainst,t.goalsFor-t.goalsAgainst,t.points]);
 const totals=playerTotals(acceptedAppearances(draft).filter(p=>!p.statsUnderReview),settings.pageContent?.stats);
 const players=await Promise.all(totals.map(async p=>({profile:await publicPlayerKey(row.id,p),name:p.name,teamId:p.teamId,position:p.position,apps:p.apps,rating:p.averageRating,...Object.fromEntries(Object.keys(p.totals).map(k=>[k,p.known[k]?p.totals[k]:null])),passAccuracy:p.passAccuracy,tackleAccuracy:p.tackleAccuracy})));
 const rosterDb=env.PUBLIC_DB||env.DB;
 const dissolved=await readDissolutions(rosterDb);
 const inactiveClubs=settings.teams.filter(t=>isDissolvedLeagueEntry(dissolved,row.id,t)).map(t=>t.id);
 const rosters=await publicRosters(rosterDb,row.id,{...settings,teams:settings.teams.filter(t=>!inactiveClubs.includes(t.id))});
 const ids=await Promise.all(fixtures.map(f=>ballotId(row.id,f)));
 if(new Set(ids).size!==ids.length)throw Error('Conflicting fixture identities.');
 let report=null;
 if(match){
  const index=ids.findIndex(id=>String(id)===match),fixture=fixtures[index];
  if(fixture){
   const accepted=results.get(fixture.id),appearances=accepted&&!accepted.correction?.statsReview?accepted.appearances:[];
   report={id:ids[index],players:await Promise.all(appearances.map(async p=>({
    profile:await publicPlayerKey(row.id,p),name:p.name,teamId:p.teamId,position:p.position,
    goals:numeric(p.goals),assists:numeric(p.assists),rating:numeric(p.rating),
    ...Object.fromEntries(DETAIL_FIELDS.map(k=>[k,numeric(p.details?.[k])]))
   })))};
  }
 }
 const byWeek=new Map(),matchAwards={};
 fixtures.forEach((f,i)=>{
  const week=byWeek.get(f.week)||{week:f.week,matches:[],scheduledAt:null,datePending:false};
  const kickoff=f.datePending?null:Math.floor(f.startsAt/1000),result=results.get(f.id);
  if(kickoff)week.scheduledAt=Math.min(week.scheduledAt??Infinity,kickoff);
  else week.datePending=true;
  week.matches.push([ids[i],f.home.id,f.away.id,result?.homeScore??null,result?.awayScore??null,kickoff,f.round]);
  const winner=matchAwardWinner(result);
  if(winner)matchAwards[ids[i]]={name:winner.name,teamId:winner.teamId,rating:winner.rating??null};
  const lockedAt=settings.fixtureSchedule?.lockedAt?.[f.week];
  if(lockedAt)week.pickemLocksAt=lockedAt;
  byWeek.set(f.week,week);
 });
 return {...base,...(match?{report}:{}),status:'published',name:settings.league,seasonName:settings.season,rosters,inactiveClubs,leagueId:row.id,revision:row.revision,syncedAt:row.updated_at,timeZone:settings.timeZone,teams,players,standings,divisionGroups:leagueDivisions(settings),matchAwards,weeks:[...byWeek.values()].sort((a,b)=>a.week-b.week)};
}
