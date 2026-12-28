import {json} from './auth.js';
import {gamingProfile,saveProfile,canManage} from './preview-membership.js';
const staff=user=>['owner','admin'].includes(user?.role);
const text=(v,label)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>80)throw Error(`Enter ${label} (up to 80 characters).`);return v.trim();};
export async function dashboardAction(request,env,user,input,url){
 const action=input.action,db=env.DB;
 if(request.method==='GET'&&url.searchParams.has('mine')){
  if(!user)return json({error:'Sign in with Discord first.'},401);
  const teams=(await db.prepare(`SELECT t.id,t.board_id,t.name,t.ea_id,t.status,d.in_game_name,b.settings,b.is_open,b.expires,COALESCE(m.active,0) AS manager_active FROM preview_team_requests t JOIN preview_registration_boards b ON b.id=t.board_id LEFT JOIN preview_team_details d ON d.team_id=t.id LEFT JOIN preview_league_managers m ON m.board_id=t.board_id AND m.user_id=t.manager_id WHERE t.manager_id=?`).bind(user.discord_id).all()).results;
  const applications=(await db.prepare(`SELECT p.board_id,p.team_id,p.status,t.name,b.settings,b.is_open,b.expires FROM preview_player_requests p JOIN preview_team_requests t ON t.id=p.team_id JOIN preview_registration_boards b ON b.id=p.board_id WHERE p.user_id=?`).bind(user.discord_id).all()).results;
  const players=(await db.prepare(`SELECT p.team_id,p.display_name,p.status,g.platform,g.account_name FROM preview_player_requests p JOIN preview_team_requests t ON t.id=p.team_id LEFT JOIN preview_gaming_profiles g ON g.user_id=p.user_id JOIN preview_league_managers m ON m.board_id=t.board_id AND m.user_id=t.manager_id AND m.active=1 WHERE t.manager_id=?`).bind(user.discord_id).all()).results;
  const profile=await db.prepare('SELECT platform,account_name AS accountName FROM preview_gaming_profiles WHERE user_id=?').bind(user.discord_id).first();
  const boards=staff(user)?(await db.prepare('SELECT id,settings,is_open,expires FROM preview_registration_boards ORDER BY expires DESC').all()).results:[];
  return json({user:{id:user.discord_id,name:user.display_name,staff:staff(user)},profile,teams:teams.map(t=>({...t,settings:JSON.parse(t.settings)})),applications:applications.map(p=>({...p,settings:JSON.parse(p.settings)})),players,boards:boards.map(b=>({...b,settings:JSON.parse(b.settings)}))});
 }
 if(action==='profile'){
  await saveProfile(db,user.discord_id,gamingProfile(input)).run();return json({saved:true});
 }
 if(action==='dashboardTeam'){
  const team=await db.prepare('SELECT * FROM preview_team_requests WHERE id=?').bind(input.teamId).first();
  if(!team||!staff(user)&&(team.manager_id!==user.discord_id||!await canManage(db,user,team.board_id)))return json({error:'Only this team’s authorized manager or league staff may edit it.'},403);
  const name=text(input.name,'a displayed team name'),inGameName=text(input.inGameName,'an in-game team name');
  await db.batch([db.prepare('UPDATE preview_team_requests SET name=?,name_key=? WHERE id=?').bind(name,name.toLowerCase(),team.id),db.prepare('INSERT INTO preview_team_details(team_id,in_game_name) VALUES(?,?) ON CONFLICT(team_id) DO UPDATE SET in_game_name=excluded.in_game_name').bind(team.id,inGameName)]);return json({saved:true});
 }
 if(action==='rollover')return json({error:'Use Import teams from a previous season in League Suite. Assign managers after saving the teams.'},410);
 return null;
}
