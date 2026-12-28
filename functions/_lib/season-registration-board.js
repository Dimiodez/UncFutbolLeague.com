import {accessTeams,ensureTeamAccess,explicitRole,optionalRows,userAssignments,teamsConflict} from './team-access.js';
import {enrollPlayer} from './enroll-player.js';
import {rosterMoveError,seasonPlayerCount} from './season-roster-policy.js';

export async function boardSeason(env,board){
 const rows=await optionalRows(env.DB,"SELECT id FROM suite_planning_leagues WHERE json_extract(payload,'$.settings.inviteBoardId')=?",[board]);
 if(rows.length>1)throw Error('This registration board belongs to multiple leagues. Ask the league administrator to resolve its season.');
 return rows[0]?.id;
}
export async function boardTeams(env,season){
 if(!env.PUBLIC_DB)throw Error('Official season roster storage unavailable.');
 await ensureTeamAccess(env.PUBLIC_DB);
 return (await accessTeams({DB:env.PUBLIC_DB,LEAGUE_SUITE_DB:env.DB})).filter(t=>t.seasonLeagueIds?.includes(season));
}
const receipt=(board,team,user)=>'board-signup:'+board+':'+team+':'+user;
export async function approveBoardPlayer(env,season,input,actor){
 const db=env.PUBLIC_DB,teams=await boardTeams(env,season);
 const team=teams.find(t=>t.remoteTeamId===input.teamId||t.id==='member:'+input.teamId);
 if(!team)throw Error('Add this approved team to the shared season and save it before approving players.');
 const {userId,boardId}=input,auditId=receipt(boardId,input.teamId,userId);
 // Persist the receipt in the same database as enrollment. A retry after a release cannot enroll the player again.
 if(await db.prepare('SELECT 1 FROM team_access_audit WHERE id=?').bind(auditId).first())return;
 const existing=await explicitRole(db,userId,team.id);
 if(existing){
  if(!existing.active||existing.role!=='player')throw Error('An administrator must review this account’s current team assignment.');
  await db.prepare("INSERT OR IGNORE INTO team_access_audit(id,team_id,user_id,actor,action,details) SELECT ?,?,?,?,'confirm-board-signup','{}' WHERE EXISTS(SELECT 1 FROM team_access_memberships WHERE team_id=? AND user_id=? AND active=1 AND role='player')").bind(auditId,team.id,userId,actor,team.id,userId).run();
  if(!await db.prepare('SELECT 1 FROM team_access_audit WHERE id=?').bind(auditId).first())throw Error('Team assignment changed. Reload and try again.');
  return;
 }
 const blocked=rosterMoveError(team,'signing');if(blocked)throw Error(blocked);
 const publicEnv={DB:db,LEAGUE_SUITE_DB:env.DB};
 const catalog=await accessTeams(publicEnv),assignments=await userAssignments(publicEnv,userId,catalog);
 if(assignments.some(a=>a.role==='player'&&teamsConflict(catalog.find(t=>t.id===a.teamId),team)))throw Error('This player already belongs to another team in this league.');
 const joined=await enrollPlayer(db,{team,userId,assignedBy:actor,actorId:actor,action:'approve-board-signup',details:{boardId},auditId,guard:'1',args:[],capacity:seasonPlayerCount,capacityArgs:[team.id],max:team.maxPlayers||100});
 if(!joined)throw Error('Check the roster limit and that this player has signed in to the UFL website.');
}
export async function boardRoster(env,season,boardId,players){
 const teams=await boardTeams(env,season),db=env.PUBLIC_DB;
 const ids=new Map(teams.map(t=>[t.id,t.remoteTeamId||(t.kind==='member'?t.key:null)]).filter(([,remote])=>remote));
 const roster=(await db.prepare("SELECT m.team_id,m.user_id,u.display_name FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id IN (SELECT value FROM json_each(?)) AND m.active=1 AND m.role='player' AND u.status='active'").bind(JSON.stringify([...ids.keys()])).all()).results.map(r=>({...r,team_id:ids.get(r.team_id)}));
 const receipts=await optionalRows(db,'SELECT id FROM team_access_audit WHERE id IN (SELECT value FROM json_each(?))',[JSON.stringify(players.map(p=>receipt(boardId,p.team_id,p.user_id)))]);
 const recorded=new Set(receipts.map(r=>r.id));
 for(const p of players)p.needsRosterSync=p.status==='approved'&&!recorded.has(receipt(boardId,p.team_id,p.user_id))&&!roster.some(r=>r.user_id===p.user_id&&r.team_id===p.team_id);
 return roster;
}
