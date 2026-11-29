import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const shells=['index.html','team-hub.html','league-suite-assets/index.html','league-suite-assets/ea-clubs.html','league-suite-assets/league-centre.html','league-suite-assets/league-dashboard.html','league-suite-assets/league-join.html','league-suite-assets/league-workshop.html','league-suite-assets/matchday-control.html'];
test('every full site header exposes only four collapsed public League sections',()=>{
 for(const file of shells){
  const html=read(file),league=html.split('data-nav-hub="league"')[1].split('class="nav-actions"')[0];
  const groups=[...league.matchAll(/<details class="league-nav-section"[^>]*data-league-nav="([^"]+)"[^>]*><summary[^>]*>([^<]+)/g)];
  assert.deepEqual(groups.map(g=>[g[1],g[2]]),[['6v6','6v6'],['10v10','10v10'],['international','Internationals'],['events','Events']],file);
  assert.equal((league.match(/<details\b/g)||[]).length,4,file);
  assert.doesNotMatch(league,/<details[^>]*\sopen(?:\s|>)/,file);
  assert.doesNotMatch(league,/href="\/league-suite"|League hub|<b>Coaching<\/b>/,file);
 }
});
test('every submenu retains the selected competition across clubs, players, tables, stats and picks',()=>{
 const html=read('index.html');
 for(const division of ['6v6','10v10']){
  const group=html.split('data-league-nav="'+division+'"')[1].split('</details>')[0];
  const urls=[...group.matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://www.uncfutbolleague.com'));
  assert.equal(urls.length,8);
  for(const path of ['/clubs','/players','/standings','/stats','/pickems']){
   const url=urls.find(u=>u.pathname===path);assert(url,path);assert.equal(url.searchParams.get('division'),division);assert.equal(url.searchParams.get('season'),'2');
  }
  assert.equal(urls.find(u=>u.pathname==='/schedules').searchParams.get('type'),division);
  assert.equal(urls.find(u=>u.pathname==='/totw').hash,'#award-'+division);
  assert(urls.some(u=>u.pathname==='/competitions/'+division));
 }
 const intl=html.split('data-league-nav="international"')[1].split('</details>')[0];
 for(const destination of ['/internationals','/internationals/teams','/internationals/standings','/internationals/schedules','/internationals/results','/internationals/stats','/internationals/totw','/pickems?competition=s1-internationals'])assert(intl.includes('href="'+destination+'"'),destination);
 const events=html.split('data-league-nav="events"')[1].split('</details>')[0];
 for(const destination of ['community-events','league-cup','byot-tournaments'])assert(events.includes('href="/schedules/'+destination+'"'));
});
function headerFixture(fetcher){
 const menu={children:[],append(el){el.parent=this;this.children.push(el);}},account={textContent:'Sign in',before(el){this.admin=el;}};
 const document={
  querySelectorAll:selector=>selector==='[data-league-suite-link]'?menu.children.filter(el=>Object.hasOwn(el.dataset,'leagueSuiteLink')):[],
  querySelector:selector=>selector.includes('[data-nav-hub=')?menu:selector==='#account-nav'?account:selector==='#admin-nav'?account.admin:null,
  createElement:()=>({dataset:{},remove(){this.parent.children=this.parent.children.filter(el=>el!==this);}})
 };
 const context=vm.createContext({window:{},fetch:fetcher});vm.runInContext(read('navigation-ux.js'),context);context.document=document;
 return {context,menu,account,ux:context.window.UFLUX};
}
test('Suite visibility requires both an administrator/owner session and explicit server access',()=>{
 const {menu,ux}=headerFixture();
 for(const role of ['member','manager','admin','owner']){
  const state={authenticated:true,user:{role}};
  assert.equal(ux.syncLeagueSuiteMenu(state,true),['admin','owner'].includes(role));
  assert.equal(menu.children.length,['admin','owner'].includes(role)?1:0);
  ux.syncLeagueSuiteMenu(state,true);assert(menu.children.length<=1,'no duplicate shortcut');
  assert.equal(ux.syncLeagueSuiteMenu(state,false),false);assert.equal(menu.children.length,0);
 }
 ux.syncLeagueSuiteMenu({authenticated:true,user:{role:'owner'}},true);
 assert.equal(ux.syncLeagueSuiteMenu({authenticated:false},true),false);assert.equal(menu.children.length,0,'stale staff shortcuts are removed');
});
test('standalone headers never request Suite access for members or guests and reuse one account lookup',async()=>{
 for(const role of [null,'member','manager','admin','owner'])for(const allowed of [false,true]){
  const calls=[],state={authenticated:!!role,user:role?{role,displayName:'Test member'}:null};
  const {ux,menu}=headerFixture(async url=>{calls.push(url);return {ok:true,json:async()=>url==='/api/auth/session'?state:{allowed}};});
  await ux.hydrateLeagueNavigationAccount();await ux.hydrateLeagueNavigationAccount();
  const staff=['admin','owner'].includes(role);
  assert.equal(calls.filter(u=>u==='/api/auth/session').length,1);
  assert.equal(calls.filter(u=>u==='/api/league-suite/access').length,staff?1:0);
  assert.equal(menu.children.length,staff&&allowed?1:0,role+' / '+allowed);
 }
 const {ux,menu}=headerFixture(async()=>{throw Error('Unavailable');});await ux.hydrateLeagueNavigationAccount();assert.equal(menu.children.length,0);
});
test('summary controls participate in the mobile focus loop and suite backend permission gates remain intact',()=>{
 const navigation=read('navigation-ux.js');assert.match(navigation,/\.site-header summary/);assert.match(navigation,/section\.open=false;section\.querySelector\('summary'\)\?\.focus/);
 const gate=read('functions/_lib/league-suite-access.js');assert.match(gate,/\['owner','admin'\]\.includes\(user\.role\)/);assert.match(gate,/user\.role==='admin'&&adminsEnabled/);
 assert.equal(read('league-suite-runtime/league-workshop-brand.js'),read('league-suite-assets/league-workshop-brand.js'));
});
