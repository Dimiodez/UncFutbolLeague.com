import {getSession,json,sameOrigin,randomToken,sha256} from '../_lib/auth.js';
import {ensureTeamAccess,accessTeams,roleFor,userAssignments,managerGuard,teamsConflict,explicitRole,playerCompetitions,optionalRows} from '../_lib/team-access.js';
import {consumeRateLimit} from '../_lib/rate-limit.js';
const safeTeam=t=>({id:t.id,name:t.name,division:t.division,season:t.season});
import {rosterMoveError,seasonPlayerCount,releaseFloor} from '../_lib/season-roster-policy.js';
export async function onRequest({request,env}){
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 try{
  await ensureTeamAccess(env.DB);const teams=await accessTeams(env),actor=await getSession(request,env),url=new URL(request.url);let body={};
  if(request.method==='POST'){const raw=await request.text();if(raw.length>4096)return json({error:'Request too large.'},413);try{body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}if(!actor)return json({error:'Sign in with Discord to join or manage a team.'},401);if(body.accountId!==actor.discord_id)return json({error:'Your account changed. Reload before continuing.'},409);}
  const token=request.method==='GET'?url.searchParams.get('invite'):body.invite;
  if(token){
   if(request.method==='GET'){const limit=await consumeRateLimit(env,{scope:'team-link-preview',subject:request.headers.get('CF-Connecting-IP')||'preview',limit:60});if(!limit.success)return json({error:'Please wait before checking another link.'},429);}
   if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43,128}$/.test(token))return json({error:'This signup link is invalid or expired. Ask a team manager for a new link.'},404);
   const invite=await env.DB.prepare('SELECT * FROM team_access_invites WHERE token_hash=? AND revoked=0 AND expires_at>?').bind(await sha256(token),Date.now()).first(),team=teams.find(t=>t.id===invite?.team_id);
   if(!invite||!team||await roleFor(env.DB,invite.created_by,team)!=='manager'||!await env.DB.prepare("SELECT 1 FROM users WHERE discord_id=? AND status='active'").bind(invite.created_by).first())return json({error:'This signup link is invalid or expired. Ask a team manager for a new link.'},404);
   if(request.method==='GET')return json({team:safeTeam(team),expiresAt:invite.expires_at,joinMessage:rosterMoveError(team,'signing'),authenticated:!!actor,accountId:actor?.discord_id||null,alreadyJoined:actor?!!await roleFor(env.DB,actor.discord_id,team):false});
   if(body.action!=='join')return json({error:'Choose Join team to register.'},400);
   const limit=await consumeRateLimit(env,{scope:'team-link-join',subject:actor.discord_id,limit:10});if(!limit.success)return json({error:'Please wait before joining again.'},429);
   if(await roleFor(env.DB,actor.discord_id,team))return json({joined:true,alreadyJoined:true,team:safeTeam(team),hubUrl:'/team-hub?team='+encodeURIComponent(team.id)});
   if(await explicitRole(env.DB,actor.discord_id,team.id))return json({error:'Your access to this team was removed. Ask league staff to review it before rejoining.'},409);
   const blocked=rosterMoveError(team,'signing');if(blocked)return json({error:blocked},409);
   const assignments=await userAssignments(env,actor.discord_id,teams);
   if(assignments.some(a=>a.role==='player'&&teamsConflict(teams.find(t=>t.id===a.teamId),team)))return json({error:'You already play for another team in this competition. Ask league staff to arrange a transfer.'},409);
   const issuer=managerGuard(team),write=randomToken(18),now=Date.now(),max=team.maxPlayers||10000;
   // Existing official roster members count toward capacity. Account links prevent
   // counting the same person twice; names are never used to merge identities.
   let capacity="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND u.status='active')",capacityArgs=[team.id];
   if(team.kind==='season'||team.rosterPolicies)capacity="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND m.role='player' AND u.status='active')";
   if(team.kind==='member'&&!team.rosterPolicies){capacity="("+capacity+"+(SELECT COUNT(*) FROM member_teams t JOIN users u ON u.discord_id=t.manager_id WHERE t.id=? AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=? AND m.user_id=t.manager_id)))";capacityArgs.push(team.key,team.id);}
   if(team.kind==='league'&&team.maxPlayers){const official=await optionalRows(env.DB,'SELECT COUNT(*) AS total FROM league_roster_memberships WHERE season=? AND division=? AND team_key=?',[team.season,team.division,team.key]);
    if(official.length){capacity="((SELECT COUNT(*) FROM league_roster_memberships WHERE season=? AND division=? AND team_key=?)+(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_hub_accounts a JOIN league_roster_memberships r ON r.player_id=a.player_id WHERE a.discord_id=m.user_id AND r.season=? AND r.division=? AND r.team_key=?)))";capacityArgs=[team.season,team.division,team.key,team.id,team.season,team.division,team.key];}
   }
   const guard=`EXISTS(SELECT 1 FROM team_access_invites WHERE id=? AND token_hash=? AND revoked=0 AND expires_at>?) AND ${issuer.sql} AND EXISTS(SELECT 1 FROM users WHERE discord_id=? AND status='active')`;
   const args=[invite.id,await sha256(token),now,...issuer.args(invite.created_by),invite.created_by];
   const changed=await env.DB.batch([
    env.DB.prepare(`INSERT INTO team_access_memberships(team_id,user_id,role,active,player_scope,assigned_by) SELECT ?,?,'player',1,?,? WHERE ${guard} AND ${capacity}<? ON CONFLICT(team_id,user_id) DO NOTHING`).bind(team.id,actor.discord_id,team.scope,invite.created_by,...args,...capacityArgs,max),
    env.DB.prepare(`INSERT INTO team_access_versions(user_id,revision,last_write) SELECT ?,1,? WHERE changes()>0 ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,last_write=excluded.last_write`).bind(actor.discord_id,write),
    ...playerCompetitions(team).map(competition=>env.DB.prepare('INSERT INTO team_access_player_entries(user_id,competition_id,team_id) SELECT ?,?,? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(actor.discord_id,competition,team.id,actor.discord_id,write)),
    env.DB.prepare("INSERT INTO team_access_audit(id,team_id,user_id,actor,action,details) SELECT ?,?,?,?,'join-team-link',? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)").bind(randomToken(18),team.id,actor.discord_id,actor.discord_id,JSON.stringify({inviteId:invite.id,role:'player'}),actor.discord_id,write)
   ]);
   if(!changed[0].meta.changes)return json({error:'The team is full or this link changed. Ask a manager to check registration.'},409);
   return json({joined:true,team:safeTeam(team),hubUrl:'/team-hub?team='+encodeURIComponent(team.id)});
  }
  if(!actor)return json({error:'Sign in to manage team signup links.'},401);
  const teamId=request.method==='GET'?url.searchParams.get('team'):body.teamId,team=teams.find(t=>t.id===teamId);
  if(body.action==='release'){
   if(!team?.rosterPolicies)return json({error:'Choose a season roster.'},400);
   const self=body.userId===actor.discord_id,role=await roleFor(env.DB,actor.discord_id,team);
   if(self?role!=='player':role!=='manager')return json({error:'Only the player or an assigned team manager can release this player.'},403);
   const blocked=rosterMoveError(team,self?'selfRelease':'managerRelease');if(blocked)return json({error:blocked},409);
   const write=randomToken(18),user=String(body.userId),check=managerGuard(team);
   const guard=self?'1':check.sql,args=self?[]:check.args(actor.discord_id);
   const changed=await env.DB.batch([
    env.DB.prepare(`DELETE FROM team_access_memberships WHERE team_id=? AND user_id=? AND role='player' AND active=1 AND ${guard} AND ${seasonPlayerCount}>?`).bind(team.id,user,...args,team.id,releaseFloor(team)),
    env.DB.prepare('INSERT INTO team_access_versions(user_id,revision,last_write) SELECT ?,1,? WHERE changes()>0 ON CONFLICT(user_id) DO UPDATE SET revision=revision+1,last_write=excluded.last_write').bind(user,write),
    env.DB.prepare('DELETE FROM team_access_player_entries WHERE team_id=? AND user_id=? AND EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)').bind(team.id,user,user,write),
    env.DB.prepare("INSERT INTO team_access_audit(id,team_id,user_id,actor,action,details) SELECT ?,?,?,?,'release-player',? WHERE EXISTS(SELECT 1 FROM team_access_versions WHERE user_id=? AND last_write=?)").bind(randomToken(18),team.id,user,actor.discord_id,JSON.stringify({self}),user,write)
   ]);
   if(!changed[0].meta.changes)return json({error:'Release would take the team below its minimum roster, or the roster changed.'},409);
   return json({released:true});
  }
  if(!team||await roleFor(env.DB,actor.discord_id,team)!=='manager')return json({error:'Only an assigned manager of this team can manage its signup links.'},403);
  if(request.method==='GET'){const links=(await env.DB.prepare('SELECT id,expires_at AS expiresAt,revoked,created_at AS createdAt FROM team_access_invites WHERE team_id=? AND created_by=? ORDER BY created_at DESC LIMIT 20').bind(team.id,actor.discord_id).all()).results;return json({team:safeTeam(team),accountId:actor.discord_id,links});}
  const limit=await consumeRateLimit(env,{scope:'team-link-manage',subject:actor.discord_id,limit:10});if(!limit.success)return json({error:'Please wait before creating another link.'},429);
  const check=managerGuard(team),args=check.args(actor.discord_id);
  if(body.action==='create'){
   const rawToken=randomToken(32),id=randomToken(18),expires=Date.now()+14*86400000;
   const result=await env.DB.batch([
    env.DB.prepare(`UPDATE team_access_invites SET revoked=1 WHERE team_id=? AND created_by=? AND ${check.sql}`).bind(team.id,actor.discord_id,...args),
    env.DB.prepare(`INSERT INTO team_access_invites(id,token_hash,team_id,created_by,expires_at) SELECT ?,?,?,?,? WHERE ${check.sql}`).bind(id,await sha256(rawToken),team.id,actor.discord_id,expires,...args),
    env.DB.prepare("INSERT INTO team_access_audit(id,team_id,actor,action,details) SELECT ?,?,?,'create-signup-link',? WHERE EXISTS(SELECT 1 FROM team_access_invites WHERE id=?)").bind(randomToken(18),team.id,actor.discord_id,JSON.stringify({inviteId:id,expiresAt:expires}),id)
   ]);if(!result[1].meta.changes)return json({error:'Manager access changed. Reload before creating a link.'},409);
   return json({created:true,id,expiresAt:expires,url:url.origin+'/join-team?invite='+encodeURIComponent(rawToken)});
  }
  if(body.action==='revoke'){
   const result=await env.DB.batch([env.DB.prepare(`UPDATE team_access_invites SET revoked=1 WHERE id=? AND team_id=? AND created_by=? AND ${check.sql}`).bind(String(body.id||''),team.id,actor.discord_id,...args),env.DB.prepare("INSERT INTO team_access_audit(id,team_id,actor,action,details) VALUES(?,?,?,'revoke-signup-link',?)").bind(randomToken(18),team.id,actor.discord_id,JSON.stringify({inviteId:String(body.id||'')}))]);return json({revoked:!!result[0].meta.changes});
  }
  return json({error:'Unknown signup-link action.'},400);
 }catch(error){console.error('Team signup',String(error));if(/UNIQUE/.test(String(error)))return json({error:'Your team registration changed. Reload before joining.'},409);return json({error:'Team signup is temporarily unavailable. Try again shortly.'},503);}
}
