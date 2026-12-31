import {test} from 'node:test';
import assert from 'node:assert/strict';
import {numericRankings, renderLeaderboards} from '../assets/league/leaderboards.js';
import {internationalSection} from '../functions/_lib/internationals-view.js';

const players=Array.from({length:12},(_,i)=>({
 name:'Player '+(i+1),teamId:'ENG',apps:3,goals:12-i,assists:i===0?null:i
}));

test('leaderboard snapshots stop at ten and full rankings keep all recorded entries',()=>{
 const boards=numericRankings(players,{goals:'Goals',assists:'Assists'},p=>({name:p.name,played:p.apps}),n=>n);
 const options={href:key=>'/stats?sort='+key,overviewHref:'/stats'};
 const summary=renderLeaderboards(boards,options);
 assert.equal((summary.match(/<li>/g)||[]).length,20);
 assert.match(summary,/View all 12 rankings for Goals/);
 assert.match(summary,/aria-label="Stats categories"/);
 assert.match(summary,/href="\/stats" data-link aria-current="page">Stats overview/);
 assert.match(summary,/href="\/stats\?sort=assists" data-link>Assists/);
 assert.match(summary,/href="\/stats\?sort=assists"/);
 const full=renderLeaderboards(boards,{...options,selected:'goals',overviewHref:'/stats'});
 assert.equal((full.match(/<li>/g)||[]).length,12);
 assert.match(full,/href="\/stats\?sort=goals" data-link aria-current="page">Goals/);
 assert.match(full,/href="\/stats\?sort=assists" data-link>Assists/);
 assert.match(full,/<strong>Player 12<\/strong>/);
 assert.doesNotMatch(full,/<h3>Assists<\/h3>/);
 assert.equal(boards[1].rows.length,11);
 assert.equal(boards[1].rows[0].name,'Player 12');
});

test('international overview shows regional standings and stat leaders, with rosters on Nations',()=>{
 const data={
  teams:[
   {id:'ENG',name:'England',roster:[{name:'Roster example'}]},
   {id:'USA',name:'USA',roster:[]}
  ],
  players,
  standings:[{id:'ENG',played:2,goalDifference:3,points:6},{id:'USA',played:2,goalDifference:0,points:2}],
  totals:{played:4},
  fixtures:[
   {startsAt:'2027-01-01T01:00:00Z',status:'played',home:{id:'ENG'},away:{id:'USA'},homeScore:1,awayScore:0},
   {startsAt:'2027-01-05T01:00:00Z',status:'played',home:{id:'ENG'},away:{id:'USA'},homeScore:3,awayScore:0}
  ]
 };
 const markup=internationalSection(data,'overview');
 for(const label of ['European Division','Americas Division','Stat leaders','Full standings','All player stats','Recent results'])assert.ok(markup.includes(label));
 assert.ok(markup.indexOf('3 – 0')<markup.indexOf('1 – 0'));
 assert.doesNotMatch(markup,/Roster example/);
 assert.match(internationalSection(data,'teams'),/Roster example/);
 const detailed=internationalSection(data,'stats',null,false,[],new URLSearchParams('stat=goals'));
 assert.match(detailed,/<strong>Player 12<\/strong>/);
});

test('archived stats links show snapshots unless the reader opens a full ranking',async t=>{
 const records=players.map((p,i)=>[i+1,p.name,'England',p.apps,p.goals]);
 const {showArchive}=await import('../assets/archives/season-archive.js');
 t.mock.method(globalThis,'fetch',async()=>Response.json({
  players:{goals:{label:'Goals',rows:records},average_match_rating:{label:'Average match rating',rows:records}}
 }));
 const original=globalThis.location;
 try{
  const render=async path=>{
   globalThis.location=new URL(path,'https://ufl.test');
   const body={innerHTML:'',isConnected:true};
   await showArchive({isConnected:true,querySelector:()=>body},'10v10','stats',location.searchParams,location.pathname==='/stats');
   return body.innerHTML;
  };
  for(const path of [
   '/stats?season=2&division=10v10&stat=goals',
   '/stats?season=2&division=10v10#stats-rating',
   '/archives?division=10v10&view=stats'
  ]){
   const snapshot=await render(path);
   assert.match(snapshot,/class="rankings-grid"/);
   assert.equal((snapshot.match(/<li>/g)||[]).length,20);
   assert.match(snapshot,/stat=goals&amp;rankings=full/);
  }
  const full=await render('/archives?division=10v10&view=stats&stat=goals&rankings=full');
  assert.match(full,/class="rankings rankings-detail"/);
  assert.equal((full.match(/<li>/g)||[]).length,12);
 assert.match(full,/href="\/archives\?division=10v10&amp;view=stats" data-link>Stats overview/);
 assert.match(full,/rankings=full" data-link aria-current="page">Goals/);
 }finally{
  if(original===undefined)delete globalThis.location;
  else globalThis.location=original;
 }
});
