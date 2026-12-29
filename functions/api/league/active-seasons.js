import {json} from '../../_lib/auth.js';
import {seriesRows} from '../../_lib/competition-series.js';
import {registrationSources,sourceOpen,applicationId,applicationUrl} from '../../_lib/registration-sources.js';
import {optionalRows} from '../../_lib/team-access.js';
import {buildLeagueSchedule} from '../../../league-suite-runtime/league-engine.js';
export async function onRequestGet({request,env}){
 const db=env.LEAGUE_SUITE_DB;
 if(!db)return json({seasons:[]});
 const requested=new URL(request.url).searchParams.get('series');
 const rows=(await seriesRows(db)).filter(row=>row.active_league&&(!requested||row.series===requested));
 const [sources,enabled]=rows.length&&env.DB?await Promise.all([registrationSources(env),optionalRows(env.DB,'SELECT id,is_open FROM member_team_leagues WHERE is_open=1')]):[[],[]];
 const seasons=await Promise.all(rows.map(async row=>{
  const data=await db.prepare(`SELECT draft_json AS payload,1 AS tracked FROM preview_league_results WHERE id=?
   UNION ALL SELECT payload,0 FROM suite_planning_leagues WHERE id=? LIMIT 1`).bind(row.active_league,row.active_league).first();
  if(!data)return null;
  const draft=JSON.parse(data.payload),s=draft.settings;
  const id=applicationId(row.active_league,s);
  const registration=sourceOpen(enabled.find(l=>l.id===id),sources.find(l=>l.id===id));
  const out={series:row.series,season:s.season,name:s.league,registration,teams:s.teams.length,...(registration?{applyUrl:applicationUrl(id)}:{})};
  if(requested){
   const plan=await db.prepare("SELECT season_id FROM suite_planning_leagues WHERE id=?").bind(row.active_league).first();
   if(plan?.season_id==='season-3'&&['6v6','10v10'].includes(row.series))out.matchday=true;
   out.clubs=s.teams.map(t=>t.name);
   out.fixtures=data.tracked||draft.scheduleGenerated?buildLeagueSchedule(s).fixtures.sort((a,b)=>a.startsAt-b.startsAt).map(f=>({home:f.home.name,away:f.away.name,date:f.date,startsAt:f.startsAt})):[];out.timeZone=s.timeZone;
  }
  return out;
 }));
 return json({seasons:seasons.filter(Boolean)});
}
