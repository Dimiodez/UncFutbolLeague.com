import test from 'node:test';
import {rosterMoveError} from '../functions/_lib/season-roster-policy.js';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {validateCompetitionRules,statsLocked} from '../league-suite-runtime/competition-rules.js';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';
import {eaTenTrialSettings} from '../league-suite-runtime/league-ea-ten-trial.js';
import {correctFixture} from '../league-suite-runtime/league-result-corrections.js';
import {leagueStandings,restoreAcceptedResults} from '../league-suite-runtime/league-results.js';
import {importAutomaticTrial} from '../league-suite-runtime/league-ea-auto.js';
import {previewLeagueResultsApi} from '../league-suite-runtime/functions/_lib/preview-league-results.js';
const rules={endDate:'2026-12-31',forfeitScore:5,statsLockHours:1,pointsSystem:'overtime'};
const draft=()=>buildLeagueSchedule({...eaTenTrialSettings(),competitionRules:rules});

test('end date is optional, valid and inclusive, and never removes a rescheduled fixture',()=>{
 const start='2026-10-20';
 assert.equal(validateCompetitionRules({},start).statsLockHours,null);
 for(const values of [{endDate:'2026-10-19'},{endDate:'2027-02-29'},{statsLockHours:-1},{forfeitScore:0},{pointsSystem:'wrong'}])assert.throws(()=>validateCompetitionRules(values,start));
 assert.equal(validateCompetitionRules({endDate:start,statsLockHours:'0'},start).statsLockHours,0);
 const original=buildLeagueSchedule(eaTenTrialSettings());
 assert.deepEqual(buildLeagueSchedule({...original.settings,competitionRules:{...rules,endDate:start}}).fixtures,original.fixtures);
});
test('overtime and standard presets recalculate the same finishes and keep draws worth one',()=>{
 const d=draft(),f=d.fixtures[0];const standings=(finish,homeScore,awayScore,pointsSystem)=>{
  const table=leagueStandings({...d,settings:{...d.settings,competitionRules:{...rules,pointsSystem}},acceptedResults:[{fixtureId:f.id,finish,homeScore,awayScore}]});
  return [f.home.id,f.away.id].map(id=>table.find(t=>t.id===id).points);
 };
 for(const preset of ['standard','overtime']){
  assert.deepEqual(standings('regular',2,1,preset),[3,0]);
  assert.deepEqual(standings('regular',1,1,preset),[1,1]);
 }
 assert.deepEqual(standings('extraTime',0,1,'standard'),[0,3]);
 assert.deepEqual(standings('extraTime',0,1,'overtime'),[1,2]);
});
test('forfeits use the configured margin, preserve the recorded award across rule changes and require a reason',()=>{
 const d=draft(),id=d.fixtures[0].id;
 assert.throws(()=>correctFixture(d,id,{awardForfeit:'home',reason:''}));
 for(const awardForfeit of ['home','away']){
  const result=correctFixture(d,id,{awardForfeit,homeScore:99,awayScore:99,finish:'extraTime',reason:'Staff verified forfeit'}).acceptedResults[0];
  assert.deepEqual([result.homeScore,result.awayScore],awardForfeit==='home'?[5,0]:[0,5]);
  assert.equal(result.finish,'regular');assert.deepEqual(result.appearances,[]);
  const restored=restoreAcceptedResults({...d,settings:{...d.settings,competitionRules:{...rules,forfeitScore:3}}},[result]).acceptedResults[0];
  assert.deepEqual([restored.homeScore,restored.awayScore,restored.forfeitAward],[result.homeScore,result.awayScore,awardForfeit]);
 }
});
test('accepted stats lock at the deadline while score corrections and first review remain possible',()=>{
 const d=draft(),f=d.fixtures[0],base={fixtureId:f.id,matchId:'100',homeScore:1,awayScore:0,timestamp:f.startsAt,finish:'regular',appearances:[]};
 const game={matchId:'100',timestamp:f.startsAt/1000,clubs:{[f.home.eaClubId]:{goals:1},[f.away.eaClubId]:{goals:0}},players:{[f.home.eaClubId]:{x:{playername:'One',rating:8,goals:1}}}};
 const accepted={...d,acceptedResults:[base]},deadline=f.startsAt+3600000,now=new Date(deadline).toISOString();
 assert.equal(statsLocked(d.settings,base,deadline-1),false);
 assert.equal(importAutomaticTrial(accepted,[game],deadline-1).updated,1);
 assert.equal(importAutomaticTrial(accepted,[game],deadline).updated,0);
 const values={homeScore:1,awayScore:1,reason:'Confirmed regulation draw'};
 assert.throws(()=>correctFixture(accepted,f.id,{...values,appearances:[{}]},{now}),/locked/);
 assert.deepEqual(correctFixture(accepted,f.id,values,{now}).acceptedResults[0].appearances,[]);
 assert.equal(correctFixture(d,f.id,values,{now}).acceptedResults.length,1);
});
test('active settings persist through the shared API and reject stale or non-admin writes',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER,updated_at TEXT,enabled INTEGER,checked_at TEXT,succeeded_at TEXT,health TEXT)');
  const d=draft(),saved={settings:d.settings,acceptedResults:[],pendingResults:[]};
  sql.prepare('INSERT INTO preview_league_results(id,draft_json,revision) VALUES (?,?,1)').run('six',JSON.stringify(saved));
  const DB={prepare(q){return {args:[],bind(...args){this.args=args;return this;},first(){return sql.prepare(q).get(...this.args);},all(){return {results:sql.prepare(q).all(...this.args)};},run(){return {meta:sql.prepare(q).run(...this.args)};}};}};
  const call=(role,body)=>previewLeagueResultsApi(new Request('https://site.test/api/league-results',{method:body?'POST':'GET',headers:{origin:'https://site.test'},...(body?{body:JSON.stringify(body)}:{})}),{DB,SUITE_ACTOR:{role,discord_id:'staff'}});
  const update={id:'six',revision:1,operation:'competition-settings',rules:{...rules,pointsSystem:'standard'}};
  assert.equal((await call('member',update)).status,403);
  assert.equal((await call('admin',update)).status,200);
  assert.equal((await call('admin',update)).status,409);
  const data=await (await call('admin')).json();assert.deepEqual(data.leagues[0].draft.settings.competitionRules,update.rules);
  assert.deepEqual(JSON.parse(sql.prepare('SELECT draft_json FROM preview_league_results').get().draft_json),{...saved,settings:{...saved.settings,competitionRules:update.rules}});
  const from=d.settings.startDate,to=new Date(Date.parse(from)+6*86400000).toISOString().slice(0,10);
  const transfer={type:'transfer',name:'Midseason transfers',from,to,roster:{managerRelease:'allow',selfRelease:'block'}};
  const windows={id:'six',revision:2,operation:'roster-windows',windows:[transfer]};
  assert.equal((await call('admin',windows)).status,200);
  const updated=JSON.parse(sql.prepare('SELECT draft_json FROM preview_league_results').get().draft_json);
  assert.deepEqual(updated.settings.windows.filter(w=>w.type==='transfer'),[transfer]);
  assert.deepEqual(buildLeagueSchedule(updated.settings).fixtures,d.fixtures);
  assert.deepEqual(updated.acceptedResults,saved.acceptedResults);
  const team={rosterPolicies:[{registrationOpen:false,rule:{signing:'window',managerRelease:'closed',selfRelease:'always'},zone:d.settings.timeZone,windows:[transfer]}]};
  assert.equal(rosterMoveError(team,'signing',new Date(to+'T20:00:00Z')),'');
  assert.equal(rosterMoveError(team,'managerRelease',new Date(to+'T20:00:00Z')),'');
  assert.match(rosterMoveError(team,'selfRelease',new Date(to+'T20:00:00Z')),/closed/);
  assert.throws(()=>buildLeagueSchedule({...d.settings,windows:[{...transfer,roster:{managerRelease:'invalid'}}]}),/valid signing and release/);
  team.rosterPolicies[0].windows.push({...transfer,roster:{managerRelease:'block'}});
  assert.match(rosterMoveError(team,'managerRelease',new Date(to+'T20:00:00Z')),/closed/);
  assert.equal(rosterMoveError(team,'selfRelease',new Date(Date.parse(to)+86400000*3)),'');
  assert.match(rosterMoveError(team,'signing',new Date(Date.parse(to)+86400000*3)),/closed/);

 }finally{sql.close();}
});

test('delayed results lock from first posting and staff corrections preserve the deadline',()=>{
 const d=draft(),f=d.fixtures[0],posted=f.startsAt+48*3600000;
 const values={homeScore:0,awayScore:0,reason:'Confirmed delayed report'};
 const first=correctFixture(d,f.id,values,{now:new Date(posted).toISOString()});
 const saved=restoreAcceptedResults(d,first.acceptedResults).acceptedResults[0];
 assert.equal(saved.postedAt,posted);
 assert.equal(statsLocked(d.settings,saved,posted+3599999),false);
 assert.equal(statsLocked(d.settings,saved,posted+3600000),true);
 const appearances=[{playerId:'one',teamId:f.home.id,name:'One',position:'MID',goals:0,assists:0,rating:8}];
 const now=new Date(posted+3600000).toISOString();
 assert.throws(()=>correctFixture(first,f.id,{...values,appearances},{now}),/locked/);
 const staff=correctFixture(first,f.id,{...values,appearances},{now,staffOverride:true}).acceptedResults[0];
 assert.equal(staff.postedAt,posted);assert.equal(staff.appearances.length,1);
});
