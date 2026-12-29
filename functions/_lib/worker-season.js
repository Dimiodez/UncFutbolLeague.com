import {buildLeagueSchedule} from '../../league-suite-runtime/league-engine.js';
import {leagueStandings,acceptedAppearances} from '../../league-suite-runtime/league-results.js';
import {playerTotals,matchAwardWinner} from '../../league-suite-runtime/league-player-stats.js';

export const workerSeries={'s3-6v6':'6v6','s3-10v10':'10v10'};

export async function activeWorkerLeague(db,key){
 const division=workerSeries[key];
 if(!division)return null;
 try{return await db.prepare(`SELECT p.id,p.payload,r.draft_json,COALESCE(r.revision,p.revision) AS revision,
   COALESCE(r.updated_at,p.updated_at) AS updated_at
   FROM suite_competition_series s JOIN suite_planning_leagues p ON p.id=s.active_league
   LEFT JOIN preview_league_results r ON r.id=p.id WHERE s.series=? AND p.season_id='season-3'`).bind(division).first();}
 catch(error){if(String(error).includes('no such table: suite_competition_series'))return null;throw error;}
}

async function ballotId(league,fixture){
 // Worker fixture numbers repeat across leagues. Keep the same ballot through date and score edits.
 const identity=[league,fixture.id,fixture.home.id,fixture.away.id];
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(identity))));
 return 2**50+bytes.slice(0,6).reduce((id,byte)=>id*256+byte,0);
}

export async function workerSeason(env,key){
 const division=workerSeries[key],url='/standings?season=3&division='+division;
 const row=await activeWorkerLeague(env.LEAGUE_SUITE_DB,key);
 const base={key,division,uflSeason:3,game:'FC27',scheduleFormat:'matchdays-v1',standingsSource:url,seriesSource:'/season?series='+division,publication:{source:'accepted-worker',url},teams:{},standings:[],players:[],weeks:[]};
 if(!row)return {...base,status:'unpublished'};
 const saved=JSON.parse(row.draft_json||row.payload),settings=saved.settings;
 if(settings.format!==division)throw Error('Competition format mismatch.');
 const fixtures=row.draft_json||saved.scheduleGenerated?buildLeagueSchedule(settings).fixtures:[];
 const fixtureIds=new Set(fixtures.map(f=>f.id));
 const results=new Map((saved.acceptedResults||[]).filter(r=>fixtureIds.has(r.fixtureId)).map(r=>[r.fixtureId,{...r,appearances:r.appearances||[]}]));
 const draft={settings,fixtures,acceptedResults:[...results.values()]};
 const teams=Object.fromEntries(settings.teams.map(t=>[t.id,[t.name,'/assets/ufl-mark.webp']]));
 const standings=leagueStandings(draft).map(t=>[t.id,t.played,t.wins,t.draws||0,t.played-t.wins-(t.draws||0),t.goalsFor,t.goalsAgainst,t.goalsFor-t.goalsAgainst,t.points]);
 const players=playerTotals(acceptedAppearances(draft).filter(p=>!p.statsUnderReview),settings.pageContent?.stats).map(p=>({name:p.name,teamId:p.teamId,apps:p.apps,goals:p.known.goals?p.totals.goals:null,assists:p.known.assists?p.totals.assists:null,rating:p.averageRating}));
 const ids=await Promise.all(fixtures.map(f=>ballotId(row.id,f)));
 if(new Set(ids).size!==ids.length)throw Error('Conflicting fixture identities.');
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
 return {...base,status:'published',leagueId:row.id,revision:row.revision,syncedAt:row.updated_at,timeZone:settings.timeZone,teams,players,standings,matchAwards,weeks:[...byWeek.values()].sort((a,b)=>a.week-b.week)};
}
