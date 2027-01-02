import {seasonRosterCountError} from '../../../functions/_lib/season-roster-policy.js';
import {domesticClubGuard,hasDomesticClubConflict,domesticClubConflictMessage} from '../../../functions/_lib/domestic-club-identity.js';
import {validateCompetitionRules} from '../../competition-rules.js';
import {getSession,json,sameOrigin} from './auth.js';
import {buildLeagueSchedule} from '../../league-engine.js';
import {restoreAcceptedResults} from '../../league-results.js';
import {correctFixture} from '../../league-result-corrections.js';
import {acceptPendingResult} from '../../league-pending-results.js';
import {acceptLeagueNightCandidate,readLeagueNightGames} from './league-night-ea-review.js';
import {consumeRateLimit} from './rate-limit.js';
import {listBackgroundChecks,saveBackgroundCheck} from './league-background-checks.js';
const publicDraft=draft=>({...(draft.internationalBaseline?{internationalBaseline:Object.fromEntries(['id','source','importedAt','fixtureIds','playerLinks'].map(key=>[key,draft.internationalBaseline[key]]))}:{}),pendingResults:draft.pendingResults||[],acceptedResults:draft.acceptedResults||[],settings:Object.fromEntries(['trialSchedule','serverLeagueId','season','league','format','size','maxTeamSize','keepersEnabled','startDate','weekday','secondWeekday','time','timeZone','spacingMinutes','repeatWeeks','matchnightCount','byePolicy','byePolicyRevision','collectionEnabled','fixtureSchedule','breaks','windows','competitionRules','scoringMode','vaSchedule','internationalSchedule','competitionKind'].filter(k=>draft.settings[k]!==undefined).map(k=>[k,draft.settings[k]]).concat([['teams',draft.settings.teams.map(t=>({id:t.id,name:t.name,eaClubId:t.eaClubId,...(t.eaClubLink?{eaClubLink:t.eaClubLink}:{}),...(t.eaClubReplacement?{eaClubReplacement:t.eaClubReplacement}:{})}))]]))});
export async function previewLeagueResultsApi(request,env){
 try{
  const url=new URL(request.url);
  if(request.method==='GET'&&url.searchParams.has('match-night')){
   const actor=await getSession(request,env);
   if(!actor||!['owner','admin'].includes(actor.role))return json({error:'League Suite staff access required.'},403);
   const id=url.searchParams.get('league'),fixtureId=url.searchParams.get('match-night');
   if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id||'')||!fixtureId||fixtureId.length>120)return json({error:'Choose a saved league and fixture.'},400);
   const row=await env.DB.prepare('SELECT draft_json FROM preview_league_results WHERE id=?').bind(id).first();
   if(!row)return json({error:'This league is not saved online.'},404);
   const saved=JSON.parse(row.draft_json),draft={...buildLeagueSchedule(saved.settings),acceptedResults:saved.acceptedResults||[]};
   const fixture=draft.fixtures.find(f=>f.id===fixtureId);
   if(!fixture)return json({error:'Fixture not found.'},404);
   return json(await readLeagueNightGames(env,id,draft,fixture));
  }
  if(request.method==='GET'&&new URL(request.url).searchParams.has('diagnostics')){
   const id=new URL(request.url).searchParams.get('diagnostics');if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Invalid league ID.');
   const rows=await env.DB.prepare('SELECT id,checked_at,mode,status,diagnostics_json FROM preview_collection_runs WHERE league_id=? ORDER BY checked_at DESC LIMIT 20').bind(id).all();
   return json({runs:rows.results.map(r=>({...r,diagnostics:JSON.parse(r.diagnostics_json),diagnostics_json:undefined}))});
  }
  if(request.method==='GET'){
   const rows=await env.DB.prepare('SELECT id,draft_json,revision,enabled,checked_at,succeeded_at,health FROM preview_league_results ORDER BY id').all();
   const backgroundChecks=await listBackgroundChecks(env.DB);
   return json({backgroundChecks,leagues:rows.results.map(({draft_json,health,...row})=>{
    const draft=JSON.parse(draft_json);
    return {...row,draft:publicDraft(draft),archivedAt:draft.archivedAt||null,health:health?JSON.parse(health):null};
   })});
  }
  if(request.method!=='POST')return json({error:'Method not allowed.'},405);
  if(!sameOrigin(request))return json({error:'Same-origin request required.'},403);
  const actor=await getSession(request,env);if(!actor||!['owner','admin'].includes(actor.role))return json({error:'Sign in as a preview owner/admin to change shared results. Local draft editing remains available.'},403);
  const text=await request.text();if(text.length>1000000)return json({error:'Result payload too large.'},413);const payload=JSON.parse(text),id=String(payload.id||'');if(!/^[a-zA-Z0-9_-]{1,100}$/.test(id))throw Error('Invalid league ID.');
  if(['background-checks','background-check-now'].includes(payload.operation))return await saveBackgroundCheck(env.DB,id,payload);
  const row=await env.DB.prepare('SELECT * FROM preview_league_results WHERE id=?').bind(id).first();
  if(payload.operation==='register'){
   if(row)return json({error:'This league already exists online. Open its shared results rather than replace them.'},409);
   const settings={...payload.draft.settings,collectionEnabled:true},draft=restoreAcceptedResults(buildLeagueSchedule(settings),payload.draft.acceptedResults||[]);
   if(settings.sharedPlanRevision&&['6v6','10v10'].includes(settings.format)&&!settings.trialSchedule&&!settings.vaSchedule&&!settings.internationalSchedule){
    const missing=draft.settings.teams.filter(team=>!/^\d{1,20}$/.test(String(team.eaClubId||'')));
    if(missing.length)return json({error:'Link the EA clubs before starting match tracking for '+missing.map(team=>team.name).join(', ')+'.'},409);
   }
   const rosterError=await seasonRosterCountError(env.PUBLIC_DB,id,draft.settings,false);
   if(rosterError)return json({error:rosterError},409);
   const snapshot=JSON.stringify({settings:draft.settings,acceptedResults:draft.acceptedResults});
   if(settings.sharedPlanRevision){
    const clubGuard=domesticClubGuard(id,draft.settings);
    const added=await env.DB.prepare('INSERT OR IGNORE INTO preview_league_results(id,draft_json) SELECT id,? FROM suite_planning_leagues WHERE id=? AND revision=?'+clubGuard.sql).bind(snapshot,id,settings.sharedPlanRevision,...clubGuard.args).run();
    if(!added.meta.changes){
     if(await hasDomesticClubConflict(env.DB,clubGuard))return json({error:domesticClubConflictMessage},409);
     return json({error:'The shared setup changed. Reload before enabling collection.'},409);
    }
   }else await env.DB.prepare('INSERT INTO preview_league_results(id,draft_json) VALUES(?,?)').bind(id,snapshot).run();
   return json({saved:true});
  }
  if(!row)throw Error('Register this league for shared tracking first.');
  const saved=JSON.parse(row.draft_json);
  if(saved.archivedAt)return json({error:'This league is archived. Its saved results are read-only.'},409);
  const draft={...buildLeagueSchedule(saved.settings),acceptedResults:saved.acceptedResults||[],pendingResults:saved.pendingResults||[]};
  if(payload.operation==='opening-check'){
   if(!row.enabled||!saved.settings.collectionEnabled||saved.settings.trialSchedule||saved.settings.internationalSchedule||saved.settings.vaSchedule)return json({error:'Enable collection on a native league first.'},409);
   if(!draft.fixtures.some(f=>!f.datePending&&f.startsAt>Date.now()))return json({error:'Schedule a future fixture first.'},409);
   const now=new Date(),cutoff=new Date(+now-15*60000).toISOString();
   const changed=await env.DB.prepare("UPDATE preview_league_results SET health=json_set(COALESCE(health,'{}'),'$.openingRequestedAt',?),revision=revision+1 WHERE id=? AND revision=? AND COALESCE(json_extract(health,'$.openingRequestedAt'),'')<?").bind(now.toISOString(),id,payload.revision,cutoff).run();
   return changed.meta.changes?json({queued:true}):json({error:'A check was recently requested or the league changed. Refresh the collector status.'},409);
  }
  if(payload.operation==='roster-windows'){
   if(!Array.isArray(payload.windows)||payload.windows.some(w=>!['registration','transfer'].includes(w?.type)))throw Error('Choose valid roster windows.');
   const windows=[...(saved.settings.windows||[]).filter(w=>!['registration','transfer'].includes(w.type)),...payload.windows];
   buildLeagueSchedule({...saved.settings,windows});
   const changed=await env.DB.prepare("UPDATE preview_league_results SET draft_json=json_set(draft_json,'$.settings.windows',json(?)),revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?").bind(JSON.stringify(windows),id,payload.revision).run();
   return changed.meta.changes?json({saved:true}):json({error:'League changed. Reload before saving windows.'},409);
  }
  if(payload.operation==='competition-settings'){
   const rules=validateCompetitionRules(payload.rules,saved.settings.startDate);
   if(payload.revision!==row.revision)return json({error:'League changed. Reload before saving settings.'},409);
   const settings={...saved.settings,competitionRules:rules,...(rules.roster?{maxTeamSize:rules.roster.max}:{})};
   buildLeagueSchedule(settings);
   const rosterError=await seasonRosterCountError(env.PUBLIC_DB,id,settings,false);
   if(rosterError)return json({error:rosterError},409);
   const result=await env.DB.prepare("UPDATE preview_league_results SET draft_json=json_set(draft_json,'$.settings',json(?)),revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?").bind(JSON.stringify(settings),id,row.revision).run();
   return result.meta.changes?json({saved:true,revision:row.revision+1}):json({error:'Concurrent change. Reload before saving.'},409);
  }
  const fixture=draft.fixtures.find(f=>f.id===payload.fixtureId);
  if(!fixture)return json({error:'Fixture not found.'},404);
  if(payload.operation==='check-match-night'||payload.operation==='check-match-history'){
   const limit=await consumeRateLimit(env,{scope:'league-night-ea-review',subject:String(actor.discord_id),limit:6});
   if(!limit.success)return json({error:'Wait a minute before running another EA check.'},429,{'retry-after':String(limit.retryAfter)});
   return json(await readLeagueNightGames(env,id,draft,fixture,{refresh:true,includeOtherDates:payload.operation==='check-match-history'}));
  }
  if(payload.revision!==row.revision)return json({error:'Results changed online. Refresh and review before saving again.'},409);
  const options={actor:actor.discord_id,staffOverride:true};
  let corrected;
  if(payload.operation==='accept-night'){
   const matchId=String(payload.matchId??'');
   if(!/^\d{1,30}$/.test(matchId))return json({error:'Choose a valid EA record to review.'},400);
   const [reviewId,version,...extra]=String(payload.reviewKey||'').split(':');
   const includeOtherDates=reviewId===matchId&&/^[a-f0-9]{64}$/.test(version)&&!extra.length;
   const {candidates}=await readLeagueNightGames(env,id,draft,fixture,{matchId,includeOtherDates});
   corrected=acceptLeagueNightCandidate(draft,fixture,candidates,payload.matchId,payload.values,{...options,reviewKey:payload.reviewKey});
  }else if(payload.operation==='accept-pending'){
   corrected=acceptPendingResult(draft,payload.fixtureId,payload.matchId,payload.values,options);
  }else corrected=correctFixture(draft,payload.fixtureId,payload.values,options);
  const result=corrected.acceptedResults.find(r=>r.fixtureId===payload.fixtureId),before=draft.acceptedResults.find(r=>r.fixtureId===payload.fixtureId)||null;
  const changes=await env.DB.batch([
   env.DB.prepare('INSERT INTO preview_result_audit(league_id,fixture_id,actor,reason,before_json,after_json) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM preview_league_results WHERE id=? AND revision=?)').bind(id,payload.fixtureId,actor.discord_id,result.correction.reason,JSON.stringify(before),JSON.stringify(result),id,row.revision),
   env.DB.prepare('UPDATE preview_league_results SET draft_json=?,revision=revision+1,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?').bind(JSON.stringify({...saved,acceptedResults:corrected.acceptedResults,pendingResults:(corrected.pendingResults||draft.pendingResults).filter(p=>p.fixtureId!==payload.fixtureId)}),id,row.revision)
  ]);if(!changes[1].meta.changes)return json({error:'Concurrent update. Refresh before saving.'},409);return json({saved:true,revision:row.revision+1});
 }catch(error){return json({error:error.message||'Could not process league results.'},400);}
}
