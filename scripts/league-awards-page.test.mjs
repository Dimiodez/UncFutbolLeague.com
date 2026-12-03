import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const root=new URL('../',import.meta.url);
const seasons=Object.fromEntries(['s1-6v6','s2-6v6','s2-10v10'].map(key=>[key,JSON.parse(fs.readFileSync(new URL(`pickems-app/seasons/${key}.json`,root)))]));
const options=[{id:'2',label:'Season 2',game:'FC27',divisions:{'6v6':'s2-6v6','10v10':'s2-10v10'}},{id:'1',label:'Season 1',game:'FC26',divisions:{'6v6':'s1-6v6'}}];
const context={window:{},Intl,URL,URLSearchParams,location:{origin:'https://www.uncfutbolleague.com'},selectedLeagueSeason:p=>options.find(s=>s.id===p.get('season'))||options[0],leagueSeasonOptions:options,leagueSeasonFor:(d,s)=>seasons[options.find(o=>o.id===s)?.divisions[d]],pageHero:(a,b,c)=>`<h1>${b}</h1><p>${c}</p>`};
context.escapeHtml=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
context.leagueViewContext=p=>({selected:context.selectedLeagueSeason(p),division:p.get('division')==='10v10'?'10v10':'6v6'});
vm.createContext(context);
const nav=fs.readFileSync(new URL('league-pages.js',root),'utf8');vm.runInContext(nav.slice(nav.indexOf('function leagueViewNavigation('),nav.indexOf('function leagueClubCard(')),context);
vm.runInContext(fs.readFileSync(new URL('assets/league/awards-season1.js',root),'utf8'),context);
vm.runInContext(fs.readFileSync(new URL('league-awards-page.js',root),'utf8'),context);
const {page,gameweeks}=context.window.UFLAwards;
test('official 6v6 gameweek contains both rounds and all ten fixtures',()=>{
 const days=gameweeks(seasons['s2-6v6']);assert.equal(days.length,9);assert.equal(days[0].fixtureCount,10);assert.equal(days[0].roundCount,2);assert.equal(days[0].date,'2026-10-15');
});
test('two raw rounds on one date merge; next date is a new gameweek regardless of weekday',()=>{
 const days=gameweeks({weeks:[{week:1,scheduledAt:1792116000,matches:[[1,'a','b',null,null,1792116000,1]]},{week:2,scheduledAt:1792117800,matches:[[2,'c','d',null,null,1792117800,2]]},{week:3,scheduledAt:1792548000,matches:[[3,'a','d',null,null,1792548000,3]]}]});
 assert.equal(days.length,2);assert.equal(days[0].fixtureCount,2);assert.equal(days[0].roundCount,2);assert.equal(days[1].number,2);
});
test('official matchdays sharing a night remain separate gameweeks for awards',()=>{
 const season=structuredClone(seasons['s2-6v6']);
 season.weeks[8].scheduledAt=season.weeks[7].scheduledAt+3600;
 const days=gameweeks(season);
 assert.equal(days.length,9);
 assert.equal(days[7].date,days[8].date);
 assert.deepEqual(Array.from(days.slice(-2),day=>[day.number,day.fixtureCount]),[[8,10],[9,10]]);
});
test('public landing has same-gameweek divisions, no draft data or publication controls',()=>{
 const html=page(new URLSearchParams('season=2&week=2'));
 assert.match(html,/Gameweek 2/);assert.match(html,/6v6 · Season 2/);assert.match(html,/10v10 · Season 2/);assert.equal((html.match(/Not announced yet/g)||[]).length,2);
 assert.match(html,/Thu, Oct 22, 2026/);assert.doesNotMatch(html,/Gameweek 18|Publish lineup|Save draft/);
});
test('season view, unavailable historical division and malformed query are safe',()=>{
 const season=page(new URLSearchParams('season=1&award=tots'));assert.match(season,/Not announced yet/);assert.doesNotMatch(season,/10v10 · Season 1|aria-label="Award gameweek"/);
 const bad=page(new URLSearchParams('week=-1&season=<script>&award=garbage'));assert.match(bad,/Gameweek 1/);assert.doesNotMatch(bad,/<script>/);
});
test('each division uses its own matchday choices and carries the division into season awards',()=>{
 const ten=page(new URLSearchParams('season=2&division=10v10&week=7'));
 assert.match(ten,/id="award-10v10"/);assert.doesNotMatch(ten,/id="award-6v6"|>Gameweek 8<\/a>/);
 assert.match(ten,/division=10v10&amp;award=tots/);
 const six=page(new URLSearchParams('season=2&division=6v6&week=9'));
 assert.match(six,/id="award-6v6"/);assert.doesNotMatch(six,/id="award-10v10"/);
 assert.match(six,/Gameweek 9/);
});
test('Coaching stays in Utility while awards are nested under each club competition',()=>{
 const html=fs.readFileSync(new URL('index.html',root),'utf8');
 const utility=html.split('data-nav-hub="utility"')[1].split('data-nav-hub="fun"')[0];
 const league=html.split('data-nav-hub="league"')[1].split('nav-actions')[0];
 assert.match(utility,/href="\/coaching"/);assert.doesNotMatch(league,/href="\/coaching"/);assert.match(league,/href="\/totw\?season=2#award-6v6"/);assert.match(league,/href="\/totw\?season=2#award-10v10"/);
});
test('VA source links are exact division and UFL season mappings, not fabricated per-week or TOTS URLs',()=>{
 const html=page(new URLSearchParams('season=2&week=2'));
 assert.match(html,/https:\/\/ufl.virtualarena.app\/competitions\/1\/seasons\/2\/squads/);
 assert.match(html,/https:\/\/ufl.virtualarena.app\/competitions\/3\/seasons\/5\/squads/);
 assert.equal((html.match(/Open VA TOTW archive/g)||[]).length,2);
 assert.match(page(new URLSearchParams('season=1')),/competitions\/1\/seasons\/1\/squads\/10/);
 assert.doesNotMatch(page(new URLSearchParams('season=2&award=tots')),/Open VA TOTW archive/);
});

test('Season 1 displays all nine verified gameweeks with ten official outfield players each',()=>{
 const records=context.window.UFL_ARCHIVED_AWARDS;
 assert.equal(records.length,9);
 for(let week=1;week<=9;week++){
  const record=records[week-1],html=page(new URLSearchParams('season=1&week='+week));
  assert.equal(record.gameweek,week);assert.equal(record.players.length,10);
  assert.deepEqual(Array.from(record.rounds),[week*2-1,week*2]);
  assert.equal((html.match(/class="award-player award-slot-/g)||[]).length,10);
  assert.equal((html.match(/>Gameweek \d+<\/a>/g)||[]).length,9);
  assert.match(html,new RegExp('Rounds '+(week*2-1)+'–'+week*2));
  assert.ok(html.includes(record.source));
  for(const p of record.players)assert.ok(html.includes(p.name));
  assert.doesNotMatch(html,/Gameweek 10|10v10 · Season 1|Not announced yet/);
 }
 assert.match(page(new URLSearchParams('season=1&week=99')),/Gameweek 1 official/);
});
