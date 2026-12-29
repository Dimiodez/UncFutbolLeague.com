import {workerSeason,nativeDivision} from './worker-season.js';
import {internationalData} from './internationals.js';
import {internationalPickemSeason} from './international-pickems.js';
import {applyMatchdayCalendar,readMatchdayCalendar} from './matchday-calendar.js';

export const APPROVED_COMPETITIONS={
 's2-6v6':{name:'UFL 6v6',division:'6v6',competitionId:1,seasonId:2,leagueId:'ufl-6v6-20261015',url:'/schedules?season=2&type=6v6'},
 's2-10v10':{name:'UFL 10v10',division:'10v10',competitionId:3,seasonId:5,leagueId:'ufl-10v10-20261020',url:'/schedules?season=2&type=10v10'},
 's1-internationals':{name:'UFL Internationals',division:'international',competitionId:4,seasonId:6,leagueId:'ufl-internationals-ea-test-20261112',url:'/internationals/schedules'}
};
const score=value=>value===null||Number.isInteger(value)&&value>=0;
export function validateApprovedSeason(value,key){
 const config=APPROVED_COMPETITIONS[key];
 if(!config||value?.key!==key||value.competitionId!==config.competitionId||value.seasonId!==config.seasonId||!Number.isFinite(Date.parse(value.syncedAt||''))||!value.teams||Array.isArray(value.teams)||!Array.isArray(value.weeks)||!Array.isArray(value.standings))throw Error('Published competition identity is unavailable.');
 const ids=new Set();for(const week of value.weeks){
  if(!Number.isInteger(week.week)||week.week<1||!Array.isArray(week.matches))throw Error('Invalid published matchday.');
  for(const m of week.matches){if(!Array.isArray(m)||m.length<5||m.length>8||!Number.isSafeInteger(m[0])||m[0]<1||ids.has(m[0])||!Object.hasOwn(value.teams,m[1])||!Object.hasOwn(value.teams,m[2])||m[1]===m[2]||!score(m[3])||!score(m[4])||(m[3]===null)!==(m[4]===null))throw Error('Invalid published fixture.');ids.add(m[0]);}
 }
 for(const r of value.standings)if(!Array.isArray(r)||r.length!==9||!Object.hasOwn(value.teams,r[0])||r.slice(1).some(n=>!Number.isFinite(n)))throw Error('Invalid published standings.');
 return value;
}
export async function loadApprovedSeason(env,key,{applyCalendar=true,match=null}={}){
 if(nativeDivision(key))return workerSeason(env,key,match);
 const config=APPROVED_COMPETITIONS[key];if(!config)throw Error('Unknown competition.');
 if(key==='s1-internationals'){
  const data=await internationalData({...env,DB:env.PUBLIC_DB||env.DB});
  // This is the SAME publication switch already used by the public international pages.
  // A private accepted result alone never promotes itself into the public feed.
  const initial=internationalPickemSeason(data),season={...initial,weeks:initial.weeks.map(w=>({...w,date:new Intl.DateTimeFormat('en-US',{timeZone:'America/Chicago',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(w.scheduledAt*1000)}))},syncedAt=data.source.syncedAt;
  let stamp=syncedAt;
  if(data.resultsPublished&&!stamp&&env.LEAGUE_SUITE_DB){const row=await (env.PUBLIC_DB||env.DB).prepare('SELECT shared_league_id,publish_results FROM international_competitions WHERE id=?').bind('ufl-internationals').first();if(row?.publish_results){const saved=await env.LEAGUE_SUITE_DB.prepare('SELECT updated_at FROM preview_league_results WHERE id=?').bind(row.shared_league_id).first();if(saved?.updated_at)stamp=saved.updated_at.replace(' ','T')+'Z';}}
  if(!stamp)throw Error('No approved international results have been published yet.');
  const players=data.players||[],category=(metric)=>({records:players.filter(p=>Number.isFinite(p[metric])).sort((a,b)=>b[metric]-a[metric]).slice(0,5).map(p=>({data:{name:p.name},team:{name:p.teamName||data.teams.find(t=>t.id===p.teamId)?.name||p.teamId},stat:p[metric]}))});
  return validateApprovedSeason({...season,key,competitionId:4,seasonId:6,syncedAt:stamp,statsFetchedAt:data.source.statsFetchedAt||stamp,statsStatus:data.source.statsStatus||'available',statsSource:data.source.stats||'https://ufl.virtualarena.app/competitions/4/seasons/6/stats',players,leaderboards:{players:{goals:category('goals'),assists:category('assists'),average_match_rating:category('rating')}},publication:{source:data.source.kind==='worker'||!syncedAt?'published-accepted':'published-va',url:config.url},schemaVersion:1},key);
 }
 const r=await env.ASSETS.fetch(new URL('https://www.uncfutbolleague.com/pickems-app/seasons/'+key+'.json'));
 if(!r.ok||!(r.headers.get('content-type')||'').includes('application/json'))throw Error('Published league snapshot is unavailable.');
 const value=validateApprovedSeason(await r.json(),key);
 const fields=['key','division','uflSeason','game','status','competitionId','seasonId','seriesSource','source','standingsSource','teamsSource','statsSource','statsFetchedAt','statsStatus','syncedAt','teams','teamDetails','standings','weeks','scheduleFormat','leaderboards','resultOverrides','ownerOverridesAffectStandings'];
 const season = {...Object.fromEntries(fields.filter(k=>value[k]!==undefined).map(k=>[k,value[k]])),schemaVersion:1,publication:{source:'published-va',url:config.url}};
 return applyCalendar ? applyMatchdayCalendar(season,await readMatchdayCalendar(env.PUBLIC_DB||env.DB,key)) : season;
}
export async function approvedResultsApi(request,env){
 const headers={'cache-control':'no-cache, max-age=0, must-revalidate','content-type':'application/json; charset=utf-8'};
 if(!['GET','HEAD'].includes(request.method))return Response.json({error:'Read-only feed.'},{status:405,headers:{'cache-control':'no-store',allow:'GET, HEAD'}});
 const key=new URL(request.url).searchParams.get('competition');if(!Object.hasOwn(APPROVED_COMPETITIONS,key)&&!nativeDivision(key))return Response.json({error:'Choose a supported competition.'},{status:400,headers:{'cache-control':'no-store'}});
 const match=new URL(request.url).searchParams.get('match');
 if(match&&!/^\d{1,16}$/.test(match))return Response.json({error:'Invalid fixture.'},{status:400,headers});
 try{const season=await loadApprovedSeason(env,key,{match});return new Response(request.method==='HEAD'?null:JSON.stringify(season),{headers});}catch{return Response.json({error:'Approved results are temporarily unavailable. Saved scores have not been changed.'},{status:503,headers:{'cache-control':'no-store'}});}
}
