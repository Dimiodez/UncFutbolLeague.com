import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {sha256} from '../functions/_lib/auth.js';
import {onRequestPost as saveBallot} from '../functions/api/pickems/ballot.js';
import {onRequestGet as leaderboard} from '../functions/api/pickems/leaderboard.js';
import {DatabaseSync} from 'node:sqlite';
import {buildLeagueSchedule} from '../league-suite-runtime/league-engine.js';
import {workerSeason} from '../functions/_lib/worker-season.js';
import {confirmPublicAward,publicLeagueAwards} from '../functions/_lib/public-league-awards.js';
import {defaultAwardBoard,awardSlots} from '../league-suite-runtime/league-awards-model.js';
import {validatePublication} from '../league-suite-runtime/league-awards-publication.js';
import {syncPickemMatchesFromAsset} from '../functions/_lib/pickems.js';
import {checkOpeningFeeds} from '../league-suite-runtime/functions/_lib/opening-check.js';
import {previewLeagueResultsApi} from '../league-suite-runtime/functions/_lib/preview-league-results.js';
import {runBackgroundChecks,listBackgroundChecks} from '../league-suite-runtime/functions/_lib/league-background-checks.js';

function database(){
 const sql=new DatabaseSync(':memory:');
 const db={prepare(q){return {args:[],bind(...args){this.args=args;return this;},first(){return sql.prepare(q).get(...this.args)},all(){return {results:sql.prepare(q).all(...this.args)}},run(){return {meta:sql.prepare(q).run(...this.args)}}}},batch(stmts){return stmts.map(s=>s.run())}};
 return {sql,db};
}

test('both domestic series publish only active Season 3 fixtures, accepted scores and eligible player stats',async()=>{
 const {sql,db}=database(),env={DB:db,LEAGUE_SUITE_DB:db},ids=new Set();
 sql.exec(`CREATE TABLE suite_competition_series(series TEXT PRIMARY KEY,active_league TEXT);
 CREATE TABLE suite_planning_leagues(id TEXT PRIMARY KEY,season_id TEXT,payload TEXT,revision INTEGER,updated_at TEXT);
 CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT,revision INTEGER,updated_at TEXT);

 CREATE TABLE preview_award_publications(snapshot,published_at);`);
 for(const migration of ['0001_auth','0002_pickems','0007_pickem_competitions'])sql.exec(readFileSync('migrations/'+migration+'.sql','utf8'));
 sql.exec("INSERT INTO users(discord_id,username,display_name) VALUES('fan','fan','Fan')");
 sql.prepare("INSERT INTO sessions(id_hash,discord_id,expires_at) VALUES(?,'fan','2199-01-01')").run(await sha256('fan'));
 try{for(const division of ['6v6','10v10']){
  const key='s3-'+division,id='league-'+division;
  const settings={league:'League '+division,season:'Third season',format:division,timeZone:'America/New_York',weekday:4,time:'21:00',startDate:'2098-01-09',spacingMinutes:30,collectionEnabled:true,competitionRules:{pointsSystem:division==='6v6'?'overtime':'standard'},teams:['One','Two','Three','Four'].map((name,i)=>({id:'team-'+(i+1),name,eaClubId:String(123+i)}))};
  const draft=buildLeagueSchedule(settings),[a,b,c]=draft.fixtures;
  const board={...defaultAwardBoard(settings),manualPlacement:true,gameweek:1};
  const players=awardSlots(board.formation).filter(s=>s.position!=='GK').map((s,i)=>({slot:s.id,name:'Player '+i,playerId:'p'+i,teamId:a.home.id,teamName:a.home.name,position:'MID',rating:8.5,goals:i===0?1:0,assists:null,details:{manOfTheMatch:i===1?1:0}}));
  const result={fixtureId:a.id,homeScore:1,awayScore:0,matchId:'ea-1',finish:'extraTime',timestamp:a.startsAt,appearances:players};
  const saved={settings,acceptedResults:[result,{...result,fixtureId:b.id,matchId:'ea-2',homeScore:0,awayScore:0,finish:'regular',correction:{statsReview:true}}],pendingResults:[{fixtureId:c.id,homeScore:3,awayScore:0}]};
  sql.prepare('INSERT INTO suite_planning_leagues VALUES(?,?,?,?,?)').run(id,'season-3',JSON.stringify({settings,scheduleGenerated:false}),1,'2026-12-10');
  sql.prepare('INSERT INTO preview_league_results VALUES(?,?,?,?)').run(id,JSON.stringify(saved),1,'2026-12-10');
  assert.equal((await workerSeason(env,key)).status,'unpublished');
  sql.prepare('INSERT INTO suite_competition_series VALUES(?,?)').run(division,id);
  const snap=await workerSeason(env,key);
  assert.equal(snap.standings.find(r=>r[0]===a.home.id)[8],division==='6v6'?2:3);
  assert.deepEqual(snap.weeks[0].matches.slice(0,3).map(m=>m.slice(3,5)),[[1,0],[0,0],[null,null]]);
  assert.deepEqual(snap.matchAwards,{[snap.weeks[0].matches[0][0]]:{name:'Player 1',teamId:a.home.id,rating:8.5}});
  assert.equal(snap.players.length,10);assert.equal(snap.players[0].rating,8.5);assert.equal(snap.players[0].apps,1);assert.equal(snap.players[0].assists,null);
  assert.doesNotMatch(JSON.stringify(snap),/eaClubId|pendingResults|playerId|statsReview/);
  const sync=()=>syncPickemMatchesFromAsset(new Request('https://ufl.test'),env,key);
  const first=await sync();for(const f of first.fixtures){assert.ok(!ids.has(f.id));ids.add(f.id);}
  const written=sql.prepare('SELECT total_changes() n').get().n;
  await sync();assert.equal(sql.prepare('SELECT total_changes() n').get().n,written);
  const day=first.fixtures.filter(f=>f.week===2);
  const body={competition:key,week:2,picks:Object.fromEntries(day.map(m=>[m.id,'home'])),tiebreaker:2};
  const vote=()=>saveBallot({env,request:new Request('https://ufl.test/api/pickems/ballot',{method:'POST',headers:{origin:'https://ufl.test',cookie:'__Host-ufl_session=fan'},body:JSON.stringify(body)})});
  assert.equal((await vote()).status,200);
  const fixture=draft.fixtures.find(f=>f.week===2);
  saved.acceptedResults.push({...result,matchId:'ea-week-2',fixtureId:fixture.id,timestamp:fixture.startsAt,appearances:[]});
  sql.prepare('UPDATE preview_league_results SET draft_json=? WHERE id=?').run(JSON.stringify(saved),id);
  const leaders=await leaderboard({env,request:new Request('https://ufl.test/api/pickems/leaderboard?week=2&competition='+key)});
  const [entry]=(await leaders.json()).entries;assert.equal(entry.score,1);assert.equal(entry.scoredMatches,1);
  assert.equal((await vote()).status,409);
  board.selections=Object.fromEntries(players.map(p=>[p.slot,{id:p.playerId,name:p.name,positions:['MID'],teamId:p.teamId,teamName:p.teamName,appearances:1,averageRating:9.9}]));
  for(const type of ['week','season']){
   const checked=validatePublication({settings:{...settings,id},board:{...board,type},weekNumber:1});
   const confirmed=await confirmPublicAward(checked,key,env);
   assert.equal(confirmed.board.selections[players[0].slot].averageRating,8.5);
   await assert.rejects(confirmPublicAward({...checked,leagueKey:'other'},key,env));
   sql.prepare('INSERT INTO preview_award_publications VALUES(?,1)').run(JSON.stringify(confirmed));
  }
  const awards=()=>publicLeagueAwards(new Request('https://ufl.test'),env).then(r=>r.json());
  assert.equal((await awards()).publications.filter(p=>p.division===division&&p.season==='3').length,2);
  saved.acceptedResults[0].homeScore=2;
  sql.prepare('UPDATE preview_league_results SET draft_json=?,revision=2 WHERE id=?').run(JSON.stringify(saved),id);
  const updated=await sync();assert.equal(updated.fixtures[0].id,first.fixtures[0].id);assert.equal(updated.fixtures[0].homeScore,2);
  sql.prepare('UPDATE suite_planning_leagues SET season_id=? WHERE id=?').run('other-season',id);
  assert.equal((await workerSeason(env,key)).status,'unpublished');assert.equal((await awards()).publications.filter(p=>p.division===division).length,0);
  sql.exec("CREATE TABLE IF NOT EXISTS team_access_memberships(team_id,user_id,role,active)");
  settings.teams[0].seasonTeamKey='returning';
  sql.prepare('UPDATE preview_league_results SET draft_json=? WHERE id=?').run(JSON.stringify(saved),id);
  sql.prepare('INSERT INTO team_access_memberships VALUES(?,?,?,1)').run('season:'+id+':returning','fan','player');
  const nextKey='sleague_'+id+'-'+division,next=await workerSeason(env,nextKey,String(snap.weeks[0].matches[0][0]));
  assert.deepEqual(next.rosters[settings.teams[0].id],['Fan']);
  assert.equal(next.report.players[0].goals,1);
  assert.equal(next.report.players[0].profile,next.players[0].profile);
  assert.doesNotMatch(JSON.stringify(next),/eaClubId|pendingResults|playerId|statsReview|seasonTeamKey|user_id/);
  assert.equal(next.status,'published');assert.equal(next.name,settings.league);
  assert.equal(next.players[0].profile.length,24);assert.equal(next.players[0].assists,null);
  assert.equal((await workerSeason(env,'sleague_unrelated-'+division)).status,'unpublished');
  assert.equal((await syncPickemMatchesFromAsset(new Request('https://ufl.test'),env,nextKey)).fixtures.length,draft.fixtures.length);
 }}finally{sql.close();}
});

test('opening checks distinguish working empty feeds, reported games, unavailable feeds and missing club IDs without posting results',async()=>{
 const {sql,db}=database();sql.exec('CREATE TABLE preview_ea_feed_requests(club_id TEXT PRIMARY KEY,requested_until TEXT)');
 const now=Date.parse('2027-01-01T18:00Z'),draft={settings:{collectionEnabled:true,teams:['1','2','3',null].map(eaClubId=>({eaClubId}))},fixtures:[{startsAt:now+8*86400000}]};
 const calls=[],pull=async id=>{calls.push(id);return {available:id!=='3',matches:id==='1'?[{}]:[]}};
 try{
  const queued=await checkOpeningFeeds(db,draft,{},now,pull);assert.equal(calls.length,0);
  const first=await checkOpeningFeeds(db,draft,{openingCheck:queued},now+300000,pull);
  const checked=await checkOpeningFeeds(db,draft,{openingCheck:first},now+600000,pull);
  assert.deepEqual(calls,['1','2','3','3']);assert.equal(checked.clubs['1'].count,1);assert.equal(checked.clubs['2'].available,true);assert.equal(checked.clubs['3'].available,false);
  assert.deepEqual(await checkOpeningFeeds(db,draft,{openingCheck:checked},now+600000,pull),checked);
  const retry=await checkOpeningFeeds(db,draft,{openingRequestedAt:new Date(now+900000).toISOString(),openingCheck:checked},now+900000,pull);
  assert.ok(retry.clubs['1'].requestedAt);assert.equal(retry.clubs['1'].checkedAt,undefined);
 }finally{sql.close();}
});

test('draft background checks prove both scheduled workers without fixtures, rosters or match tracking',async()=>{
 const {sql,db}=database();
 try{
  sql.exec('CREATE TABLE suite_planning_leagues(id TEXT PRIMARY KEY,payload TEXT,revision INTEGER); CREATE TABLE preview_league_results(id TEXT PRIMARY KEY,draft_json TEXT); CREATE TABLE preview_ea_feed_requests(club_id TEXT PRIMARY KEY,requested_until TEXT)');
  const plans=[['six','6v6'],['ten','10v10']].map(([id,format])=>({id,draft:{settings:{format,teams:[]},registrationOpen:true,scheduleGenerated:false}}));
  for(const {id,draft} of plans)sql.prepare('INSERT INTO suite_planning_leagues VALUES(?,?,1)').run(id,JSON.stringify(draft));
  const url='https://ufl.test/api/league-results';
  const api=(id,operation,enabled,role='admin',origin='https://ufl.test')=>previewLeagueResultsApi(new Request(url,{method:'POST',headers:{origin},body:JSON.stringify({id,operation,enabled})}),{DB:db,SUITE_ACTOR:{role,discord_id:'staff'}});
  assert.equal((await api('six','background-checks',true,'member')).status,403);
  assert.equal((await api('six','background-checks',true,'admin','https://other.test')).status,403);
  assert.equal((await api('missing','background-checks',true)).status,409);
  for(const {id} of plans)assert.equal((await api(id,'background-checks',true)).status,200);
  const now=Date.now(),calls=[];
  const pull=async(...args)=>{calls.push(args);return {available:true,matches:[{matchId:'unrelated'}],source:'EA'};};
  const run=(format,time)=>runBackgroundChecks({DB:db,LEAGUE_FORMAT:format},time,pull);
  const status=async id=>(await listBackgroundChecks(db)).find(row=>row.league_id===id);
  await run('6v6',now);
  assert.equal((await status('six')).checked_at,new Date(now).toISOString());
  assert.equal((await status('ten')).checked_at,null);
  await run('10v10',now);
  assert.equal((await status('ten')).checked_at,new Date(now).toISOString());
  assert.deepEqual(calls,[]);
  const eleven=plans[1].draft;
  eleven.settings.teams=[{id:'team-1',name:'Missing ID'},{id:'team-2',name:'Linked',eaClubId:'456'}];
  const edited=JSON.stringify(eleven);
  sql.prepare("UPDATE suite_planning_leagues SET payload=?,revision=2 WHERE id='ten'").run(edited);
  await run('10v10',now+300000);
  assert.ok((await status('ten')).health.openingCheck.clubs['456'].requestedAt);
  assert.equal((await status('ten')).health.openingCheck.kickoff,null);
  await run('10v10',now+600000);
  assert.deepEqual(calls,[['456','friendly','friendlyMatch']]);
  assert.equal((await status('ten')).health.openingCheck.clubs['456'].available,true);
  assert.equal(sql.prepare("SELECT payload FROM suite_planning_leagues WHERE id='ten'").get().payload,edited);
  assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM preview_league_results').get().n,0);
  assert.equal((await api('six','background-checks',false)).status,200);
  await run('6v6',now+900000);
  assert.equal((await status('six')).checked_at,new Date(now).toISOString());
  sql.exec("INSERT INTO preview_league_results VALUES('ten','{}')");
  assert.equal((await api('ten','background-checks',true)).status,409);
  await run('10v10',now+900000);
  assert.equal(calls.length,1);
 }finally{sql.close();}
});
