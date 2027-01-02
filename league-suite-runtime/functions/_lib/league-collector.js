import {checkOpeningFeeds} from './opening-check.js';
import {runBackgroundChecks} from './league-background-checks.js';
import {buildLeagueSchedule} from '../../league-engine.js';
import {importAutomaticTrial} from '../../league-ea-auto.js';
import {MATCH_TYPES} from './ea-match-feed.js';
import {readCollectedMatchType} from './ea-hosted-feed.js';
import {collectionWindow} from '../../league-collection-window.js';
import {collectionClubBatch,collectionPlan} from '../../league-collection-policy.js';
import {stagePendingResults} from '../../league-pending-results.js';
import {VA_TEST_SOURCES,fetchVaSchedule,importVaSchedule} from '../../league-va-schedule.js';
import {archiveMatches} from './ea-match-archive.js';
export async function collectLeagues(env,{now=Date.now(),readFeed,readCalendar=fetchVaSchedule,transport}={}){
 const pullFeed=readFeed||((id,type,eaType)=>readCollectedMatchType(env,id,type,eaType,{now}));
 // Each Worker owns one format; do not transfer or parse the other format's history.
 const query=env.LEAGUE_FORMAT?env.DB.prepare("SELECT * FROM preview_league_results WHERE enabled=1 AND json_extract(draft_json,'$.settings.format')=?").bind(env.LEAGUE_FORMAT):env.DB.prepare('SELECT * FROM preview_league_results WHERE enabled=1');
 const rows=await query.all();
 for(const row of rows.results){const checkedAt=new Date(now).toISOString(),runId=crypto.randomUUID();let previous={},mode='idle',feeds=[];
  try{
   previous=row.health?JSON.parse(row.health):{};
   let saved=JSON.parse(row.draft_json);if(env.LEAGUE_FORMAT&&saved.settings.format!==env.LEAGUE_FORMAT)continue;
   let draft={...buildLeagueSchedule(saved.settings),acceptedResults:saved.acceptedResults||[],pendingResults:saved.pendingResults||[]};const games=[],notes=[];
   let calendarWarning=null;
   const calendarChecked=Date.parse(saved.settings.vaSchedule?.checkedAt||'');
   if(saved.settings.vaSchedule&&(!Number.isFinite(calendarChecked)||now-calendarChecked>=6*3600000)){
    try{draft=importVaSchedule(draft,await readCalendar(VA_TEST_SOURCES[saved.settings.trialSchedule]),{now});saved={...saved,settings:draft.settings};}
    catch(error){calendarWarning=`Calendar refresh failed; using saved fixtures: ${error.message}`;}
   }
   const plan=collectionPlan(draft,previous,now),due=plan.fixtures;mode=plan.mode;
   const batchIds=collectionClubBatch(draft,due,mode,now);
   for(const id of batchIds){const fetched=await Promise.all(MATCH_TYPES.map(([type,ea])=>pullFeed(id,type,ea)));for(const feed of fetched){games.push(...feed.matches);feeds.push({clubId:String(id),type:feed.type,available:feed.available,source:feed.source||null,matches:feed.matches.length,attempts:feed.attempts||[],fetchedAt:feed.fetchedAt||checkedAt});if(!feed.available)notes.push(`${id} ${feed.type}: ${feed.attempts.join('; ')}`);}}
   const failures=feeds.filter(f=>f.type==='friendly'&&!f.available),successful=batchIds.length>0&&!failures.length;
   const matching=games.filter(g=>draft.fixtures.some(f=>Object.keys(g.clubs||{}).includes(String(f.home.eaClubId))&&Object.keys(g.clubs||{}).includes(String(f.away.eaClubId))));
   const uniqueIds=new Set(matching.map(g=>String(g.matchId??g.id)));
   const archivedGames=await archiveMatches(env.DB,row.id,matching,{now:checkedAt}),result=importAutomaticTrial(draft,archivedGames,now);notes.push(...result.warnings);
   const staged=stagePendingResults({...result.draft,pendingResults:result.draft.pendingResults||saved.pendingResults||[]},archivedGames,now);
   // Replaying an unchanged archive during an idle tick is not a new EA sighting.
   // Preserve its pending timestamp while still applying any real archived changes.
   if(!batchIds.length)staged.pendingResults=staged.pendingResults.map(p=>{const prior=(saved.pendingResults||[]).find(old=>old.fixtureId===p.fixtureId);return prior&&JSON.stringify({...prior,lastSeenAt:null})===JSON.stringify({...p,lastSeenAt:null})?prior:p;});
   const updated={...saved,acceptedResults:staged.acceptedResults,pendingResults:staged.pendingResults},updatedJson=JSON.stringify(updated),draftChanged=updatedJson!==row.draft_json;
   if(calendarWarning)notes.push(calendarWarning);
   const upcoming=draft.fixtures.find(f=>collectionWindow(draft,f).to>=now);
   const upstreamStatus=batchIds.length?(successful?'healthy':'failed'):(previous.upstreamStatus||'not-tested');
   if(!batchIds.length&&upstreamStatus==='failed')notes.push('Last friendly feed check failed; idle scheduler ticks do not clear this failure.');
   const lastIdleRun=Date.parse(previous.lastIdleRunAt||''),recordRun=mode!=='idle'||previous.mode!=='idle'||draftChanged||upstreamStatus!==previous.upstreamStatus||JSON.stringify(notes)!==JSON.stringify(previous.warnings||[])||!Number.isFinite(lastIdleRun)||now-lastIdleRun>=3600000;
   const openingCheck=mode==='idle'?await checkOpeningFeeds(env.DB,draft,previous,now,pullFeed):previous.openingCheck;
   const health={...(openingCheck?{openingCheck}:{}),...(previous.openingRequestedAt?{openingRequestedAt:previous.openingRequestedAt}:{}),...(transport?{transport}:{}),lastIdleRunAt:mode==='idle'&&recordRun?checkedAt:previous.lastIdleRunAt||null,warnings:notes,added:result.added,updated:result.updated,pending:staged.pendingResults.length,polling:mode==='live',mode,clubsChecked:batchIds.length,window:mode==='live'?collectionWindow(draft,due[0]):null,nextWindow:upcoming?collectionWindow(draft,upcoming):null,fixtureCount:draft.fixtures.length,calendarCheckedAt:draft.settings.vaSchedule?.checkedAt||null,intervalMinutes:5,lastEAcheck:batchIds.length?checkedAt:previous.lastEAcheck||null,
    lastEAsuccess:successful?feeds.filter(f=>f.type==='friendly').map(f=>f.fetchedAt).sort()[0]||checkedAt:previous.lastEAsuccess||null,upstreamStatus,lastFeedFailure:failures.length?{at:checkedAt,feeds:failures}:previous.lastFeedFailure||null,lastFeedDiagnostics:feeds.length?feeds:previous.lastFeedDiagnostics||[],lastCatchupCheck:mode==='catchup'?checkedAt:previous.lastCatchupCheck||null,catchupIntervalMinutes:30,catchupDays:7,unresolvedFixtures:plan.missingCount,runId:recordRun?runId:previous.runId};
   const status=failures.length?'feed-failure':mode==='idle'?'idle':staged.pendingResults.length?'needs-review':'success';
   const diagnostics=JSON.stringify({feeds,received:games.length,matching:uniqueIds.size,added:result.added,updated:result.updated,pending:staged.pendingResults.length,warnings:notes});
   if(recordRun)await env.DB.prepare('INSERT INTO preview_collection_runs(id,league_id,checked_at,mode,status,diagnostics_json) VALUES(?,?,?,?,?,?)').bind(runId,row.id,checkedAt,mode,status,diagnostics).run();
   // Health stays current every tick. Only changed league data advances its revision.
   const changed=draftChanged?await env.DB.prepare("UPDATE preview_league_results SET draft_json=?,revision=revision+1,checked_at=CURRENT_TIMESTAMP,succeeded_at=CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE succeeded_at END,health=?,updated_at=CURRENT_TIMESTAMP WHERE id=? AND revision=?").bind(updatedJson,successful?1:0,JSON.stringify(health),row.id,row.revision).run():await env.DB.prepare("UPDATE preview_league_results SET checked_at=CURRENT_TIMESTAMP,succeeded_at=CASE WHEN ?=1 THEN CURRENT_TIMESTAMP ELSE succeeded_at END,health=? WHERE id=? AND revision=?").bind(successful?1:0,JSON.stringify(health),row.id,row.revision).run();
   if(!changed.meta.changes){if(!recordRun)await env.DB.prepare('INSERT INTO preview_collection_runs(id,league_id,checked_at,mode,status,diagnostics_json) VALUES(?,?,?,?,?,?)').bind(runId,row.id,checkedAt,mode,'revision-conflict',diagnostics).run();else await env.DB.prepare("UPDATE preview_collection_runs SET status='revision-conflict' WHERE id=?").bind(runId).run();}
  }catch(error){const health={...previous,error:String(error.message),mode,runId,upstreamStatus:'failed'};console.error(JSON.stringify({event:'league_collection_failed',leagueId:row.id,runId,error:health.error}));await env.DB.prepare('INSERT OR IGNORE INTO preview_collection_runs(id,league_id,checked_at,mode,status,diagnostics_json) VALUES(?,?,?,?,?,?)').bind(runId,row.id,checkedAt,mode,'error',JSON.stringify({error:health.error,feeds})).run();await env.DB.prepare('UPDATE preview_league_results SET checked_at=CURRENT_TIMESTAMP,health=? WHERE id=? AND revision=?').bind(JSON.stringify(health),row.id,row.revision).run();}
 }
 // A preseason check owns health only. Run it after normal collection so failures cannot delay match results.
 await runBackgroundChecks(env,now,pullFeed);
}
