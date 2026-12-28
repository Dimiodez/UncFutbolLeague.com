import {json} from '../../_lib/auth.js';
import {seriesRows} from '../../_lib/competition-series.js';
import {buildLeagueSchedule,registrationAllowed} from '../../../league-suite-runtime/league-engine.js';
export async function onRequestGet({request,env}){
 const db=env.LEAGUE_SUITE_DB;
 if(!db)return json({seasons:[]});
 const requested=new URL(request.url).searchParams.get('series');
 const rows=(await seriesRows(db)).filter(row=>row.active_league&&(!requested||row.series===requested));
 const seasons=await Promise.all(rows.map(async row=>{
  const data=await db.prepare(`SELECT draft_json AS payload,1 AS tracked FROM preview_league_results WHERE id=?
   UNION ALL SELECT payload,0 FROM suite_planning_leagues WHERE id=? LIMIT 1`).bind(row.active_league,row.active_league).first();
  if(!data)return null;
  const draft=JSON.parse(data.payload),s=draft.settings;
  const out={series:row.series,season:s.season,name:s.league,registration:registrationAllowed({...draft,registrationOpen:!data.tracked&&draft.registrationOpen}),teams:s.teams.length};
  if(requested){
   out.clubs=s.teams.map(t=>t.name);
   out.fixtures=data.tracked||draft.scheduleGenerated?buildLeagueSchedule(s).fixtures.map(f=>({home:f.home.name,away:f.away.name,date:f.date,startsAt:f.startsAt})):[];out.timeZone=s.timeZone;
  }
  return out;
 }));
 return json({seasons:seasons.filter(Boolean)},200,{'cache-control':'public, max-age=30'});
}
