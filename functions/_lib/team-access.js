import {ROSTER_CLUBS} from './roster-clubs.js';
import {dissolutionSchema,readDissolutions,isDissolved,dissolutionKey,activeTeamSql} from './team-lifecycle.js';

export const ACCESS_SCHEMA=[
 dissolutionSchema,
 `CREATE TABLE IF NOT EXISTS team_access_requests(id TEXT NOT NULL UNIQUE,team_id TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(discord_id),status TEXT NOT NULL CHECK(status IN ('pending','approved','declined','withdrawn')),updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(team_id,user_id))`,
 `CREATE INDEX IF NOT EXISTS team_access_requests_inbox ON team_access_requests(team_id,status)`,
 `CREATE TABLE IF NOT EXISTS team_hub_managers(season TEXT NOT NULL,division TEXT NOT NULL,team_key TEXT NOT NULL,discord_id TEXT NOT NULL REFERENCES users(discord_id),assigned_by TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(season,division,team_key,discord_id))`,
 `CREATE TABLE IF NOT EXISTS team_hub_accounts(discord_id TEXT PRIMARY KEY REFERENCES users(discord_id),player_id TEXT NOT NULL UNIQUE REFERENCES league_players(id),assigned_by TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
 `CREATE TABLE IF NOT EXISTS team_access_memberships(team_id TEXT NOT NULL,user_id TEXT NOT NULL REFERENCES users(discord_id),role TEXT NOT NULL CHECK(role IN ('manager','player')),active INTEGER NOT NULL DEFAULT 1,player_scope TEXT,assigned_by TEXT NOT NULL,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(team_id,user_id))`,
 `CREATE UNIQUE INDEX IF NOT EXISTS team_access_one_player_team ON team_access_memberships(user_id,player_scope) WHERE active=1 AND role='player' AND player_scope IS NOT NULL`,
 `CREATE TABLE IF NOT EXISTS team_access_player_entries(user_id TEXT NOT NULL,competition_id TEXT NOT NULL,team_id TEXT NOT NULL,PRIMARY KEY(user_id,competition_id))`,
 `CREATE TABLE IF NOT EXISTS team_access_versions(user_id TEXT PRIMARY KEY,revision INTEGER NOT NULL,last_write TEXT NOT NULL)`,
 `CREATE TABLE IF NOT EXISTS team_access_invites(id TEXT PRIMARY KEY,token_hash TEXT NOT NULL UNIQUE,team_id TEXT NOT NULL,created_by TEXT NOT NULL,expires_at INTEGER NOT NULL,revoked INTEGER NOT NULL DEFAULT 0,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
 `CREATE INDEX IF NOT EXISTS team_access_invites_team ON team_access_invites(team_id,created_by)`,
 `CREATE TABLE IF NOT EXISTS team_access_playbooks(team_id TEXT PRIMARY KEY,payload TEXT NOT NULL DEFAULT '{"version":1,"boards":[]}',revision INTEGER NOT NULL DEFAULT 0,updated_by TEXT,updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`,
 `CREATE TABLE IF NOT EXISTS team_access_audit(id TEXT PRIMARY KEY,team_id TEXT,user_id TEXT,actor TEXT NOT NULL,action TEXT NOT NULL,details TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`
];
const initialized=new WeakMap();
export async function ensureTeamAccess(db){if(!initialized.has(db)){const ready=db.batch(ACCESS_SCHEMA.map(sql=>db.prepare(sql)));initialized.set(db,ready);try{await ready;}catch(error){initialized.delete(db);throw error;}}else await initialized.get(db);}
export async function optionalRows(db,sql,args=[]){try{return (await db.prepare(sql).bind(...args).all()).results;}catch(error){if(/no such table:/.test(String(error)))return [];throw error;}}
export function memberRosterId(clubId,leagueId){
 return 'member:'+clubId+(leagueId?':'+leagueId:'');
}
export const memberClubId=teamId=>teamId.slice('member:'.length).split(':',1)[0];

export function domesticAccessTeams(){
 const teams=Object.entries(ROSTER_CLUBS).flatMap(([division,rows])=>rows.map(t=>({id:division+':'+t.key,key:t.key,name:t.name,division,season:'2',scope:'s2-'+division,kind:'league',maxPlayers:null,publicUrl:'/clubs/'+encodeURIComponent(t.key)+'?season=2&division='+division})));
 if(!teams.some(t=>t.id==='10v10:NSH'))teams.push({id:'10v10:NSH',key:'NSH',name:'UFL Night Shift',division:'10v10',season:'2',scope:'s2-10v10',kind:'league',maxPlayers:null,publicUrl:'/clubs/NSH?season=2&division=10v10'});
 return teams;
}
export async function accessTeams(env){
 const teams=domesticAccessTeams();
 for(const t of [{key:'fc-sandy-bums',name:'FC Sandy Bums'},{key:'fc-mountains',name:'FC Mountains'}])teams.push({...t,id:'house:'+t.key,division:'house',season:'FC27',scope:null,kind:'house',maxPlayers:null,publicUrl:'/clubs'});
 const nationals=await optionalRows(env.DB,'SELECT id,name FROM international_teams');
 teams.push(...nationals.map(t=>({id:'international:'+t.id,key:t.id,name:t.name,division:'international',season:'FC27',scope:'fc27-internationals',kind:'international',maxPlayers:null,publicUrl:'/internationals'})));
 const registered=await optionalRows(env.DB,`SELECT t.id,t.name,t.manager_id,l.id AS league_id,l.season,l.name AS league_name,l.format,l.registration_settings FROM member_teams t JOIN member_team_hubs h ON h.team_id=t.id JOIN member_team_applications a ON a.team_id=t.id AND a.status='approved' JOIN member_team_leagues l ON l.id=a.league_id ORDER BY l.season,l.id`);
 for(const row of registered){
  const settings=JSON.parse(row.registration_settings||'{}');
  const leagueId=settings.rosterByLeague?row.league_id:null;
  const id=memberRosterId(row.id,leagueId),previous=teams.find(t=>t.id===id);
  if(previous){previous.leagueIds.push(row.league_id);continue;}
  teams.push({id,key:row.id,name:row.name,division:row.format,season:row.season,scope:leagueId?'registered:'+leagueId:null,leagueName:row.league_name,kind:'member',managerId:row.manager_id,leagueIds:[row.league_id],rosterLeagueId:leagueId,maxPlayers:Number.isSafeInteger(settings.maxTeamSize)?settings.maxTeamSize:null,publicUrl:'/my-teams?team='+encodeURIComponent(row.id)+'#team-applications'});
 }
 if(env.LEAGUE_SUITE_DB){const saved=await optionalRows(env.LEAGUE_SUITE_DB,"SELECT json_extract(draft_json,'$.settings') AS settings FROM preview_league_results");for(const row of saved){const s=JSON.parse(row.settings||'{}');if(/Season 2/i.test(s.season||'')&&Number.isSafeInteger(s.maxTeamSize))for(const t of teams.filter(t=>t.kind==='league'&&t.division===s.format))t.maxPlayers=s.maxTeamSize;}}
 if(env.LEAGUE_SUITE_DB){
  const plans=await optionalRows(env.LEAGUE_SUITE_DB,`SELECT l.id,l.name,s.name AS season,coalesce(json_extract(r.draft_json,'$.settings'),json_extract(l.payload,'$.settings')) AS settings,
   CASE WHEN r.id IS NULL THEN json_extract(l.payload,'$.registrationOpen') ELSE 0 END AS registrationOpen
   FROM suite_planning_leagues l JOIN suite_planning_seasons s ON s.id=l.season_id LEFT JOIN preview_league_results r ON r.id=l.id`);
  for(const plan of plans){
   const settings=JSON.parse(plan.settings),scope='season:'+plan.id;
   const registration=settings.inviteBoardId?'board:'+settings.inviteBoardId:plan.id;
   const participating=new Set(teams.filter(t=>t.kind==='member'&&t.leagueIds.includes(registration)));
   for(const entry of settings.teams||[]){
    const member=entry.remoteTeamId&&teams.find(t=>t.kind==='member'&&t.key===entry.remoteTeamId&&t.leagueIds.includes(registration));
    const key=entry.seasonTeamKey||(!member&&entry.remoteTeamId);
    if(key){
     const team={id:scope+':'+key,key,name:entry.name,leagueName:plan.name,season:plan.season,division:settings.format,scope,kind:'season',registrationOpen:!!plan.registrationOpen,maxPlayers:settings.maxTeamSize,remoteTeamId:entry.remoteTeamId};
     teams.push(team);participating.add(team);
    }else if(member){
     if(member.rosterLeagueId===registration&&entry.seasonProfileEdited)member.name=entry.name;
     participating.add(member);
    }
   }
   for(const team of participating){
    (team.seasonLeagueIds??=[]).push(plan.id);
    const rule=settings.competitionRules?.roster;
    if(!rule)continue;
    (team.rosterPolicies??=[]).push({rule,windows:(settings.windows||[]).filter(w=>['registration','transfer'].includes(w.type)),zone:settings.timeZone,registrationOpen:!!plan.registrationOpen});
    team.maxPlayers=team.rosterPolicies.length===1?rule.max:Math.min(team.maxPlayers,rule.max);
   }
  }
 }
 const dissolved=await readDissolutions(env.DB);
 return teams.filter(team=>!isDissolved(dissolved,team));
}
export async function explicitRole(db,userId,teamId){return db.prepare('SELECT role,active FROM team_access_memberships WHERE team_id=? AND user_id=?').bind(teamId,userId).first();}
export async function roleFor(db,userId,team){
 const row=await explicitRole(db,userId,team.id);if(row)return row.active?row.role:null;
 if(team.kind==='member')return team.managerId===userId?'manager':null;
 if(team.kind!=='league')return null;
 const grants=await optionalRows(db,'SELECT 1 FROM team_hub_managers WHERE season=? AND division=? AND team_key=? AND discord_id=?',[team.season,team.division,team.key,userId]);if(grants.length)return 'manager';
 const linked=await optionalRows(db,`SELECT 1 FROM team_hub_accounts a JOIN league_roster_memberships m ON m.player_id=a.player_id WHERE a.discord_id=? AND m.season=? AND m.division=? AND m.team_key=? AND NOT EXISTS(SELECT 1 FROM league_player_aliases old WHERE old.alias_id=a.player_id)`,[userId,team.season,team.division,team.key]);return linked.length?'player':null;
}
export async function userAssignments(env,userId,teams){
 const explicit=(await env.DB.prepare('SELECT team_id,role,active FROM team_access_memberships WHERE user_id=?').bind(userId).all()).results;
 const managers=await optionalRows(env.DB,'SELECT season,division,team_key FROM team_hub_managers WHERE discord_id=?',[userId]);
 const linked=await optionalRows(env.DB,`SELECT m.season,m.division,m.team_key FROM team_hub_accounts a JOIN league_roster_memberships m ON m.player_id=a.player_id WHERE a.discord_id=? AND NOT EXISTS(SELECT 1 FROM league_player_aliases old WHERE old.alias_id=a.player_id)`,[userId]);
 return teams.flatMap(team=>{const row=explicit.find(m=>m.team_id===team.id),matches=m=>m.season===team.season&&m.division===team.division&&m.team_key===team.key;
  const role=row?(row.active?row.role:null):team.kind==='member'?(team.managerId===userId?'manager':null):team.kind==='league'?(managers.some(matches)?'manager':linked.some(matches)?'player':null):null;
  return role?[{teamId:team.id,role,teamName:team.name,season:team.season,division:team.division}]:[];
 });
}
export async function inheritedMemberManagers(db,teamIds){
 const teams=teamIds.filter(id=>id.startsWith('member:')).map(id=>[id,memberClubId(id)]);
 if(!teams.length)return [];
 return optionalRows(db,`SELECT json_extract(ids.value,'$[0]') AS team_id,t.manager_id AS user_id,'manager' AS role,u.display_name AS name,u.username
  FROM json_each(?) ids JOIN member_teams t ON t.id=json_extract(ids.value,'$[1]')
  JOIN users u ON u.discord_id=t.manager_id AND u.status='active'
  WHERE NOT EXISTS(SELECT 1 FROM team_dissolutions d WHERE d.team_id='member:'||t.id)
   AND NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=json_extract(ids.value,'$[0]') AND m.user_id=t.manager_id)`,[JSON.stringify(teams)]);
}

export async function rosterAccounts(db,teamIds){
 if(!teamIds.length)return [];
 const [rows,managers]=await Promise.all([
  optionalRows(db,`SELECT m.team_id,m.user_id,m.role,u.display_name AS name,u.username
   FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id
   WHERE m.team_id IN (SELECT value FROM json_each(?)) AND m.active=1 AND u.status='active'`,[JSON.stringify(teamIds)]),
  inheritedMemberManagers(db,teamIds)
 ]);
 return [...rows,...managers].sort((a,b)=>(a.name||a.username||'').localeCompare(b.name||b.username||''));
}

export async function accountRoster(db,teamId,roster=[]){
 const rows=await rosterAccounts(db,[teamId]);
 const links=await optionalRows(db,'SELECT discord_id,player_id FROM team_hub_accounts');
 const result=[...roster];for(const row of rows){const linked=links.find(l=>l.discord_id===row.user_id);if(linked&&result.some(p=>p.id===linked.player_id))continue;result.push({id:'account:'+row.user_id,name:row.name||row.username,accountMember:true,membershipRole:row.role});}return result;
}
export function accessGuardSql(teamAlias='t'){
 return `((NOT EXISTS(SELECT 1 FROM team_access_memberships x WHERE x.team_id='member:'||${teamAlias}.id AND x.user_id=?) AND ${teamAlias}.manager_id=?) OR EXISTS(SELECT 1 FROM team_access_memberships x WHERE x.team_id='member:'||${teamAlias}.id AND x.user_id=? AND x.active=1 AND x.role='manager'))`;
}
export function managerGuard(team){
 const check=managerAssignmentGuard(team);
 return {sql:'('+check.sql+' AND '+activeTeamSql+')',args:user=>[...check.args(user),dissolutionKey(team.id)]};
}
function managerAssignmentGuard(team){
 const explicit="EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=? AND m.user_id=? AND m.active=1 AND m.role='manager')";
 const noOverride='NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=? AND m.user_id=?)';
 if(team.kind==='league')return {sql:`(${explicit} OR (${noOverride} AND EXISTS(SELECT 1 FROM team_hub_managers WHERE season=? AND division=? AND team_key=? AND discord_id=?)))`,args:user=>[team.id,user,team.id,user,team.season,team.division,team.key,user]};
 if(team.kind==='member')return {sql:`(${explicit} OR (${noOverride} AND EXISTS(SELECT 1 FROM member_teams WHERE id=? AND manager_id=?)))`,args:user=>[team.id,user,team.id,user,team.key,user]};
 return {sql:explicit,args:user=>[team.id,user]};
}
export const teamsConflict=(a,b)=>a.id!==b.id&&playerCompetitions(a).some(id=>playerCompetitions(b).includes(id));
export const playerCompetitions=team=>[...new Set([...(team.scope?[team.scope]:[]),...(team.leagueIds||[]).map(id=>'registered:'+id),...(team.seasonLeagueIds||[]).map(id=>'season:'+id)])];
