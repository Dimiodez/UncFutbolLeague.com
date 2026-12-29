import {playerCompetitions,optionalRows} from './team-access.js';
import {randomToken} from './auth.js';

// The membership, eligibility entries, revision and audit must commit together.
export async function enrollPlayer(db,{team,userId,assignedBy,actorId,action,details,auditId=randomToken(18),guard,args,capacity,capacityArgs,max}){
 const write=randomToken(18);
 const changed=await db.batch([
  db.prepare(`INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) SELECT ?,?,'player',1,?,? WHERE ${guard} AND ${capacity}<? AND EXISTS(SELECT 1 FROM users WHERE discord_id=? AND status='active') ON CONFLICT(team_id,user_id) DO NOTHING`).bind(team.id,userId,team.scope,assignedBy,...args,...capacityArgs,max,userId),
  db.prepare('INSERT INTO team_access_versions(user_id,revision,last_write) SELECT ?,1,? WHERE changes()>0 ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,last_write=excluded.last_write').bind(userId,write),
  ...playerCompetitions(team).map(competition=>db.prepare('INSERT INTO team_access_player_entries(user_id,competition_id,team_id) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(userId,competition,team.id,userId,write)),
  db.prepare("UPDATE team_access_requests SET status='approved',updated_at=CURRENT_TIMESTAMP WHERE team_id=? AND user_id=? AND status='pending' AND EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)").bind(team.id,userId,userId,write),
  db.prepare('INSERT INTO team_access_audit(id,team_id,user_id,actor,action,details) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(auditId,team.id,userId,actorId,action,JSON.stringify(details),userId,write)
 ]);
 return !!changed[0].meta.changes;
}

export async function playerCapacity(db,team){
   // Existing official roster members count toward capacity. Account links prevent
   // counting the same person twice; names are never used to merge identities.
   let capacity="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND u.status='active')",capacityArgs=[team.id];
   if(team.kind==='season'||team.rosterPolicies)capacity="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND m.role='player' AND u.status='active')";
   if(team.kind==='member'&&!team.rosterPolicies){capacity="("+capacity+"+(SELECT COUNT(*) FROM member_teams t JOIN users u ON u.discord_id=t.manager_id WHERE t.id=? AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=? AND m.user_id=t.manager_id)))";capacityArgs.push(team.key,team.id);}
   if(team.kind==='league'&&team.maxPlayers){const official=await optionalRows(db,'SELECT COUNT(*) AS total FROM league_roster_memberships WHERE season=? AND division=? AND team_key=?',[team.season,team.division,team.key]);
    if(official.length){capacity="((SELECT COUNT(*) FROM league_roster_memberships WHERE season=? AND division=? AND team_key=?)+(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_hub_accounts a JOIN league_roster_memberships r ON r.player_id=a.player_id WHERE a.discord_id=m.user_id AND r.season=? AND r.division=? AND r.team_key=?)))";capacityArgs=[team.season,team.division,team.key,team.id,team.season,team.division,team.key];}
   }
 return {capacity,capacityArgs,max:team.maxPlayers||10000};
}
