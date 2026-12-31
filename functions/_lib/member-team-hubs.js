import {json} from './auth.js';
import {TEAM_REGISTRATION_SCHEMA} from './team-registration.js';
import {validatePlaybook} from '../../team-tactics-model.js';
import {ensureTeamAccess,accessTeams,roleFor,accountRoster,managerGuard} from './team-access.js';
const staff=actor=>['owner','admin'].includes(actor.role);
const eligible="EXISTS(SELECT 1 FROM member_team_applications a WHERE a.team_id=t.id AND a.status='approved')";
export async function acceptedMemberHubs(db,actor){
 await ensureTeamAccess(db);
 await db.batch(TEAM_REGISTRATION_SCHEMA.map(sql=>db.prepare(sql)));
 const teams=(await accessTeams({DB:db})).filter(t=>t.kind==='member'),result=[];
 for(const team of teams){const role=await roleFor(db,actor.discord_id,team);if(role||staff(actor))result.push({...team,memberTeam:true,allowed:true,canEdit:role==='manager',isOwner:actor.role==='owner'});}return result;
}
export async function memberTeamHub(request,env,actor,id,input){
 await ensureTeamAccess(env.DB);
 await env.DB.batch(TEAM_REGISTRATION_SCHEMA.map(sql=>env.DB.prepare(sql)));
 const key=id.slice('member:'.length),db=env.DB;
 const team=await db.prepare(`SELECT t.*,u.display_name AS manager_name FROM member_teams t JOIN users u ON u.discord_id=t.manager_id JOIN member_team_hubs h ON h.team_id=t.id WHERE t.id=? AND ${eligible}`).bind(key).first();
 if(!team)return json({error:'A team hub becomes available after owner/admin accepts the team into a league.'},404);
 const catalog=(await accessTeams(env)).find(t=>t.id===id);
 if(!catalog)return json({error:'Open My Teams and choose the roster for the correct league.'},404);
 const role=await roleFor(db,actor.discord_id,catalog),canEdit=role==='manager';
 if(!staff(actor)&&!role)return json({error:'This team hub is private to its assigned managers, players and league staff.'},403);
 const leagues=(await db.prepare("SELECT l.id,l.name,l.season,l.format FROM member_team_applications a JOIN member_team_leagues l ON l.id=a.league_id WHERE a.team_id=? AND a.status='approved' AND COALESCE(json_extract(l.registration_settings,'$.rosterByLeague'),0)=0 ORDER BY l.season,l.name").bind(key).all()).results;
 const roster=await accountRoster(db,id);
 if(request.method==='GET'){
  const hub=await db.prepare('SELECT * FROM member_team_hubs WHERE team_id=?').bind(key).first();
  return json({team:{id,key,rosterPolicies:catalog.rosterPolicies,name:team.name,division:leagues[0].format,season:leagues[0].season,memberTeam:true,canEdit,canAssign:staff(actor),league:leagues.map(l=>l.name+' · '+l.season).join(' / '),acceptedLeagues:leagues,managerName:team.manager_name,eaClubName:team.ea_club_name,eaClubId:team.ea_club_id,logo:'/assets/ufl-mark.webp',publicUrl:'/my-teams?team='+encodeURIComponent(key)+'#team-applications',publicLabel:canEdit&&!team.ea_club_id?'Link EA club before match tracking →':'Team registration →'},roster,rosterSource:'Registered team accounts',playbook:JSON.parse(hub.payload),revision:hub.revision,updatedAt:hub.updated_at,accountId:actor.discord_id});
 }
 if(!canEdit)return json({error:'Players can view their team hub. Only managers can edit it.'},403);
 if(input.accountId!==actor.discord_id||!Number.isSafeInteger(input.revision)||input.revision<0)return json({error:'Account changed or invalid revision. Reload before saving.'},409);
 let payload;try{payload=JSON.stringify(validatePlaybook(input.playbook,roster));}catch(error){return json({error:error.message},400);}
 const check=managerGuard(catalog);
 const result=await db.prepare(`UPDATE member_team_hubs SET payload=?,revision=revision+1,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE team_id=? AND revision=? AND ${check.sql} AND EXISTS(SELECT 1 FROM member_teams t WHERE t.id=member_team_hubs.team_id AND ${eligible})`).bind(payload,actor.discord_id,key,input.revision,...check.args(actor.discord_id)).run();
 if(!result.meta.changes)return json({error:'The playbook or team access changed. Reload before saving.'},409);
 return json({saved:true,revision:input.revision+1});
}
