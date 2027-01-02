import {getSession,json,sameOrigin} from './auth.js';
import {ROSTER_CLUBS} from './roster-clubs.js';
import {rosterSnapshot} from './league-rosters.js';
import {validatePlaybook} from '../../team-tactics-model.js';
import {memberTeamHub} from './member-team-hubs.js';
import {dissolveTeam} from './team-dissolve.js';
import {editSeasonClubProfile,seasonClubProfile} from './season-club-profile.js';
import {ensureTeamAccess,roleFor,accessTeams,accountRoster,managerGuard,userAssignments,memberClubId,memberRosterId} from './team-access.js';
export const HUB_SCHEMA=[
 `CREATE TABLE IF NOT EXISTS team_hub_managers(season TEXT NOT NULL,division TEXT NOT NULL,team_key TEXT NOT NULL,discord_id TEXT NOT NULL REFERENCES users(discord_id),assigned_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(season,division,team_key,discord_id))`,
 `CREATE TABLE IF NOT EXISTS team_hub_accounts(discord_id TEXT PRIMARY KEY REFERENCES users(discord_id),player_id TEXT NOT NULL UNIQUE REFERENCES league_players(id),assigned_by TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
 `CREATE TABLE IF NOT EXISTS team_hub_playbooks(season TEXT NOT NULL,division TEXT NOT NULL,team_key TEXT NOT NULL,payload TEXT NOT NULL,revision INTEGER NOT NULL,updated_by TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(season,division,team_key))`
];
export async function ensureHubs(db){for(const sql of HUB_SCHEMA)await db.prepare(sql).run();}
export const hubTeams=()=>[...Object.entries(ROSTER_CLUBS).flatMap(([division,teams])=>teams.map(t=>({id:division+':'+t.key,key:t.key,name:t.name,division,season:'2'}))),{id:'10v10:NSH',key:'NSH',name:'UFL Night Shift',division:'10v10',season:'2'}];
export async function hubContext(db,actor,team){
 const assigned=await roleFor(db,actor.discord_id,{...team,kind:'league',scope:'s2-'+team.division});
 return {allowed:!!assigned||actor.role==='owner',canEdit:assigned==='manager',isOwner:actor.role==='owner'};

}
export async function liveTeamHub(request,env,options){
 if(!['GET','POST'].includes(request.method))return json({error:'Method not allowed.'},405);
 if(request.method==='POST'&&!sameOrigin(request))return json({error:'Same-origin request required.'},403);
 const actor=await getSession(request,env);if(!actor)return json({error:'Sign in with Discord to open your private team hub.'},401);
 await ensureHubs(env.DB);await ensureTeamAccess(env.DB);
 let input; if(request.method==='POST'){const raw=await request.text();if(raw.length>250000)return json({error:'Playbook too large.'},413);try{input=JSON.parse(raw);}catch{return json({error:'Invalid request.'},400);}if(!input||typeof input!=='object')return json({error:'Invalid request.'},400);}
 if(input?.action==='dissolve')return dissolveTeam(env,actor,input);
 const id=request.method==='GET'?new URL(request.url).searchParams.get('team'):input.teamId;
 if(!id&&request.method==='GET'){
  const catalog=await accessTeams(env),assigned=await userAssignments(env,actor.discord_id,catalog),teams=[];
  for(const team of catalog){const role=assigned.find(a=>a.teamId===team.id)?.role;if(role||actor.role==='owner'||['member','season'].includes(team.kind)&&actor.role==='admin')teams.push({...team,...(team.kind==='member'?{memberTeam:true}:{}),allowed:true,membershipRole:role||'inspection',canEdit:role==='manager',isOwner:actor.role==='owner'});}
  return json({teams,accountId:actor.discord_id,canAssign:['owner','admin'].includes(actor.role)});
 }
 if(typeof id==='string'&&id.startsWith('member:'))return id===memberRosterId(memberClubId(id))?memberTeamHub(request,env,actor,id,input):genericTeamHub(request,env,actor,id,input,options);
 if(typeof id==='string'&&/^(international|house|season):/.test(id))return genericTeamHub(request,env,actor,id,input,options);
 const team=hubTeams().find(t=>t.id===id);if(!team)return json({error:'Team not found.'},404);
 const access=await hubContext(env.DB,actor,team);if(!access.allowed)return json({error:'This team hub is private to its assigned managers, linked roster members and the owner.'},403);
 const {players}=await rosterSnapshot(env),roster=await accountRoster(env.DB,id,players[team.division].filter(p=>p.club===team.key).map(p=>({id:String(p.identity),profileId:String(p.id||p.identity),name:p.name})));
 if(request.method==='GET'){
  const row=await env.DB.prepare("SELECT payload,revision,updated_at FROM team_hub_playbooks WHERE season='2' AND division=? AND team_key=?").bind(team.division,team.key).first();
  return json({team:{...team,...access,canAssign:['owner','admin'].includes(actor.role),league:`Season 2 · ${team.division}`,logo:'/assets/ufl-mark.webp',publicUrl:`/clubs/${encodeURIComponent(team.key)}?season=2&division=${team.division}`},roster,rosterSource:'Current registered team roster · new players appear automatically',playbook:row?JSON.parse(row.payload):{version:1,boards:[]},revision:row?.revision||0,updatedAt:row?.updated_at||null,accountId:actor.discord_id});
 }
 if(!access.canEdit)return json({error:'Only this team’s assigned managers can edit tactics. Owner inspection is read-only unless also assigned as a manager.'},403);
 if(input.accountId!==actor.discord_id||!Number.isSafeInteger(input.revision)||input.revision<0)return json({error:'Account changed or invalid revision. Reload before saving.'},409);
 let payload;try{payload=JSON.stringify(validatePlaybook(input.playbook,roster));}catch(e){return json({error:e.message},400);}
 const check=managerGuard({...team,kind:'league'});
 const result=input.revision===0?await env.DB.prepare(`INSERT OR IGNORE INTO team_hub_playbooks(season,division,team_key,payload,revision,updated_by) SELECT '2',?,?,?,1,? WHERE ${check.sql}`).bind(team.division,team.key,payload,actor.discord_id,...check.args(actor.discord_id)).run():await env.DB.prepare(`UPDATE team_hub_playbooks SET payload=?,revision=revision+1,updated_by=?,updated_at=CURRENT_TIMESTAMP WHERE season='2' AND division=? AND team_key=? AND revision=? AND ${check.sql}`).bind(payload,actor.discord_id,team.division,team.key,input.revision,...check.args(actor.discord_id)).run();
 if(!result.meta.changes)return json({error:'Another manager saved newer changes. Your edits remain open; reload before saving.'},409);
 return json({saved:true,revision:input.revision+1});
}
async function genericTeamHub(request,env,actor,id,input,options){
 const team=(await accessTeams(env)).find(t=>t.id===id);if(!team)return json({error:'Team not found.'},404);
 const role=await roleFor(env.DB,actor.discord_id,team),canEdit=role==='manager';if(!role&&actor.role!=='owner'&&!(['season','member'].includes(team.kind)&&actor.role==='admin'))return json({error:'This team hub is private to its assigned managers and players.'},403);
 if(input?.action==='edit-season-club'){
  if(!canEdit)return json({error:'Only assigned managers can edit this team’s club details.'},403);
  if(input.accountId!==actor.discord_id)return json({error:'Your account changed. Reload before saving.'},409);
  return editSeasonClubProfile(env,actor,team,input,options);
 }
 const roster=await accountRoster(env.DB,id),saved=await env.DB.prepare('SELECT payload,revision,updated_at FROM team_access_playbooks WHERE team_id=?').bind(id).first();
 if(request.method==='GET')return json({team:{...team,canEdit,isOwner:actor.role==='owner',canAssign:['owner','admin'].includes(actor.role),league:[team.season,team.leagueName,team.division].filter(Boolean).join(' · '),...(team.kind==='member'?{memberTeam:true,publicLabel:'Team registration →'}:{}),logo:'/assets/ufl-mark.webp'},clubProfile:canEdit?await seasonClubProfile(env,team):null,roster,rosterSource:'Registered team accounts',accountId:actor.discord_id,playbook:saved?JSON.parse(saved.payload):{version:1,boards:[]},revision:saved?.revision||0,updatedAt:saved?.updated_at||null});
 if(!canEdit)return json({error:'Only assigned managers can edit this team.'},403);
 if(input.accountId!==actor.discord_id||!Number.isSafeInteger(input.revision)||input.revision<0)return json({error:'Account or revision changed. Reload before saving.'},409);
 let payload;try{payload=JSON.stringify(validatePlaybook(input.playbook,roster));}catch(error){return json({error:error.message},400);}
 const check=managerGuard(team);
 const changed=await env.DB.prepare(`INSERT INTO team_access_playbooks(team_id,payload,revision,updated_by) SELECT ?,?,1,? WHERE (?=0 OR EXISTS(SELECT 1 FROM team_access_playbooks WHERE team_id=?)) AND ${check.sql} ON CONFLICT(team_id) DO UPDATE SET payload=excluded.payload,revision=revision+1,updated_by=excluded.updated_by,updated_at=CURRENT_TIMESTAMP WHERE team_access_playbooks.revision=?`).bind(id,payload,actor.discord_id,input.revision,id,...check.args(actor.discord_id),input.revision).run();
 if(!changed.meta.changes)return json({error:'Another manager saved changes. Reload before saving.'},409);return json({saved:true,revision:input.revision+1});
}
