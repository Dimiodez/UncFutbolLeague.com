import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const read=file=>fs.readFileSync(new URL('../'+file,import.meta.url),'utf8');

test('archived competition links normalize before building the page heading and ballot',()=>{
 const window={},context=vm.createContext({window,URLSearchParams});
 vm.runInContext(read('pickems-app/location.js'),context);
 const {competitionParams,normalizeCompetition}=window.UFLPickemsLocation;
 const origin=new URLSearchParams('competition=s2-10v10&matchday=4');
 assert.equal(normalizeCompetition(origin),true);
 assert.equal(origin.get('season'),'2');
 assert.equal(origin.get('division'),'10v10');
 assert.equal(origin.get('matchday'),'4');
 assert.equal(competitionParams('s1-internationals').toString(),'competition=s1-internationals');
 assert.equal(competitionParams('sleague_new-id-6v6').get('season'),'league_new-id');
 assert.equal(competitionParams('s2-10v10&redirect=x'),null);
});

for(const [division,first,total] of [['6v6',10,90],['10v10',8,56]])test(division+' archive retains explicit matchdays, individual rounds and all finals',async()=>{
 const {showArchive}=await import('../assets/archives/season-archive.js');
 const select={value:''},results={innerHTML:'',querySelectorAll:()=>[]};
 const body={querySelector:selector=>selector==='select'?select:results};
 const root={isConnected:true,querySelector:()=>body};
 let url;
 const old={fetch:global.fetch,location:global.location,history:global.history,window:global.window};
 Object.assign(global,{location:{pathname:'/schedules'},history:{replaceState:(state,title,path)=>{url=path;}},window:{},
  fetch:async path=>Response.json(JSON.parse(read(path.slice(1))))});
 try{
  await showArchive(root,division,'results',new URLSearchParams('season=2&type='+division+'&matchday=1'),true);
  assert.equal(select.value,'day-1');
  assert.equal((results.innerHTML.match(/<summary>/g)||[]).length,first);
  select.value='all';select.onchange();
  assert.equal((results.innerHTML.match(/<summary>/g)||[]).length,total);
  assert.match(url,/matchday=all/);
  select.value='round-2';select.onchange();
  assert.match(url,/round=2/);
  assert.doesNotMatch(url,/matchday=/);
  assert.match(results.innerHTML,/Round 2/);
 }finally{Object.assign(global,old);}
});

test('concurrent current-season requests use one validated response and retry after throttling',async()=>{
 let requests=0,limited=true;
 const context=vm.createContext({window:{},AbortSignal,Date,fetch:async()=>{
  requests++;
  return limited?new Response('<h1>Rate limit</h1>',{status:429}):Response.json({seasons:[{series:'10v10'}]});
 }});
 vm.runInContext(read('season-competitions.js'),context);
 const fetchActive=()=>vm.runInContext('activeUflSeasons("10v10")',context);
 const [first,second]=await Promise.allSettled([fetchActive(),fetchActive()]);
 assert.equal(first.status,'rejected');
 assert.equal(second.status,'rejected');
 assert.equal(requests,1);
 limited=false;
 assert.equal((await fetchActive())[0].series,'10v10');
 assert.equal((await fetchActive()).length,1);
 assert.equal(requests,2);
});

test('series detail fetches its own payload after the homepage requested the summary',async()=>{
 const requests=[];
 const context=vm.createContext({window:{},AbortSignal,Date,fetch:async url=>{
  requests.push(url);
  return Response.json({seasons:url.endsWith('series=6v6')?[{series:'6v6',clubs:['A','B'],fixtures:[]}]:[{series:'6v6'}]});
 }});
 vm.runInContext(read('season-competitions.js'),context);
 assert.equal((await vm.runInContext('activeUflSeasons()',context))[0].clubs,undefined);
 const [a,b]=await Promise.all([vm.runInContext('activeUflSeasons("6v6")',context),vm.runInContext('activeUflSeasons("6v6")',context)]);
 assert.deepEqual(a[0].clubs,['A','B']);
 assert.equal(a,b);
 assert.deepEqual(requests,['/api/league/active-seasons','/api/league/active-seasons?series=6v6']);
});

test('a fresh current-season snapshot survives brief throttling and expires on a sustained outage',async()=>{
 let now=1000000,limited=false;
 const context=vm.createContext({AbortSignal,Date:{now:()=>now},fetch:async()=>limited?
  new Response('',{status:429}):Response.json({seasons:[{series:'10v10',leagueId:'s3-10v10'}]})});
 vm.runInContext(read('season-competitions.js'),context);
 const lookup=(series='')=>vm.runInContext('activeUflSeasons('+JSON.stringify(series)+')',context);
 const original=await lookup();
 limited=true;
 now+=31000;
 assert.equal(await lookup(),original);
 await assert.rejects(lookup('10v10'),/Active seasons unavailable/);
 now+=300000;
 await assert.rejects(lookup(),/Active seasons unavailable/);
});
