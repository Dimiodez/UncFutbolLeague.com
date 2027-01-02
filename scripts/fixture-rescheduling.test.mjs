import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {fixtureScheduleAction} from '../functions/_lib/fixture-rescheduling.js';
import {workerSeason} from '../functions/_lib/worker-season.js';
import {syncPickemMatchesFromAsset} from '../functions/_lib/pickems.js';
import {seasonPlanningApi} from '../functions/_lib/season-planning.js';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';

function sample(format,tracked){
 const sql=new DatabaseSync(':memory:');
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},first(){return sql.prepare(q).get(...this.args);},all(){return {results:sql.prepare(q).all(...this.args)};},run(){return {meta:sql.prepare(q).run(...this.args)};}};},batch(statements){return statements.map(s=>s.run());}};
 sql.exec("CREATE TABLE suite_competition_series(series,active_league);CREATE TABLE suite_planning_leagues(id,season_id,payload,revision,updated_by,updated_at);CREATE TABLE preview_league_results(id,draft_json,revision,updated_at)");
 for(const m of ['0001_auth','0002_pickems','0007_pickem_competitions'])sql.exec(readFileSync('migrations/'+m+'.sql','utf8'));
 const settings={league:'Spring',season:'Season 3',format,weekday:4,time:'21:00',startDate:'2027-03-11',timeZone:'America/New_York',spacingMinutes:30,teams:['North','South','East','West'].map((name,i)=>({name,id:'team-'+i,eaClubId:String(100+i)}))};
 const draft=buildLeagueSchedule(settings);
 sql.prepare('INSERT INTO suite_competition_series VALUES(?,?)').run(format,'spring');
 sql.prepare("INSERT INTO suite_planning_leagues VALUES('spring','season-3',?,1,NULL,NULL)").run(JSON.stringify({settings,scheduleGenerated:true}));
 if(tracked)sql.prepare("INSERT INTO preview_league_results VALUES('spring',?,1,NULL)").run(JSON.stringify({settings,pendingResults:[],acceptedResults:[]}));
 const env={DB:db,LEAGUE_SUITE_DB:db},key='s3-'+format;
 const call=(action,body={},now=Date.UTC(2027,2,1))=>fixtureScheduleAction(db,{id:'spring',source:tracked?'collector':'plan',revision:1,...body,action},{discord_id:'admin'},now);
 return {sql,env,draft,call,season:()=>workerSeason(env,key),sync:()=>syncPickemMatchesFromAsset(new Request('https://ufl.test'),env,key)};
}
for(const [format,tracked] of [['6v6',false],['10v10',true]]){
 test(format+' single edit preserves ballot identities and updates the public schedule and saved ballot deadline',async()=>{
  const {sql,draft,call,season,sync}=sample(format,tracked);
  try{
   const original=await season(),ids=original.weeks[0].matches.map(m=>m[0]);
   await sync();sql.exec("INSERT INTO users(discord_id,username,display_name) VALUES('fan','fan','Fan')");
   sql.prepare("INSERT INTO picks(discord_id,match_id,choice) VALUES('fan',?,'home')").run(ids[2]);
   const input={scope:'fixture',fixtureId:draft.fixtures[2].id,date:'2027-03-09',time:'21:30'};
   const preview=await (await call('schedule-preview',input)).json();
   assert.equal(preview.changes.length,1);assert.equal(preview.deadlines[0].after,Date.UTC(2027,2,10,2,30)/1000);
   assert.deepEqual(await season(),original);
   assert.equal((await call('schedule-publish',{...input,time:'22:00',confirmation:preview.confirmation})).status,409);
   const publish={...input,confirmation:preview.confirmation};assert.equal((await call('schedule-publish',publish)).status,200);
   assert.equal((await call('schedule-publish',publish)).status,409);
   const updated=await season();assert.deepEqual(updated.weeks[0].matches.map(m=>m[0]),ids);
   assert.equal(updated.weeks[0].matches[2][5],preview.deadlines[0].after);
   assert.deepEqual(updated.weeks[0].matches[0],original.weeks[0].matches[0]);assert.deepEqual(updated.weeks.slice(1),original.weeks.slice(1));
   await sync();assert.equal(sql.prepare('SELECT choice,scheduled_at FROM picks JOIN pickem_matches ON match_id=id').get().scheduled_at,preview.deadlines[0].after);assert.equal(sql.prepare('SELECT choice FROM picks').get().choice,'home');
   const later={...input,revision:2,date:'2027-03-13'};
   const locked=await (await call('schedule-preview',later,Date.UTC(2027,2,10,3))).json();assert(locked.deadlines[0].closed);
   await call('schedule-publish',{...later,confirmation:locked.confirmation},Date.UTC(2027,2,10,3));
   const frozen=await season();assert.equal(frozen.weeks[0].pickemLocksAt,preview.deadlines[0].after);assert(frozen.weeks[0].scheduledAt>frozen.weeks[0].pickemLocksAt);
   await sync();assert.equal(sql.prepare('SELECT scheduled_at FROM pickem_matches WHERE id=?').get(ids[0]).scheduled_at,preview.deadlines[0].after);
  }finally{sql.close();}
 });
}

test('league shift preserves local kickoff across DST and skips reviewed, accepted and past fixtures',async()=>{
 const {sql,draft,call,season}=sample('6v6',true);
 try{
  const [a,b,c,d]=draft.fixtures,accepted={fixtureId:c.id,homeScore:1,awayScore:0},pending={fixtureId:d.id};
  sql.prepare("UPDATE preview_league_results SET draft_json=?").run(JSON.stringify({settings:draft.settings,acceptedResults:[accepted],pendingResults:[pending]}));
  const read=await (await call('schedule-read')).json();assert(!read.fixtures.some(f=>[c.id,d.id].includes(f.id)));
  const conflict={scope:'fixture',fixtureId:c.id,date:'2027-03-11',time:'21:00'};
  assert.equal((await call('schedule-preview',conflict)).status,400);
  assert.equal((await call('schedule-preview',{...conflict,fixtureId:a.id,time:'21:30'})).status,400);
  const body={scope:'league',days:7},preview=await (await call('schedule-preview',body)).json();
  assert.equal(preview.changes.length,draft.fixtures.length-2);assert.equal(preview.changes[0].after-a.startsAt,(7*24-1)*3600000);assert(preview.deadlines[0].closed);
  const late=a.startsAt+60000;
  const afterKickoff=await (await call('schedule-preview',body,late)).json();assert.equal(afterKickoff.changes.length,draft.fixtures.length-4);assert(!afterKickoff.changes.some(f=>[a.id,b.id].includes(f.id)));
  assert.equal((await call('schedule-publish',{...body,confirmation:preview.confirmation},late)).status,409);
  assert.equal((await call('schedule-publish',{...body,confirmation:preview.confirmation})).status,200);
  const saved=JSON.parse(sql.prepare('SELECT draft_json FROM preview_league_results').get().draft_json);
  assert.deepEqual(saved.acceptedResults,[accepted]);assert.deepEqual(saved.pendingResults,[pending]);
  assert.equal((await season()).weeks[0].matches[2][5],c.startsAt/1000);
  const req=new Request('https://ufl.test/api/league-suite/season-planning',{method:'POST',body:'{}'});
  for(const role of ['player','manager'])assert.equal((await seasonPlanningApi(req,{SUITE_ACTOR:{role}})).status,403);
 }finally{sql.close();}
});
