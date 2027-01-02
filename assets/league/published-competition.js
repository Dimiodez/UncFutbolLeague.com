import {numericRankings, renderLeaderboards} from './leaderboards.js?v=stats-category-tabs';

const metrics={goals:'Goals',assists:'Assists',rating:'Average match rating',apps:'Appearances',shots:'Shots',shotsOnTarget:'Shots on target',passes:'Pass attempts',passesCompleted:'Completed passes',passAccuracy:'Pass accuracy',tackles:'Tackles',tacklesWon:'Tackles won',tackleAccuracy:'Tackle success rate',interceptions:'Interceptions',saves:'Saves',yellowCards:'Yellow cards',redCards:'Red cards',manOfTheMatch:'MOTM awards'};
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const panel=(title,body)=>'<section class="competition-panel"><h2>'+esc(title)+'</h2>'+body+'</section>';
// Cell content is composed of escaped text and links created below.
function table(head,rows){return '<div class="table-wrap" tabindex="0"><table><thead><tr>'+head.map(v=>'<th scope="col">'+esc(v)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i===0?'<th scope="row">'+v+'</th>':'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
const formatStat=(number,key)=>key==='rating'?number.toFixed(2):key.endsWith('Accuracy')?number.toFixed(1)+'%':number;
const value=(p,k)=>p[k]==null?'—':esc(formatStat(p[k],k));
export function renderPublished(root,season,view,params,meta,nav){
 const division=season.division,base='?season='+(season.token||'3')+'&division='+division;
 const href=(path,extra='')=>path+base+extra;
 const link=(path,label,extra='')=>'<a href="'+esc(href(path,extra))+'" data-link>'+esc(label)+'</a>';
 const inactive=new Set(season.inactiveClubs||[]);
 const clubs=Object.entries(season.teams).filter(([id])=>!inactive.has(id)),people=season.players,rosters=season.rosters||{};
 const club=id=>link('/clubs/'+encodeURIComponent(id),season.teams[id]?.[0]||'Club');
 const player=p=>link('/players/'+encodeURIComponent(p.profile),p.name);
 const rows=season.standings,all=season.weeks.flatMap(w=>w.matches.map(m=>({m,week:w.week})));
 const latest=all.filter(g=>g.m[3]!=null).sort((a,b)=>b.m[5]-a.m[5]);
 const pending=all.filter(g=>g.m[3]==null).sort((a,b)=>(a.m[5]??Infinity)-(b.m[5]??Infinity));
 const time=stamp=>stamp?new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:window.UFLTime?.zone?.()||season.timeZone}).format(stamp*1000):'Date pending';
 const matches=(games,empty)=>games.length?'<div class="published-fixtures">'+games.map(({m,week})=>'<article><small>'+link('/schedules','Matchday '+week,'&matchday='+week)+' · '+esc(time(m[5]))+'</small><div>'+club(m[1])+link('/schedules',m[3]==null?'vs':m[3]+' – '+m[4],'&match='+m[0])+club(m[2])+'</div></article>').join('')+'</div>':'<p>'+empty+'</p>';
 const standings=(records,short=false)=>records.length?table(short?['#','Club','P','GD','Pts']:['#','Club','P','W','D','L','GF','GA','GD','Pts'],records.map((r,i)=>[String(i+1),club(r[0]),...(short?[r[1],r[7],r[8]]:r.slice(1)).map(esc)])):'<p>Standings will appear as clubs register.</p>';
 const groups=season.divisionGroups||[];
 const divisionTable=(group,short=false)=>{const selected=rows.filter(row=>group.teamIds.includes(row[0]));return standings(short?selected.slice(0,5):selected,short);};
 const overviewTables=groups.length?groups.map(group=>'<h3>'+esc(group.label)+'</h3>'+divisionTable(group,true)).join(''):standings(rows.slice(0,5),true);
 const leaders=(list,k)=>list.filter(p=>Number.isFinite(p[k])).sort((a,b)=>b[k]-a[k]||a.name.localeCompare(b.name));
 const line=p=>[player(p),club(p.teamId),value(p,'apps'),value(p,'goals'),value(p,'assists'),value(p,'rating')];
 const clubPath=view.startsWith('clubs/'),playerPath=view.startsWith('players/');
 let title=({overview:season.name,standings:'Standings',stats:'Player stats',clubs:'Clubs',players:'Players'})[view],body='';
 if(view==='overview'){
  const next=pending.find(g=>g.m[5]&&g.m[5]>=Date.now()/1000-3*3600)||pending[0];
  const scorers=leaders(people,'goals').slice(0,5);
  body='<div class="competition-layout"><div class="competition-main">'+panel(next?'Matchday '+next.week:'Next matchnight',matches(next?pending.filter(g=>g.week===next.week):[],'Fixtures will appear after scheduling.')+link('/schedules','Full schedule →'))+panel('Recent results',matches(latest.slice(0,5),'Results will appear once accepted.'))+'</div><aside class="competition-main">'+panel('Standings',overviewTables+link('/standings','Full standings →'))+panel('Top scorers',scorers.length?table(['Player','Goals'],scorers.map(p=>[player(p),value(p,'goals')]))+link('/stats','All player stats →'):'<p>Player totals will appear after verified appearances.</p>')+'</aside></div>';
 }else if(view==='match'){
  const game=all.find(g=>String(g.m[0])===params.get('match'));title='Match details';
  if(!game)body='<p>This fixture is unavailable.</p>';
  else{
   const {m,week}=game,winner=season.matchAwards?.[m[0]];
   title=season.teams[m[1]][0]+' vs '+season.teams[m[2]][0];
   body=panel(m[3]==null?'Upcoming':m[3]+' – '+m[4],'<p>'+esc(time(m[5]))+' · '+link('/schedules','Matchday '+week,'&matchday='+week)+'</p>'+(winner?'<p>★ Man of the Match · '+esc(winner.name)+'</p>':''));
   for(const id of [m[1],m[2]]){
    const sheet=(season.report?.players||[]).filter(p=>p.teamId===id);
    body+=panel(season.teams[id][0],sheet.length?table(['Player','Pos','Rating','G','A','Shots','Passes','Tackles','Saves'],sheet.map(p=>[player(p),esc(p.position),...['rating','goals','assists','shots','passes','tackles','saves'].map(k=>value(p,k))])):'<p>Verified match statistics will appear here.</p>');
   }
  }
 }else if(view==='standings')body=groups.length?groups.map(group=>panel(group.label,divisionTable(group))).join(''):panel('League table',standings(rows));
 else if(view==='stats'){
  const boards=numericRankings(people,metrics,p=>({
   name:p.name, href:href('/players/'+encodeURIComponent(p.profile)),
   team:season.teams[p.teamId]?.[0], teamHref:season.teams[p.teamId]?href('/clubs/'+encodeURIComponent(p.teamId)):null,
   played:p.apps
  }),formatStat);
  const selected=params.get('sort');
  body=renderLeaderboards(boards,{
   selected, href:key=>href('/stats','&sort='+key), overviewHref:href('/stats'),
   title:'Player leaders', hideTitle:true, description:'Top 10 in each category from verified match appearances.'
  });
 }else if(view==='clubs'){
  body=panel('Registered clubs',clubs.length?table(['Club','Played','Points'],clubs.map(([id])=>{const r=rows.find(r=>r[0]===id);return [club(id),esc(r?.[1]??0),esc(r?.[8]??0)];})):'<p>Teams will appear as they register.</p>');
 }else if(view==='players'){
  body=panel('Match appearances',people.length?table(['Player','Club','Apps','Goals','Assists','Avg rating'],[...people].sort((a,b)=>a.name.localeCompare(b.name)).map(line)):'<p>Player statistics will appear after verified match appearances.</p>');
  const members=clubs.flatMap(([id])=>(rosters[id]||[]).map(n=>[esc(n),club(id)]));
  if(members.length)body=panel('Registered players',table(['Player','Club'],members))+body;
 }else if(clubPath){
  const id=view.slice(6),team=season.teams[id],roster=rosters[id]||[],squad=people.filter(p=>p.teamId===id),record=rows.find(r=>r[0]===id);
  title=team?.[0]||'Club unavailable';
  if(team){const games=all.filter(({m})=>m[1]===id||m[2]===id);
   const join=meta?.registeredClubs?.find(row=>row.teamId===id)?.joinUrl;
   body=panel('Season record',record?table(['P','W','D','L','GF','GA','GD','Pts'],[record.slice(1).map(esc)]):'')+
    (inactive.has(id)?'<p class="section-kicker">Dissolved club · Historical records</p>':panel('Squad',(roster.length?'<ul>'+roster.map(n=>'<li>'+esc(n)+'</li>').join('')+'</ul>':'<p>No registered players listed yet.</p>')+(join?'<p>'+esc(division)+' · '+esc(season.seasonName)+'</p><a class="button button-secondary" href="'+esc(join)+'">Request to join</a>':'')))+
    panel('Player stats',squad.length?table(['Player','Club','Apps','Goals','Assists','Avg rating'],squad.map(line)):'<p>No verified appearances yet.</p>')+panel('Fixtures & results',matches(games,'Fixtures will appear after scheduling.'));}
 }else if(playerPath){
  const p=people.find(p=>p.profile===view.slice(8));title=p?.name||'Player unavailable';
  if(p)body=panel('Season statistics','<p>'+club(p.teamId)+(p.position?' · '+esc(p.position):'')+'</p>'+table(['Statistic','Total'],Object.entries(metrics).map(([k,label])=>[label,value(p,k)])));
 }
 const registrationActions=view==='overview'&&meta&&(meta.registration||meta.registeredClubs?.some(club=>club.joinUrl))?
  '<div class="competition-registration-actions" aria-label="Season registration">'+
  (meta.registration&&meta.applyUrl?'<div><span>Team managers</span><a class="button button-primary" href="'+esc(meta.applyUrl)+'">Apply with my team</a></div>':'')+
  '<div><span>Players</span><a class="button button-secondary" href="/my-teams?division='+esc(division)+'#find-team">Find my team</a></div></div>':'';
 root.innerHTML='<div class="published-competition">'+(view==='stats'&&!nav?'':'<p class="section-kicker">'+esc(season.seasonName)+' · '+division+'</p>')+'<h1 class="competition-page-title">'+esc(title)+'</h1>'+nav+registrationActions+body+'</div>';
 if(view==='stats')globalThis.UFLUX?.scrollCompetitionTabs(root);
}
