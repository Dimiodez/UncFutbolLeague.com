import {ensureTeamAccess,optionalRows} from './team-access.js';

export async function seasonRosterKeys(db,leagueId,teams){
 const memberIds=new Set((await optionalRows(db,'SELECT team_id FROM member_team_hubs WHERE team_id IN (SELECT value FROM json_each(?))',[JSON.stringify(teams.map(t=>t.remoteTeamId).filter(Boolean))])).map(r=>r.team_id));
 return teams.map(t=>!t.seasonTeamKey&&memberIds.has(t.remoteTeamId)?'member:'+t.remoteTeamId:'season:'+leagueId+':'+(t.seasonTeamKey||t.remoteTeamId));
}

export async function seasonRosterCountError(db,leagueId,settings,registrationOpen){
 const rule=settings.competitionRules?.roster;
 if(!db||!rule)return '';
 const teams=settings.teams.filter(team=>team.seasonTeamKey||team.remoteTeamId);
 const registration=settings.inviteBoardId?'board:'+settings.inviteBoardId:leagueId;
 const accepted=await optionalRows(db,"SELECT a.team_id,t.name FROM member_team_applications a JOIN member_teams t ON t.id=a.team_id WHERE a.league_id=? AND a.status='approved'",[registration]);
 if(!registrationOpen){
  const missing=accepted.find(a=>!teams.some(team=>team.remoteTeamId===a.team_id));
  if(missing)return 'Add the approved team '+missing.name+' to the shared schedule before closing registration.';
 }
 if(!teams.length)return '';
 await ensureTeamAccess(db);
 const keys=await seasonRosterKeys(db,leagueId,teams);
 const rows=(await db.prepare("SELECT team_id,COUNT(*) AS n FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE team_id IN (SELECT value FROM json_each(?)) AND active=1 AND m.role='player' AND u.status='active' GROUP BY team_id").bind(JSON.stringify(keys)).all()).results;
 const counts=new Map(rows.map(row=>[row.team_id,row.n]));
 for(const [i,key] of keys.entries()){
  const count=counts.get(key)||0;
  if(count>rule.max||!registrationOpen&&count<rule.min)return teams[i].name+' has '+count+' registered players. This season requires '+rule.min+'–'+rule.max+' when registration closes.';
 }
 return '';
}
function initialRegistration(policy,now){
 const date=localDate(policy,now);
 const windows=policy.windows.filter(w=>w.type==='registration');
 return policy.registrationOpen&&(!windows.length||windows.some(w=>w.from<=date&&date<=w.to));
}
function localDate(policy,now){return new Intl.DateTimeFormat('en-CA',{timeZone:policy.zone,year:'numeric',month:'2-digit',day:'2-digit'}).format(now);}
export function rosterMoveError(team,move,now=new Date()){
 for(const policy of team.rosterPolicies||[]){
  const date=localDate(policy,now);
  const open=w=>w.from<=date&&date<=w.to;
  if(move==='signing'&&initialRegistration(policy,now))continue;
  const mode=policy.rule[move];
  const windows=policy.windows.filter(w=>w.type==='transfer'),active=windows.filter(open);
  const blocked=active.some(w=>w.roster?.[move]==='block');
  if(!blocked&&(mode==='always'||mode==='window'&&active.length||active.some(w=>w.roster?.[move]==='allow')))continue;
  const next=windows.filter(w=>w.from>date&&w.roster?.[move]!=='block'&&(mode==='window'||w.roster?.[move]==='allow')).map(w=>w.from).sort()[0];
  const action={signing:'Player signings',managerRelease:'Manager releases',selfRelease:'Player self-releases'}[move];
  return action+' are closed.'+(next?' The next transfer window opens '+next+'.':mode==='window'&&!blocked?' A league admin can schedule a transfer window.':'');
 }
 return '';
}
export const seasonPlayerCount="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND m.role='player' AND u.status='active')";
export function releaseFloor(team){
 return Math.max(0,...(team.rosterPolicies||[]).filter(p=>!initialRegistration(p,new Date())).map(p=>p.rule.min));
}
