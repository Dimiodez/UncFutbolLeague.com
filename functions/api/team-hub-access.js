import {ensureTeamAccess} from '../_lib/team-access.js';
import {getSession,json,sameOrigin} from '../_lib/auth.js';
import {ensureHubs,hubTeams} from '../_lib/team-hub.js';
import {rosterSnapshot} from '../_lib/league-rosters.js';
export async function onRequest({request,env}){
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 const actor=await getSession(request,env);if(!actor||!['owner','admin'].includes(actor.role))return json({error:'Owner or administrator access required.'},403);
 await ensureHubs(env.DB);await ensureTeamAccess(env.DB);
 if(request.method==='GET'){
  const users=(await env.DB.prepare("SELECT discord_id AS id,username,display_name AS name FROM users WHERE status='active' ORDER BY display_name COLLATE NOCASE").all()).results;
  const legacy=(await env.DB.prepare("SELECT division,team_key,discord_id FROM team_hub_managers WHERE season='2'").all()).results;
  const assigned=(await env.DB.prepare('SELECT team_id,user_id,role,active FROM team_access_memberships').all()).results;
  const direct=assigned.filter(a=>a.active&&a.role==='manager').flatMap(a=>{const team=hubTeams().find(t=>t.id===a.team_id);return team?[{division:team.division,team_key:team.key,discord_id:a.user_id}]:[];});
  const managers=[...legacy.filter(g=>!assigned.some(a=>a.team_id===g.division+':'+g.team_key&&a.user_id===g.discord_id)),...direct];
  const links=(await env.DB.prepare('SELECT discord_id,player_id FROM team_hub_accounts').all()).results;
  return json({accountId:actor.discord_id,teams:hubTeams(),users,managers,links,players:(await rosterSnapshot(env)).people});
 }
 let b;try{b=await request.json();}catch{return json({error:'Invalid request.'},400);}
 if(!b||b.accountId!==actor.discord_id)return json({error:'Account changed. Reload before assigning access.'},409);
 const user=typeof b.userId==='string'?await env.DB.prepare("SELECT discord_id FROM users WHERE discord_id=? AND status='active'").bind(b.userId).first():null;
 if(!user)return json({error:'Choose an active user who has signed in to the site.'},400);
 let statement,details={userId:b.userId};
 if(['grant-manager','revoke-manager'].includes(b.action)){
  const team=hubTeams().find(t=>t.id===b.teamId);if(!team)return json({error:'Choose a valid team and division.'},400);
  statement=b.action==='grant-manager'?env.DB.prepare("INSERT OR IGNORE INTO team_hub_managers(season,division,team_key,discord_id,assigned_by) VALUES('2',?,?,?,?)").bind(team.division,team.key,b.userId,actor.discord_id):env.DB.prepare("DELETE FROM team_hub_managers WHERE season='2' AND division=? AND team_key=? AND discord_id=?").bind(team.division,team.key,b.userId);
  details.teamId=team.id;
 }else if(b.action==='link-player'){
  const player=await env.DB.prepare('SELECT id FROM league_players WHERE id=? AND NOT EXISTS(SELECT 1 FROM league_player_aliases WHERE alias_id=league_players.id)').bind(String(b.playerId||'')).first();if(!player)return json({error:'Choose a current canonical roster player.'},400);
  const linked=await env.DB.prepare('SELECT discord_id FROM team_hub_accounts WHERE player_id=?').bind(player.id).first();if(linked&&linked.discord_id!==b.userId)return json({error:'That player is already linked to another account. Unlink it first.'},409);
  statement=env.DB.prepare('INSERT INTO team_hub_accounts(discord_id,player_id,assigned_by) VALUES(?,?,?) ON CONFLICT(discord_id) DO UPDATE SET player_id=excluded.player_id,assigned_by=excluded.assigned_by,updated_at=CURRENT_TIMESTAMP').bind(b.userId,player.id,actor.discord_id);details.playerId=player.id;
 }else if(b.action==='unlink-player')statement=env.DB.prepare('DELETE FROM team_hub_accounts WHERE discord_id=?').bind(b.userId);
 else return json({error:'Unknown access action.'},400);
 const accessChanges=[];if(['grant-manager','revoke-manager'].includes(b.action))accessChanges.push(env.DB.prepare("INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) VALUES(?,?,'manager',?,NULL,?) ON CONFLICT(team_id,user_id) DO UPDATE SET role='manager',active=excluded.active,player_scope=NULL,assigned_by=excluded.assigned_by,updated_at=CURRENT_TIMESTAMP").bind(b.teamId,b.userId,b.action==='grant-manager'?1:0,actor.discord_id),env.DB.prepare('DELETE FROM team_access_player_entries WHERE user_id=? AND team_id=?').bind(b.userId,b.teamId));accessChanges.push(env.DB.prepare('INSERT INTO team_access_versions(user_id,revision,last_write) VALUES(?,1,?) ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,last_write=excluded.last_write').bind(b.userId,crypto.randomUUID()));
 try{await env.DB.batch([statement,...accessChanges,env.DB.prepare('INSERT INTO audit_log(actor_discord_id,action,target_discord_id,details) VALUES(?,?,?,?)').bind(actor.discord_id,'team_hub_'+b.action,b.userId,JSON.stringify(details))]);}catch(e){if(String(e).includes('UNIQUE'))return json({error:'That player was just linked elsewhere. Reload the assignments.'},409);throw e;}
 return json({saved:true});
}
