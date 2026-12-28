import test from 'node:test';
import assert from 'node:assert/strict';
import {earlierLeagues,importOptions,importSeasonTeams} from '../league-suite-assets/league-team-import.js';
import {createLeagueDraft,registerLeagueTeam,buildLeagueSchedule} from '../league-suite-assets/league-engine.js';
import {eaTrialSettings} from '../league-suite-assets/league-ea-trial.js';
import {eaTenTrialSettings} from '../league-suite-assets/league-ea-ten-trial.js';

function destination(s){
 const {trialSchedule,serverLeagueId,collectionEnabled,...rules}=s;
 return createLeagueDraft({...rules,season:'UFL Season 3',startDate:'2027-01-21',teams:[],pagePublished:false});
}
for(const from of [eaTrialSettings(),eaTenTrialSettings()]){
 test(from.format+' imports only team names and club IDs and can generate a fresh schedule',()=>{
  const target=destination(from),source=structuredClone(from);
  Object.assign(source.teams[0],{managerDiscordId:'old',remoteTeamId:'other',eaClubLink:{id:source.teams[0].eaClubId},players:['old']});
  source.awards=['old'];
  const before=structuredClone(source);
  const first=importSeasonTeams(target,source,[source.teams[0].id]);
  assert.deepEqual(first.settings.teams,[{id:'team-1',name:source.teams[0].name,eaClubId:source.teams[0].eaClubId}]);
  const full=importSeasonTeams(first,source,source.teams.slice(1).map(t=>t.id));
  assert.deepEqual(full,{...target,settings:{...target.settings,teams:source.teams.map(({name,eaClubId},i)=>({id:'team-'+(i+1),name,eaClubId}))}});
  assert.equal(buildLeagueSchedule(full.settings).fixtures.length,source.format==='6v6'?90:56);
  assert.deepEqual(source,before);
  assert.equal(target.settings.teams.length,0);
 });
}
test('prior compatible seasons include inactive shared leagues and local drafts, with no placeholder or duplicate trial',()=>{
 const source=eaTrialSettings(),target=destination(source);
 const old={...source,season:'Season 1',startDate:'2025-11-07',trialSchedule:undefined};
 const invalid=[{season:' UFL SEASON 3 · EA Test'},{startDate:'2027-01-21'},{competitionKind:'international'},{internationalSchedule:{}},{format:'Custom'},{size:5},{teams:[]}];
 const drafts=[target,{settings:source},{settings:old},{settings:eaTenTrialSettings()},...invalid.map(change=>({settings:{...old,...change}}))];
 const shared=new Map([[source.trialSchedule,{enabled:0,draft:{settings:source}}]]);
 assert.deepEqual(earlierLeagues(target,drafts,shared),[source,old]);
 assert.deepEqual(earlierLeagues(target,drafts,new Map()),[old]);
});
test('dated replacements use current identity without transferring stale EA IDs or historical settings',()=>{
 const source=eaTrialSettings(),target=destination(source);
 const team=source.teams[0];
 team.eaClubReplacement={from:'2026-10-29',name:'UFL Tenerife',previousId:team.eaClubId};
 assert.equal(importOptions(target,source)[0].eaClubId,'');
 team.eaClubId='1996085';
 assert.deepEqual(importSeasonTeams(target,source,[team.id]).settings.teams[0],{id:'team-1',name:'UFL Tenerife',eaClubId:'1996085'});
});
test('duplicate names or EA IDs, stale selections, capacity, registration and result locks prevent partial imports',()=>{
 const s=eaTrialSettings(),[a,b,c]=s.teams;
 const target=registerLeagueTeam(destination(s),{name:a.name.toUpperCase(),eaClubId:b.eaClubId});
 assert.deepEqual(importOptions(target,s).slice(0,3).map(t=>t.duplicate),[true,true,false]);
 for(const ids of [[c.id,a.id],[b.id],[c.id,c.id],['unknown'],[]])assert.throws(()=>importSeasonTeams(target,s,ids));
 for(const lock of [{registrationOpen:false},{scheduleGenerated:true},{fixtures:[{}]},{acceptedResults:[{}]},{pendingResults:[{}]}]){
  assert.throws(()=>importSeasonTeams({...target,...lock},s,[c.id]));
 }
 const closed=destination(s);
 closed.settings.windows=[{type:'registration',from:'2020-01-01',to:'2020-01-31'}];
 assert.throws(()=>importSeasonTeams(closed,s,[c.id]),/registration window/);
 let nearlyFull=destination(s);
 for(let i=1;i<=39;i++)nearlyFull=registerLeagueTeam(nearlyFull,{name:'Existing '+i});
 assert.throws(()=>importSeasonTeams(nearlyFull,s,[a.id,b.id]),/40 teams/);
 assert.equal(nearlyFull.settings.teams.length,39);
 assert.equal(target.settings.teams.length,1);
});
