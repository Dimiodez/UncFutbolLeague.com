import {ensureTeamAccess,optionalRows,rosterAccounts,memberClubId,memberRosterId} from './team-access.js';
import {readDissolutions,isDissolvedLeagueEntry} from './team-lifecycle.js';

export async function seasonRosterKeys(db,leagueId,teams,registrationId=leagueId){
 const remoteIds=teams.filter(t=>!t.seasonTeamKey&&t.remoteTeamId).map(t=>t.remoteTeamId);
 const approvals=remoteIds.length?await optionalRows(db,`SELECT a.team_id,json_extract(l.registration_settings,'$.rosterByLeague') AS scoped
  FROM member_team_applications a JOIN member_team_leagues l ON l.id=a.league_id JOIN member_team_hubs h ON h.team_id=a.team_id
  WHERE a.league_id=? AND a.status='approved' AND a.team_id IN (SELECT value FROM json_each(?))`,[registrationId,JSON.stringify(remoteIds)]):[];
 const rosterIds=new Map(approvals.map(a=>[a.team_id,memberRosterId(a.team_id,a.scoped?registrationId:null)]));
 return teams.map(t=>t.seasonTeamKey?'season:'+leagueId+':'+t.seasonTeamKey:rosterIds.get(t.remoteTeamId)||'season:'+leagueId+':'+t.remoteTeamId);
}

export async function seasonRosterCountError(db,leagueId,settings,registrationOpen){
 const rule=settings.competitionRules?.roster;
 if(!db||!rule)return '';
 const dissolved=await readDissolutions(db);
 const retired=settings.teams.find(team=>isDissolvedLeagueEntry(dissolved,leagueId,team));
 if(retired&&!registrationOpen&&!settings.serverLeagueId&&!settings.collectionEnabled)return 'Remove '+retired.name+' from the draft before creating fixtures. This club has been dissolved.';
 const teams=settings.teams.filter(team=>(team.seasonTeamKey||team.remoteTeamId)&&!isDissolvedLeagueEntry(dissolved,leagueId,team));
 const registration=settings.inviteBoardId?'board:'+settings.inviteBoardId:leagueId;
 const accepted=await optionalRows(db,"SELECT a.team_id,t.name FROM member_team_applications a JOIN member_teams t ON t.id=a.team_id WHERE a.league_id=? AND a.status='approved'",[registration]);
 if(!registrationOpen){
  const missing=accepted.find(a=>!dissolved.has('member:'+a.team_id)&&!teams.some(team=>team.remoteTeamId===a.team_id));
  if(missing)return 'Add the approved team '+missing.name+' to the shared schedule before closing registration.';
 }
 if(!teams.length)return '';
 await ensureTeamAccess(db);
 const keys=await seasonRosterKeys(db,leagueId,teams,registration);
 const counts=new Map();
 for(const row of await rosterAccounts(db,keys))counts.set(row.team_id,(counts.get(row.team_id)||0)+1);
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
export function rosterCapacity(teamId){
 const count="(SELECT COUNT(*) FROM team_access_memberships m JOIN users u ON u.discord_id=m.user_id WHERE m.team_id=? AND m.active=1 AND u.status='active')";
 if(!teamId.startsWith('member:'))return {capacity:count,capacityArgs:[teamId]};
 // The primary manager occupies a seat unless an explicit row overrides their access.
 const inherited="(SELECT COUNT(*) FROM member_teams t JOIN users u ON u.discord_id=t.manager_id WHERE t.id=? AND u.status='active' AND NOT EXISTS(SELECT 1 FROM team_access_memberships m WHERE m.team_id=? AND m.user_id=t.manager_id))";
 return {capacity:'('+count+'+'+inherited+')',capacityArgs:[teamId,memberClubId(teamId),teamId]};
}
export function releaseFloor(team){
 return Math.max(0,...(team.rosterPolicies||[]).filter(p=>!initialRegistration(p,new Date())).map(p=>p.rule.min));
}
