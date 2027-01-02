const uflSeasonCards = [
  {id:'6v6',overview:'/competitions/6v6',name:'UNC Fútbol League 6v6',label:'6v6 · Season 2',schedule:'/schedules?season=2&type=6v6',table:'/standings?season=2&division=6v6',official:'https://ufl.virtualarena.app/competitions/1/seasons/2'},
  {id:'10v10',overview:'/competitions/10v10',name:'UNC Fútbol League 10v10',label:'10v10 · UFL Season 2',providerSeason:'Virtual Arena Season 1',schedule:'/schedules?season=2&type=10v10',table:'/standings?season=2&division=10v10',official:'https://ufl.virtualarena.app/competitions/3/seasons/5'},
  {id:'international',overview:'/internationals',name:'UFL Intercontinental Cup',label:'Internationals · Season 1',schedule:'/internationals/schedules',table:'/internationals/standings',official:'https://ufl.virtualarena.app/competitions/4/seasons/6'},
];
const uflSeasonStatuses = {registration:'Registrations open',ongoing:'In progress',upcoming:'Upcoming',complete:'Completed'};

function fetchUflSeasonStatuses() {
  return fetch('/pickems-app/seasons/competition-status.json',{cache:'no-store'})
    .then(response => response.ok ? response.json() : {});
}

const activeSeasonRequests=new Map();
const activeSeasonSnapshots=new Map();
async function activeUflSeasons(series=''){
 if(series&&!['6v6','10v10','international'].includes(series))return [];
 const key=series;
 const cached=activeSeasonRequests.get(key);
 if(cached&&Date.now()<cached.expires)return cached.promise;
 const entry={expires:Infinity};
 const url='/api/league/active-seasons'+(key?'?series='+encodeURIComponent(key):'');
 entry.promise=fetch(url,{signal:AbortSignal.timeout(10000)})
  .then(async response=>{
   if(!response.ok)throw Error('Active seasons unavailable');
   const {seasons}=await response.json();
   if(!Array.isArray(seasons))throw Error('Invalid active season response');
   const now=Date.now();
   entry.expires=now+30000;
   activeSeasonSnapshots.set(key,{seasons,expires:now+300000});
   return seasons;
  }).catch(error=>{
   activeSeasonRequests.delete(key);
   const snapshot=activeSeasonSnapshots.get(key);
   if(snapshot?.seasons.length&&Date.now()<snapshot.expires)return snapshot.seasons;
   throw error;
  });
 activeSeasonRequests.set(key,entry);
 return entry.promise;
}
function nativeSeasonToken(input){
 return input==='3'||/^league_[\w-]{1,80}$/.test(input||'')?input:null;
}
function currentDomesticRoute(path,params){
 const competition=path.match(/^\/competitions\/(6v6|10v10)$/);
 if(params.has('season')&&params.get('season')!=='current'||params.has('competition'))return '';
 const division=competition?.[1]||params.get('division')||params.get('type')||'6v6';
 if(!['6v6','10v10'].includes(division))return '';
 if(competition||path==='/teams'&&params.has('division')||['/standings','/stats','/clubs','/players','/totw','/tots','/motm','/pickems'].includes(path)||path==='/schedules'&&(params.has('type')||params.has('division')||params.has('season')))return division;
 return '';
}
function resolveDomesticRoute(path,params,division,resume){
 const address=location.href,main=document.querySelector('main');
 const shell=main.querySelector('[data-competition-shell]');
 const content=shell?.dataset.competitionShell.startsWith(division+':')?main.querySelector('[data-competition-content]'):main;
 content.innerHTML='<section class="section" role="status">Loading competition…</section>';
 activeUflSeasons().then(rows=>{
  if(location.href!==address)return;
  const active=rows.find(s=>s.series===division);
  if(active?.matchday||params.get('season')==='current'){
   const url=new URL(address);url.searchParams.set('season',active?.matchday?(active.token||'3'):'2');url.searchParams.set('division',division);
   history.replaceState(history.state,'',url);
  }
  resume();
 }).catch(()=>{
  if(location.href!==address)return;
  const archive=new URL(address);
  archive.searchParams.set('season','2');
  archive.searchParams.set('division',division);
  content.innerHTML='<section class="section" role="status"><p>The current competition could not be loaded. Please try again.</p><button type="button">Try again</button>'+
   (path==='/motm'?'':' <a href="'+escapeHtml(archive.pathname+archive.search+archive.hash)+'" data-link>Browse Season 2</a>')+'</section>';
  content.querySelector('button').onclick=()=>resolveDomesticRoute(path,params,division,resume);
 });
}
function seasonApplicationLink(s){return s.registration&&s.applyUrl?'<a class="button button-primary" href="'+escapeHtml(s.applyUrl)+'">Apply with my team</a>':'';}
function activeSeasonCard(s){
 const href=s.matchday?'/competitions/'+s.series+'?season='+(s.token||'3'):'/season?series='+encodeURIComponent(s.series);
 return '<article class="season-competition card"><span class="section-kicker">'+escapeHtml(s.season)+'</span><h2>'+escapeHtml(s.name)+'</h2><p>'+s.teams+' teams · '+(s.registration?'Registration open':'Active season')+'</p><a href="'+href+'">View teams &amp; schedule →</a> '+seasonApplicationLink(s)+'</article>';
}
function activeSeasonDetail(s){
 const clubs=s.clubs.map(name=>'<li>'+escapeHtml(name)+'</li>').join('');
 const playerLink=s.registration&&['6v6','10v10'].includes(s.series)?'<a class="button button-secondary" href="/my-teams?division='+s.series+'#find-team">Find my team</a>':'';
 const times=new Intl.DateTimeFormat('en-US',{dateStyle:'medium',timeStyle:'short',timeZone:s.timeZone});
 const fixtures=s.fixtures.map(f=>'<li>'+escapeHtml(f.home)+' vs '+escapeHtml(f.away)+' · '+escapeHtml(f.startsAt?times.format(f.startsAt):'Date pending')+'</li>').join('');
 return '<article class="season-competition card"><a href="/season">All competitions</a><p>'+escapeHtml(s.season)+'</p><h2>'+escapeHtml(s.name)+'</h2>'+'<div class="home-registration-actions">'+seasonApplicationLink(s)+playerLink+'</div>'+(s.matchday?workerMatchdayNav(s.series,''):'')+'<h3>Teams</h3>'+(clubs?'<ul>'+clubs+'</ul>':'<p>Teams will appear as they register.</p>')+'<h3>Schedule</h3>'+(fixtures?'<p>Kickoffs in '+escapeHtml(s.timeZone)+'</p><ul>'+fixtures+'</ul>':'<p>Fixtures will appear after scheduling.</p>')+'</article>';
}
function uflCompetitionCards(active = '') {
  return uflSeasonCards.map(card => {
    const international = card.id === 'international';
    const href = international ? '/internationals' : card.overview;
    return `<a class="home-competition-card" href="${escapeHtml(href)}"${international ? '' : ' data-link'} ${card.id === active ? 'aria-current="page"' : ''}>
      <span class="home-competition-state" data-home-competition-state="${card.id}" hidden></span>
      <span class="home-competition-name">${escapeHtml(card.name)} <span aria-hidden="true">→</span></span>
    </a>`;
  }).join('');
}

function uflHomeCompetitions() {
  return `<section class="section home-competitions" aria-labelledby="home-competitions-title">
    <div class="home-competitions-heading"><h2 id="home-competitions-title">Current competitions</h2>
      <a href="/teams?division=house" data-link>House teams →</a></div>
    <nav class="home-competition-grid" aria-label="Current competitions">${uflCompetitionCards()}</nav>
  </section>`;
}

function updateUflCompetitionStatusBadges(section, statuses) {
  for (const badge of section.querySelectorAll('[data-home-competition-state]')) {
    const status = statuses[badge.dataset.homeCompetitionState]?.status;
    if (!Object.hasOwn(uflSeasonStatuses, status)) continue;
    badge.dataset.state = status;
    badge.textContent = uflSeasonStatuses[status];
    badge.hidden = false;
  }
}

async function hydrateUflHomeCompetitions() {
  const section = document.querySelector('.home-competitions');
  if (!section) return;
  const statuses = await fetchUflSeasonStatuses().catch(() => ({}));
  if (!section.isConnected) return;
  updateUflCompetitionStatusBadges(section, statuses);
  const active=await activeUflSeasons().catch(()=>[]);
  if(!section.isConnected)return;
  for(const season of active){
   const link=section.querySelector('[data-home-competition-state="'+season.series+'"]')?.closest('a');
   if(!link)continue;
   link.href=season.matchday?'/competitions/'+season.series+'?season='+(season.token||'3'):'/season?series='+encodeURIComponent(season.series);link.removeAttribute('data-link');
   link.querySelector('.home-competition-name').textContent=season.name+' →';
   const badge=link.querySelector('[data-home-competition-state]');badge.hidden=false;badge.textContent=season.season+(season.registration?' · Registrations open':'');badge.dataset.state=season.registration?'registration':'ongoing';
  }
}

function uflSeasonPage() {
  return pageHero('UFL · League','Competitions','Choose a competition for its clubs, players, schedule and results.')+
    '<section class="section"><div class="season-board" aria-label="Current competitions" data-season-board></div><div data-season-cups></div><nav class="directory-extras" aria-label="More league information"><a href="/schedules/community-events" data-link>Events</a><a href="/teams?division=house" data-link>House teams</a><a href="/coaching" data-link>Coaching</a><a href="/archives" data-link>Season archives</a><a href="/rules" data-link>Rules</a></nav><div class="league-suite-entry" data-league-suite-entry hidden></div></section>';
}

async function hydrateUflSeasonPage() {
  const board=document.querySelector('[data-season-board]');
  if(!board)return;
  const cups=document.querySelector('[data-season-cups]');
  function renderCards(statuses={},active=[]) {
    board.innerHTML=uflSeasonCards.map(card=>{
      const selected=active.find(s=>s.series===card.id);if(selected)return activeSeasonCard(selected);
      if(card.id!=='international'&&window.UFL_SEASON_BRIEFS)return '<article class="season-competition card"><span class="section-kicker">Season 2 · Completed</span><h2>'+escapeHtml(card.name)+'</h2><a href="/archives?division='+card.id+'" data-link>Final standings, results &amp; stats →</a></article>';
      const details=statuses[card.id], status=details?.status;
      const registration=status==='registration';
      const domestic = card.id === '6v6' || card.id === '10v10';
      const weeks = domestic ? leagueSeasonFor(card.id, '2')?.weeks || [] : [];
      const lastKickoff = Math.max(0, ...weeks.flatMap(week => [
        Number(week.scheduledAt) || 0,
        ...(week.rounds || []).map(round => Number(round.scheduledAt) || 0),
      ]));
      let timing;
      let label;
      if (registration) {
        timing = Date.parse(details.registrationEnds);
        label = 'Registrations close';
      } else if (status === 'upcoming') {
        timing = Date.parse(details.startsAt);
        label = 'Competition starts';
      } else if (status === 'ongoing' || !status) {
        timing = lastKickoff ? lastKickoff * 1000 : Date.parse(details?.endsAt);
        label = lastKickoff ? 'Last scheduled matchday' : 'Competition ends';
      }
      const date = Number.isFinite(timing)
        ? new Intl.DateTimeFormat('en-US', {month: 'short', day: 'numeric', timeZone: window.UFLTime?.zone?.() || 'America/New_York'}).format(timing)
        : '';
      const note = date ? label + ' ' + date : '';
      return '<article class="season-competition card"><span class="section-kicker">'+escapeHtml(card.label)+'</span><h2>'+escapeHtml(card.name)+'</h2>'+
        '<span class="season-state" data-state="'+escapeHtml(status||'unknown')+'">'+escapeHtml(uflSeasonStatuses[status]||'Status unavailable')+'</span>'+
        (note?'<p>'+escapeHtml(note)+'</p>':'')+
        (card.providerSeason?'<p class="season-provider-label">'+escapeHtml(card.providerSeason)+'</p>':'')+
        '<div class="season-card-links">'+(card.overview?'<a href="'+card.overview+'"'+(card.id==='international'?'':' data-link')+'>Overview</a>':'')+'<a href="'+card.schedule+'"'+(card.id==='international'?'':' data-link')+'>Schedule</a><a href="'+card.table+'"'+(card.id==='international'?'':' data-link')+'>Standings</a>'+(card.id==='international'?'<a href="/pickems?competition=s1-internationals" data-link>Pick’ems</a>':'')+'<a href="'+card.official+'" rel="noopener noreferrer" target="_blank">'+(card.id==='international'?'Virtual Arena archive ↗':registration?'Registration on VA ↗':'Official competition ↗')+'</a></div></article>';
    }).join('');
  }
  board.textContent='Loading competitions…';
  const params=new URLSearchParams(location.search);
  const requested=params.get('series');
  const activeRequest=activeUflSeasons().then(async active=>{
   const selected=active.find(s=>s.series===requested);
   if(selected?.matchday)return {active,selected};
   const detail=selected?await activeUflSeasons(requested):[];
   return {active,selected:detail[0]};
  });
  const results=await Promise.allSettled([
    fetchUflSeasonStatuses(),
    fetch('/api/events?destination=league-cup',{cache:'no-store'}).then(response=>response.ok?response.json():{}),
    activeRequest,
  ]);
  if(!board.isConnected)return;
  if(results[2].status==='rejected'){
   const labels={'6v6':'6v6','10v10':'10v10',international:'Internationals'};
   const name=Object.hasOwn(labels,requested)?labels[requested]:'Current competitions';
   board.innerHTML='<div class="card" role="status"><h2>'+name+'</h2><p>Current season information is temporarily unavailable.</p><button type="button">Try again</button></div>';
   board.querySelector('button').onclick=hydrateUflSeasonPage;
  }else{
   const {active,selected}=results[2].value;
   if(selected?.matchday){board.classList.add('published-season-board');await showPublishedCompetition(board,selected.series,'overview',params,selected);return;}
   if(selected?.clubs){board.innerHTML=activeSeasonDetail(selected);return;}
   renderCards(results[0].status==='fulfilled'?results[0].value:{},active);
  }
  const data=results[1].status==='fulfilled'?results[1].value:{};
  const published=Array.isArray(data.events)?data.events.filter(event=>['live','upcoming'].includes(event.lifecycleStatus)&&Date.parse(event.startsAt)>=Date.parse('2026-10-01T00:00:00Z')&&Date.parse(event.startsAt)<Date.parse('2027-10-01T00:00:00Z')):[];
  if(!published.length||!cups?.isConnected)return;
  cups.innerHTML='<h2 class="season-cups-heading">Published league cups</h2><div class="season-board">'+published.map(event=>'<article class="season-competition card"><h3>'+escapeHtml(event.title)+'</h3><span class="season-state" data-state="'+(event.lifecycleStatus==='live'?'ongoing':'upcoming')+'">'+(event.lifecycleStatus==='live'?'In progress':'Upcoming')+'</span><div class="season-card-links"><a href="/schedules/league-cup" data-link>Open cup schedule</a></div></article>').join('')+'</div>';
}

const workerMatchdayViews={'/standings':'Standings','/schedules':'Schedule & results','/stats':'Player stats','/pickems':'Pick’ems','/totw':'TOTW','/tots':'TOTS','/motm':'MOTM'};
function workerMatchdayNav(division,path,token=nativeSeasonToken(new URLSearchParams(globalThis.location?.search).get('season'))||'3'){
 const query='?season='+token+'&division='+division;
 const links=Object.entries({'/clubs':'Clubs','/players':'Players',...workerMatchdayViews}).map(([url,label])=>'<a href="'+url+query+'" data-link '+(url===path?'aria-current="page"':'')+'>'+label+'</a>');
 return '<header class="competition-context"><div class="competition-context-heading"><strong>'+ (token==='3'?'UFL Season 3':'Current competition') +' · '+division+'</strong><a href="/season?series='+division+'">Competition overview</a></div><nav class="competition-context-tabs" aria-label="Season 3 matchday">'+links.join('')+'</nav></header>';
}
function workerAwardDivisions(path,division){const token=nativeSeasonToken(new URLSearchParams(globalThis.location?.search).get('season'))||'3';return '<nav class="tabs" aria-label="Award division">'+['6v6','10v10'].map(d=>'<a class="tab '+(d===division?'active':'')+'" '+(d===division?'aria-current="page"':'')+' href="'+path+'?season='+(token==='3'||d===division?token:'current')+'&division='+d+'">'+d+'</a>').join('')+'</nav>';}
function workerMatchdayPage(division,path,showNav=true){
 const awardNames={'/totw':'Team of the Week','/tots':'Team of the Season','/motm':'Man of the Match'};
 return pageHero((new URLSearchParams(globalThis.location?.search).get('season')?.startsWith('league_')?'Current competition':'UFL Season 3')+' · '+division,awardNames[path]||workerMatchdayViews[path],'')+'<section class="section">'+(showNav?workerMatchdayNav(division,path):'')+'<div data-worker-matchday role="status">Loading matchday…</div></section>';
}
async function showPublishedCompetition(root,division,view,params,meta,showNav=true){
 try{
  const token=meta?.token||nativeSeasonToken(params.get('season'))||'3';
  const [ui,response,directory]=await Promise.all([
   import('/assets/league/published-competition.js?v=registration-navigation'),
   fetch('/api/league/approved?competition=s'+token+'-'+division+(view==='match'?'&match='+encodeURIComponent(params.get('match')):''),{cache:'no-store'}),
   (view==='overview'||view.startsWith('clubs/'))&&!meta?activeUflSeasons().catch(()=>[]):Promise.resolve([])
  ]);
  if(!response.ok)throw Error();
  const season=await response.json();if(!root.isConnected)return;
  if(season.key!=='s'+token+'-'+division)throw Error();
  if(season.status!=='published'){root.textContent='This division has not published this competition.';return;}
  const path=view==='overview'?'':('/'+view.split('/')[0]);
  const publication=meta||directory.find(s=>s.series===division);
  ui.renderPublished(root,season,view,params,publication?.leagueId===season.leagueId?publication:null,showNav?workerMatchdayNav(division,path,token):'');
 }catch{if(root.isConnected)root.innerHTML='<p>The published competition is temporarily unavailable. <a href="">Try again</a></p>';}
}
async function hydrateWorkerMatchday(root,division,path,params){
 try{
  const token=nativeSeasonToken(params.get('season'))||'3';
  const response=await fetch('/api/league/approved?competition=s'+token+'-'+division,{cache:'no-store'});
  if(!response.ok)throw Error();
  const season=await response.json();
  if(!root.isConnected)return;
  if(season.status==='unpublished'){root.innerHTML=(['/totw','/tots','/motm'].includes(path)?workerAwardDivisions(path,division):'')+'<p>This division has not published this competition.</p>';return;}
  const name=id=>season.teams[id]?.[0]||'';
  const table=(headers,rows)=>'<div class="table-wrap" tabindex="0"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map((v,i)=>i===0?'<th scope="row">'+escapeHtml(String(v??'—'))+'</th>':'<td>'+escapeHtml(String(v??'—'))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
  const matchAward=m=>{
   const winner=season.matchAwards?.[m[0]];
   if(winner)return '★ '+winner.name+' · '+name(winner.teamId);
   return m[3]===null?'—':'Unconfirmed';
  };
  if(path==='/schedules'){
   const current=season.weeks.find(w=>w.week===Number(params.get('matchday')))||season.weeks.find(w=>w.matches.some(m=>m[3]===null))||season.weeks.at(-1);
   root.innerHTML=season.weeks.map(w=>'<details '+(w===current?'open':'')+'><summary>Matchday '+w.week+'</summary>'+table(['Kickoff','Home','Score','Away','Man of the Match'],[...w.matches].sort((a,b)=>(a[5]??Infinity)-(b[5]??Infinity)).map(m=>[m[5]?new Date(m[5]*1000).toLocaleString('en-US',{timeZone:window.UFLTime?.zone?.()||season.timeZone,timeZoneName:'short'}):'Date pending',name(m[1]),m[3]===null?'Upcoming':m[3]+' – '+m[4],name(m[2]),matchAward(m)]))+'</details>').join('')||'Fixtures will appear after scheduling.';
   root.querySelectorAll('details').forEach((day,i)=>{
    const games=[...season.weeks[i].matches].sort((a,b)=>(a[5]??Infinity)-(b[5]??Infinity));
    day.querySelectorAll('tbody tr').forEach((tr,j)=>{
     const cell=tr.cells[2],a=document.createElement('a');a.textContent=cell.textContent;
     a.setAttribute('aria-label','Match details for '+name(games[j][1])+' vs '+name(games[j][2]));
     a.setAttribute('data-link','');a.href='/schedules?season='+token+'&division='+division+'&match='+games[j][0];cell.replaceChildren(a);
    });
   });
  }else{
   const latest=season.weeks.filter(w=>w.matches.some(m=>m[3]!==null)).at(-1)||season.weeks[0];
   const day=season.weeks.find(w=>w.week===Number(params.get('week')))||latest;
   const weekly=path!=='/tots';
   const period=weekly&&day?[day]:season.weeks;
   const matches=period.flatMap(w=>w.matches);
   const completed=matches.filter(m=>m[3]!==null);
   const rounds=[...new Set(matches.map(m=>m[6]).filter(Number.isInteger))].sort((a,b)=>a-b);
   const roundLabel=weekly&&rounds.length?' · Round'+(rounds.length>1?'s ':' ')+rounds.join(', '):'';
   const awardLinks=Object.entries({'/totw':'Team of the Week','/tots':'Team of the Season','/motm':'Man of the Match'}).map(([url,label])=>'<a class="tab '+(url===path?'active':'')+'" href="'+url+'?season='+token+'&amp;division='+division+'" data-link '+(url===path?'aria-current="page"':'')+'>'+label+'</a>').join('');
   const controls='<nav class="tabs" aria-label="Award type">'+awardLinks+'</nav><div class="match-award-controls">'+workerAwardDivisions(path,division)+(weekly&&day?'<label class="award-season-picker">Gameweek<select>'+season.weeks.map(w=>'<option value="'+w.week+'" '+(w===day?'selected':'')+'>Gameweek '+w.week+'</option>').join('')+'</select></label>':'')+'</div>';
   root.innerHTML=controls+'<article class="award-division"><header><span class="section-kicker">'+division+' · '+escapeHtml(season.seasonName||'Season 3')+'</span><h3>'+(weekly?(day?'Gameweek '+day.week:'Gameweek to be scheduled'):'Season squad')+'</h3><p>'+completed.length+' of '+matches.length+' matches final'+roundLabel+'</p></header><div data-award-body></div></article>';
   root.querySelector('select')?.addEventListener('change',e=>{history.pushState({},'',path+'?season='+token+'&division='+division+'&week='+e.target.value);render();});
   const body=root.querySelector('[data-award-body]');
   if(path==='/motm'){
    body.innerHTML=completed.length?'<ul class="match-award-list">'+completed.map(m=>{
     const winner=season.matchAwards?.[m[0]];
     const title=winner?'<strong><span class="motm-star" role="img" aria-label="Man of the Match">★</span> '+escapeHtml(winner.name)+'</strong><small>'+escapeHtml(name(winner.teamId))+(Number.isFinite(winner.rating)?' · '+winner.rating.toFixed(1)+' match rating':'')+'</small>':'<span class="motm-unconfirmed">No confirmed MOTM</span>';
     return '<li><div><small>Round '+m[6]+'</small><strong>'+escapeHtml(name(m[1]))+' '+m[3]+'–'+m[4]+' '+escapeHtml(name(m[2]))+'</strong></div><div>'+title+'</div></li>';
    }).join('')+'</ul>':'<p>Match awards will appear here as results are accepted.</p>';
    return;
   }
   const awards=await fetch('/api/league/awards',{cache:'no-store'});if(!awards.ok)throw Error();
   const {publications}=await awards.json();if(!root.isConnected)return;
   const kind=path.slice(1),week=day?.week;
   const record=publications.find(p=>p.season===token&&p.division===division&&p.kind===kind&&(kind==='tots'||p.gameweek===week));
   body.innerHTML=record?window.UFLAwards.publishedLineup(record):'<p>No lineup has been announced for this '+(kind==='tots'?'season':'gameweek')+'.</p>';
  }
 }catch{if(root.isConnected){root.textContent='Matchday data could not be loaded. ';const retry=document.createElement('button');retry.textContent='Try again';retry.onclick=()=>hydrateWorkerMatchday(root,division,path,params);root.append(retry);}}
}
