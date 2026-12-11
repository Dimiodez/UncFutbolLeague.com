import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {isPublicFile} from './publication.mjs';
const read=path=>fs.readFileSync(new URL('../'+path,import.meta.url),'utf8');
function setup(extra={}) {
  const app=read('app.js'),context=vm.createContext({window:{},URLSearchParams,Date,AbortSignal,...extra});
  vm.runInContext(read('pickems-app/season-data.js')+app.slice(0,app.indexOf('function homePage()'))+read('league-season2.js')+read('player-portraits.js')+read('league-pages.js')+read('season-competitions.js')+read('competition-overview.js')+read('home-overview.js'),context);
  return {context,run:source=>vm.runInContext(source,context)};
}
test('home presents the requested five tabs, with standings selected and all three complete tables',()=>{
  const {run}=setup();const html=run('homeOverviewPage()');
  assert.match(html,/UFL Season 2/);
  assert.deepEqual([...html.matchAll(/data-home-tab="([^"]+)"/g)].map(m=>m[1]),['standings','schedule','goals','assists','ratings']);
  assert.match(html,/id="home-tab-standings"[^>]+aria-selected="true" tabindex="0"/);
  assert.match(html,/role="tabpanel" aria-labelledby="home-tab-standings"/);
  for(const id of ['6v6','10v10']){
    const table=run(`homeOverviewCard(homeOverviewCompetitions.find(c=>c.id==='${id}'),'standings')`);
    const count=run(`leagueViewContext(new URLSearchParams('season=2&division=${id}')).season.standings.length`);
    assert.equal((table.match(/scope="row"/g)||[]).length,count);
    assert.match(table,new RegExp('/standings\\?season=2&division='+id));
  }
  assert.match(run("homeOverviewLink(homeOverviewCompetitions[2],'standings')"),/^\/internationals\/standings$/);
  for(const file of ['home-overview.js','home-overview.css'])assert(isPublicFile(file));
});
test('schedule overview skips stale missing games and completed 0–0s and includes every game in the next round',()=>{
  const {context,run}=setup();context.season={teams:{A:['Alpha'],B:['Beta']},weeks:[{week:1,scheduledAt:1,matches:[[1,'A','B',null,null,1,1]]},{week:2,scheduledAt:20000,matches:[[2,'A','B',0,0,19000,2],[3,'A','B',null,null,20000,3],[4,'B','A',null,null,20000,3],[5,'A','B',null,null,21800,4]]}]};
  assert.equal(run('homeOverviewNextRound(season,20000000).map(row=>row.match[0]).join(",")'),'3,4');
  const html=run('homeOverviewSchedule(homeOverviewCompetitions[0],season,20000000)');
  assert.equal((html.match(/<li>/g)||[]).length,2);assert.match(html,/Round 3/);assert.match(html,/matchday=2/);
});
test('stat previews rank within one competition, keep zeroes, omit unknown values and escape player names',()=>{
  const {context,run}=setup();context.season={leaderboards:{players:{goals:{records:[{data:{name:'<script>Bad</script>'},team:{name:'Safe'},stat:3},{data:{name:'Zero'},stat:0},{data:{name:'Unknown'},stat:null}]},average_match_rating:{records:[{data:{name:'Rated'},stat:7.8}]}}}};
  const goals=run('homeOverviewLeaders(homeOverviewCompetitions[0],season,"goals")');
  assert.match(goals,/&lt;script&gt;Bad/);assert.doesNotMatch(goals,/<script>|Unknown/);assert.match(goals,/>0<\/b>/);
  assert.match(run('homeOverviewLeaders(homeOverviewCompetitions[0],season,"ratings")'),/>7\.80<\/b>/);
  assert.match(run('homeOverviewLeaders(homeOverviewCompetitions[0],season,"assists")'),/No published assists/);
});
test('wrong-competition feeds preserve saved data, and repeated hydration reuses the five-minute cache',async()=>{
  let calls=0;const {context,run}=setup({fetch:async()=>{calls++;return {ok:true,json:async()=>({key:'s2-10v10',competitionId:3,seasonId:5,teams:{},weeks:[],standings:[]})};}});
  context.root={isConnected:false};run("homeOverviewCache.set('s2-6v6',{season:{teams:{},standings:[['saved',1,1,0,0,1,0,1,3]],weeks:[]}})");
  await run('loadHomeOverviewCompetition(homeOverviewCompetitions[0],root)');
  assert.equal(run("homeOverviewCache.get('s2-6v6').season.standings[0][0]"),'saved');
  assert.equal(run("homeOverviewCache.get('s2-6v6').error"),true);
  await run('loadHomeOverviewCompetition(homeOverviewCompetitions[0],root)');assert.equal(calls,1);
});
test('approved results arriving after live stats do not overwrite newer stat leaderboards',async()=>{
  let approve;const {context,run}=setup({fetch:async url=>url.includes('/approved')?new Promise(resolve=>approve=resolve):({ok:true,json:async()=>({division:'6v6',season:'2',kind:'stats',leaderboards:{players:{goals:{records:[{data:{name:'Fresh leader'},stat:99}]}}}})})});context.root={isConnected:false};
  const pending=run('loadHomeOverviewCompetition(homeOverviewCompetitions[0],root)');await run('loadHomeOverviewStats(homeOverviewCompetitions[0],root)');
  approve({ok:true,json:async()=>({key:'s2-6v6',competitionId:1,seasonId:2,teams:{},weeks:[],standings:[],leaderboards:{players:{}}})});await pending;
  assert.equal(run('homeOverviewSeason(homeOverviewCompetitions[0]).leaderboards.players.goals.records[0].stat'),99);
});
test('international outages retain the last published table and international-only player totals',async()=>{
  const snapshot=JSON.parse(read('pickems-app/seasons/s1-internationals.json'));
  const {context,run}=setup({fetch:async url=>url.includes('/approved')?{ok:false}:{ok:true,json:async()=>snapshot}});context.root={isConnected:false};
  await run('loadHomeOverviewCompetition(homeOverviewCompetitions[2],root)');
  assert.equal(run('homeOverviewSeason(homeOverviewCompetitions[2]).standings.length'),10);
  assert.equal(run("homeOverviewCache.get('s1-internationals').error"),true);
  const normalized=JSON.parse(run('JSON.stringify(homeOverviewSeason(homeOverviewCompetitions[2]))'));
  assert.equal(normalized.standings[0][8],snapshot.standings[0].points);
  assert.equal(normalized.leaderboards.players.goals.records[0].stat,snapshot.players.find(p=>Number.isFinite(p.goals)).goals);
  assert(normalized.weeks.length>1);
  context.bad={...snapshot,competitionId:1};assert.throws(()=>run('homeOverviewInternationalSnapshot(bad)'),/Wrong saved competition/);
});
test('arrow, Home and End keys select tabs and preserve the selection on a time-zone rerender',()=>{
  const buttons=['standings','schedule','goals','assists','ratings'].map(id=>({id:'home-tab-'+id,dataset:{homeTab:id},attributes:{},handlers:{},setAttribute(k,v){this.attributes[k]=v;},addEventListener(k,v){this.handlers[k]=v;},focus(){this.focused=true;}}));
  const panel={setAttribute(k,v){this[k]=v;}},grid={innerHTML:''};
  const root={isConnected:true,dataset:{},querySelector:s=>s==='[role="tabpanel"]'?panel:grid,querySelectorAll:()=>buttons};
  const {run}=setup({document:{visibilityState:'visible',querySelector:s=>s==='[data-home-overview]'?root:null},fetch:()=>new Promise(()=>{}),setTimeout:()=>1,clearTimeout:()=>{}});
  run('hydrateHomeOverview()');assert.equal(root.dataset.activeTab,'standings');
  let prevented=false;buttons[0].handlers.keydown({key:'End',preventDefault(){prevented=true;}});
  assert(prevented);assert.equal(root.dataset.activeTab,'ratings');assert.equal(buttons[4].attributes['aria-selected'],'true');assert.equal(buttons[4].tabIndex,0);assert.equal(buttons[0].tabIndex,-1);assert.equal(panel['aria-labelledby'],'home-tab-ratings');
  assert.match(run('homeOverviewPage()'),/id="home-tab-ratings"[^>]*aria-selected="true" tabindex="0"/);
  buttons[4].handlers.keydown({key:'Home',preventDefault(){}});assert.equal(root.dataset.activeTab,'standings');
  buttons[0].handlers.keydown({key:'ArrowLeft',preventDefault(){}});assert.equal(root.dataset.activeTab,'ratings');
  buttons[4].handlers.keydown({key:'ArrowRight',preventDefault(){}});assert.equal(root.dataset.activeTab,'standings');
});

test('Timbers title appears above the homepage and 10v10 standings, scoped to Season 2',()=>{
  const {run}=setup();
  const home=run('homeOverviewPage()');
  assert.match(home,/UFL Season 2 · 10v10 champions/);
  assert.match(home,/Congratulations, UFL Timbers!/);
  assert.ok(home.indexOf('league-champion-announcement')<home.indexOf('home-overview-tabs'));
  const table=division=>run(`leagueStandingsPage(new URLSearchParams('season=2&division=${division}'))`);
  const ten=table('10v10');
  assert.match(ten,/Congratulations, UFL Timbers!/);
  assert.ok(ten.indexOf('league-champion-announcement')<ten.indexOf('league-standings-table'));
  assert.match(ten,/league-champion-row[^>]*>.*UFL Timbers/);
  assert.doesNotMatch(table('6v6'),/Congratulations, UFL Timbers!/);
});
