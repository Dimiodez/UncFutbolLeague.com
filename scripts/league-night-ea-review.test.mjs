import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {acceptLeagueNightCandidate,leagueNightCandidates,readLeagueNightGames} from '../league-suite-runtime/functions/_lib/league-night-ea-review.js';
import {fixtureCandidates} from '../league-suite-runtime/league-engine.js';
import {collectionClubBatch,collectionPlan,LEGACY_EA_RECHECK_REASON} from '../league-suite-runtime/league-collection-policy.js';

const fixture={id:'f1',date:'2026-12-03',startsAt:Date.parse('2026-12-04T04:00:00Z'),home:{id:'home',name:'Home',eaClubId:'20'},away:{id:'away',name:'Away',eaClubId:'33'}};
const draft={fixtures:[fixture,{...fixture,id:'f2',startsAt:Date.parse('2026-12-04T04:30:00Z')}],settings:{timeZone:'America/New_York',collectionEnabled:true,scoringMode:'standard'},acceptedResults:[{fixtureId:'f2',matchId:'4'}],pendingResults:[{fixtureId:'f1'}]};
const game=(matchId,time,other='33')=>({matchId,timestamp:Date.parse(time)/1000,clubs:{'20':{goals:'1'},[other]:{goals:'2'}},players:{}});
const games=[game('1','2026-12-04T03:18:00Z'),game('2','2026-12-04T04:10:00Z'),game('3','2026-12-04T06:00:00Z'),game('4','2026-12-04T04:43:00Z'),
  game('5','2026-12-03T04:10:00Z'),game('6','2026-12-04T07:45:00Z'),game('7','2026-12-04T04:10:00Z','42')];

test('review shows both clubs across the league night including past midnight, without widening automatic matching',()=>{
  const candidates=leagueNightCandidates(draft,fixture,[...games,games[1]]);
  assert.deepEqual(candidates.map(c=>c.matchId),['1','2','4','3']);
  assert.equal(candidates[0].outsideKickoff,true);
  assert.equal(candidates[1].outsideKickoff,false);
  assert.equal(candidates[2].usedBy,'f2');
  assert.equal(candidates[3].outsideKickoff,true);
  assert.deepEqual(fixtureCandidates(fixture,games,{timeZone:draft.settings.timeZone,acceptedMatchIds:['4']}).candidates.map(g=>g.matchId),['2']);
  const values={homeScore:2,awayScore:2,reason:'Regulation scoreboard checked'};
  assert.throws(()=>acceptLeagueNightCandidate(draft,fixture,candidates,'4',values),/already assigned/);
  const next=acceptLeagueNightCandidate(draft,fixture,candidates,'1',values);
  assert.equal(next.acceptedResults[1].matchId,'1');
  assert.deepEqual([next.acceptedResults[1].eaOriginal.homeScore,next.acceptedResults[1].eaOriginal.awayScore],[1,2]);
  assert.equal(next.pendingResults.length,0);
});

test('manual check reads both registered club IDs and preserves matching records when a later feed is unavailable',async()=>{
  const sqlite=new DatabaseSync(':memory:');
  sqlite.exec(`CREATE TABLE preview_ea_match_archive(league_id TEXT,match_id TEXT,game_json TEXT,PRIMARY KEY(league_id,match_id));
    CREATE TABLE preview_ea_match_observations(league_id TEXT,match_id TEXT,payload_hash TEXT,game_json TEXT,observed_at TEXT,PRIMARY KEY(league_id,match_id,payload_hash));`);
  const DB={prepare(sql){let params=[];return{bind(...args){params=args;return this;},async all(){return {results:sqlite.prepare(sql).all(...params)};},async run(){return sqlite.prepare(sql).run(...params);}};},async batch(rows){return Promise.all(rows.map(r=>r.run()));}};
  const tried=[];
  const result=await readLeagueNightGames({DB},'test',draft,fixture,{refresh:true,readFeed:async(_env,id,type,eaType)=>{
    tried.push([id,type,eaType]);
    return {available:true,matches:id==='20'?[games[0],games[4],games[6]]:[games[1],games[2]]};
  }});
  assert.deepEqual(tried,[['20','friendly','friendlyMatch'],['33','friendly','friendlyMatch']]);
  assert.equal(result.feedsChecked,2);
  assert.deepEqual(result.candidates.map(c=>c.matchId),['1','2','3']);
  const later=await readLeagueNightGames({DB},'test',draft,fixture,{refresh:true,readFeed:async()=>({available:false,matches:[]})});
  assert.equal(later.feedsChecked,0);
  assert.deepEqual(later.candidates,result.candidates);
});

test('different EA responses for one match ID can be selected separately, but repeated payloads appear once',()=>{
  const corrupt=game('9','2026-12-04T04:17:00Z');
  corrupt.clubs['20'].goals='0';corrupt.clubs['33'].goals='3';
  const corrected=structuredClone(corrupt);corrected.clubs['33'].goals='0';
  const candidates=leagueNightCandidates(draft,fixture,[corrupt],{preferredHashes:new Map([['9','first']]),observations:[
    {game:structuredClone(corrupt),hash:'repeated',observedAt:'2026-12-04T04:22:00Z'},
    {game:corrected,hash:'second',observedAt:'2026-12-04T04:25:00Z'},
  ]});
  assert.deepEqual(candidates.map(c=>[c.matchId,c.reviewKey,c.homeScore,c.awayScore]),[['9','9:first',0,3],['9','9:second',0,0]]);
  const values={homeScore:0,awayScore:0,reason:'Verified regulation score'};
  const next=acceptLeagueNightCandidate(draft,fixture,candidates,'9',values,{reviewKey:'9:second'});
  assert.equal(next.acceptedResults.at(-1).eaOriginal.awayScore,0);
  assert.throws(()=>acceptLeagueNightCandidate(draft,fixture,candidates,'9',values,{reviewKey:'9:unknown'}),/unavailable/);
});

test('a suspicious EA result held by staff still receives a bounded recheck from both registered IDs',()=>{
  const night={...draft,pendingResults:[{fixtureId:'f1',staffReviewRequired:true,reason:LEGACY_EA_RECHECK_REASON}]};
  const now=fixture.startsAt+6*3600000;
  const plan=collectionPlan(night,{},now);
  assert.equal(plan.mode,'catchup');
  assert.deepEqual(collectionClubBatch(night,plan.fixtures,plan.mode,now),['20','33']);
  assert.equal(collectionPlan(night,{lastCatchupCheck:new Date(now-60000).toISOString()},now).mode,'idle');
  assert.equal(collectionPlan(night,{},now+7*86400000).mode,'idle');
  const manuallyHeld={...draft,pendingResults:[{fixtureId:'f1',staffReviewRequired:true,reason:'Staff is investigating an unrelated dispute.'}]};
  assert.equal(collectionPlan(manuallyHeld,{},now).mode,'idle');
});
