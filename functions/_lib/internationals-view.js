import {numericRankings, renderLeaderboards} from '../../assets/league/leaderboards.js';
import {nationalFlag} from './international-flags.js';
import {escape as e,INTERNATIONAL_DIVISIONS,internationalDivisionFor} from './internationals.js';
export const SECTIONS=['overview','teams','schedules','results','standings','stats','totw'];
const path=s=>s==='overview'?'/internationals':'/internationals/'+s;
const flag=t=>nationalFlag(t.id);
const empty=(title,copy)=>'<div class="intl-empty"><span class="section-kicker">UFL Internationals</span><h2>'+e(title)+'</h2><p>'+e(copy)+'</p></div>';
const teamLink=t=>'/internationals/teams/'+t.id;
export function internationalContent(data,section='overview',country=null,manage=false,people=[],params){
 const nav='<header class="competition-context"><div class="competition-context-heading"><div><strong>UFL Internationals</strong><small>FC27 · International calendar</small></div><a href="/league">All competitions →</a></div><nav class="competition-context-tabs intl-tabs" aria-label="Internationals sections">'+SECTIONS.map(s=>'<a data-international-tab="'+s+'" aria-controls="international-section" href="'+path(s)+'"'+(section===s?' aria-current="page"':'')+'>'+({overview:'Overview',teams:'Nations',schedules:'Schedule',results:'Results',standings:'Standings',stats:'Stats',totw:'TOTW'}[s])+'</a>').join('')+'<a href="/pickems?competition=s1-internationals">Pick’ems</a></nav></header>';
 return '<div class="intl-wrap"><div class="intl-breadcrumb"><a href="/league">League</a><span>/</span><a href="/internationals">Internationals</a></div>'+nav+
  '<div id="international-tab-status" class="intl-visually-hidden" role="status"></div><div id="international-section">'+internationalSection(data,section,country,manage,people,params)+'</div></div>';
}
export function internationalSection(data,section,country,manage,people,params=new URLSearchParams()){
 const heroes=section==='overview'?overviewHeader(data):'<header class="intl-section-heading"><span class="section-kicker">UFL Internationals</span><h1>'+e(country?.name||({teams:'The nations',schedules:'International schedule',results:'Match results',standings:'The international table',stats:'International player stats',totw:'International TOTW'}[section]))+'</h1></header>';
 let body='';
 const cards=teams=>'<div class="intl-nations">'+teams.map(t=>'<article class="intl-nation" style="--nation-color:'+e(t.color)+'"><div class="intl-nation-top">'+flag(t)+'<span>'+e(t.id)+'</span></div><h2><a href="'+teamLink(t)+'">'+e(t.name)+'</a></h2><p>'+t.roster.length+' players · National squad</p><ul>'+t.roster.map(p=>'<li>'+(p.profileUrl?'<a href="'+e(p.profileUrl)+'">'+e(p.name)+'</a>':e(p.name))+(manage?'<button class="intl-remove" data-remove-roster="'+e(p.id)+'" aria-label="Remove '+e(p.name)+' from this national roster">Remove</button>':'')+'</li>').join('')+'</ul></article>').join('')+'</div>';
 if(section==='overview')body=competitionOverview(data);
 if(section==='teams')body=cards(country?[country]:data.teams)+(manage?'<details class="intl-admin"><summary>Manage national rosters</summary><p>Add players at any point in the season. This does not move their club membership.</p><form id="intl-add-player"><label>Nation<select name="teamId" required>'+data.teams.map(t=>'<option value="'+e(t.id)+'"'+(country?.id===t.id?' selected':'')+'>'+e(t.name)+'</option>').join('')+'</select></label><label>Existing player<select name="playerId"><option value="">New player / match by entered name</option>'+people.map(p=>'<option value="'+e(p.id)+'">'+e(p.discord_name)+'</option>').join('')+'</select></label><label>Roster display name<input name="name" maxlength="80" placeholder="Required for a new player"></label><button class="intl-button" type="submit">Add to national roster</button></form><p id="intl-admin-status" role="status"></p></details>':'');
 if(section==='schedules')body=(data.windows.length?'<p class="intl-note">'+data.windows.length+' international dates. Intercontinental Cup opponents and kickoff times are listed below; later tournament pairings will follow. All kickoff times are Central.</p>'+(data.source?.kind==='worker'?'':'<p class="intl-source-link"><a href="'+e(data.source?.matchesUrl||'https://ufl.virtualarena.app/competitions/4/seasons/6/matches')+'" target="_blank" rel="noopener noreferrer">Official VA schedule ↗</a></p>')+calendar(data.windows,data):empty('The next international break is taking shape.','Confirmed international windows and fixtures will appear here.'))+(data.windows.length?'':fixtures(data.fixtures.filter(f=>f.status!=='played'),data));
 if(section==='results')body=data.fixtures.some(f=>f.status==='played')?fixtures(data.fixtures.filter(f=>f.status==='played'),data):empty('The first whistle is still to come.','Confirmed match results will appear here once international fixtures have been played and recorded.');
 if(section==='standings')body='<p class="intl-note">'+(data.totals.played?'Overall and regional tables use the same confirmed league results. Cup knockout games do not add league points.':'Overall and regional tables use the same confirmed league results. No matches played yet; nations are listed alphabetically.')+'</p>'+divisionTables(data);
 if(section==='stats'){
  const boards=internationalRankings(data);
  const selected=params.get('stat');
  body=renderLeaderboards(boards,{
   selected, navAttrs:' data-international-link', href:key=>path('stats')+'?stat='+key,
   overviewHref:boards.some(board=>board.key===selected)?path('stats'):null,
   title:'Player leaders', hideTitle:true, description:'Top 10 in each category from confirmed international matches.'
  });
 }
 if(section==='totw')body=data.selections.length?data.selections.map(s=>'<section class="intl-selection"><span class="section-kicker">'+e(s.period_label)+'</span><h2>'+e(s.title)+'</h2><div class="intl-selection-grid">'+s.players.map(p=>'<article class="intl-selection-card"><span>'+e(data.teams.find(t=>t.id===p.teamId)?.name||p.teamId)+'</span><h3>'+e(p.name)+'</h3><p>'+e(p.position||'Outfield')+'</p></article>').join('')+'</div></section>').join(''):'<div class="intl-pitch">'+empty('The international spotlight awaits.','TOTW will celebrate performances from international match windows. Selections will be published after those matches, separately from club TOTW.')+'</div>';
 if(['results','standings','stats'].includes(section)&&data.source?.syncedAt){const updated=section==='stats'?data.source.statsFetchedAt:data.source.syncedAt;body+='<p class="intl-note">'+(updated?(data.source.kind==='worker'?'Updated from UFL results: ':'Last updated from VA: ')+e(new Date(updated).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}))+'. ':'')+(section==='stats'&&data.source.statsStatus==='stale'?'VA player stats are temporarily unavailable; showing the last successful update.':section==='stats'&&data.source.statsStatus==='pending'?'Waiting for VA to publish player stats.':'')+'</p>';}
 const sourceKey={standings:'standingsUrl',stats:'statsUrl',totw:'totwUrl',results:'matchesUrl'}[section];if(sourceKey&&data.source?.[sourceKey])body+='<p class="intl-source-link"><a href="'+e(data.source[sourceKey])+'" target="_blank" rel="noopener noreferrer">View this competition on VA ↗</a></p>';
 return heroes+'<div class="intl-content">'+body+'</div>';
}

const internationalMetrics={
 goals:'Goals',assists:'Assists',rating:'Average match rating',goalContributions:'Goals + assists',
 tacklesPerGame:'Tackles per game',cleanSheets:'Defender clean sheets',apps:'Appearances'
};
function internationalRankings(data){
 const names=new Map(data.teams.map(t=>[t.id,t.name]));
 return numericRankings(data.players,internationalMetrics,p=>({
  name:p.name,team:names.get(p.teamId)||p.teamName,played:p.apps
 }), (number,key)=>key==='rating'?number.toFixed(2):key==='tacklesPerGame'?number.toFixed(1):number);
}
function overviewHeader(data){
 const played=data.totals.played;
 return '<header class="intl-overview-head"><div><h1>Intercontinental Cup</h1><p>'+data.teams.length+' nations · '+played+' '+(played===1?'match':'matches')+' final</p></div>'+
  '<div class="intl-overview-actions"><a class="intl-button" href="'+path('schedules')+'" data-international-link>Schedule →</a><a class="intl-button secondary" href="'+path('teams')+'" data-international-link>Nations & rosters</a></div></header>';
}
function competitionOverview(data){
 const groups=standingsGroups(data).filter(group=>group.teams.length);
 const boards=internationalRankings(data).slice(0,3);
 const resultDate=fixture=>new Date(fixture.playedAt??fixture.startsAt);
 const recent=data.fixtures.filter(f=>f.status==='played').sort((a,b)=>resultDate(b)-resultDate(a)).slice(0,3);
 const standings='<section class="intl-overview-block intl-overview-standings" aria-labelledby="intl-overview-standings"><header class="intl-overview-title"><h2 id="intl-overview-standings">Standings</h2><a href="'+path('standings')+'" data-international-link>Full standings →</a></header>'+
  (groups.length?'<div class="intl-division-grid intl-snapshot-tables">'+groups.map(group=>standingsGroup(data,group,true)).join('')+'</div>':'<p class="intl-note">Standings will appear once nations are registered.</p>')+'</section>';
 const rankings=renderLeaderboards(boards,{
  title:'Stat leaders',limit:3, overviewLabel:'All player stats',overviewHref:path('stats'),
  href:key=>path('stats')+'?stat='+key, navAttrs:' data-international-link',showJumpLinks:false
 });
 const results=recent.length?'<section class="intl-overview-block intl-overview-results" aria-labelledby="intl-overview-results"><header class="intl-overview-title"><h2 id="intl-overview-results">Recent results</h2><a href="'+path('results')+'" data-international-link>All results →</a></header><ul class="intl-recent-results">'+recent.map(f=>
  '<li><small>'+e(resultDate(f).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'America/Chicago'}))+'</small><span>'+e(fixtureName(f.home,data))+'</span><b>'+e(f.homeScore)+' – '+e(f.awayScore)+'</b><span>'+e(fixtureName(f.away,data))+'</span></li>'
 ).join('')+'</ul></section>':'';
 return '<div class="intl-overview-summary">'+standings+rankings+results+'</div>';
}

function fixtureName(side,data){return side?(data.teams.find(t=>t.id===side.id)?.name||side.name):'To be confirmed';}
function kickoff(startsAt){return new Date(startsAt).toLocaleTimeString('en-US',{timeZone:'America/Chicago',hour:'numeric',minute:'2-digit',timeZoneName:'short'});}
function fixtures(list,data){return list.length?'<div class="intl-fixtures">'+list.map(f=>'<article class="intl-fixture"><span>'+e(new Date(f.startsAt).toLocaleString('en-US',{timeZone:'America/Chicago',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}))+'</span><strong>'+e(fixtureName(f.home,data))+' <b>'+(f.status==='played'?e(f.homeScore)+' – '+e(f.awayScore):'vs')+'</b> '+e(fixtureName(f.away,data))+'</strong><small>'+e(f.status==='played'?'Confirmed result':f.status==='review'?'Awaiting score review':'Scheduled')+'</small></article>').join('')+'</div>':'';}
const CENTRAL_DAY=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Chicago',year:'numeric',month:'2-digit',day:'2-digit'});
function dayFixtures(list,data){
 if(!list.length)return '';
 const rounds=new Map();for(const f of list){const key=f.round+'|'+f.startsAt;if(!rounds.has(key))rounds.set(key,[]);rounds.get(key).push(f);}
 return '<details class="intl-date-fixtures"><summary>View '+list.length+' '+(list.length===1?'fixture':'fixtures')+'</summary>'+[...rounds.values()].map(matches=>'<section class="intl-round"><h4>'+e(matches[0].round)+' <span>'+e(kickoff(matches[0].startsAt))+'</span></h4><ul>'+matches.map(f=>'<li><div><span>'+e(fixtureName(f.home,data))+'</span><b>'+(f.status==='played'?e(f.homeScore)+' – '+e(f.awayScore):'vs')+'</b><span>'+e(fixtureName(f.away,data))+'</span></div>'+(f.sourceUrl?'<a href="'+e(f.sourceUrl)+'" target="_blank" rel="noopener noreferrer" aria-label="View '+e(fixtureName(f.home,data))+' versus '+e(fixtureName(f.away,data))+' on VA">VA ↗</a>':'')+'</li>').join('')+'</ul></section>').join('')+'</details>';
}
function calendar(windows,data){
 const fixtureDays=new Map();for(const f of data.fixtures||[]){const date=CENTRAL_DAY.format(new Date(f.startsAt));if(!fixtureDays.has(date))fixtureDays.set(date,[]);fixtureDays.get(date).push(f);}
 const groups=new Map();
 for(const w of windows){const month=w.starts_on.slice(0,7);if(!groups.has(month))groups.set(month,[]);groups.get(month).push(w);}
 const format=(iso,options)=>new Date(iso+'T12:00:00Z').toLocaleDateString('en-US',{...options,timeZone:'UTC'});
 const dateLabel=iso=>format(iso,{weekday:'long',month:'short',day:'numeric'});
 const monthLabel=month=>format(month+'-01',{month:'long',year:'numeric'});
 const nav='<nav class="intl-month-nav" aria-label="Jump to a schedule month">'+[...groups.keys()].map(month=>'<a href="#intl-month-'+e(month)+'">'+e(format(month+'-01',{month:'short'}))+' <span>'+e(month.slice(0,4))+'</span></a>').join('')+'</nav>';
 return nav+'<div class="intl-agenda">'+[...groups].map(([month,days])=>'<section class="intl-agenda-month" id="intl-month-'+e(month)+'" aria-labelledby="intl-heading-'+e(month)+'"><header class="intl-month-heading"><h2 id="intl-heading-'+e(month)+'">'+e(monthLabel(month))+'</h2><span>'+days.length+(days.length===1?' date':' dates')+'</span></header><ol class="intl-agenda-list">'+days.map(w=>{
 const parts=w.name.split(' · '),competition=parts[0],stage=parts.slice(1).join(' · ')||'International matchday';
 const twoLegs=stage.includes('(2 legs)'),stageLabel=stage.replace(' (2 legs)','');
 return '<li><div class="intl-agenda-event"><time class="intl-agenda-date" datetime="'+e(w.starts_on)+'" aria-label="'+e(dateLabel(w.starts_on))+'"><b aria-hidden="true">'+e(w.starts_on.slice(8).replace(/^0/,''))+'</b><span aria-hidden="true">'+e(format(w.starts_on,{weekday:'short'}))+'</span><span class="intl-visually-hidden">'+e(dateLabel(w.starts_on))+'</span></time><div class="intl-agenda-details"><h3>'+e(competition)+'</h3><p>'+e(stageLabel)+'</p>'+(w.ends_on!==w.starts_on?'<p>Through <time datetime="'+e(w.ends_on)+'">'+e(format(w.ends_on,{month:'short',day:'numeric',year:'numeric'}))+'</time></p>':'')+'</div>'+(twoLegs?'<span class="intl-stage-tag">2 legs</span>':'')+'</div>'+dayFixtures(fixtureDays.get(w.starts_on)||[],data)+'</li>';
 }).join('')+'</ol></section>').join('')+'</div>';
}
function standingsGroups(data){
 const divisions=data.divisions||INTERNATIONAL_DIVISIONS;
 const groups=divisions.map(d=>({...d,teams:data.teams.filter(t=>(t.divisionId||internationalDivisionFor(t.id))===d.id)}));
 const unassigned=data.teams.filter(t=>!divisions.some(d=>d.id===(t.divisionId||internationalDivisionFor(t.id))));
 if(unassigned.length)groups.push({id:'unassigned',name:'Division to be confirmed',teams:unassigned});
 return groups;
}
function divisionTables(data){
 const groups=standingsGroups(data);
 return '<div class="intl-overall">'+standingsGroup(data,{id:'overall',name:'Overall Standings',teams:data.teams})+'</div><div class="intl-division-grid">'+groups.filter(g=>g.teams.length).map(g=>standingsGroup(data,g)).join('')+'</div>';
}
function standingsGroup(data,group,compact=false){
 const ids=new Set(group.teams.map(t=>t.id));
 const members=new Map(group.teams.map(t=>[t.id,t]));
 const ranked=data.standings.filter(r=>ids.has(r.id));
 const rows=compact?ranked.slice(0,5):ranked;
 const columns=compact?[['played','P'],['goalDifference','GD'],['points','PTS']]:[
  ['played','P'],['wins','W'],['draws','D'],['losses','L'],['goalsFor','GF'],['goalsAgainst','GA'],['goalDifference','GD'],['points','PTS']
 ];
 const heading=compact?'h3':'h2';
 return '<section class="intl-division" aria-labelledby="intl-division-'+e(group.id)+'"><header class="intl-division-heading">'+
  (compact?'':'<span class="section-kicker">Intercontinental Cup · League stage</span>')+
  '<'+heading+' id="intl-division-'+e(group.id)+'">'+e(group.name)+'</'+heading+'>'+
  (compact?'':'<span class="intl-division-count">'+group.teams.length+' nations</span>')+
  '</header><div class="intl-table-scroll" role="region" aria-label="'+e(group.name)+' standings" tabindex="0"><table class="intl-table">'+
  '<caption class="intl-visually-hidden">'+e(group.name)+' standings</caption><thead><tr><th scope="col">Nation</th>'+
  columns.map(([,label])=>'<th scope="col">'+label+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>{
   const team=members.get(row.id);
   return '<tr><th scope="row"><a href="'+teamLink(team)+'" data-international-link>'+flag(team)+e(team.name)+'</a></th>'+
    columns.map(([key])=>'<td>'+e(row[key])+'</td>').join('')+'</tr>';
  }).join('')+'</tbody></table></div></section>';
}
