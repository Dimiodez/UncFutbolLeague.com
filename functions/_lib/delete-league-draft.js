import {json} from './auth.js';
import {seriesSchema} from './competition-series.js';

async function registrationUsed(db,id){
 const prefix='season:'+id+':';
 const row=await db.prepare(`SELECT
  EXISTS(SELECT 1 FROM member_team_leagues WHERE id=?1 AND is_open=1)
  OR EXISTS(SELECT 1 FROM member_team_applications WHERE league_id=?1)
  OR EXISTS(SELECT 1 FROM team_access_player_entries WHERE competition_id='season:'||?1)
  OR EXISTS(SELECT 1 FROM team_access_memberships WHERE instr(team_id,?2)=1)
  OR EXISTS(SELECT 1 FROM team_access_requests WHERE instr(team_id,?2)=1)
  OR EXISTS(SELECT 1 FROM team_access_invites WHERE instr(team_id,?2)=1)
  OR EXISTS(SELECT 1 FROM team_access_playbooks WHERE instr(team_id,?2)=1) AS used`).bind(id,prefix).first();
 return !!row.used;
}

export async function deleteLeagueDraft(env,{id,revision,name}){
 const db=env.DB,conflict=message=>json({error:message},409);
 const row=await db.prepare('SELECT name,payload,revision FROM suite_planning_leagues WHERE id=?').bind(id).first();
 if(!row)return json({error:'This draft is no longer in the league list.'},404);
 if(row.name!==name||row.revision!==revision)return conflict('The draft changed. Reload and confirm its current name.');
 const draft=JSON.parse(row.payload),s=draft.settings;
 if(s.serverLeagueId||s.collectionEnabled||s.trialSchedule||s.vaSchedule||s.internationalSchedule||s.inviteBoardId||s.pagePublished||draft.acceptedResults?.length||draft.pendingResults?.length||s.teams.some(t=>t.managerDiscordId||t.remoteTeamId))
  return conflict('Only unused drafts can be deleted. This league has a publication, registration link, registered team, or match activity.');
 const inUse='This league has open applications, registration history, or Team Hub activity. Only unused drafts can be deleted.';
 if(!env.PUBLIC_DB)return json({error:'Registration storage is unavailable. Try again later.'},503);
 if(await registrationUsed(env.PUBLIC_DB,id))return conflict(inUse);
 await db.prepare(seriesSchema).run();
 // Retain the prior payload for recovery. The active table supplies every public and collector view.
 await db.prepare('CREATE TABLE IF NOT EXISTS suite_deleted_league_drafts(id TEXT PRIMARY KEY,season_id TEXT,name TEXT,payload TEXT,revision INTEGER,deleted_by TEXT,operation TEXT,deleted_at TEXT DEFAULT CURRENT_TIMESTAMP)').run();
 const operation=crypto.randomUUID();
 const [archived,removed]=await db.batch([
  db.prepare(`INSERT OR IGNORE INTO suite_deleted_league_drafts(id,season_id,name,payload,revision,deleted_by,operation)
   SELECT id,season_id,name,payload,revision,?,? FROM suite_planning_leagues WHERE id=? AND revision=?
   AND NOT EXISTS(SELECT 1 FROM suite_competition_series WHERE active_league=?)
   AND NOT EXISTS(SELECT 1 FROM preview_league_results WHERE id=?)
   AND NOT EXISTS(SELECT 1 FROM preview_ea_match_archive WHERE league_id=?)
   AND NOT EXISTS(SELECT 1 FROM preview_award_publications WHERE json_extract(snapshot,'$.leagueKey') IN (?,?))`).bind(env.SUITE_ACTOR.discord_id,operation,id,revision,id,id,id,id,JSON.stringify([s.season,s.league,s.format])),
  db.prepare('DELETE FROM suite_planning_leagues WHERE id=? AND revision=? AND EXISTS(SELECT 1 FROM suite_deleted_league_drafts WHERE id=? AND operation=?)').bind(id,revision,id,operation)
 ]);
 if(!archived.meta.changes||!removed.meta.changes)return conflict('This league changed or has active competition, collection, result, or award records.');
 // Memberships are in a second D1 database. Recheck after taking the shared draft offline.
 let used;
 try{used=await registrationUsed(env.PUBLIC_DB,id);}catch{used=true;}
 if(used){
  await db.batch([db.prepare('INSERT INTO suite_planning_leagues(id,season_id,name,payload,revision,updated_by) SELECT id,season_id,name,payload,revision+1,deleted_by FROM suite_deleted_league_drafts WHERE id=?').bind(id),
   db.prepare('DELETE FROM suite_deleted_league_drafts WHERE id=?').bind(id)]);
  return conflict(inUse);
 }
 return json({deleted:true,id});
}
