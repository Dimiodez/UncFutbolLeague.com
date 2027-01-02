import {seasonToken} from '../../_lib/worker-season.js';
import {json} from '../../_lib/auth.js';
import {seriesRows} from '../../_lib/competition-series.js';
import {registrationSources,sourceOpen,applicationId,applicationUrl} from '../../_lib/registration-sources.js';
import {optionalRows} from '../../_lib/team-access.js';
import {readDissolutions,isDissolvedLeagueEntry} from '../../_lib/team-lifecycle.js';
import {buildLeagueSchedule} from '../../../league-suite-runtime/league-engine.js';
async function registeredClubs(db,leagueId,registrationId,teams,dissolved){
 const clubs=teams.filter(team=>!isDissolvedLeagueEntry(dissolved,leagueId,team)).map(team=>({teamId:team.id,name:team.name}));
 if(!db)return clubs;
 const attached=new Set(teams.map(team=>team.remoteTeamId).filter(Boolean));
 const clubIds=new Set(teams.map(team=>String(team.eaClubId||'')).filter(Boolean));
 const approved=await optionalRows(db,`SELECT t.id,t.name,t.ea_club_id
  FROM member_team_applications a JOIN member_teams t ON t.id=a.team_id
  WHERE a.league_id=? AND a.status='approved' ORDER BY t.name COLLATE NOCASE`,[registrationId]);
 for(const team of approved){
  if(!dissolved.has('member:'+team.id)&&!attached.has(team.id)&&!clubIds.has(String(team.ea_club_id||'')))clubs.push({name:team.name});
 }
 return clubs;
}

export async function onRequestGet({request,env}){
 const db=env.LEAGUE_SUITE_DB;
 if(!db)return json({seasons:[]});
 const requested=new URL(request.url).searchParams.get('series');
 const rows=(await seriesRows(db)).filter(row=>row.active_league&&(!requested||row.series===requested));
 const [sources,enabled]=rows.length&&env.DB?await Promise.all([registrationSources(env),optionalRows(env.DB,'SELECT id,is_open FROM member_team_leagues WHERE is_open=1')]):[[],[]];
 const dissolved=rows.length?await readDissolutions(env.DB):new Set();
 const seasons=await Promise.all(rows.map(async row=>{
  const data=await db.prepare(`SELECT r.draft_json AS payload,1 AS tracked,p.season_id FROM preview_league_results r LEFT JOIN suite_planning_leagues p ON p.id=r.id WHERE r.id=?
   UNION ALL SELECT payload,0,season_id FROM suite_planning_leagues WHERE id=? LIMIT 1`).bind(row.active_league,row.active_league).first();
  if(!data)return null;
  const draft=JSON.parse(data.payload),s=draft.settings;
  const id=applicationId(row.active_league,s);
  const registration=sourceOpen(enabled.find(l=>l.id===id),sources.find(l=>l.id===id));
  const out={series:row.series,season:s.season,name:s.league,registration,teams:s.teams.length,...(registration?{applyUrl:applicationUrl(id)}:{})};
  if(data.season_id&&['6v6','10v10'].includes(row.series)&&!s.vaSchedule&&!s.trialSchedule&&!s.internationalSchedule){
   out.matchday=true;out.leagueId=row.active_league;out.token=seasonToken(data.season_id,row.active_league);
   out.registeredClubs=await registeredClubs(env.DB,row.active_league,id,s.teams,dissolved);
   out.teams=out.registeredClubs.length;
  }
  if(requested){
   out.clubs=(out.registeredClubs||s.teams).map(t=>t.name);
   out.fixtures=data.tracked||draft.scheduleGenerated?buildLeagueSchedule(s).fixtures.sort((a,b)=>a.startsAt-b.startsAt).map(f=>({home:f.home.name,away:f.away.name,date:f.date,startsAt:f.startsAt})):[];out.timeZone=s.timeZone;
  }
  return out;
 }));
 return json({seasons:seasons.filter(Boolean)});
}
