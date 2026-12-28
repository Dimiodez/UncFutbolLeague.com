import {getSession,json,sameOrigin,randomToken} from '../_lib/auth.js';
import {ensureTeamAccess,accessTeams,userAssignments,teamsConflict,playerCompetitions} from '../_lib/team-access.js';
import {consumeRateLimit} from '../_lib/rate-limit.js';
import {rosterMoveError,seasonPlayerCount,releaseFloor} from '../_lib/season-roster-policy.js';
export async function onRequest({request,env}){
 const actor=await getSession(request,env);if(!actor||!['owner','admin'].includes(actor.role))return json({error:'Owner or administrator access required.'},403);
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 try{
  await ensureTeamAccess(env.DB);const teams=await accessTeams(env),url=new URL(request.url);
  if(request.method==='GET'){
   if(url.searchParams.has('league')){
    const scope='season:'+url.searchParams.get('league'),seasonTeams=teams.filter(t=>t.scope===scope||t.seasonLeagueIds?.includes(url.searchParams.get('league')));
    const users=(await env.DB.prepare("SELECT discord_id AS id,display_name AS name,username FROM users WHERE status='active' ORDER BY display_name COLLATE NOCASE").all()).results;
    const members=(await env.DB.prepare("SELECT m.team_id,m.role,m.user_id,u.display_name AS name FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id IN (SELECT value FROM json_each(?)) AND m.active=1 AND u.status='active' ORDER BY u.display_name COLLATE NOCASE").bind(JSON.stringify(seasonTeams.map(t=>t.id))).all()).results;
    const memberIds=seasonTeams.filter(t=>t.kind==='member').map(t=>t.key);
    const inherited=memberIds.length?(await env.DB.prepare("SELECT 'member:'||t.id AS team_id,'manager' AS role,t.manager_id AS user_id,u.display_name AS name FROM member_teams t JOIN users u ON u.discord_id=t.manager_id WHERE t.id IN (SELECT value FROM json_each(?)) AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id='member:'||t.id AND m.user_id=t.manager_id)").bind(JSON.stringify(memberIds)).all()).results:[];
    members.push(...inherited);
    return json({accountId:actor.discord_id,teams:seasonTeams,users,members});
   }
   const userId=url.searchParams.get('user');if(!userId)return json({accountId:actor.discord_id,teams:teams.map(({managerId,...team})=>team)});
   const user=await env.DB.prepare('SELECT discord_id FROM users WHERE discord_id=?').bind(userId).first();if(!user)return json({error:'Member not found.'},404);
   const version=await env.DB.prepare('SELECT revision FROM team_access_versions WHERE user_id=?').bind(userId).first();
   return json({accountId:actor.discord_id,userId,revision:version?.revision||0,assignments:await userAssignments(env,userId,teams)});
  }
  const raw=await request.text();if(raw.length>20000)return json({error:'Request too large.'},413);let body;try{body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}if(!body||typeof body!=='object')return json({error:'Invalid request.'},400);
  if(body.accountId!==actor.discord_id||!Number.isSafeInteger(body.revision)||body.revision<0)return json({error:'Account or assignments changed. Reload before saving.'},409);
  const user=await env.DB.prepare("SELECT discord_id FROM users WHERE discord_id=? AND status='active'").bind(String(body.userId||'')).first();if(!user)return json({error:'Choose an active registered user.'},400);
  if(!Array.isArray(body.assignments)||body.assignments.length>50)return json({error:'Choose up to 50 team assignments.'},400);
  const seen=new Set(),playerScopes=new Set(),assignments=[];
  for(const item of body.assignments){const team=teams.find(t=>t.id===item.teamId);if(!team||!['manager','player'].includes(item.role)||seen.has(team.id))return json({error:'Choose a valid team and Manager or Player once per team.'},400);seen.add(team.id);if(item.role==='player'&&team.scope){if(playerScopes.has(team.scope))return json({error:'A player can belong to only one team per competition.'},409);playerScopes.add(team.scope);}assignments.push({teamId:team.id,role:item.role,team});}
  const limit=await consumeRateLimit(env,{scope:'team-assignments',subject:actor.discord_id,limit:30});if(!limit.success)return json({error:'Please wait before saving again.'},429);
  const playerTeams=assignments.filter(a=>a.role==='player').map(a=>a.team);if(playerTeams.some(a=>playerTeams.some(b=>teamsConflict(a,b))))return json({error:'A player can belong to only one team per competition.'},409);
  const existing=await userAssignments(env,user.discord_id,teams),write=randomToken(18),guard='EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)',args=[user.discord_id,write];
  const guards=[],guardArgs=[];
  for(const team of teams.filter(t=>t.rosterPolicies)){
   const was=existing.some(a=>a.teamId===team.id&&a.role==='player');
   const will=assignments.some(a=>a.teamId===team.id&&a.role==='player');
   if(was===will)continue;
   const blocked=rosterMoveError(team,will?'signing':'managerRelease');
   if(blocked)return json({error:blocked},409);
   guards.push(seasonPlayerCount+(will?' < ?':' > ?'));guardArgs.push(team.id,will?team.maxPlayers:releaseFloor(team));
  }
  const rosterGuard=guards.length?' AND '+guards.join(' AND '):'';
  const statements=[env.DB.prepare('INSERT INTO team_access_versions(user_id,revision,last_write) SELECT ?,1,? WHERE (?=0 OR EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=?))'+rosterGuard+' ON CONFLICT(user_id) DO UPDATE SET revision=team_access_versions.revision+1,last_write=excluded.last_write WHERE team_access_versions.revision=?').bind(user.discord_id,write,body.revision,user.discord_id,...guardArgs,body.revision)];
  // Tombstones also revoke old manager grants and linked-roster fallback access.
  const affected=new Set([...existing.map(a=>a.teamId),...body.assignments.map(a=>a.teamId)]);
  for(const teamId of affected)statements.push(env.DB.prepare(`INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) SELECT ?,?,'player',0,NULL,? WHERE ${guard} ON CONFLICT(team_id,user_id) DO UPDATE SET active=0,player_scope=NULL,assigned_by=excluded.assigned_by,updated_at=CURRENT_TIMESTAMP`).bind(teamId,user.discord_id,actor.discord_id,...args));
  for(const item of assignments)statements.push(env.DB.prepare(`INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) SELECT ?,?,?,1,?,? WHERE ${guard} ON CONFLICT(team_id,user_id) DO UPDATE SET role=excluded.role,active=1,player_scope=excluded.player_scope,assigned_by=excluded.assigned_by,updated_at=CURRENT_TIMESTAMP`).bind(item.teamId,user.discord_id,item.role,item.role==='player'?item.team.scope:null,actor.discord_id,...args));
  statements.push(env.DB.prepare(`DELETE FROM team_access_player_entries WHERE user_id=? AND ${guard}`).bind(user.discord_id,...args));
  for(const item of assignments.filter(a=>a.role==='player'))for(const competition of playerCompetitions(item.team))statements.push(env.DB.prepare(`INSERT INTO team_access_player_entries(user_id,competition_id,team_id) SELECT ?,?,? WHERE ${guard}`).bind(user.discord_id,competition,item.teamId,...args));
  statements.push(env.DB.prepare(`INSERT INTO team_access_audit(id,user_id,actor,action,details) SELECT ?,?,?,'assign-teams',? WHERE ${guard}`).bind(randomToken(18),user.discord_id,actor.discord_id,JSON.stringify({before:existing,after:body.assignments}),...args));
  const changed=await env.DB.batch(statements);if(!changed[0].meta.changes)return json({error:'The roster limit or assignments changed. Check the season minimum and maximum, then reload.'},409);
  return json({saved:true,revision:body.revision+1,assignments:await userAssignments(env,user.discord_id,teams)});
 }catch(error){console.error('Team assignments',String(error));if(/UNIQUE/.test(String(error)))return json({error:'This player is already assigned in that competition. Reload and review their teams.'},409);return json({error:'Team assignments could not be saved. Reload and try again.'},503);}
}
