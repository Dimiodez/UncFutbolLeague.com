import {json} from './auth.js';
import {managerGuard,optionalRows} from './team-access.js';
import {seasonSetupOpen} from './registration-sources.js';
import {domesticClubConflictMessage,domesticClubGuard,hasDomesticClubConflict} from './domestic-club-identity.js';
import {consumeRateLimit} from './rate-limit.js';
import {verifyEaClub} from '../../league-suite-runtime/functions/_lib/ea-club-search.js';
import {linkDraftTeamClub} from '../../league-suite-runtime/league-team-linking.js';

export function cleanTeamName(value){
 if(typeof value!=='string'||!value.trim()||value.trim().length>80||/[\u0000-\u001f\u007f]/.test(value))throw Error('Enter a team name between 1 and 80 characters.');
 return value.trim();
}
const nameKey=value=>value.normalize('NFKC').toLowerCase();
const closed='Club details can be changed by managers during registration, before the season starts.';

async function seasonEntry(env,team){
 if(!['season','member'].includes(team.kind)||team.seasonLeagueIds?.length!==1)return null;
 const [leagueId]=team.seasonLeagueIds;
 const row=await env.LEAGUE_SUITE_DB.prepare(`SELECT p.id,p.payload,p.season_id,p.revision,r.id AS tracked
  FROM suite_planning_leagues p LEFT JOIN preview_league_results r ON r.id=p.id WHERE p.id=?`).bind(leagueId).first();
 if(!row)return null;
 const draft=JSON.parse(row.payload);
 const entry=draft.settings.teams.find(t=>team.kind==='season'?(t.seasonTeamKey||t.remoteTeamId)===team.key:!t.seasonTeamKey&&t.remoteTeamId===team.key);
 return entry?{row,draft,entry}:null;
}

export async function seasonClubProfile(env,team){
 const local=await seasonEntry(env,team);
 if(!local)return null;
 const {row,draft,entry}=local;
 return {name:entry.name,clubId:entry.eaClubId||null,clubName:entry.eaClubLink?.name||entry.inGameName||null,
  revision:row.revision,editable:!row.tracked&&seasonSetupOpen(draft)};
}

export async function editSeasonClubProfile(env,actor,team,input,{verify=verifyEaClub}={}){
 const local=await seasonEntry(env,team);
 if(!local)return json({error:'Choose a saved team in this season.'},404);
 const {row,draft,entry}=local;
 if(row.tracked||!seasonSetupOpen(draft))return json({error:closed},409);
 if(input.revision!==row.revision)return json({error:'The league has changed. Reload the Team Hub to edit club details.'},409);
 if((typeof input.name==='string')===!!input.club)return json({error:'Choose a team name or an EA club to save.'},400);
 const rate=await consumeRateLimit(env,{scope:'season-club-profile',subject:actor.discord_id,limit:20});
 if(!rate.success)return json({error:'Please wait before making another club change.'},429);
 let next=entry,clubGuard={sql:'',args:[]};
 try{
  if(input.club){
   const club=await verify(input.club);
   const attached=await optionalRows(env.DB,`SELECT 1 FROM member_team_applications a JOIN member_team_leagues l ON l.id=a.league_id
    WHERE a.ea_club_id=? AND a.team_id<>? AND a.status IN ('pending','approved') AND l.format IN ('6v6','10v10')
    AND (json_extract(l.registration_settings,'$.seasonId')=? OR (json_extract(l.registration_settings,'$.seasonId') IS NULL AND l.season=?)) LIMIT 1`,
   [club.id,entry.remoteTeamId||'',row.season_id,draft.settings.season]);
   if(attached.length)return json({error:'This EA club is already registered to another team this season.'},409);
   next={...linkDraftTeamClub(draft,entry.id,club).settings.teams.find(t=>t.id===entry.id),inGameName:club.name};
   clubGuard=domesticClubGuard(row.id,{...draft.settings,teams:[next]},row.season_id);
  }else{
   const name=cleanTeamName(input.name);
   if(draft.settings.teams.some(t=>t.id!==entry.id&&nameKey(t.name)===nameKey(name)))return json({error:'Another team in this league already uses this name.'},409);
   next={...entry,name};
  }
 }catch(error){return json({error:error.message},/unavailable/.test(error.message)?502:400);}
 if(!seasonSetupOpen(draft))return json({error:closed},409);
 const manager=managerGuard(team);
 if(!await env.DB.prepare('SELECT 1 WHERE '+manager.sql).bind(...manager.args(actor.discord_id)).first())return json({error:'This team’s manager access changed.'},403);
 const payload={...draft,settings:{...draft.settings,teams:draft.settings.teams.map(t=>t.id===entry.id?{...next,seasonProfileEdited:true}:t)}};
 const db=env.LEAGUE_SUITE_DB;
 const saved=await db.prepare(`UPDATE suite_planning_leagues SET payload=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP,updated_by=?
  WHERE id=? AND revision=? AND NOT EXISTS (SELECT 1 FROM preview_league_results WHERE id=?)`+clubGuard.sql)
  .bind(JSON.stringify(payload),actor.discord_id,row.id,row.revision,row.id,...clubGuard.args).run();
 if(!saved.meta.changes){
  if(await hasDomesticClubConflict(db,clubGuard))return json({error:domesticClubConflictMessage},409);
  return json({error:'The league changed before saving. Reload the Team Hub and try again.'},409);
 }
 return json({saved:true,profile:{name:next.name,clubId:next.eaClubId||null,clubName:next.eaClubLink?.name||next.inGameName||null,revision:row.revision+1,editable:true}});
}
