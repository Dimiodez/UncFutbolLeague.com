import {renderLeaderboards} from '../league/leaderboards.js';

const base='/assets/archives/season-2/';
const cache=new Map();
const safe=value=>String(value??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function data(key,path=base+key+'.json'){
 if(!cache.has(key))cache.set(key,fetch(path).then(r=>{if(!r.ok)throw Error('Unavailable');return r.json()}).catch(e=>{cache.delete(key);throw e}));
 return cache.get(key);
}
const url=(division,view)=>'/archives?division='+division+'&view='+view;
const link=(href,label,active=false)=>'<a class="tab '+(active?'active':'')+'" '+(active?'aria-current="page"':'')+' href="'+href+'" data-link>'+label+'</a>';
function table(headers,rows,label){
 return '<div class="table-wrap" style="overflow-x:auto;max-width:100%" tabindex="0" role="region" aria-label="'+safe(label)+'"><table><caption class="sr-only">'+safe(label)+'</caption><thead><tr>'+headers.map(h=>'<th scope="col">'+safe(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i===0?'<th scope="row">'+safe(v)+'</th>':'<td>'+safe(v)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
async function report(container,division,match){
 try{
 const rows=(await data(division+'-round-'+match.round))[match.id];
 if(!container.isConnected)return;
 const headers=['Player','Pos',...rows.columns.map(c=>c[1])];
 const display=value=>value===true?'Yes':value===false?'No':value;
 const note=division==='6v6'&&[135,139].includes(match.id)?'<p>VA recorded a 3–0 forfeit. UFL staff recorded a 1–0 win for '+safe(match.hs?match.home:match.away)+'.</p>':'';
 container.innerHTML=note+['home','away'].map(side=>'<h4>'+safe(match[side])+'</h4>'+(rows[side].length?table(headers,rows[side].map(row=>row.map(display)),match[side]+' match statistics'):'<p>VA published no individual statistics for this side.</p>')).join('');
 }catch{retry(container,()=>report(container,division,match))}
}
function retry(host,action){
 if(!host.isConnected)return;
 host.innerHTML='<p>Archive data could not be loaded. <button type="button">Try again</button></p>';
 host.querySelector('button').onclick=action;
}
export async function showArchive(root,division,view,params,inCompetition=false){
 const views={standings:'Standings',results:'Match results',stats:'Player & team stats'};
 const active=Object.hasOwn(views,view)?view:'standings';
 const nav='<nav class="tabs" aria-label="Season 2 division">'+['6v6','10v10'].map(d=>link(url(d,active),d,d===division)).join('')+'</nav><nav class="tabs" aria-label="Archived competition sections">'+Object.entries(views).map(([v,label])=>link(url(division,v),label,v===active)).join('')+'</nav>';
 const page=location.pathname;
 const filterUrl=(filters)=>{
  const query=new URLSearchParams(params);
  if(!inCompetition){query.set('division',division);query.set('view',active);}
  for(const [key,value] of Object.entries(filters))if(value==null)query.delete(key);else query.set(key,value);
  return page+'?'+query;
 };
 root.innerHTML=(inCompetition?'':active==='stats'?'<div class="archive-stats-nav">'+nav+'</div>':nav)+'<div data-archive-content aria-live="polite">Loading '+safe(views[active])+'…</div>'+(inCompetition?'':'<nav class="directory-extras" aria-label="More from this season">'+link('/teams?season=2&division='+division,'Clubs')+link('/players?season=2&division='+division,'Players')+link('/totw?season=2&division='+division,'Awards')+link('/pickems?season=2&division='+division,'Pick’ems')+link('/standings?season=1&division=6v6','Season 1 archive')+link('/season','Current competitions')+'</nav>');
 const body=root.querySelector('[data-archive-content]');
 try{
 if(active==='stats'){
 const stats=await data(division+'-stats');if(!root.isConnected)return;
 const kind=params.get('kind')==='teams'?'teams':'players';
 const players=kind==='players';
 const boards=Object.entries(stats[kind]||{}).map(([key,board])=>({
  key, label:key==='goals_and_assists'?'Goals + assists':board.label,
  rows:board.rows.map(([rank,name,team,played,value])=>({rank,name,team,played,value}))
 }));
 const defaultOrder=['goals','assists','average_match_rating'];
 const top=defaultOrder.flatMap(key=>boards.filter(board=>board.key===key));
 const ordered=[...top,...boards.filter(board=>!defaultOrder.includes(board.key))];
 const legacyStat=({ratings:'average_match_rating',rating:'average_match_rating'})[location.hash.replace('#stats-','')];
 const selected=params.get('stat')||legacyStat;
 const scopeLink=(value,label)=>'<a href="'+safe(filterUrl({kind:value==='players'?null:value,stat:null}))+'" data-link'+(value===kind?' aria-current="page"':'')+'>'+label+'</a>';
 body.innerHTML='<nav class="rankings-scope" aria-label="Statistics scope">'+scopeLink('players','Player stats')+scopeLink('teams','Team stats')+'</nav>'+
  renderLeaderboards(ordered,{
   selected, href:key=>filterUrl({kind:players?null:kind,stat:key}),
   overviewHref:ordered.some(b=>b.key===selected)?filterUrl({kind:players?null:kind,stat:null}):null,
   title:players?'Player leaders':'Team rankings', hideTitle:true,
   description:'Top 10 in each category from the final Season 2 records.'
  });
 return;
 }
 const season=await data(division);if(!root.isConnected)return;
 if(active==='standings'){
 body.innerHTML='<p class="season-chip">'+safe(season.standings[0].name)+' · Season 2 champions</p>'+table(['Rank','Club','P','W','D','L','GF','GA','GD','Pts'],season.standings.map((r,i)=>[i+1,r.name,...r.values]),division+' final standings');return;
 }
 const rounds=[...new Set(season.matches.map(m=>m.round))].sort((a,b)=>a-b);
 const schedule=await data('s2-'+division,'/pickems-app/seasons/s2-'+division+'.json');
 if(!root.isConnected)return;
 const matchdays=new Map(schedule.weeks.map(day=>[String(day.week),new Set(day.matches.map(match=>match[0]))]));
 body.innerHTML='<label>Show results <select aria-label="Show results"><option value="all">All results</option><optgroup label="Matchdays">'+
  [...matchdays.keys()].map(n=>'<option value="day-'+n+'">Matchday '+n+'</option>').join('')+'</optgroup><optgroup label="Rounds">'+
  rounds.map(n=>'<option value="round-'+n+'">Round '+n+'</option>').join('')+'</optgroup></select></label><div data-results></div>';
 const select=body.querySelector('select'),round=Number(params.get('round')),day=params.get('matchday');
 select.value=rounds.includes(round)?'round-'+round:day==='all'?'all':matchdays.has(day)?'day-'+day:'round-'+rounds.at(-1);
 const draw=()=>{
  const [mode,number]=select.value.split('-'),ids=matchdays.get(number);
  const matches=season.matches.filter(m=>mode==='all'||(mode==='day'?ids.has(m.id):m.round===Number(number)));
  const container=body.querySelector('[data-results]');
  container.innerHTML=matches.map(m=>'<details class="archive-match"><summary>'+safe(m.home)+' <strong>'+m.hs+' – '+m.as+'</strong> '+safe(m.away)+(m.forfeit?' · Forfeit':'')+'</summary><p>Round '+m.round+' · '+safe(window.UFLTime?.format(m.kickoff*1000)||new Date(m.kickoff*1000).toLocaleString())+'</p><div data-report>Loading match report…</div></details>').join('');
  container.querySelectorAll('details').forEach((el,i)=>{el.ontoggle=()=>{if(el.open){el.ontoggle=null;report(el.querySelector('[data-report]'),division,matches[i]);}}});
 };
 select.onchange=()=>{
  const [mode,number]=select.value.split('-');
  history.replaceState(history.state,'',filterUrl({round:mode==='round'?number:null,matchday:mode==='all'?'all':mode==='day'?number:null}));
  draw();
 };
 draw();
 }catch{retry(body,()=>showArchive(root,division,view,params,inCompetition))}
}
