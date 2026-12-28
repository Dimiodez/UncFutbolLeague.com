import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');
const header=html=>html.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0].replace(/\s+/g,' ').trim();

test('every Suite page preserves the complete homepage header before JavaScript loads',()=>{
 const expected=header(read('index.html'));assert(expected);
 for(const name of ['league-workshop','ea-clubs','league-dashboard','league-join','league-centre']){
  const html=read('league-suite-assets/'+name+'.html');
  assert.equal(header(html),expected,name);
  assert.match(html,/data-standalone-navigation="true"/);
  assert.match(html,/href="\/styles\.css/);
  assert.match(html,/src="\/navigation-ux\.js/);
  assert.match(html,name==='league-centre'?/id="main"/:/id="workshop-main"/);
 }
 const brand=read('league-suite-assets/league-workshop-brand.js');
 assert.doesNotMatch(brand,/createElement\('header'\)|workshop-public-links|workshop-site-links|workshop-theme-label/);
 assert.doesNotMatch(read('league-suite-assets/league-workshop-brand.css'),/\.site-header|\.brand[\s.{>]/);
 assert.equal(brand,read('league-suite-runtime/league-workshop-brand.js'));
});

test('Suite first paint does not advertise an unsecured preview or a broken EA route',()=>{
 const html=read('league-suite-assets/league-workshop.html');
 assert.match(html,/<h1>League Suite<\/h1>/);
 assert.doesNotMatch(html,/No login needed|not an access-controlled|league-suite\/league-suite\//);
});

test('League landing exposes the private Suite entry only after successful access checks',async()=>{
 const app=read('app.js'),start=app.indexOf('async function hydrateAccount()');
 const hydrate=app.slice(start,app.indexOf('  let adminNav',start))+'\n}';
 for(const [role,allowed,status,expected] of [['owner',true,200,true],['admin',true,200,true],['admin',false,200,false],['owner',true,403,false],['member',true,200,false],[null,true,200,false]]){
  const entry={hidden:true,isConnected:true,innerHTML:'',replaceChildren(){this.innerHTML='';}};
  const account={},menu={links:[],append(link){this.links.push(link);}};
  const document={querySelector(s){return s==='#account-nav'?account:s==='[data-league-suite-entry]'?entry:menu;},querySelectorAll(){return[];},createElement(){return {dataset:{}};}};
  const state={authenticated:!!role,user:role?{role,displayName:'QA user'}:null};
  const context=vm.createContext({window:{},getAuthState:async()=>state,fetch:async()=>({ok:status===200,json:async()=>({allowed})})});
  vm.runInContext(read('navigation-ux.js'),context);context.document=document;
  await vm.runInContext(hydrate+'\nhydrateAccount();',context);
  assert.equal(!entry.hidden,expected,role+' '+allowed+' '+status);
  assert.equal(menu.links.length,expected?1:0);
  if(expected){assert.match(entry.innerHTML,/href="\/league-suite"/);assert.doesNotMatch(entry.innerHTML,/data-link/);}
 }
});

import {registrationTeamRows} from '../league-suite-assets/league-workspace-status.js';

test('new leagues render an empty registration list without looking up an EA club',()=>{
 assert.equal(registrationTeamRows([]),'<li>No teams registered yet.</li>');
 const teams=[{name:'A & B'},{name:'Manual',eaClubId:'41'},{name:'Linked',eaClubId:'42',eaClubLink:{id:'42'}},{name:'Changed',eaClubId:'43',eaClubLink:{id:'44'}}];
 assert.equal(registrationTeamRows(teams),[
  '<li><strong>A &amp; B</strong> · EA club not linked</li>',
  '<li><strong>Manual</strong> · EA club 41 (not verified)</li>',
  '<li><strong>Linked</strong> · EA club 42 · Linked from EA search</li>',
  '<li><strong>Changed</strong> · EA club 43 (not verified)</li>'
 ].join(''));
});
