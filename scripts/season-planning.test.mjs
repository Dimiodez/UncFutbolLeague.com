import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {seasonPlanningApi} from '../functions/_lib/season-planning.js';
import {buildLeagueSchedule,createLeagueDraft,leagueDivisions,registrationAllowed} from '../league-suite-runtime/league-engine.js';

import {earlierLeagues,importSeasonTeams} from '../league-suite-assets/league-team-import.js';

test('season planning shares admin edits, keeps imported EA IDs and detects stale changes',async()=>{
const sql=new DatabaseSync(':memory:');
sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT)');
sql.exec(readFileSync('migrations/202612_shared_season_planning.sql','utf8'));
const DB={prepare(query){return {args:[],bind(...args){this.args=args;return this;},async run(){return {meta:sql.prepare(query).run(...this.args)};},async all(){return {results:sql.prepare(query).all(...this.args)};},async first(){return sql.prepare(query).get(...this.args)||null;}};},batch(statements){return Promise.all(statements.map(s=>s.all()));}};
const call=(id,body,role='admin',origin='https://ufl.test')=>seasonPlanningApi(new Request('https://ufl.test/api/league-suite/season-planning',{method:body?'POST':'GET',headers:{origin},...(body?{body:JSON.stringify(body)}:{})}),{DB,SUITE_ACTOR:{discord_id:id,role}});

try {
 const season='UFL Season 3';
 const draft={settings:{season,league:'UFL 6v6',format:'6v6',teams:[],weekday:4,spacingMinutes:30,timeZone:'America/New_York',time:'21:00',startDate:'2027-01-21',windows:[{type:'registration',name:'Late registration',from:'2027-01-15',to:'2027-01-24'}]},registrationOpen:true,scheduleGenerated:false};
 const save={action:'league',id:'test-six',seasonId:'season-3',revision:0,draft};
 assert.equal((await (await call('a')).json()).seasons[0].name,season);
 assert.equal((await call('a',save)).status,200);
 const fromSecond=(await (await call('b')).json()).leagues[0];
 assert.equal(fromSecond.revision,1);
 fromSecond.draft.settings.teams.push({id:'team-1',name:'Timbers',eaClubId:'123456'});
 assert.equal((await call('b',{...save,revision:1,draft:fromSecond.draft})).status,200);
 assert.equal((await call('a',{...save,revision:1})).status,409);
 const current=(await (await call('a')).json()).leagues[0];
 assert.equal(current.draft.settings.teams[0].eaClubId,'123456');
 const tens={...save,id:'test-ten',draft:{...draft,settings:{...draft.settings,league:'UFL 10v10',format:'10v10',teams:[{id:'team-1',name:'Other club',eaClubId:'123456'}]}}};
 const duplicate=await call('b',tens);
 assert.equal(duplicate.status,409);
 assert.match((await duplicate.json()).error,/separate EA club/);
 tens.draft.settings.teams[0].eaClubId='444444';
 assert.equal((await call('b',tens)).status,200);
 assert.equal(registrationAllowed(current.draft,Date.parse('2027-01-23T10:00Z')),true);
 assert.equal(registrationAllowed(current.draft,Date.parse('2027-01-25T10:00Z')),false);
 assert.equal((await call('a',{...save,id:'other'})).status,409);
 assert.equal((await call('x',save,'member')).status,403);
 assert.equal((await call('a',save,'admin','https://other.test')).status,403);
 assert.equal((await call('b',{action:'season',id:'season-3',revision:1,name:'Third season'},'owner')).status,200);
 assert.equal((await (await call('a')).json()).leagues.find(row=>row.id===save.id).draft.settings.season,'Third season');
 sql.exec("INSERT INTO preview_league_results(id) VALUES('test-six')");
 current.draft.settings.season='Third season';
 assert.equal((await call('a',{...save,revision:2,draft:current.draft})).status,409);
} finally {sql.close();}
});

test('6v6 division schedules preserve every required matchup with no kickoff collisions',()=>{
 const names={ 'north-south':['north','south'],'promotion-relegation':['upper','lower'] };
 for(const [divisionMode,groups] of Object.entries(names)){
  const teams=Array.from({length:9},(_,i)=>({id:'team-'+(i+1),name:'Club '+(i+1),division:groups[i<4?0:1]}));
  const settings={season:'Season 3',league:'6v6',format:'6v6',divisionMode,teams,startDate:'2027-01-21',time:'20:00',timeZone:'America/New_York',weekday:4,spacingMinutes:30};
  const draft=buildLeagueSchedule(settings);
  assert.deepEqual(leagueDivisions(settings).map(group=>group.teamIds.length),[4,5]);
  assert.equal(draft.fixtures.length,divisionMode==='north-south'?52:32);
  for(const [i,home] of teams.entries()){
   for(const away of teams.slice(i+1)){
    const h=draft.fixtures.filter(f=>f.home.id===home.id&&f.away.id===away.id).length;
    const a=draft.fixtures.filter(f=>f.away.id===home.id&&f.home.id===away.id).length;
    if(home.division===away.division)assert.deepEqual([h,a],[1,1]);
    else assert.equal(h+a,divisionMode==='north-south'?1:0);
   }
   const kickoff=draft.fixtures.filter(f=>f.home.id===home.id||f.away.id===home.id).map(f=>f.startsAt);
   assert.equal(new Set(kickoff).size,kickoff.length);
  }
  assert.throws(()=>buildLeagueSchedule({...settings,format:'10v10'}),/6v6 only/);
  assert.throws(()=>buildLeagueSchedule({...settings,teams:[{...teams[0],division:undefined},...teams.slice(1)]}),/Assign every club/);
 }
});

test('returning clubs inherit suggested promotion and relegation only after all results are accepted',()=>{
 const teams=Array.from({length:6},(_,i)=>({id:'team-'+(i+1),name:'Club '+(i+1),division:i<3?'upper':'lower',managerDiscordId:'prior',players:['Prior']}));
 const settings={season:'Season 2',league:'6v6',format:'6v6',divisionMode:'promotion-relegation',size:6,teams,startDate:'2026-10-15',time:'20:00',timeZone:'America/New_York',weekday:4,spacingMinutes:30};
 const draft=buildLeagueSchedule(settings);
 const target=createLeagueDraft({...settings,season:'Season 3',startDate:'2027-01-21',teams:[]});
 const partial=earlierLeagues(target,[],new Map([['previous',{draft}]]))[0];
 assert.equal(importSeasonTeams(target,partial,['team-3']).settings.teams[0].division,'upper');
 const acceptedResults=draft.fixtures.map(f=>({fixtureId:f.id,homeScore:Number(f.home.id.slice(-1))<Number(f.away.id.slice(-1))?2:0,awayScore:Number(f.home.id.slice(-1))>Number(f.away.id.slice(-1))?2:0,finish:'regular'}));
 const complete=earlierLeagues(target,[],new Map([['previous',{draft:{...draft,acceptedResults}}]]))[0];
 const imported=importSeasonTeams(target,complete,['team-3','team-4']).settings.teams;
 assert.deepEqual(imported.map(t=>t.division),['lower','upper']);
 assert.ok(imported.every(t=>!t.managerDiscordId&&!t.players));
});
