import {playerCompetitions} from './team-access.js';
import {randomToken} from './auth.js';

// The membership, eligibility entries, revision and audit must commit together.
export async function enrollPlayer(db,{team,userId,assignedBy,actorId,action,details,auditId=randomToken(18),guard,args,capacity,capacityArgs,max}){
 const write=randomToken(18);
 const changed=await db.batch([
  db.prepare(`INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) SELECT ?,?,'player',1,?,? WHERE ${guard} AND ${capacity}<? AND EXISTS(SELECT 1 FROM users WHERE discord_id=? AND status='active') ON CONFLICT(team_id,user_id) DO NOTHING`).bind(team.id,userId,team.scope,assignedBy,...args,...capacityArgs,max,userId),
  db.prepare('INSERT INTO team_access_versions(user_id,revision,last_write) SELECT ?,1,? WHERE changes()>0 ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,last_write=excluded.last_write').bind(userId,write),
  ...playerCompetitions(team).map(competition=>db.prepare('INSERT INTO team_access_player_entries(user_id,competition_id,team_id) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(userId,competition,team.id,userId,write)),
  db.prepare('INSERT INTO team_access_audit(id,team_id,user_id,actor,action,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(auditId,team.id,userId,actorId,action,JSON.stringify(details),userId,write)
 ]);
 return !!changed[0].meta.changes;
}
