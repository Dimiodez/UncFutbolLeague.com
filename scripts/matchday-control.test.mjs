import {DatabaseSync} from 'node:sqlite';
import {leagueCentreApi} from '../functions/_lib/league-centre.js';
import {previewLeagueResultsApi} from '../league-suite-runtime/functions/_lib/preview-league-results.js';
import {eaTenTrialSettings} from '../league-suite-runtime/league-ea-ten-trial.js';
import {createLeagueDraft} from '../league-suite-runtime/league-engine.js';
import {earlierLeagues,importSeasonTeams} from '../league-suite-assets/league-team-import.js';
import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {projectMatchdayControl,matchdayControlApi} from '../functions/_lib/matchday-control.js';
import {approvedResultsApi,loadApprovedSeason,validateApprovedSeason} from '../functions/_lib/approved-results.js';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';import {eaTrialSettings} from '../league-suite-runtime/league-ea-trial.js';
import {onRequest as suiteApi} from '../functions/api/league-suite/[[path]].js';import {onRequest as suitePage} from '../functions/league-suite/[[path]].js';import {onRequest as suiteAsset} from '../functions/league-suite-assets/[[path]].js';
const snapshot=()=>JSON.parse(fs.readFileSync(new URL('../pickems-app/seasons/s2-6v6.json',import.meta.url),'utf8'));
function sample(){const draft=buildLeagueSchedule(eaTrialSettings()),f=draft.fixtures[0];return {row:{id:'ufl-6v6-20261015',revision:7,enabled:1,draft,checked_at:new Date(f.startsAt+60000).toISOString(),health:{mode:'live',upstreamStatus:'healthy',lastEAsuccess:new Date(f.startsAt).toISOString()}},f,now:f.startsAt+4*3600000};}
const pub=f=>({key:'s2-6v6',teams:{H:[f.home.name],A:[f.away.name]},weeks:[{week:1,scheduledAt:f.startsAt/1000,matches:[[500,'H','A',2,1,f.startsAt/1000,f.round]]}],syncedAt:new Date(f.startsAt).toISOString(),publication:{source:'published-va'}});

test('control distinguishes scheduled, missing, archived, review, accepted, published and differences without writing',()=>{
 const {row,f,now}=sample(),original=structuredClone(row),evidence=[{matchId:'900',timestamp:f.startsAt/1000+300,clubs:{[f.home.eaClubId]:{},[f.away.eaClubId]:{}}}];
 const view=options=>projectMatchdayControl(row,{now,...options}).fixtures.find(x=>x.id===f.id);
 assert.equal(view({now:f.startsAt-60000}).stage,'scheduled');assert.equal(view().stage,'awaiting');assert.equal(view().attention,true);assert.equal(view({evidence}).stage,'collected');
 row.draft.pendingResults=[{fixtureId:f.id,staffReviewRequired:true,candidates:[{secret:'PRIVATE-CANDIDATE'}]}];assert.equal(view({evidence}).stage,'review');assert.match(view().reason,/Staff confirmation/);
 row.draft.pendingResults=[];row.draft.acceptedResults=[{fixtureId:f.id,matchId:'900',homeScore:2,awayScore:1,appearances:[{name:'PRIVATE-PERSON-STATS',goals:2}]}];assert.equal(view().stage,'accepted');assert.equal(view({published:pub(f)}).stage,'published');
 const wrong=pub(f);wrong.weeks[0].matches[0][3]=3;assert.equal(view({published:wrong}).stage,'difference');assert.deepEqual(view({published:wrong}).acceptedScore,[2,1]);
 const text=JSON.stringify(projectMatchdayControl(row,{now,published:pub(f),evidence}));for(const secret of ['PRIVATE-CANDIDATE','PRIVATE-PERSON-STATS','eaClubId','Bearer'])assert(!text.includes(secret));assert.deepEqual(row.draft.settings,original.draft.settings);
});
test('public-only games are labeled honestly and archive outages never look like verified missing games',()=>{
 const {row,f,now}=sample(),v=projectMatchdayControl(row,{now,published:pub(f)}).fixtures[0];assert.equal(v.stage,'published');assert.equal(v.steps.accepted,false);assert.match(v.reason,/No accepted EA comparison/);
 const unavailable=projectMatchdayControl(row,{now,evidenceAvailable:false}).fixtures[0];assert.equal(unavailable.steps.collected,null);assert.equal(unavailable.issue,'archive-unavailable');assert.match(unavailable.reason,/not proof/);
});
test('publication comparison validates stable fixture identity, orientation and registered replacement names',()=>{
 const {row,f,now}=sample();row.draft.settings.vaSchedule={version:1,competitionId:1,seasonId:2,fixtures:[{id:f.id,vaMatchId:'500',homeId:f.home.id,awayId:f.away.id,date:f.date,startsAt:f.startsAt,round:f.round,week:f.week}]};row.draft.acceptedResults=[{fixtureId:f.id,homeScore:2,awayScore:1,appearances:[]}];
 const reversed=pub(f);reversed.weeks[0].matches[0]=[500,'A','H',1,2,f.startsAt/1000,f.round];
 assert.equal(projectMatchdayControl(row,{now,published:reversed}).fixtures[0].stage,'published');
 reversed.teams.H[0]='Unrelated club';assert.equal(projectMatchdayControl(row,{now,published:reversed}).fixtures[0].stage,'mapping');
 row.draft.settings.teams.find(t=>t.id===f.home.id).eaClubReplacement={name:'Renamed club',from:'2027-01-01',previousId:f.home.eaClubId};reversed.teams.H[0]='Renamed club';assert.equal(projectMatchdayControl(row,{now,published:reversed}).fixtures[0].stage,'published');
});
test('late heartbeats, upstream failures and paused collection remain distinct',()=>{
 const {row,f,now}=sample(),project=(at=now)=>projectMatchdayControl(row,{now:at});
 assert.equal(project(f.startsAt+120000).fixtures[0].issue,'waiting-for-ea');
 assert.equal(project().collector.status,'late');assert.equal(project().fixtures[0].issue,'collector-late');
 row.health.upstreamStatus='failed';assert.equal(project().collector.status,'failed');assert.equal(project().fixtures[0].issue,'feed-failed');
 row.enabled=0;assert.equal(project().collector.status,'paused');assert.equal(project().fixtures[0].issue,'paused');
});
test('approved public feed validates source identity, keeps round-two metadata and never reads private collection records',async()=>{
 const body=snapshot();body.auth={token:'PRIVATE'};body.pendingResults=[{secret:'PRIVATE'}];const env={ASSETS:{fetch:async()=>Response.json(body)},LEAGUE_SUITE_DB:{prepare(){throw Error('Private collection cannot become public');}}};
 const season=await loadApprovedSeason(env,'s2-6v6');assert.equal(season.weeks[0].matches[0].length,7);assert.deepEqual(season.standings,body.standings);assert(!JSON.stringify(season).includes('PRIVATE'));
 for(const key of ['https://evil.test','s1-6v6','__proto__'])assert.equal((await approvedResultsApi(new Request('https://site.test/api/league/approved?competition='+encodeURIComponent(key)),env)).status,400);
 assert.equal((await approvedResultsApi(new Request('https://site.test/api/league/approved?competition=s2-6v6',{method:'POST'}),env)).status,405);
 const r=await approvedResultsApi(new Request('https://site.test/api/league/approved?competition=s2-6v6'),env);assert.equal(r.status,200);assert.equal((await r.json()).publication.source,'published-va');assert.match(r.headers.get('cache-control'),/must-revalidate/);
 assert.throws(()=>validateApprovedSeason({...body,seasonId:5},'s2-6v6'),/identity/);const duplicate=structuredClone(body);duplicate.weeks[0].matches.push(duplicate.weeks[0].matches[0]);assert.throws(()=>validateApprovedSeason(duplicate,'s2-6v6'),/fixture/);
});
test('public outage fails visibly without returning a successful empty competition',async()=>{
 const r=await approvedResultsApi(new Request('https://site.test/api/league/approved?competition=s2-6v6'),{ASSETS:{fetch:async()=>new Response('Offline',{status:503})}});assert.equal(r.status,503);assert.equal((await r.json()).weeks,undefined);
});
test('control API is read-only, projects only archive identity fields and degrades honestly on publication failure',async()=>{
 const {row,now}=sample();let reads=0;const DB={prepare(sql){assert(!/INSERT|UPDATE|DELETE|CREATE/.test(sql));if(sql.includes('preview_ea_match_archive')){assert(!sql.startsWith('SELECT game_json'));return {all:async()=>({results:[]})};}return {all:async()=>{reads++;return {results:[row]};}};}};
 const r=await matchdayControlApi(new Request('https://site.test/control'),{DB},{now,loadPublished:async()=>{throw Error('Offline PRIVATE');}});assert.equal(r.status,200);const data=await r.json();assert.equal(data.leagues[0].publication.available,false);assert(!JSON.stringify(data).includes('PRIVATE'));assert.match(r.headers.get('cache-control'),/private, no-store/);assert.equal(reads,1);
 assert.equal((await matchdayControlApi(new Request('https://site.test/control',{method:'POST'}),{DB})).status,405);
});
test('control page, API and direct assets enforce the existing owner/admin gate',async()=>{
 const request=path=>new Request('https://site.test'+path,{headers:{cookie:'__Host-ufl_session=test'}}),env=role=>({DB:{prepare(){return {bind(){return this;},first:async()=>({discord_id:'1',role,status:'active',admins_enabled:0})};}},ASSETS:{fetch:async r=>new Response(new URL(r.url).pathname)},LEAGUE_SUITE_DB:{prepare(){return {all:async()=>({results:[]})};}}});
 for(const role of ['member','manager','admin']){assert.equal((await suitePage({request:request('/league-suite/matchday'),env:env(role)})).status,403);assert.equal((await suiteApi({request:request('/api/league-suite/matchday-control'),env:env(role)})).status,403);assert.equal((await suiteAsset({request:request('/league-suite-assets/matchday-control'),env:env(role),next(){throw Error('Asset bypass');}})).status,403);}
 const page=await suitePage({request:request('/league-suite/matchday'),env:env('owner')});assert.equal(page.status,200);assert.equal(await page.text(),'/league-suite-assets/matchday-control');
});

test('archived league records leave both active admin views and remain usable for club imports',async()=>{
 const sql=new DatabaseSync(':memory:');
 try{
  sql.exec('CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER,enabled INTEGER,checked_at TEXT,succeeded_at TEXT,health TEXT)');
  const {row,now}=sample(),archive={...row.draft,archivedAt:'2026-12-30T18:30:00Z'};
  const tenSettings={...eaTenTrialSettings(),season:'UFL Season 2 · EA Test',league:'UFL 10v10',vaSchedule:undefined};
  const archivedTen={settings:tenSettings,archivedAt:archive.archivedAt};
  const activeId='ufl-internationals-ea-test-20261112',activeSettings={...row.draft.settings,trialSchedule:undefined,league:'Internationals',season:'Internationals · Season 1',competitionKind:'international'};
  const insert=sql.prepare('INSERT INTO preview_league_results VALUES(?,?,1,?,NULL,NULL,NULL)');
  insert.run(row.id,JSON.stringify(archive),0);
  insert.run(tenSettings.trialSchedule,JSON.stringify(archivedTen),0);
  insert.run(activeId,JSON.stringify({settings:activeSettings}),1);
  const DB={prepare(query){return {bind(){return this;},all:async()=>({results:sql.prepare(query).all()})};}};
  const request=new Request('https://site.test/api');
  for(const view of [matchdayControlApi,leagueCentreApi]){
   const response=await view(request,{DB},{now,loadPublished:async()=>null});
   assert.equal(response.status,200);
   assert.deepEqual((await response.json()).leagues.map(l=>l.id),[activeId]);
  }
  const sourceResponse=await previewLeagueResultsApi(request,{DB});
  const sources=new Map((await sourceResponse.json()).leagues.map(l=>[l.id,l]));
  assert.equal(sources.get(row.id).archivedAt,archive.archivedAt);
  for(const [source,format,clubs] of [[archive,'6v6',10],[archivedTen,'10v10',8]]){
   const target=createLeagueDraft({...source.settings,trialSchedule:undefined,serverLeagueId:undefined,season:'UFL Season 3',startDate:'2027-01-21',teams:[]});
   const [previous]=earlierLeagues(target,[],sources);
   assert.equal(previous.format,format);
   const result=importSeasonTeams(target,previous,previous.teams.map(t=>t.id));
   assert.equal(result.settings.teams.length,clubs);
   assert.ok(result.settings.teams.every((t,i)=>t.eaClubId===previous.teams[i].eaClubId&&!t.players&&!t.managerDiscordId));
  }
 }finally{sql.close();}
});
