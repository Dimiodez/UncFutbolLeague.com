import {ensureHostedTransport} from '../league-suite-runtime/functions/_lib/ea-transport-watchdog.js';
import {collectionPlan} from '../league-suite-runtime/league-collection-policy.js';
import {requestHostedFriendly} from '../league-suite-runtime/functions/_lib/ea-bot-feed.js';
import test from 'node:test';import assert from 'node:assert/strict';import {DatabaseSync} from 'node:sqlite';import fs from 'node:fs';
import {hostedFetchPlan,hostedFeedApi,readCollectedMatchType} from '../league-suite-runtime/functions/_lib/ea-hosted-feed.js';
import {collectionWindow} from '../league-suite-runtime/league-collection-window.js';
import {collectHosted,monitorHosted,hostedMonitorDeadline} from './collect-ea-hosted.mjs';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';import {eaTrialSettings} from '../league-suite-runtime/league-ea-trial.js';import {eaTenTrialSettings} from '../league-suite-runtime/league-ea-ten-trial.js';
import {collectLeagues} from '../league-suite-runtime/functions/_lib/league-collector.js';
const key='a'.repeat(64),failed=type=>({type,available:false,matches:[],attempts:['EA direct: HTTP 403','relay: HTTP 500']});
function setup(settings=eaTrialSettings()){
 const sqlite=new DatabaseSync(':memory:');sqlite.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER DEFAULT 1,enabled INTEGER DEFAULT 1,checked_at TEXT,succeeded_at TEXT,health TEXT,updated_at TEXT);CREATE TABLE preview_collection_runs(id TEXT PRIMARY KEY,league_id TEXT,checked_at TEXT,mode TEXT,status TEXT,diagnostics_json TEXT);CREATE TABLE preview_ea_match_archive(league_id TEXT,match_id TEXT,game_json TEXT,PRIMARY KEY(league_id,match_id));');for(const name of ['0001_ea_observations.sql','0002_ea_hosted_feed.sql','0003_ea_feed_requests.sql'])sqlite.exec(fs.readFileSync(new URL('../league-collectors/migrations/'+name,import.meta.url),'utf8'));
 const draft=buildLeagueSchedule(settings),f=draft.fixtures[0],now=f.startsAt+30*60000;sqlite.prepare('INSERT INTO preview_league_results(id,draft_json) VALUES(?,?)').run('test',JSON.stringify(draft));
 const db={prepare(sql){return {args:[],bind(...args){this.args=args;return this;},async first(){return sqlite.prepare(sql).get(...this.args)||null;},async all(){return {results:sqlite.prepare(sql).all(...this.args)};},async run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...this.args).changes)}};}};},async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 const game={matchId:'900001',timestamp:(f.startsAt+10*60000)/1000,clubs:{[f.home.eaClubId]:{goals:2},[f.away.eaClubId]:{goals:1}},players:{[f.home.eaClubId]:{one:{playername:'One',rating:8,goals:2,assists:0,passattempts:10,passesmade:9}},[f.away.eaClubId]:{two:{playername:'Two',rating:7,goals:1,assists:0}}}};
 return {sqlite,db,draft,f,now,game,env:{DB:db,EA_FEED_INGEST_KEY:key,LEAGUE_FORMAT:settings.format}};
}
const request=(path,body,credential=key)=>new Request('https://worker.test'+path,{method:body?'POST':'GET',headers:{authorization:'Bearer '+credential,...(body?{'content-type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});

test('idle heartbeats keep health current without rewriting unchanged drafts or filling the run log',async()=>{
 const s=setup(),now=s.f.startsAt-3*3600000,options={readFeed:async()=>{throw Error('Idle timer must not fetch');}};
 await collectLeagues(s.env,{...options,now});const baseline=s.sqlite.prepare('SELECT * FROM preview_league_results').get(),health=JSON.parse(baseline.health);
 for(let tick=1;tick<12;tick++)await collectLeagues(s.env,{...options,now:now+tick*5*60000});
 let row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert.equal(row.draft_json,baseline.draft_json);assert.equal(row.revision,baseline.revision);assert.equal(JSON.parse(row.health).runId,health.runId);assert.equal(s.sqlite.prepare('SELECT count(*) n FROM preview_collection_runs').get().n,1);
 await collectLeagues(s.env,{...options,now:now+3600000});row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert.equal(row.revision,baseline.revision);assert.equal(s.sqlite.prepare('SELECT count(*) n FROM preview_collection_runs').get().n,2);assert.notEqual(JSON.parse(row.health).runId,health.runId);s.sqlite.close();
});

test('idle archive recovery still accepts newly available evidence and preserves real pending sighting times',async()=>{
 const s=setup(),now=Math.max(...s.draft.fixtures.map(f=>f.startsAt))+8*86400000,options={now,readFeed:async()=>{throw Error('Out-of-window archive recovery must not fetch');}};
 await collectLeagues(s.env,options);let before=s.sqlite.prepare('SELECT * FROM preview_league_results').get();
 const review=structuredClone(s.game);review.clubs[s.f.home.eaClubId].goals=3;review.clubs[s.f.away.eaClubId].goals=0;for(const players of Object.values(review.players))for(const p of Object.values(players))p.goals=0;
 s.sqlite.prepare('INSERT INTO preview_ea_match_archive VALUES(?,?,?)').run('test',review.matchId,JSON.stringify(review));
 await collectLeagues(s.env,{...options,now:now+5*60000});let row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert(row.revision>before.revision);assert.equal(JSON.parse(row.draft_json).pendingResults.length,1);before=row;
 await collectLeagues(s.env,{...options,now:now+10*60000});row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert.equal(row.draft_json,before.draft_json);assert.equal(row.revision,before.revision,'Unchanged archived candidates are not a fresh EA sighting');
 s.sqlite.prepare('UPDATE preview_ea_match_archive SET game_json=?').run(JSON.stringify(s.game));
 await collectLeagues(s.env,{...options,now:now+15*60000});row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();const saved=JSON.parse(row.draft_json);assert.equal(saved.acceptedResults.length,1);assert.equal(saved.pendingResults.length,0);assert.equal(saved.acceptedResults[0].appearances[0].details.passesCompleted,9);assert(row.revision>before.revision);s.sqlite.close();
});

test('a suppressed idle log cannot hide a concurrent staff edit or its revision conflict',async()=>{
 const s=setup(),now=s.f.startsAt-3*3600000;await collectLeagues(s.env,{now});const before=s.sqlite.prepare('SELECT * FROM preview_league_results').get(),staff={...JSON.parse(before.draft_json),staffNote:'concurrent staff edit'};let raced=false;
 const DB={...s.db,prepare(sql){const statement=s.db.prepare(sql),run=statement.run;statement.run=async function(){if(!raced&&sql.startsWith('UPDATE preview_league_results SET checked_at=')){raced=true;s.sqlite.prepare('UPDATE preview_league_results SET revision=revision+1,draft_json=?').run(JSON.stringify(staff));}return run.call(this);};return statement;}};
 await collectLeagues({...s.env,DB},{now:now+5*60000});const row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert(raced);assert.equal(JSON.parse(row.draft_json).staffNote,'concurrent staff edit');assert.equal(row.revision,before.revision+1);assert.equal(s.sqlite.prepare("SELECT count(*) n FROM preview_collection_runs WHERE status='revision-conflict'").get().n,1);s.sqlite.close();
});

test('live failures stay fully logged and idle heartbeats never clear their failure evidence',async()=>{
 const s=setup(),readFeed=async(id,type)=>failed(type);for(let tick=0;tick<2;tick++)await collectLeagues(s.env,{now:s.now+tick*5*60000,readFeed});
 assert.equal(s.sqlite.prepare("SELECT count(*) n FROM preview_collection_runs WHERE status='feed-failure'").get().n,2);const before=JSON.parse(s.sqlite.prepare('SELECT health FROM preview_league_results').get().health);
 await collectLeagues(s.env,{now:Math.max(...s.draft.fixtures.map(f=>f.startsAt))+8*86400000,readFeed});const health=JSON.parse(s.sqlite.prepare('SELECT health FROM preview_league_results').get().health);assert.equal(health.upstreamStatus,'failed');assert.deepEqual(health.lastFeedFailure,before.lastFeedFailure);s.sqlite.close();
});

test('feed planning never transfers archived player evidence from D1 into the Worker',async()=>{
 const s=setup(),saved={...s.draft,acceptedResults:[{fixtureId:s.f.id,appearances:[{raw:'private-evidence-'.repeat(100000)}]}]};
 s.sqlite.prepare('UPDATE preview_league_results SET draft_json=?').run(JSON.stringify(saved));
 let transferred=0;const db={prepare(sql){const statement=s.db.prepare(sql);return {...statement,async all(){const rows=await statement.all();transferred+=JSON.stringify(rows).length;assert(!JSON.stringify(rows).includes('private-evidence-'));return rows;}};}};
 assert((await hostedFetchPlan(db,s.now)).clubs.length>0);assert(transferred<50000);s.sqlite.close();
});

for(const settings of [eaTrialSettings,eaTenTrialSettings])test(`${settings().format}: optimized planning preserves live and seven-day catch-up boundaries`,async()=>{
 const s=setup(settings()),draft={...s.draft,acceptedResults:[{fixtureId:s.f.id}],pendingResults:[{fixtureId:s.draft.fixtures[1].id,staffReviewRequired:true}]};
 s.sqlite.prepare('UPDATE preview_league_results SET draft_json=?').run(JSON.stringify(draft));
 const w=collectionWindow(draft,s.f);
 for(const now of [w.from-1,w.from,w.to,w.to+1,s.f.startsAt+7*86400000,s.f.startsAt+7*86400000+1]){
  const expected=new Set();for(const f of draft.fixtures){const window=collectionWindow(draft,f),live=now>=window.from&&now<=window.to,missed=f.id!==s.f.id&&f.id!==draft.pendingResults[0].fixtureId&&f.startsAt<=now&&now-f.startsAt<=7*86400000;if(live||missed)for(const t of [f.home,f.away])if(/^\d{1,20}$/.test(t.eaClubId||''))expected.add(t.eaClubId);}
  assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[...expected]);
 }s.sqlite.close();
});

test('cached schedules immediately observe accepted results, staff holds, relinks, disables and independent databases',async()=>{
 const s=setup(),now=s.f.startsAt+4*3600000,base={...s.draft,acceptedResults:s.draft.fixtures.slice(1).map(f=>({fixtureId:f.id})),pendingResults:[]};
 const save=d=>s.sqlite.prepare('UPDATE preview_league_results SET draft_json=?').run(JSON.stringify(d));save(base);
 assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[s.f.home.eaClubId,s.f.away.eaClubId]);
 save({...base,pendingResults:[{fixtureId:s.f.id,staffReviewRequired:true}]});assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[]);
 save({...base,pendingResults:[{fixtureId:s.f.id,staffReviewRequired:1}]});assert.equal((await hostedFetchPlan(s.db,now)).clubs.length,2);
 save({...base,acceptedResults:[...base.acceptedResults,{fixtureId:s.f.id}]});assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[]);
 const relinked={...base,settings:{...base.settings,teams:base.settings.teams.map(t=>t.id===s.f.home.id?{...t,eaClubId:'999888777'}:t)}};save(relinked);assert((await hostedFetchPlan(s.db,now)).clubs.includes('999888777'));
 const other=setup();assert(!(await hostedFetchPlan(other.db,other.now)).clubs.includes('999888777'));other.sqlite.close();
 s.sqlite.prepare('UPDATE preview_league_results SET enabled=0').run();assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[]);
 s.sqlite.prepare('UPDATE preview_league_results SET enabled=1').run();save(base);assert((await hostedFetchPlan(s.db,now)).clubs.includes(s.f.home.eaClubId));s.sqlite.close();
});

test('machine feed is authenticated, scoped, fresh, and never writes scores directly',async()=>{
 const s=setup(),body={clubId:s.f.home.eaClubId,type:'friendly',fetchedAt:new Date(s.now).toISOString(),matches:[s.game]};
 assert.equal((await hostedFeedApi(request('/ea-fetch-plan',null,'wrong'),s.env,{now:s.now})).status,401);assert.equal((await hostedFeedApi(request('/ea-fetch-plan'),{...s.env,EA_FEED_INGEST_KEY:undefined},{now:s.now})).status,401);
 const plan=await(await hostedFeedApi(request('/ea-fetch-plan'),s.env,{now:s.now})).json();assert(plan.clubs.includes(s.f.home.eaClubId));assert(!JSON.stringify(plan).includes('players'));
 assert.equal((await hostedFeedApi(request('/ea-feed',{...body,clubId:'99999999'}),s.env,{now:s.now})).status,409);
 assert.equal((await hostedFeedApi(request('/ea-feed',{...body,fetchedAt:new Date(s.now-4*60000).toISOString()}),s.env,{now:s.now})).status,400);
 assert.equal((await hostedFeedApi(request('/ea-feed',{...body,matches:[{...s.game,clubs:{999:{goals:1},888:{goals:0}}}]}),s.env,{now:s.now})).status,400);
 const before=s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json;assert.equal((await hostedFeedApi(request('/ea-feed',body),s.env,{now:s.now})).status,200);assert.equal(s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json,before);assert.deepEqual(JSON.parse(s.sqlite.prepare('SELECT body_json FROM preview_ea_feed_cache').get().body_json),[s.game]);s.sqlite.close();
});

test('failed Cloudflare fetch uses only fresh real EA cache and does not turn stale/missing feeds into empty success',async()=>{
 const s=setup(),readDirect=async(id,type)=>failed(type);let feed=await readCollectedMatchType(s.env,s.f.home.eaClubId,'friendly','friendlyMatch',{now:s.now,readDirect});assert.equal(feed.available,false);
 s.sqlite.prepare("INSERT INTO preview_ea_feed_cache VALUES(?,'friendly',?,?)").run(s.f.home.eaClubId,JSON.stringify([s.game]),new Date(s.now).toISOString());feed=await readCollectedMatchType(s.env,s.f.home.eaClubId,'friendly','friendlyMatch',{now:s.now,readDirect});assert.equal(feed.available,true);assert.match(feed.source,/hosted/);assert.deepEqual(feed.matches,[s.game]);assert.deepEqual(feed.attempts,[]);
 assert.equal((await readCollectedMatchType(s.env,s.f.home.eaClubId,'friendly','friendlyMatch',{now:s.now+16*60000,readDirect})).available,false);assert.equal((await readCollectedMatchType(s.env,s.f.home.eaClubId,'league','leagueMatch',{now:s.now,readDirect})).available,false);s.sqlite.close();
});

for(const settings of [eaTrialSettings,eaTenTrialSettings])test(`${settings().format}: cron consumes hosted EA data after direct/relay failures, preserving results on repeat`,async()=>{
 const s=setup(settings());for(const team of s.draft.settings.teams)s.sqlite.prepare("INSERT INTO preview_ea_feed_cache VALUES(?,'friendly',?,?)").run(team.eaClubId,JSON.stringify([s.game]),new Date(s.now).toISOString());
 const options={now:s.now,readFeed:(id,type,ea)=>readCollectedMatchType(s.env,id,type,ea,{now:s.now,readDirect:async(id,type)=>failed(type)})};await collectLeagues(s.env,options);let row=s.sqlite.prepare('SELECT * FROM preview_league_results').get(),saved=JSON.parse(row.draft_json);assert.equal(saved.acceptedResults.length,1);assert.equal(saved.acceptedResults[0].appearances[0].details.passesCompleted,9);assert.equal(JSON.parse(row.health).upstreamStatus,'healthy');assert.equal(JSON.parse(row.health).lastEAsuccess,new Date(s.now).toISOString());
 const before=JSON.stringify(saved.acceptedResults);await collectLeagues(s.env,options);row=s.sqlite.prepare('SELECT * FROM preview_league_results').get();assert.equal(JSON.stringify(JSON.parse(row.draft_json).acceptedResults),before);s.sqlite.close();
});

test('hosted runner submits only successful EA-direct friendly responses and reports failures',async()=>{
 const key='b'.repeat(64),requests=[],fetcher=async(url,opts)=>{requests.push({url,opts});return Response.json(url.endsWith('/ea-fetch-plan')?{clubs:['123']}:{stored:true,clubId:'123',matches:0});};
 const result=await collectHosted({key,fetcher,readFeed:async()=>({available:true,source:'EA direct',matches:[]})});assert.equal(result.stored,1);assert.equal(requests.length,2);assert.equal(JSON.parse(requests[1].opts.body).type,'friendly');requests.length=0;
 await assert.rejects(()=>collectHosted({key,fetcher,sleep:async()=>{},readFeed:async()=>failed('friendly')}),/failed/);assert.equal(requests.length,1);await assert.rejects(()=>collectHosted({key:'',fetcher}),/credential/);
});

test('one hosted runner keeps polling after a transient failure without waiting for another scheduled job',async()=>{
 let at=0,calls=0;const summary=await monitorHosted({deadline:2000,interval:1000,now:()=>at,sleep:async ms=>{at+=ms;},collect:async()=>{calls++;if(calls===2)throw Error('Temporary EA failure');}});assert.equal(calls,3);assert.deepEqual(summary,{polls:3,failedPolls:1});assert.equal(at,2000);
});
test('hosted monitor reports an unresolved final feed failure',async()=>{
 let at=0;await assert.rejects(()=>monitorHosted({deadline:1000,interval:1000,now:()=>at,sleep:async ms=>{at+=ms;},collect:async()=>{throw Error('EA unavailable');}}),/EA unavailable/);
});

 test('fresh hosted routing never calls blocked Cloudflare EA; stale data still fails honestly',async()=>{
 const s=setup();let directCalls=0;
 s.sqlite.prepare("INSERT INTO preview_ea_feed_cache VALUES(?,'friendly',?,?)").run(s.f.home.eaClubId,JSON.stringify([s.game]),new Date(s.now).toISOString());
 const readDirect=async(id,type)=>{directCalls++;return failed(type);};
 const feed=await readCollectedMatchType(s.env,s.f.home.eaClubId,'friendly','friendlyMatch',{now:s.now,readDirect});assert.equal(feed.available,true);assert.equal(directCalls,0);assert.deepEqual(feed.matches,[s.game]);
 const stale=await readCollectedMatchType(s.env,s.f.home.eaClubId,'friendly','friendlyMatch',{now:s.now+16*60000,readDirect});assert.equal(stale.available,false);assert.equal(directCalls,1);s.sqlite.close();
 });
 test('hosted matchnight schedule has independent staggered retries, not one nightly trigger',()=>{
 const workflow=fs.readFileSync(new URL('../.github/workflows/ea-hosted-feed.yml',import.meta.url),'utf8');assert.match(workflow,/7,17,27,37,47,57 0-7 \* \* 3,5/);assert.match(workflow,/github.event_name == 'workflow_dispatch' && inputs.monitor/);
 });

test('scheduled hosted monitor stays below the job timeout and covers the matchnight',()=>{
 const early=Date.parse('2026-11-06T00:00:00Z'),live=Date.parse('2026-11-06T03:00:00Z');
 assert.equal(hostedMonitorDeadline(early),Date.parse('2026-11-06T05:30:00Z'));
 assert.equal(hostedMonitorDeadline(live),Date.parse('2026-11-06T06:55:00Z'));
 const workflow=fs.readFileSync(new URL('../.github/workflows/ea-hosted-feed.yml',import.meta.url),'utf8');assert.match(workflow,/EA_FEED_MONITOR:.*github.event_name == 'schedule'/);
});

test('independent timer dispatches stale hosted transport once per cooldown without changing league records',async()=>{
 const s=setup(),before=s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json,requests=[];
 const env={...s.env,EA_FEED_DISPATCH_TOKEN:'test-only-credential'.repeat(3)},fetcher=async(url,options)=>{requests.push({url,options});return new Response(null,{status:204});};
 const results=await Promise.all([ensureHostedTransport(env,{now:s.now,fetcher}),ensureHostedTransport(env,{now:s.now,fetcher})]);
 assert.equal(requests.length,1);assert(results.some(r=>r.status==='dispatched'));assert(results.some(r=>r.status==='cooldown'));
 assert.equal(requests[0].url,'https://api.github.com/repos/Dimiodez/UncFutbolLeague.com/actions/workflows/ea-hosted-feed.yml/dispatches');
 assert.equal(requests[0].options.redirect,'manual');assert.deepEqual(JSON.parse(requests[0].options.body),{ref:'master',inputs:{monitor:true}});
 assert.equal(s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json,before);
 await ensureHostedTransport(env,{now:s.now+10*60000,fetcher});assert.equal(requests.length,2);s.sqlite.close();
});
test('fresh feed and non-coordinator worker do not dispatch or require additional access',async()=>{
 const s=setup();for(const t of s.draft.settings.teams)s.sqlite.prepare("INSERT INTO preview_ea_feed_cache VALUES(?,'friendly','[]',?)").run(t.eaClubId,new Date(s.now).toISOString());
 const fetcher=async()=>{throw Error('Unexpected GitHub request');};
 assert.equal((await ensureHostedTransport(s.env,{now:s.now,fetcher})).status,'fresh');
 assert.equal((await ensureHostedTransport({...s.env,LEAGUE_FORMAT:'10v10'},{now:s.now,fetcher})).status,'not-coordinator');
 assert.equal(s.sqlite.prepare('SELECT count(*) n FROM preview_collection_runs').get().n,0);s.sqlite.close();
});
test('watchdog records unavailable credential and dispatch rejection honestly without exposing credentials',async()=>{
 const s=setup();let calls=0;
 assert.equal((await ensureHostedTransport(s.env,{now:s.now,fetcher:async()=>{calls++;}})).status,'not-configured');assert.equal(calls,0);
 const credential='secret-test-value'.repeat(3);
 const result=await ensureHostedTransport({...s.env,EA_FEED_DISPATCH_TOKEN:credential},{now:s.now+10*60000,fetcher:async()=>new Response(null,{status:401})});
 assert.equal(result.status,'dispatch-failed');assert.equal(result.error,'GitHub dispatch HTTP 401');
 assert(!JSON.stringify(s.sqlite.prepare('SELECT * FROM preview_collection_runs').all()).includes(credential));s.sqlite.close();
});
test('staff-held score review does not repeatedly fetch blocked feeds after the match window',async()=>{
 const s=setup(),held=s.draft.fixtures[0].id;
 const draft={...s.draft,acceptedResults:s.draft.fixtures.slice(1).map(f=>({fixtureId:f.id})),pendingResults:[{fixtureId:held,staffReviewRequired:true}]};
 s.sqlite.prepare('UPDATE preview_league_results SET draft_json=?').run(JSON.stringify(draft));
 const now=Math.max(...draft.fixtures.map(f=>f.startsAt))+4*3600000;
 assert.equal(collectionPlan(draft,{},now).mode,'idle');assert.equal(collectionPlan(draft,{},now).missingCount,0);
 assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[]);
 assert.equal((await ensureHostedTransport(s.env,{now,fetcher:async()=>{throw Error('Review must not dispatch');}})).status,'not-needed');
 assert((await hostedFetchPlan(s.db,s.now)).clubs.length>0,'Live collection still retains evidence during the match window');
 s.sqlite.prepare('UPDATE preview_league_results SET draft_json=?').run(JSON.stringify({...draft,pendingResults:[]}));
 assert((await hostedFetchPlan(s.db,now)).clubs.length>0,'Unresolved non-held fixtures remain eligible for automatic recovery');s.sqlite.close();
});

test('idle timer verifies each installed credential with one read-only preflight dispatch',async()=>{
 const s=setup(),now=s.now+8*86400000,credential='readiness-test-value'.repeat(3),requests=[],before=s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json;
 const env={...s.env,EA_FEED_DISPATCH_TOKEN:credential},fetcher=async(url,options)=>{requests.push({url,options});return new Response(null,{status:204});};
 const results=await Promise.all([ensureHostedTransport(env,{now,fetcher}),ensureHostedTransport(env,{now,fetcher})]);
 assert.equal(requests.length,1);assert(results.some(r=>r.credentialCheck?.status==='readiness-dispatched'));
 assert.deepEqual(JSON.parse(requests[0].options.body),{ref:'master',inputs:{preflight:true,clubs:'["374656"]',monitor:false}});
 await ensureHostedTransport(env,{now:now+86400000,fetcher});assert.equal(requests.length,1);
 await ensureHostedTransport({...env,EA_FEED_DISPATCH_TOKEN:credential+'rotated'},{now:now+86400000,fetcher});assert.equal(requests.length,2);
 assert.equal(s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json,before);
 assert(!JSON.stringify(s.sqlite.prepare('SELECT * FROM preview_collection_runs').all()).includes(credential));s.sqlite.close();
});
test('idle credential check retries rejection after cooldown rather than claiming success',async()=>{
 const s=setup(),now=s.now+8*86400000,env={...s.env,EA_FEED_DISPATCH_TOKEN:'test-readiness-token'.repeat(3)};let calls=0;
 const fetcher=async()=>{calls++;return new Response(null,{status:403});};
 assert.equal((await ensureHostedTransport(env,{now,fetcher})).credentialCheck.status,'readiness-failed');
 await ensureHostedTransport(env,{now:now+5*60000,fetcher});assert.equal(calls,1);
 await ensureHostedTransport(env,{now:now+10*60000,fetcher});assert.equal(calls,2);s.sqlite.close();
});

test('readiness records GitHub permission rejection details without disclosing authorization',async()=>{
 const s=setup(),now=s.now+8*86400000,env={...s.env,EA_FEED_DISPATCH_TOKEN:'permission-check-test'.repeat(3)};
 const result=await ensureHostedTransport(env,{now,fetcher:async()=>Response.json({message:'Resource not accessible by personal access token'},{status:403,headers:{'x-accepted-github-permissions':'actions=write'}})});
 assert.match(result.credentialCheck.error,/Resource not accessible by personal access token/);
 assert.match(result.credentialCheck.error,/actions=write/);
 assert(!JSON.stringify(result).includes(env.EA_FEED_DISPATCH_TOKEN));s.sqlite.close();
});

test('current GitHub 200 dispatch responses and legacy 204 responses both count as accepted',async()=>{
 for(const status of [200,204]){
  const s=setup(),env={...s.env,EA_FEED_DISPATCH_TOKEN:'successful-dispatch-test'.repeat(3)};
  const fetcher=async()=>status===200?Response.json({workflow_run_id:123},{status:200}):new Response(null,{status:204});
  assert.equal((await ensureHostedTransport(env,{now:s.now,fetcher})).status,'dispatched');
  assert.equal((await ensureHostedTransport(env,{now:s.now+8*86400000,fetcher})).credentialCheck.status,'readiness-dispatched');s.sqlite.close();
 }
});

test('private bot requests refresh the shared hosted plan outside league fixture windows',async()=>{
 const s=setup(),now=s.now+8*86400000,clubId=s.f.home.eaClubId,background=[];
 assert.deepEqual((await hostedFetchPlan(s.db,now)).clubs,[]);
 const before=s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json;
 const pending=await requestHostedFriendly(s.env,{clubId,platform:'common-gen5'},{now,schedule:p=>background.push(p)});
 assert.equal(pending.available,false);assert.equal(pending.status,'refreshing');
 assert((await hostedFetchPlan(s.db,now)).clubs.includes(clubId));
 await Promise.all(background);
 const requestBody={clubId,type:'friendly',fetchedAt:new Date(now).toISOString(),matches:[s.game]};
 assert.equal((await hostedFeedApi(request('/ea-feed',requestBody),s.env,{now})).status,200);
 const ready=await requestHostedFriendly(s.env,{clubId,platform:'common-gen5'},{now,schedule:()=>{throw Error('Fresh feed should not dispatch');}});
 assert.equal(ready.available,true);assert.deepEqual(ready.matches,[s.game]);assert.match(ready.source,/GitHub-hosted/);
 assert.equal(s.sqlite.prepare('SELECT draft_json FROM preview_league_results').get().draft_json,before);
 assert.deepEqual((await hostedFetchPlan(s.db,now+31*60000)).clubs,[]);s.sqlite.close();
});
test('bot feed rejects malformed identifiers and unsupported platforms before writing requests',async()=>{
 const s=setup();
 for(const input of [{clubId:'../evil'},{clubId:'123',platform:'nx'}])await assert.rejects(()=>requestHostedFriendly(s.env,input),/Unsupported/);
 assert.equal(s.sqlite.prepare('SELECT count(*) n FROM preview_ea_feed_requests').get().n,0);s.sqlite.close();
});
test('fresh empty EA response is available while stale or unrelated cached games are not passed to the bot',async()=>{
 const s=setup(),clubId=s.f.home.eaClubId,background=[];
 s.sqlite.prepare("INSERT INTO preview_ea_feed_cache VALUES(?,'friendly','[]',?)").run(clubId,new Date(s.now).toISOString());
 assert.equal((await requestHostedFriendly(s.env,{clubId},{now:s.now})).available,true);
 assert.equal((await requestHostedFriendly(s.env,{clubId},{now:s.now+16*60000,schedule:p=>background.push(p)})).available,false);
 await Promise.all(background);s.sqlite.close();
});
