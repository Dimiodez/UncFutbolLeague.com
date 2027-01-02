import {json} from './auth.js';
import {registrationSources,sourceOpen} from './registration-sources.js';
import {APPROVED_COMPETITIONS} from './approved-results.js';
import {INTL_ID} from './internationals.js';
import {ROSTER_CLUBS} from './roster-clubs.js';
import {domesticAccessTeams,optionalRows,accessTeams,memberRosterId} from './team-access.js';
import {readDissolutions} from './team-lifecycle.js';

const placeholders=count=>Array(count).fill('?').join(',');

export async function teamReadinessApi(request,env){
 if(request.method!=='GET')return json({error:'Method not allowed.'},405);
 const params=new URL(request.url).searchParams,league=params.get('league')||'',board=params.get('board')||'';
 if([league,board].some(id=>id.length>160))return json({error:'Invalid league or registration board.'},400);
 if(!env.DB||board&&!env.LEAGUE_SUITE_DB)return json({error:'Team readiness storage unavailable.'},503);

 if(params.get('status')==='registration'){
  const id=board?'board:'+board:league;
  const [sources,registrations]=await Promise.all([
   registrationSources(env),optionalRows(env.DB,'SELECT id,is_open FROM member_team_leagues WHERE id=?',[id])
  ]);
  const source=sources.find(row=>row.id===id),registration=registrations[0];
  return json({applications:!source&&!registration?'unavailable':!registration?'not configured':sourceOpen(registration,source)?'open':'closed'});
 }

 const db=env.DB,scope=Object.values(APPROVED_COMPETITIONS).find(competition=>competition.leagueId===league);
 const domestic=Boolean(scope&&ROSTER_CLUBS[scope.division]),international=scope?.division==='international';
 const scopes=[league,board&&'board:'+board].filter(Boolean);
 const [applications,preview,nations,domesticRosters,legacyManagers]=await Promise.all([
  scopes.length?optionalRows(db,`SELECT a.team_id,a.league_id,a.status,t.name,t.manager_id,u.display_name AS manager_name,t.ea_club_id,t.ea_verified_at,json_extract(l.registration_settings,'$.rosterByLeague') AS scoped
   FROM member_team_applications a JOIN member_team_leagues l ON l.id=a.league_id JOIN member_teams t ON t.id=a.team_id LEFT JOIN users u ON u.discord_id=t.manager_id AND u.status='active'
   WHERE a.league_id IN (${placeholders(scopes.length)}) AND a.status IN ('approved','pending')`,scopes):[],
  board?optionalRows(env.LEAGUE_SUITE_DB,`SELECT t.id,t.name,t.manager_name,t.ea_id,t.status,b.expires,
   (SELECT COUNT(*) FROM preview_roster_members r WHERE r.board_id=b.id AND r.team_id=t.id) AS roster_count,
   (SELECT COUNT(*) FROM preview_player_requests p WHERE p.board_id=b.id AND p.team_id=t.id AND p.status='pending') AS pending
   FROM preview_team_requests t JOIN preview_registration_boards b ON b.id=t.board_id WHERE b.id=?`,[board]):[],
  international?optionalRows(db,`SELECT t.id,t.name,t.ea_club_id,
   (SELECT json_group_array(r.player_id) FROM international_rosters r WHERE r.competition_id=t.competition_id AND r.team_id=t.id AND r.active=1) AS players
   FROM international_teams t WHERE t.competition_id=?`,[INTL_ID]):[],
  domestic?optionalRows(db,`SELECT m.team_key,json_group_array(m.player_id) AS players FROM league_roster_memberships m WHERE m.season='2' AND m.division=?
   AND NOT EXISTS(SELECT 1 FROM league_player_aliases a WHERE a.alias_id=m.player_id) GROUP BY m.team_key`,[scope.division]):[],
  domestic?optionalRows(db,`SELECT m.team_key,m.discord_id AS user_id,u.display_name AS name FROM team_hub_managers m
   JOIN users u ON u.discord_id=m.discord_id AND u.status='active' WHERE m.season='2' AND m.division=?`,[scope.division]):[]
 ]);

 const official=domestic?domesticAccessTeams().filter(t=>t.division===scope.division).map(t=>({id:t.id,name:t.name,key:t.key,players:JSON.parse(domesticRosters.find(r=>r.team_key===t.key)?.players||'[]')})):
  nations.map(t=>({id:'international:'+t.id,name:t.name,eaClubId:t.ea_club_id,players:JSON.parse(t.players)}));
 const dissolved=await readDissolutions(db);
 const memberGroups=new Map();
 for(const row of applications){if(dissolved.has(memberRosterId(row.team_id)))continue;const id=memberRosterId(row.team_id,row.scoped?row.league_id:null);if(!memberGroups.has(id))memberGroups.set(id,[]);memberGroups.get(id).push(row);}
 const members=[...memberGroups.entries()].map(([id,rows])=>{
  const row=rows.find(t=>t.status==='approved')||rows[0];
  const pending=rows.filter(t=>t.status==='pending');
  return {id,remoteId:row.team_id,name:row.name,eaClubId:row.ea_club_id,verified:!!row.ea_verified_at,registration:row.status,
   leagueId:pending[0]?.league_id||row.league_id,pending:pending.length,managerId:row.manager_id,managerName:row.manager_name};
 });
 const seasonTeams=league&&!scope?(await accessTeams(env)).filter(team=>team.kind==='season'&&team.scope==='season:'+league):[];
 const teams=[...official,...members,...seasonTeams.map(team=>({id:team.id,seasonTeamKey:team.key,name:team.name,remoteId:team.remoteTeamId,registration:'approved'}))],now=Date.now();
 for(let offset=0;offset<teams.length;offset+=80){
  const batch=teams.slice(offset,offset+80),ids=batch.map(t=>t.id);
  const [memberships,invites]=await Promise.all([
   optionalRows(db,`SELECT m.team_id,m.user_id,m.role,m.active,u.display_name AS name,a.player_id FROM team_access_memberships m
     LEFT JOIN users u ON u.discord_id=m.user_id AND u.status='active' LEFT JOIN team_hub_accounts a ON a.discord_id=m.user_id WHERE m.team_id IN (${placeholders(ids.length)})`,ids),
   optionalRows(db,`SELECT team_id,MAX(expires_at) AS expiry FROM team_access_invites WHERE revoked=0 AND team_id IN (${placeholders(ids.length)}) GROUP BY team_id`,ids)
  ]);
  for(const team of batch){
   const rows=memberships.filter(row=>row.team_id===team.id);
   const fallback=team.key?legacyManagers.filter(row=>row.team_key===team.key):team.managerName?[{user_id:team.managerId,name:team.managerName}]:[];
   team.managers=[...rows.filter(row=>row.role==='manager'&&row.active),...fallback.filter(row=>!rows.some(m=>m.user_id===row.user_id))].map(row=>row.name).filter(Boolean);
   const players=team.players||[];
   const countsManagers=team.id.startsWith('member:')||team.id.startsWith('season:');
   const extra=rows.filter(row=>row.name&&row.active&&(countsManagers||row.role==='player')&&(!row.player_id||!players.includes(row.player_id)));
   const primary=countsManagers?fallback.filter(row=>!rows.some(m=>m.user_id===row.user_id)).length:0;
   team.roster=players.length+extra.length+primary;
   delete team.players;
   const expiry=invites.find(row=>row.team_id===team.id)?.expiry;
   team.invite=!expiry?'none':expiry>now?'active':'expired';
   delete team.managerId;
   delete team.managerName;
  }
 }
 for(const team of preview){
  const shared=teams.find(t=>t.remoteId===team.id);if(shared){shared.preview=true;shared.pending=team.pending;continue;}
  teams.push({remoteId:team.id,name:team.name,eaClubId:team.ea_id,managers:[team.manager_name].filter(Boolean),
  roster:team.roster_count,pending:team.pending+(team.status==='pending'?1:0),registration:team.status,preview:true,
  invite:team.status!=='approved'?'approval':team.expires<=now?'expired':'inbox'});
 }
 return json({teams});
}
