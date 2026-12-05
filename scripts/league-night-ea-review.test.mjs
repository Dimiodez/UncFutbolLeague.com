import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {acceptLeagueNightCandidate,leagueNightCandidates,readLeagueNightGames} from '../league-suite-runtime/functions/_lib/league-night-ea-review.js';
import {buildLeagueSchedule,fixtureCandidates} from '../league-suite-runtime/league-engine.js';
import {eaTrialSettings} from '../league-suite-runtime/league-ea-trial.js';
import {previewLeagueResultsApi} from '../league-suite-runtime/functions/_lib/preview-league-results.js';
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

function testDatabase(t){
  const sqlite=new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  sqlite.exec(`CREATE TABLE preview_ea_match_archive(league_id TEXT,match_id TEXT,game_json TEXT,PRIMARY KEY(league_id,match_id));
    CREATE TABLE preview_ea_match_observations(league_id TEXT,match_id TEXT,payload_hash TEXT,game_json TEXT,observed_at TEXT,PRIMARY KEY(league_id,match_id,payload_hash));`);
  const DB={prepare(sql){let params=[];return{bind(...args){params=args;return this;},async all(){return {results:sqlite.prepare(sql).all(...params)};},
    async first(){return sqlite.prepare(sql).get(...params);},async run(){return {meta:sqlite.prepare(sql).run(...params)};}};},
    async batch(rows){return Promise.all(rows.map(r=>r.run()));}};
  return {sqlite,DB};
}

test('manual night and history checks use both registered clubs and keep saved records when feeds are unavailable',async t=>{
  const {sqlite,DB}=testDatabase(t);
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
  const wide=await readLeagueNightGames({DB},'test',draft,fixture,{refresh:true,includeOtherDates:true,readFeed:async(_env,id)=>({
    available:id==='33',matches:id==='33'?[games[3],games[4],games[5],games[6]]:[]
  })});
  assert.equal(wide.feedsChecked,1);
  assert.deepEqual(wide.candidates.map(c=>[c.matchId,c.outsideLeagueNight,c.usedBy]),[
    ['1',false,null],['2',false,null],['4',false,'f2'],['3',false,null],['5',true,null],['6',true,null]
  ]);
  const stored=sqlite.prepare('SELECT match_id FROM preview_ea_match_archive ORDER BY match_id').all();
  assert.deepEqual(stored.map(row=>row.match_id),['1','2','3','4','5','6']);
  const narrow=await readLeagueNightGames({DB},'test',draft,fixture);
  assert.deepEqual(narrow.candidates.map(c=>c.matchId),['1','2','4','3']);
  const wideOffline=await readLeagueNightGames({DB},'test',draft,fixture,{
    refresh:true,includeOtherDates:true,readFeed:async()=>({available:false,matches:[]})
  });
  assert.deepEqual(wideOffline.candidates,wide.candidates);
});

test('staff can select a specific off-night EA record without changing fixture dates, and used records stay blocked',async t=>{
  const {sqlite,DB}=testDatabase(t);
  sqlite.exec(`CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER,updated_at TEXT);
    CREATE TABLE preview_result_audit(league_id TEXT,fixture_id TEXT,actor TEXT,reason TEXT,before_json TEXT,after_json TEXT);`);
  const settings=eaTrialSettings(),{fixtures}=buildLeagueSchedule(settings),fixture=fixtures[0];
  const id='test';
  const savedDraft={settings,acceptedResults:[{fixtureId:fixtures[1].id,matchId:'81'}]};
  sqlite.prepare('INSERT INTO preview_league_results(id,draft_json,revision) VALUES(?,?,?)').run(id,JSON.stringify(savedDraft),6);
  const timestamp=(fixture.startsAt+3*86400000)/1000;
  const home=fixture.home.eaClubId,away=fixture.away.eaClubId;
  const raw={matchId:'80',timestamp,clubs:{[away]:{goals:'1'},[home]:{goals:'2'}},
    players:{[home]:{p1:{playername:'Home Forward',position:'ST',goals:'2',rating:'8.2'}}}};
  const revision={...raw,clubs:{...raw.clubs,[away]:{goals:'0'}}};
  const unrelated={...raw,matchId:'82',clubs:{[home]:{goals:'0'},999:{goals:'0'}}};
  const tried=[];
  t.mock.method(globalThis,'fetch',async url=>{
    const club=new URL(url).searchParams.get('clubIds');
    tried.push(club);
    return Response.json(club===home?[raw,{...raw,matchId:'81'}]:[revision,unrelated]);
  });
  const url='https://test.example/api/league-suite/league-results';
  const env={DB,SUITE_ACTOR:{role:'admin',discord_id:'test-admin'}};
  const request=(operation,fields={})=>new Request(url,{method:'POST',headers:{origin:new URL(url).origin},
    body:JSON.stringify({operation,id,fixtureId:fixture.id,revision:6,...fields})});
  assert.equal((await previewLeagueResultsApi(request('check-match-history'),{DB})).status,403);
  const search=await previewLeagueResultsApi(request('check-match-history'),env);
  assert.equal(search.status,200);
  const {candidates}=await search.json();
  assert.deepEqual(tried.sort(),[home,away].sort());
  assert.deepEqual(candidates.map(c=>c.matchId),['80','80','81']);
  assert.ok(candidates.every(c=>c.outsideLeagueNight));
  const chosen=candidates.find(c=>c.matchId==='80'&&c.awayScore===0),used=candidates.find(c=>c.matchId==='81');
  const values={homeScore:2,awayScore:0,reason:'Verified rearranged league fixture'};
  for(const [matchId,reviewKey] of [['80',undefined],['80',chosen.reviewKey.slice(0,-1)],['81',used.reviewKey]]){
    const denied=await previewLeagueResultsApi(request('accept-night',{matchId,reviewKey,values}),env);
    assert.equal(denied.status,400);
  }
  const get=new Request(url+'?league=test&match-night='+fixture.id);
  assert.deepEqual(await (await previewLeagueResultsApi(get,env)).json(),{candidates:[]});
  const accepted=await previewLeagueResultsApi(request('accept-night',{matchId:'80',reviewKey:chosen.reviewKey,values}),env);
  assert.deepEqual(await accepted.json(),{saved:true,revision:7});
  const row=sqlite.prepare('SELECT draft_json FROM preview_league_results WHERE id=?').get(id);
  const final=JSON.parse(row.draft_json);
  assert.deepEqual(final.settings,savedDraft.settings);
  assert.deepEqual([final.acceptedResults.at(-1).timestamp,final.acceptedResults.at(-1).eaOriginal.appearances[0].name],[timestamp*1000,'Home Forward']);
  assert.equal(sqlite.prepare('SELECT COUNT(*) AS count FROM preview_result_audit').get().count,1);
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
