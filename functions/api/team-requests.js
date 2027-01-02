import {getSession,json,randomToken,sameOrigin} from '../_lib/auth.js';
import {accessTeams,ensureTeamAccess,managerGuard,inheritedMemberManagers,roleFor,teamsConflict,userAssignments} from '../_lib/team-access.js';
import {seriesRows} from '../_lib/competition-series.js';
import {enrollPlayer,playerCapacity} from '../_lib/enroll-player.js';
import {rosterMoveError} from '../_lib/season-roster-policy.js';
import {consumeRateLimit} from '../_lib/rate-limit.js';
import {activeTeamSql,dissolutionKey} from '../_lib/team-lifecycle.js';

async function availableTeams(env,teams){
 const active=new Map(env.LEAGUE_SUITE_DB?(await seriesRows(env.LEAGUE_SUITE_DB)).map(row=>[row.active_league,row.series]):[]);
 const [explicit,owners]=await Promise.all([
  env.DB.prepare("SELECT DISTINCT m.team_id FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.role='manager' AND m.active=1 AND u.status='active'").all().then(r=>r.results),
  inheritedMemberManagers(env.DB,teams.map(team=>team.id))
 ]);
 const managers=new Set([...explicit,...owners].map(row=>row.team_id));
 return teams.filter(team=>{
  if(team.kind==='league')return false;
  if(team.kind==='season'){
   const published=team.seasonLeagueIds?.map(id=>active.get(id)).find(Boolean);
   if(['6v6','10v10'].includes(published))return true;
   if(!published&&!team.registrationOpen)return false;
  }
  return managers.has(team.id);
 });
}
const staffCanReview=team=>['season','member'].includes(team.kind);
const pendingRequests=`SELECT r.id,r.team_id AS teamId,coalesce(nullif(u.display_name,''),u.username) AS name,u.username
 FROM team_access_requests r JOIN users u ON u.discord_id=r.user_id WHERE r.status='pending' AND u.status='active'`;

export async function onRequest({request,env}){
 const db=env.DB,post=request.method==='POST';
 if(!post&&request.method!=='GET')return json({error:'Method not allowed.'},405);
 if(post&&!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 try{
  const actor=await getSession(request,env);
  if(!actor)return json({error:'Sign in to request a team or review applicants.'},401);
  const actorId=actor.discord_id,isStaff=['owner','admin'].includes(actor.role),query=new URL(request.url).searchParams;
  let body={};
  if(post){
   const raw=await request.text();if(raw.length>4096)return json({error:'Request too large.'},413);
   try{body=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}
   if(body?.accountId!==actorId)return json({error:'Reload to confirm your signed-in account.'},409);
   const limit=await consumeRateLimit(env,{scope:'team-requests',subject:actorId,limit:45});
   if(!limit.success)return json({error:'Please wait before trying again.'},429);
  }
  await ensureTeamAccess(db);
  const teams=await accessTeams(env),id=post?body.teamId:query.get('team'),team=teams.find(t=>t.id===id);
  const conflict=(assignments,target)=>assignments.some(a=>a.role==='player'&&teamsConflict(teams.find(t=>t.id===a.teamId),target));
  if(!post&&query.get('review')==='1'){
   if(!isStaff)return json({error:'League staff access required.'},403);
   const available=new Map((await availableTeams(env,teams)).filter(staffCanReview).map(t=>[t.id,t]));
   const pending=await db.prepare(pendingRequests+' AND r.team_id IN (SELECT value FROM json_each(?)) ORDER BY r.updated_at,r.id').bind(JSON.stringify([...available.keys()])).all();
   return json({requests:pending.results.map(row=>{
    const target=available.get(row.teamId);
    return {...row,teamName:target.name,division:target.division,league:target.leagueName};
   })});
  }
  if(!post&&!id){
   const [available,assigned,requests,removed]=await Promise.all([availableTeams(env,teams),userAssignments(env,actorId,teams),db.prepare('SELECT team_id,id,status FROM team_access_requests WHERE user_id=?').bind(actorId).all(),db.prepare('SELECT team_id FROM team_access_memberships WHERE user_id=? AND active=0').bind(actorId).all()]);
   const eligible=new Set(available.map(t=>t.id)),own=new Map(requests.results.map(r=>[r.team_id,r]));
   return json({teams:teams.filter(t=>eligible.has(t.id)||own.has(t.id)).map(t=>({id:t.id,name:t.name,division:t.division,season:t.season,league:t.leagueName,role:assigned.find(a=>a.teamId===t.id)?.role,request:own.get(t.id),closed:removed.results.some(r=>r.team_id===t.id)?'Ask league staff to restore access':!eligible.has(t.id)?'Applications closed':rosterMoveError(t,'signing')||(conflict(assigned,t)?'Already registered in this competition':'')}))});
  }
  if(!team)return json({error:'Team unavailable.'},404);
  if(body.action==='withdraw'){
   const res=await db.prepare("UPDATE team_access_requests SET status='withdrawn',updated_at=CURRENT_TIMESTAMP WHERE id=? AND team_id=? AND user_id=? AND status='pending'").bind(body.id,team.id,actorId).run();
   return res.meta.changes?json({ok:true}):json({error:'This request has already changed.'},409);
  }
  if(body.action==='request'){
   if(!(await availableTeams(env,teams)).some(t=>t.id===team.id))return json({error:'This team is not accepting requests.'},409);
   if(await roleFor(db,actorId,team)||await db.prepare('SELECT 1 FROM team_access_memberships WHERE user_id=? AND team_id=?').bind(actorId,team.id).first())return json({error:'You already have a team assignment or need staff to restore access.'},409);
   const reason=rosterMoveError(team,'signing');
   if(reason||conflict(await userAssignments(env,actorId,teams),team))return json({error:reason||'You already play for a team in this competition.'},409);
   const added=await db.prepare("INSERT INTO team_access_requests(id,team_id,user_id,status) SELECT ?,?,?,'pending' WHERE "+activeTeamSql+" ON CONFLICT(team_id,user_id) DO UPDATE SET id=excluded.id,status='pending',updated_at=CURRENT_TIMESTAMP WHERE status<>'pending'").bind(randomToken(18),team.id,actorId,dissolutionKey(team.id)).run();
   if(!added.meta.changes&&!(await db.prepare("SELECT 1 FROM team_access_requests WHERE team_id=? AND user_id=? AND status='pending'").bind(team.id,actorId).first()))return json({error:'This team is no longer accepting requests.'},409);
   return json({ok:true});
  }
  const reviewAsStaff=isStaff&&staffCanReview(team);
  if(!reviewAsStaff&&await roleFor(db,actorId,team)!=='manager')return json({error:'Only an assigned team manager or authorized league staff can review requests.'},403);
  if(!post)return json({requests:(await db.prepare(pendingRequests+' AND r.team_id=? ORDER BY r.updated_at,r.id').bind(team.id).all()).results});
  if(!['approve','decline'].includes(body.action)||typeof body.id!=='string')return json({error:'Invalid decision.'},400);
  const pending=await db.prepare("SELECT user_id FROM team_access_requests WHERE id=? AND team_id=? AND status='pending'").bind(body.id,team.id).first();
  if(!pending)return json({error:'This request was already handled. Refresh the list.'},409);
  const check=reviewAsStaff?{
   sql:"(EXISTS(SELECT 1 FROM users WHERE discord_id=? AND status='active' AND (role IN ('owner','admin') OR discord_id=?)) AND "+activeTeamSql+")",
   args:user=>[user,env.OWNER_DISCORD_ID||null,dissolutionKey(team.id)]
  }:managerGuard(team);
  if(body.action==='decline'){
   const res=await db.prepare("UPDATE team_access_requests SET status='declined',updated_at=CURRENT_TIMESTAMP WHERE id=? AND team_id=? AND status='pending' AND "+check.sql).bind(body.id,team.id,...check.args(actorId)).run();
   return res.meta.changes?json({ok:true}):json({error:'The request or manager assignment changed.'},409);
  }
  if(!(await availableTeams(env,teams)).some(t=>t.id===team.id))return json({error:'Applications closed for this team.'},409);
  const reason=rosterMoveError(team,'signing');
  if(reason||conflict(await userAssignments(env,pending.user_id,teams),team))return json({error:reason||'The player already plays for a team in this competition.'},409);
  const guard=check.sql+" AND EXISTS(SELECT 1 FROM team_access_requests WHERE id=? AND team_id=? AND user_id=? AND status='pending')";
  const saved=await enrollPlayer(db,{team,userId:pending.user_id,assignedBy:actorId,actorId,action:'approve-team-request',details:{requestId:body.id},guard,args:[...check.args(actorId),body.id,team.id,pending.user_id],...await playerCapacity(db,team)});
  return saved?json({ok:true}):json({error:'Check team capacity and the player’s current assignment before approving.'},409);
 }catch(error){
  if(/UNIQUE/.test(String(error)))return json({error:'The player’s roster changed. Refresh the list.'},409);
  console.error('Team requests',String(error));return json({error:'Team requests are temporarily unavailable.'},503);
 }
}
