import test from 'node:test';
import {renderLeaderboards} from '../assets/league/leaderboards.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=path=>fs.readFileSync(new URL(path,root),'utf8');
const app=read('app.js');
const context=vm.createContext({window:{},URLSearchParams,console,renderLeaderboards});
vm.runInContext(read('pickems-app/season-data.js'),context);
const fixtureStatus=app.slice(app.indexOf('function scheduleMatchState('),app.indexOf('function scheduleDateLabel('));
vm.runInContext(app.slice(0,app.indexOf('function homePage()'))+fixtureStatus+read('league-season2.js')+read('player-portraits.js')+read('league-pages.js')+read('featured-club.js'),context);
const render=(expression)=>vm.runInContext(expression,context);

test('all current VA registrations resolve to club pages while every provisional team stays',()=>{
  for(const division of ['6v6','10v10']){
    const count=render(`Object.keys(window.UFL_SEASONS['s2-${division}'].teams).length`);
    const query=`season=2&division=${division}`;
    const view=render(`leagueViewContext(new URLSearchParams('${query}'))`);
    assert.equal(view.season.teamDetails.filter(team=>team.registered!==false).length,count);
    assert.equal(new Set(view.season.teamDetails.map(team=>team.key)).size,count);
    for(const club of view.provisional.clubs) assert.ok(view.season.teams[club.key],club.name);
    for(const key of Object.keys(view.clubAliases)){
      const html=render(`leagueClubProfile('${key}',new URLSearchParams('${query}'))`);
      assert.doesNotMatch(html,/Club not found/);
      assert.match(html,/VA registered/);
    }
  }
  assert.equal(render("leagueViewContext(new URLSearchParams('season=2&division=6v6')).players.length"),51);
  assert.equal(render("leagueViewContext(new URLSearchParams('season=2&division=10v10')).players.length"),65);
});

test('Italia / Tenerife rename preserves the same five players, stable team key and stadium',()=>{
  const view=render("leagueViewContext(new URLSearchParams('season=2&division=6v6'))");
  assert.equal(view.season.teams['club-1790181832909'],undefined);
  assert.equal(view.season.teams.ITA[0],'UFL Tenerife');
  assert.equal(view.players.filter(p=>p.club==='ITA').length,5);
  assert.equal(view.players.filter(p=>p.club==='club-1790181832909').length,0);
  const html=render("leagueClubProfile('club-1790181832909',new URLSearchParams('season=2&division=6v6'))");
  assert.match(html,/UFL Tenerife/);
  assert.match(html,/\/assets\/league\/club-1790181832909.jpg/);
  for(const name of ['afoe000','DTXtre-','Goose','KovacsKitchen','MiaSanMJ']) assert.ok(html.includes(name),name);
  assert.doesNotMatch(html,/UFL Palermo/);
  const allowlist=read('functions/_lib/roster-clubs.js');
  assert.doesNotMatch(allowlist,/club-1790181832909/);
  assert.match(allowlist,/"ITA"/);
});

test('owner-confirmed Inter Miami rebrand keeps two players and stadium under LA FC only',()=>{
  const view=render("leagueViewContext(new URLSearchParams('season=2&division=6v6'))");
  assert.equal(view.season.teams['club-1790814116306'],undefined);
  assert.equal(view.season.teams.LA[0],'UFL LA FC');
  assert.equal(view.players.filter(p=>p.club==='LA').length,2);
  assert.equal(view.players.filter(p=>p.club==='club-1790814116306').length,0);
  const html=render("leagueClubProfile('club-1790814116306',new URLSearchParams('season=2&division=6v6'))");
  assert.match(html,/UFL LA FC/);
  assert.match(html,/\/assets\/league\/club-1790814116306.jpg/);
  for(const name of ['Rich-1 (Gir)','tink7020']) assert.ok(html.includes(name),name);
  assert.doesNotMatch(html,/UFL Inter Miami/);
  assert.doesNotMatch(read('functions/_lib/roster-clubs.js'),/club-1790814116306/);
  assert.equal(Object.keys(view.season.teams).length,10);
});

test('uploaded team images flow through club pages, directories and team cards without changing archives',()=>{
  vm.runInContext(app.slice(app.indexOf('function teamsPage('),app.indexOf('function schedulesPage(')),context);
  render("globalThis.leagueTeamMediaState={teams:{'6v6:ROM':{logo:'/api/team-media/images/test-logo',image:'/api/team-media/images/test-stadium'}}}");
  try{
    for(const fn of ['leagueClubsPage','teamsPage'])assert.match(render(`${fn}(new URLSearchParams('season=2&division=6v6'))`),/\/api\/team-media\/images\/test-logo/);
    const html=render("leagueClubProfile('ROM',new URLSearchParams('season=2&division=6v6'))");
    assert.match(html,/test-stadium/);assert.match(html,/test-logo/);
    assert.doesNotMatch(render("leagueClubsPage(new URLSearchParams('season=1&division=6v6'))"),/team-media\/images/);
  }finally{render('delete globalThis.leagueTeamMediaState');}
});

test('the supplied Arsenal stadium photo is limited to current 6v6 and keeps explicit upload precedence',()=>{
  const photo=render("leagueStadiumRenditions[leagueStadiumPhotos['6v6:ARS']][3][1]");
  assert.ok(fs.existsSync(new URL(photo.slice(1),root)));
  assert.ok(render("leagueClubProfile('ARS',new URLSearchParams('season=2&division=6v6'))").includes(photo));
  assert.ok(render("leagueClubsPage(new URLSearchParams('season=2&division=6v6'))").includes(photo));
  assert.ok(!render("leagueClubsPage(new URLSearchParams('season=2&division=10v10'))").includes(photo));
  assert.ok(!render("leagueClubsPage(new URLSearchParams('season=1&division=6v6'))").includes(photo));
  render("globalThis.leagueTeamMediaState={teams:{'6v6:ARS':{image:'/api/team-media/images/new-arsenal-stadium'}}}");
  try{assert.match(render("leagueClubProfile('ARS',new URLSearchParams('season=2&division=6v6'))"),/new-arsenal-stadium/);}
  finally{render('delete globalThis.leagueTeamMediaState');}
});

test('the approved Rippettes stadium follows its club alias only in current 6v6 and respects uploads',()=>{
  const photo=render("leagueStadiumRenditions[leagueStadiumPhotos['6v6:club-1790182556439']][3][1]");
  assert.ok(fs.existsSync(new URL(photo.slice(1),root)));
  for(const key of ['club-1790182556439','PHN']){
    assert.ok(render(`leagueClubProfile('${key}',new URLSearchParams('season=2&division=6v6'))`).includes(photo));
  }
  assert.ok(render("leagueClubsPage(new URLSearchParams('season=2&division=6v6'))").includes(photo));
  for(const query of ['season=2&division=10v10','season=1&division=6v6']){
    assert.ok(!render(`leagueClubsPage(new URLSearchParams('${query}'))`).includes(photo));
  }
  assert.ok(!render("leagueClubProfile('ARS',new URLSearchParams('season=2&division=6v6'))").includes(photo));
  render("globalThis.leagueTeamMediaState={teams:{'6v6:club-1790182556439':{image:'/api/team-media/images/new-rippettes-stadium'}}}");
  try{assert.match(render("leagueClubProfile('PHN',new URLSearchParams('season=2&division=6v6'))"),/new-rippettes-stadium/);}
  finally{render('delete globalThis.leagueTeamMediaState');}
});

test('the approved Night Shift stadium is scoped to current 10v10 and respects uploads',()=>{
  const photo=render("leagueStadiumRenditions[leagueStadiumPhotos['10v10:NSH']][3][1]");
  assert.ok(fs.existsSync(new URL(photo.slice(1),root)));
  assert.ok(render("leagueClubProfile('NSH',new URLSearchParams('season=2&division=10v10'))").includes(photo));
  assert.ok(render("leagueClubsPage(new URLSearchParams('season=2&division=10v10'))").includes(photo));
  for(const query of ['season=2&division=6v6','season=1&division=6v6']){
    assert.ok(!render(`leagueClubsPage(new URLSearchParams('${query}'))`).includes(photo));
  }
  assert.ok(!render("leagueClubProfile('PALA',new URLSearchParams('season=2&division=10v10'))").includes(photo));
  render("globalThis.leagueTeamMediaState={teams:{'10v10:NSH':{image:'/api/team-media/images/new-night-shift-stadium'}}}");
  try{assert.match(render("leagueClubProfile('NSH',new URLSearchParams('season=2&division=10v10'))"),/new-night-shift-stadium/);}
  finally{render('delete globalThis.leagueTeamMediaState');}
});

test('stadium renditions are content-versioned WebP files within transfer budgets',()=>{
  const manifests=render('leagueStadiumRenditions');
  assert.equal(Object.keys(manifests).length,3);
  for(const [original,sources] of Object.entries(manifests)){
    assert.ok(fs.existsSync(new URL(original.slice(1),root)));
    assert.deepEqual(Array.from(sources,source=>source[0]),[480,640,960,1200]);
    for(const [width,url] of sources){
      const bytes=fs.readFileSync(new URL(url.slice(1),root));
      const hash=createHash('sha256').update(bytes).digest('hex').slice(0,12);
      assert.ok(url.endsWith(`-${width}-${hash}.webp`));
      assert.equal(bytes.toString('ascii',0,4),'RIFF');
      assert.equal(bytes.toString('ascii',8,12),'WEBP');
      assert.ok(bytes.length<({480:70000,640:120000,960:260000,1200:400000}[width]),url);
    }
  }
});

test('club images select responsive renditions with bounded layout hints and appropriate priority',()=>{
  for(const [key,division] of [['ARS','6v6'],['PHN','6v6'],['NSH','10v10']]){
    const profile=render(`leagueClubProfile('${key}',new URLSearchParams('season=2&division=${division}'))`).match(/<img class="league-profile-art"[^>]+>/)[0];
    assert.match(profile,/srcset="[^\"]+480w, [^\"]+640w, [^\"]+960w, [^\"]+1200w"/);
    assert.match(profile,/sizes="\(max-width: 640px\) 92vw/);
    assert.match(profile,/sizes="\(max-width: 640px\) 92vw, 1200px"/);
    assert.match(profile,/width="1200" height="800" loading="eager" fetchpriority="high" decoding="async"/);
    const card=render(`leagueClubsPage(new URLSearchParams('season=2&division=${division}'))`);
    assert.match(card,/-480-[a-f0-9]+\.webp" srcset=/);
    assert.match(card,/loading="lazy" decoding="async"/);
  }
  const featured=render("leagueClubArtworkAttributes(leagueStadiumPhotos['6v6:ARS'],'featured')");
  assert.match(featured,/max-width: 800px/);
  assert.match(featured,/loading="lazy"/);
  assert.ok(read('featured-club.js').includes("leagueClubArtworkAttributes(club.image,'featured')"));
});

test('responsive stadium optimization never changes uploaded media or archived artwork',()=>{
  render("globalThis.leagueTeamMediaState={teams:{'6v6:ARS':{image:'/api/team-media/images/custom-stadium'}}}");
  try{
    const image=render("leagueClubProfile('ARS',new URLSearchParams('season=2&division=6v6'))").match(/<img class="league-profile-art"[^>]+>/)[0];
    assert.match(image,/src="\/api\/team-media\/images\/custom-stadium"/);
    assert.doesNotMatch(image,/srcset|stadiums\//);
  }finally{render('delete globalThis.leagueTeamMediaState');}
  assert.doesNotMatch(render("leagueClubsPage(new URLSearchParams('season=1&division=6v6'))"),/stadiums\//);
});

test('immutable stadium caching is limited to the content-hashed public folder',()=>{
  const headers=read('_headers');
  assert.match(headers,/\/assets\/league\/stadiums\/\*\r?\n  Cache-Control: public, max-age=31536000, immutable/);
  assert.doesNotMatch(headers,/\/assets\/league\/\*\r?\n  Cache-Control:.*immutable/);
  for(const route of ['/app.js','/league-pages.js','/pickems-app/season-data.js','/team-hub-entry.js']){
    assert.ok(headers.includes(`${route}\n  Cache-Control: no-store, max-age=0`)||headers.includes(`${route}\r\n  Cache-Control: no-store, max-age=0`));
  }
});

test('linked dual-division players show both team logos without changing their rosters',()=>{
  const six=render("leaguePlayerProfile('1790183123676-110',new URLSearchParams('season=2&division=6v6'))");
  const ten=render("leaguePlayerProfile('1790179840025',new URLSearchParams('season=2&division=10v10'))");
  for(const html of [six,ten]){
    assert.match(html,/player-1790183123676-110-white-kit.png/);
    assert.match(html,/DimiOdez/);
    assert.match(html,/<figcaption>6v6<\/figcaption>/);
    assert.match(html,/<figcaption>10v10<\/figcaption>/);
    assert.equal((html.match(/<figure title=/g)||[]).length,2);
  }
  const archive=render("leaguePlayerProfile('1790040141524',new URLSearchParams('season=1&division=6v6'))");
  assert.equal((archive.match(/<figure title=/g)||[]).length,1);
  assert.doesNotMatch(archive,/<figcaption>10v10/);
});

test('portraits follow players across divisions, seasons and new membership IDs',()=>{
  assert.equal(render("playerPortraitSource({id:'future-10v10',name:'DMELLOW',portrait:false})"),'/assets/league/player-1790642010611-white-kit.png');
  assert.equal(render("playerPortraitSource({id:'future-3v3',name:'DimiOdez',portrait:'/old.jpg'})"),'/assets/league/player-1790183123676-110-white-kit.png');
  assert.equal(render("playerPortraitSource({id:'1790040141524',name:'DimiOdez',portrait:true})"),'/assets/league/player-1790183123676-110-white-kit.png');
  assert.equal(render("playerPortraitSource({id:'unrelated',name:'DMellowFan',portrait:false})"),null);
  assert.match(render("leaguePlayerProfile('1790040141524',new URLSearchParams('season=1&division=6v6'))"),/player-1790183123676-110-white-kit.png/);
  assert.match(render("leaguePlayerCard({id:'future-10v10',name:'DMellow',club:'ROM',portrait:false},leagueViewContext(new URLSearchParams('season=2&division=10v10')))"),/player-1790642010611-white-kit.png/);
});

test('Rippy Nolan shares the selected portrait across both teams, names and player IDs',()=>{
  const src='/assets/league/player-1790190859244-598-white-kit-v1.webp';
  assert.ok(fs.existsSync(new URL(src.slice(1),root)));
  assert.ok(fs.statSync(new URL(src.slice(1),root)).size<300000);
  const teams=[['1790190859244-598','6v6','club-1790182556439'],['1790122570549','10v10','PALA']];
  for(const [id,division,club] of teams){
    const query=`season=2&division=${division}`;
    assert.ok(render(`leaguePlayerProfile('${id}',new URLSearchParams('${query}'))`).includes(src));
    assert.ok(render(`leagueClubProfile('${club}',new URLSearchParams('${query}'))`).includes(src));
    assert.ok(render(`leaguePlayersPage(new URLSearchParams('${query}'))`).includes(src));
    assert.equal(render(`playerPortraitSource({id:'${id}',name:'Updated display name',portrait:false})`),src);
  }
  for(const name of ['Ripp','Rippy Nolan']){
    assert.equal(render(`playerPortraitSource({id:'future-membership',name:'${name}',portrait:false})`),src);
  }
  assert.equal(render("playerPortraitSource({id:'unrelated',name:'Rippy Nolan Fan',portrait:false})"),null);
  render("globalThis.leagueManagedRosterState={players:{'6v6':[{id:'1790190859244-598',identity:'1790190859244-598',name:'Rippy Nolan',club:'club-1790182556439'}],'10v10':[{id:'1790122570549',identity:'1790190859244-598',name:'Rippy Nolan',club:'PALA'}]}};");
  try{
    for(const [id,division] of teams){
      const html=render(`leaguePlayerProfile('${id}',new URLSearchParams('season=2&division=${division}'))`);
      assert.ok(html.includes(src));
      assert.match(html,/<figcaption>6v6<\/figcaption>/);
      assert.match(html,/<figcaption>10v10<\/figcaption>/);
    }
  }finally{render('delete globalThis.leagueManagedRosterState');}
});

test('existing portraits follow confirmed shared roster identity even with different names and IDs',()=>{
  render("globalThis.leagueManagedRosterState={players:{'6v6':[{id:'1790190859371-163',identity:'1790190859371-163',name:'Renamed player',portrait:true,club:'ROM'}],'10v10':[{id:'future-membership',identity:'1790190859371-163',name:'Different display',portrait:false,club:'PALA'}]}};");
  try{
    assert.equal(render("playerPortraitSource(leagueManagedRosterState.players['10v10'][0])"),'/assets/league/player-1790190859371-163.jpg');
    assert.equal(render("playerIdentityKey(leagueManagedRosterState.players['6v6'][0])"),render("playerIdentityKey(leagueManagedRosterState.players['10v10'][0])"));
    assert.equal(render("playerPortraitSource({id:'other',identity:'different-player',name:'Renamed player',portrait:false})"),null);
    assert.equal(render("playerPortraitSource({id:'new-membership',identity:'1790183123676-110',name:'Renamed captain',portrait:false})"),'/assets/league/player-1790183123676-110-white-kit.png');
    render("leagueManagedRosterState.players['10v10'][0].portrait='/assets/league/custom-shared-photo.jpg'");
    assert.equal(render("playerPortraitSource(leagueManagedRosterState.players['6v6'][0])"),'/assets/league/custom-shared-photo.jpg');
    assert.equal(render("playerPortraitSource(leagueManagedRosterState.players['10v10'][0])"),'/assets/league/custom-shared-photo.jpg');
    render("globalThis.leaguePlayerPhotoState={portraits:{},byIdentity:{'1790190859371-163':'/api/player-portraits/shared?v=new'}}");
    assert.equal(render("playerPortraitSource(leagueManagedRosterState.players['10v10'][0])"),'/api/player-portraits/shared?v=new');
  }finally{render('delete globalThis.leagueManagedRosterState;delete globalThis.leaguePlayerPhotoState');}
});

test('weekly spotlight starts with Roma and highlights confirmed captains',()=>{
  const html=render("featuredClubSection(new Date('2026-10-02T12:00:00Z'))");
  assert.match(html,/UFL Roma/);
  assert.match(html,/>DimiOdez</);
  assert.match(html,/>Gabe</);
  assert.match(html,/DimiOdez/);
  assert.match(html,/bRzGabriel98/);
  assert.match(html,/rankings and match data pending|Recent results/);
  const expectedPosition=render("(()=>{const {season}=leagueViewContext(new URLSearchParams('season=2&division=6v6'));return season.standings.some(row=>row[1]>0)?'#'+(season.standings.findIndex(row=>row[0]==='ROM')+1):'—';})()");
  assert.ok(html.includes(`<strong>${expectedPosition}</strong><span>Position</span>`),'Spotlight position follows the current committed standings');
  for(const match of html.matchAll(/src="(\/assets\/league\/[^" ]+)"/g)) assert.ok(fs.existsSync(new URL(match[1].slice(1),root)),match[1]);
});

test('spotlight alternates divisions and independently exhausts each club list before repeating',()=>{
  assert.equal(render("featuredClubSelection(new Date('2026-10-04T23:59:59Z')).key"),'ROM');
  assert.notEqual(render("featuredClubSelection(new Date('2026-10-05T00:00:00Z')).key"),'ROM');
  const cycle=JSON.parse(render("JSON.stringify(Array.from({length:40},(_,i)=>featuredClubSelection(new Date(Date.parse(featuredClubConfig.startsAt)+i*604800000))))"));
  cycle.forEach((club,i)=>assert.equal(club.division,i%2?'10v10':'6v6'));
  for(const [division,size] of [['6v6',9],['10v10',7]]) {
    const clubs=cycle.filter(c=>c.division===division).map(c=>c.key);
    for(let offset=0;offset+size<=clubs.length;offset+=size) {
      assert.equal(new Set(clubs.slice(offset,offset+size)).size,size);
      assert.deepEqual(clubs.slice(offset,offset+size),clubs.slice(0,size));
    }
    assert.equal(clubs[size],clubs[0]);
  }
});
test('archived clubs have artwork and internal profiles',()=>{
  const html=render("leagueClubsPage(new URLSearchParams('season=1&division=6v6'))");
  assert.equal((html.match(/class="league-club-tile"/g)||[]).length,10);
  assert.match(html,/\/clubs\/HAM\?season=1/);
  assert.match(html,/\/assets\/league\/hamkam.jpg/);
});
test('season 2 has separate provisional rosters, not inherited archived players',()=>{
  const clubs=render("leagueClubsPage(new URLSearchParams('season=2&division=6v6'))");
  assert.match(clubs,/UFL Roma/);
  assert.doesNotMatch(clubs,/hamkam.jpg/);
  const players=render("leaguePlayersPage(new URLSearchParams('season=2'))");
  assert.equal((players.match(/class="league-player-tile"/g)||[]).length,51);
  assert.match(players,/Provisional Season 2 rosters/);
  assert.doesNotMatch(players,/1790037122937/);
  const tens=render("leaguePlayersPage(new URLSearchParams('season=2&division=10v10'))");
  assert.equal((tens.match(/class="league-player-tile"/g)||[]).length,65);
  const sixClubs=render("leagueClubsPage(new URLSearchParams('season=2&division=6v6'))");
  const tenClubs=render("leagueClubsPage(new URLSearchParams('season=2&division=10v10'))");
  // The provisional directory intentionally includes official registrations too.
  // Synced VA additions must not force us to delete temporary club previews.
  assert.equal((sixClubs.match(/class="league-club-tile"/g)||[]).length,render("Object.keys(leagueViewContext(new URLSearchParams('season=2&division=6v6')).season.teams).length"));
  assert.equal((tenClubs.match(/class="league-club-tile"/g)||[]).length,render("Object.keys(leagueViewContext(new URLSearchParams('season=2&division=10v10')).season.teams).length"));
  assert.equal((render("leagueClubProfile('ROM',new URLSearchParams('season=2'))").match(/class="league-player-tile"/g)||[]).length,6);
  assert.match(render("leaguePlayerProfile('1790183123676-110',new URLSearchParams('season=2'))"),/provisional roster/);
});
test('player filters and club profile use only reference roster',()=>{
  const html=render("leaguePlayersPage(new URLSearchParams('season=1&club=COM'))");
  assert.equal((html.match(/class="league-player-tile"/g)||[]).length,7);
  assert.match(html,/DimiOdez/);
  const profile=render("leagueClubProfile('HAM',new URLSearchParams('season=1'))");
  assert.equal((profile.match(/class="league-player-tile"/g)||[]).length,6);
});
test('new VA abbreviations retain stable provisional club keys without duplicate teams',()=>{
  const view=render("leagueViewContext(new URLSearchParams('season=2&division=10v10'))");
  assert.equal(Object.keys(view.season.teams).length,render("Object.keys(window.UFL_SEASONS['s2-10v10'].teams).length"));
  const milan=view.provisional.clubs.find(c=>c.name==='UFL Milan');
  const tabasco=view.provisional.clubs.find(c=>c.name==='UFL Tabasco Kids');
  assert.ok(view.season.teamDetails.some(t=>t.key===milan.key));
  assert.ok(view.season.teamDetails.some(t=>t.key===tabasco.key));
  assert.ok(!view.season.teams.ACM);assert.ok(!view.season.teams.TK);
});
test('standings preserve final totals, and stats filters show no invented results',()=>{
  const standings=render("leagueStandingsPage(new URLSearchParams('season=1'))");
  assert.match(standings,/43 points · 14 wins · 18 matches/);
  assert.match(standings,/Final table/);
  const defense=render("legacyLeagueRankings(new URLSearchParams('category=Defense'),renderLeaderboards)");
  assert.doesNotMatch(defense,/id="stats-goals"/);
  const attack=render("legacyLeagueRankings(new URLSearchParams('category=Attack'),renderLeaderboards)");
  assert.match(attack,/id="stats-goals"/);
  assert.equal((attack.match(/<li>/g)||[]).length,5);
  assert.ok(attack.includes('href="https://ufl.virtualarena.app/competitions/1/seasons/2/stats/players/goals"'));
  const full=render("legacyLeagueRankings(new URLSearchParams('sort=goals'),renderLeaderboards)");
  assert.equal((full.match(/<li>/g)||[]).length,5);
  assert.doesNotMatch(full,/id="stats-assists"/);
});
test('every local reference image exists',()=>{
  const html=render("['season=1','season=2&division=6v6','season=2&division=10v10'].map(q=>leagueClubsPage(new URLSearchParams(q))+leaguePlayersPage(new URLSearchParams(q))).join('')");
  for(const match of html.matchAll(/src="(\/assets\/league\/[^" ]+)"/g)) assert.ok(fs.existsSync(new URL(match[1].slice(1),root)),match[1]);
});

test('managed roster releases update club pages and free-agent profiles without altering the archive',()=>{
  render("globalThis.leagueManagedRosterState={players:{'6v6':[{id:'1790183123676-110',identity:'1790183123676-110',name:'DimiOdez',club:null}],'10v10':[{id:'1790179840025',identity:'1790183123676-110',name:'DimiOdez',club:'ROM'}]}};");
  try{
    const html=render("leaguePlayerProfile('1790183123676-110',new URLSearchParams('season=2&division=6v6'))");assert.match(html,/Free agent/);assert.doesNotMatch(html,/\/clubs\/null/);assert.match(html,/club=free-agent/);
    assert.equal(render("leagueViewContext(new URLSearchParams('season=1')).players.length"),26);
    assert.equal(render("leagueViewContext(new URLSearchParams('season=2')).players.filter(p=>p.club==='ROM').length"),0);
  }finally{render('delete globalThis.leagueManagedRosterState');}
});
