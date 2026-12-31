import {optionalRows} from './team-access.js';
import {deleteLeagueDraft} from './delete-league-draft.js';
import {fixtureScheduleAction} from './fixture-rescheduling.js';
import {seasonRosterCountError} from './season-roster-policy.js';
import {domesticClubGuard,hasDomesticClubConflict,domesticClubConflictMessage} from './domestic-club-identity.js';
import {rosterDefaults} from '../../league-suite-runtime/competition-rules.js';
import {seriesRows,saveSeries} from './competition-series.js';
import {json,sameOrigin} from './auth.js';
import {validateScheduleSettings,createLeagueDraft,registerLeagueTeam,buildLeagueSchedule,zonedTimestamp} from '../../league-suite-runtime/league-engine.js';
import {updatePageSettings} from '../../league-suite-assets/league-page-model.js';

const title = value => typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80;
const conflict = () => json({error:'Another admin saved a change or this name is already in use. Download your draft if needed, then reload League Suite.'},409);

function validateDraft(input,id){
 const {settings,registrationOpen,scheduleGenerated}=input||{};
 if(!settings || !title(settings.league) || !title(settings.season) || typeof registrationOpen!=='boolean' || typeof scheduleGenerated!=='boolean')throw Error('Check the league and season details.');
 if(settings.trialSchedule||settings.internationalSchedule||settings.vaSchedule||settings.serverLeagueId||settings.collectionEnabled)throw Error('Use the collector workspace for tracked leagues.');
 if(settings.inviteBoardId!==undefined&&!/^[A-Za-z0-9_-]{24}$/.test(settings.inviteBoardId))throw Error('Invalid registration board.');
 if(settings.managerInviteUrl!==undefined&&!/^https:\/\/(?:(?:www\.)?uncfutbolleague\.com|(?:[a-zA-Z0-9-]+\.)?ufl-major-update-preview\.pages\.dev)\/league-join\.html#[A-Za-z0-9_-]{43}$/.test(settings.managerInviteUrl))throw Error('Invalid registration invite.');
 if(settings.pagePublished!==undefined&&typeof settings.pagePublished!=='boolean')throw Error('Invalid publication state.');
 if(!settings.competitionRules?.roster&&['6v6','10v10'].includes(settings.format)){
  const roster=rosterDefaults(settings.format);
  roster.max=settings.maxTeamSize??roster.max;
  roster.min=Math.min(roster.min,roster.max);
  settings.maxTeamSize=roster.max;settings.competitionRules={...settings.competitionRules,roster};
 }
 const normalized=validateScheduleSettings({...settings,workspaceId:id,league:settings.league.trim()});
 zonedTimestamp(normalized.startDate,normalized.time,normalized.timeZone);
 if(!Array.isArray(normalized.teams)||normalized.teams.length>40)throw Error('Check the team list.');
 const ids=new Set(),keys=new Set();
 let check=createLeagueDraft({...normalized,teams:[]});
 for(const team of normalized.teams){
  if(typeof team.name!=='string'||!/^team-\d+$/.test(team.id)||ids.has(team.id))throw Error('Use distinct draft team IDs.');
  if(team.seasonTeamKey!==undefined){
   if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(team.seasonTeamKey)||keys.has(team.seasonTeamKey))throw Error('Invalid or duplicate season team identity.');
   keys.add(team.seasonTeamKey);
  }
  ids.add(team.id);
  check=registerLeagueTeam(check,team,{restoring:true});
 }
 let clean={...normalized,pageContent:{}};
 for(const [section,values] of Object.entries(normalized.pageContent||{})){
  clean=updatePageSettings(clean,section,{...values,links:(values.links||[]).join('\n')});
 }
 if(scheduleGenerated){if(registrationOpen)throw Error('Close registration before generating fixtures.');buildLeagueSchedule(clean);}
 return {settings:clean,registrationOpen,scheduleGenerated};
}

export async function seasonPlanningApi(request,env){
 const actor=env.SUITE_ACTOR,db=env.DB;
 if(!['admin','owner'].includes(actor?.role))return json({error:'League Suite staff access required.'},403);
 if(request.method==='GET'){
  const [seasons,leagues]=await db.batch([
   db.prepare('SELECT id,name,revision FROM suite_planning_seasons ORDER BY name'),
   db.prepare('SELECT l.id,l.revision,l.season_id,l.payload,s.name AS season FROM suite_planning_leagues l JOIN suite_planning_seasons s ON s.id=l.season_id ORDER BY s.name,l.name')
  ]);
  return json({deletedDraftIds:(await optionalRows(db,'SELECT id FROM suite_deleted_league_drafts')).map(row=>row.id),series:await seriesRows(db),seasons:seasons.results,leagues:leagues.results.map(({payload,season,...row})=>{
   const draft=JSON.parse(payload);draft.settings.season=season;return {...row,draft};
  })});
 }
 if(request.method!=='POST')return json({error:'Method not allowed.'},405);
 if(!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 const raw=await request.text();
 if(new TextEncoder().encode(raw).length>300000)return json({error:'This league setup exceeds 300 KB.'},413);
 let input;
 try{input=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
 const {action,id,revision}=input||{};
 if(!/^[\w-]{1,80}$/.test(id||'')||!Number.isSafeInteger(revision)||revision<0)return json({error:'Invalid record or revision.'},400);
 if(action==='delete-unused-draft')return deleteLeagueDraft(env,input);
 if(['schedule-read','schedule-preview','schedule-publish'].includes(action))return fixtureScheduleAction(db,input,actor);
 if(['series-defaults','series-activate','series-clear'].includes(action))return saveSeries(db,input);
 let result;
 if(action==='season'&&title(input.name)){
  const name=input.name.trim();
  result=revision===0?await db.prepare('INSERT OR IGNORE INTO suite_planning_seasons(id,name,updated_by) VALUES(?,?,?)').bind(id,name,actor.discord_id).run():
  await db.prepare('UPDATE OR IGNORE suite_planning_seasons SET name=?,revision=revision+1,updated_by=? WHERE id=? AND revision=?').bind(name,actor.discord_id,id,revision).run();
 }else if(action==='league'){
  let draft;
  try{draft=validateDraft(input.draft,id);}catch(error){return json({error:error.message},400);}
  if(typeof input.seasonId!=='string')return json({error:'Choose a shared season.'},400);
  const rosterError=await seasonRosterCountError(env.PUBLIC_DB,id,draft.settings,draft.registrationOpen);
  if(rosterError)return json({error:rosterError},409);
  const {league,season}=draft.settings;
  const payload=JSON.stringify(draft);
  if(revision===0&&(await optionalRows(db,'SELECT id FROM suite_deleted_league_drafts WHERE id=?',[id])).length)return json({error:'This draft was deleted. Create a new league to start again.'},409);
  const clubGuard=domesticClubGuard(id,draft.settings,input.seasonId);
  const activeGuard='NOT EXISTS(SELECT 1 FROM preview_league_results WHERE id=?)'+clubGuard.sql;
  result=revision===0?await db.prepare('INSERT OR IGNORE INTO suite_planning_leagues(id,season_id,name,payload,updated_by) SELECT ?,id,?,?,? FROM suite_planning_seasons WHERE id=? AND name=? AND '+activeGuard).bind(id,league,payload,actor.discord_id,input.seasonId,season,id,...clubGuard.args).run():
  await db.prepare('UPDATE OR IGNORE suite_planning_leagues SET season_id=?,name=?,payload=?,updated_by=?,updated_at=CURRENT_TIMESTAMP,revision=revision+1 WHERE id=? AND revision=? AND EXISTS (SELECT id FROM suite_planning_seasons WHERE id=? AND name=?) AND '+activeGuard).bind(input.seasonId,league,payload,actor.discord_id,id,revision,input.seasonId,season,id,...clubGuard.args).run();
  if(!result.meta.changes&&await hasDomesticClubConflict(db,clubGuard))return json({error:domesticClubConflictMessage},409);
 }else return json({error:'Choose a valid season or league.'},400);
 return result.meta.changes?json({id,revision:revision+1}):conflict();
}
