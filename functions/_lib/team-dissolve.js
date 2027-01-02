import {json,randomToken} from './auth.js';
import {accessTeams,managerGuard,memberClubId,optionalRows,roleFor} from './team-access.js';
import {dissolutionKey,readDissolutions} from './team-lifecycle.js';

export async function dissolveTeam(env,actor,input){
 const db=env.DB;
 if(input.accountId!==actor.discord_id)return json({error:'Reload to confirm your signed-in account.'},409);
 const id=typeof input.teamId==='string'?input.teamId:'',key=dissolutionKey(id);
 const catalog=await accessTeams(env);
 let team=catalog.find(entry=>entry.id===id);
 if(!team&&id.startsWith('member:')&&id===key){
  const [club]=await optionalRows(db,'SELECT id,name,manager_id FROM member_teams WHERE id=?',[memberClubId(id)]);
  if(club)team={id,key:club.id,kind:'member',name:club.name,managerId:club.manager_id};
 }
 if(!team||!['member','season'].includes(team.kind)||(await readDissolutions(db)).has(key))return json({error:'This team is no longer active.'},404);
 const staff=['owner','admin'].includes(actor.role);
 if(!staff&&await roleFor(db,actor.discord_id,team)!=='manager')return json({error:'Only league staff or an assigned team manager can dissolve this team.'},403);
 if(input.confirmName!==team.name)return json({error:'Enter the exact team name to confirm.'},400);
 const operation=randomToken(18),access=managerGuard(team);
 const guard=staff?'1':access.sql,args=staff?[]:access.args(actor.discord_id);
 const record=team.kind==='member'?' AND EXISTS(SELECT 1 FROM member_teams WHERE id=? AND name=?)':'';
 if(team.kind==='member')args.push(team.key,team.name);
 const aliases=JSON.stringify(team.kind==='member'?catalog.filter(entry=>entry.remoteTeamId===team.key).map(entry=>entry.id):[]);
 const related=team.kind==='member'
  ?"(team_id=? OR instr(team_id,?)=1 OR team_id IN (SELECT value FROM json_each(?)))"
  :"team_id=?";
 const relatedArgs=team.kind==='member'?[key,key+':',aliases]:[key];
 const applied=' EXISTS(SELECT 1 FROM team_dissolutions WHERE team_id=? AND operation=?)',appliedArgs=[key,operation];
 const [created]=await db.batch([
  db.prepare('INSERT OR IGNORE INTO team_dissolutions(team_id,name,actor,operation) SELECT ?,?,?,? WHERE '+guard+record).bind(key,team.name,actor.discord_id,operation,...args),
  db.prepare('UPDATE team_access_invites SET revoked=1 WHERE '+related+' AND revoked=0 AND'+applied).bind(...relatedArgs,...appliedArgs),
  db.prepare("UPDATE team_access_requests SET status='withdrawn',updated_at=CURRENT_TIMESTAMP WHERE "+related+" AND status='pending' AND"+applied).bind(...relatedArgs,...appliedArgs),
  db.prepare('UPDATE team_access_memberships SET active=0,updated_at=CURRENT_TIMESTAMP WHERE '+related+' AND active=1 AND'+applied).bind(...relatedArgs,...appliedArgs),
  db.prepare('DELETE FROM team_access_player_entries WHERE '+related+' AND'+applied).bind(...relatedArgs,...appliedArgs),
  db.prepare("INSERT INTO team_access_audit(id,team_id,actor,action,details) SELECT ?,?,?,'dissolve-team',? WHERE"+applied).bind(operation,key,actor.discord_id,JSON.stringify({name:team.name,league:team.leagueName||null}),...appliedArgs)
 ]);
 if(!created.meta.changes)return json({error:'The club or your access changed. Refresh before trying again.'},409);
 return json({dissolved:true});
}
