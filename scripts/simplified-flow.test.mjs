import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {taskSummary} from '../league-suite-assets/league-task-overview.js';
const read=f=>fs.readFileSync(new URL('../'+f,import.meta.url),'utf8');
function navigation(){const app=read('app.js'),pages=read('league-pages.js'),context=vm.createContext({window:{},URLSearchParams,nativeSeasonToken:s=>s==='3'?s:null});vm.runInContext(app.slice(0,app.indexOf('function homePage()'))+pages.slice(pages.indexOf('function leagueViewNavigation('),pages.indexOf('function leagueClubCard(')),context);return context;}
test('competition tabs retain division and season including schedules and awards',()=>{
 const context=navigation();
 for(const [season,division] of [['1','6v6'],['2','6v6'],['2','10v10']]){
  const html=vm.runInContext(`leagueViewNavigation('/standings',{selected:selectedLeagueSeason(new URLSearchParams('season=${season}')),division:'${division}'})`,context);
  const tabs=html.split('class="competition-context-tabs"')[1].split('</nav>')[0];
  const links=[...tabs.matchAll(/href="([^"]+)"/g)].map(m=>new URL(m[1].replaceAll('&amp;','&'),'https://www.uncfutbolleague.com'));
  assert.equal(links.length,8);
  for(const link of links){assert.equal(link.searchParams.get('season'),season);assert.equal(link.searchParams.get(link.pathname==='/schedules'?'type':'division'),division);}
  assert.equal(links.find(l=>l.pathname==='/totw').hash,'');
  assert.match(html,/data-competition-season/);assert.doesNotMatch(html,/league-tab-stack|league-view-status/);
 }
});
test('the four competition views share the same shell for both divisions and published and archived seasons',()=>{
 const context=navigation();
 for(const season of ['2','3']) for(const division of ['6v6','10v10']){
  const markup=['/players','/standings','/schedules','/stats','/totw'].map(path=>{
   const query=new URLSearchParams({season,[path==='/schedules'?'type':'division']:division});
   return vm.runInContext(`{const context=domesticCompetitionContext('${path}',new URLSearchParams('${query}'));leagueViewNavigation(context.tab,context,context.native)}`,context);
  });
  for(const [i,html] of markup.entries()){
   assert.equal((html.match(/aria-current="page"/g)||[]).length,1);
   const tabs=html.split('class="competition-context-tabs"')[1].split('</nav>')[0];
   assert.equal(tabs.replaceAll('aria-current="page"',''),markup[0].split('class="competition-context-tabs"')[1].split('</nav>')[0].replaceAll('aria-current="page"',''));
   assert.match(tabs,/data-link aria-current="page">(?:Players|Standings|Schedule|Stats|TOTW)/);
   assert.match(html, new RegExp(division+' · UFL Season '+season));
  }
 }
});

test('signed-in team shortcuts use the server route; signed-out invite links retain public routing',()=>{
 const element=()=>({attrs:{'data-link':''},hasAttribute(k){return k in this.attrs;},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];}}),cta=element(),hero=element();hero.attrs['data-home-join']='';const team={hidden:true},logout={hidden:true};
 const context=vm.createContext({window:{}});vm.runInContext(read('navigation-ux.js'),context);context.document={querySelectorAll:s=>s==='[data-account-teams],[data-account-signout]'?[team,logout]:[cta,hero]};
 context.window.UFLUX.syncAccountMenu({authenticated:true});assert.equal(cta.href,'/my-teams');assert.equal(hero.href,'/my-teams');assert.equal(cta.hasAttribute('data-link'),false);assert.equal(team.hidden,false);assert.equal(logout.hidden,false);
 context.window.UFLUX.syncAccountMenu({authenticated:false});assert.equal(cta.href,'/contact');assert.equal(hero.textContent,'Join UFL');assert.equal(cta.hasAttribute('data-link'),true);assert.equal(team.hidden,true);assert.equal(logout.hidden,true);
});
test('task overview distinguishes missing evidence, staff review, future fixtures and failed collectors',()=>{
 const leagues=[{id:'test',name:'Test league',collector:{status:'failed'},fixtures:[{id:'missing',stage:'awaiting',attention:true,startsAt:1},{id:'window',stage:'awaiting',attention:false,startsAt:9},{id:'review',stage:'review',attention:true,startsAt:1},{id:'accepted',stage:'accepted',attention:true,startsAt:1},{id:'public',stage:'published',startsAt:1},{id:'next',stage:'scheduled',startsAt:500}]}],before=JSON.stringify(leagues),s=taskSummary(leagues,100);
 assert.deepEqual(s.missing.map(f=>f.id),['missing']);assert.deepEqual(s.review.map(f=>f.id),['review','accepted']);assert.deepEqual(s.upcoming.map(f=>f.id),['next']);assert.equal(s.failed.length,1);assert.equal(JSON.stringify(leagues),before);
});
test('task overview browser and runtime modules remain identical',()=>{
 for(const file of ['league-task-overview.js','league-workshop-ux.js','league-workspace-navigation.js'])assert.equal(read('league-suite-assets/'+file),read('league-suite-runtime/'+file),file);
});

test('a narrow competition row centers its active tab without changing vertical scroll',()=>{const context=vm.createContext({window:{}});vm.runInContext(read('navigation-ux.js'),context);const nav={scrollWidth:700,clientWidth:280,scrollLeft:0,querySelector:()=>({offsetWidth:80,getBoundingClientRect:()=>({left:500})}),getBoundingClientRect:()=>({left:20})};context.window.UFLUX.scrollCompetitionTabs({querySelectorAll:()=>[nav]});assert.equal(nav.scrollLeft,380);});
