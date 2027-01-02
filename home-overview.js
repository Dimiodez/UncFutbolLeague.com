const homeOverviewTabs = [['standings','Standings'],['schedule','Schedule'],['goals','Goals'],['assists','Assists'],['ratings','Ratings']];
const homeOverviewCompetitions = [
  {id:'6v6',key:'s2-6v6',name:'6v6',title:'UNC Fútbol League 6v6',competitionId:1,seasonId:2,overview:'/competitions/6v6'},
  {id:'10v10',key:'s2-10v10',name:'10v10',title:'UNC Fútbol League 10v10',competitionId:3,seasonId:5,overview:'/competitions/10v10'},
  {id:'international',key:'s1-internationals',name:'Internationals',title:'UFL Intercontinental Cup',competitionId:4,seasonId:6,overview:'/internationals'},
];
const homeOverviewCache = new Map();
let homeOverviewTimer;
let homeDomesticStatus;
let homeOverviewActiveTab='standings';
const homeOverviewStatKey = {goals:'goals',assists:'assists',ratings:'average_match_rating'};

function homeOverviewPage() {
  const timbers=confirmedLeagueChampions['s2-10v10'];
  const champion=leagueClubVisual(timbers.key,leagueSeasons['s2-10v10']);
  return `<section class="section home-overview" aria-labelledby="home-overview-title" data-home-overview>
    <header class="home-overview-heading"><div><span class="section-kicker">Your league, at a glance</span><h2 id="home-overview-title">UFL competitions</h2></div><a class="home-my-team" href="/team-hub" data-home-team-hub hidden>My Team Hub</a></header>
    <div class="home-overview-warning" data-home-season-status role="status" hidden></div>
    <div class="home-registration-list" data-home-registration hidden></div>
    ${leagueChampionBanner({...champion,logo:timbers.crest},{title:'UFL Season 2 · 10v10 champions',heading:'h3',
      url:'/standings?season=2&division=10v10',linkLabel:'View the final standings'})}
    <div class="home-overview-tabs" role="tablist" aria-label="Season overview">${homeOverviewTabs.map(([id,label])=>`<button type="button" role="tab" id="home-tab-${id}" data-home-tab="${id}" aria-controls="home-overview-panel" aria-selected="${id===homeOverviewActiveTab}" tabindex="${id===homeOverviewActiveTab?'0':'-1'}">${label}</button>`).join('')}</div>
    <div id="home-overview-panel" role="tabpanel" aria-labelledby="home-tab-${homeOverviewActiveTab}" tabindex="0"><div class="home-overview-grid" data-home-overview-grid></div></div>
    <p class="home-overview-note"><a href="/archives" data-link>Browse season archives →</a></p>
  </section><section class="section home-community-dates" data-home-community-dates hidden aria-label="Community dates"></section>`;
}

function homeOverviewLink(config,tab) {
  const stat=({goals:'goals',assists:'assists',ratings:'rating'})[tab];
  if(config.id==='international')return '/internationals/'+(tab==='schedule'?'schedules':tab==='standings'?'standings':'stats?stat='+stat);
  if(config.worker)return (tab==='schedule'?'/schedules':tab==='standings'?'/standings':'/stats')+'?season='+(config.token||'3')+'&division='+config.id+(homeOverviewStatKey[tab]?'&sort='+({goals:'goals',assists:'assists',ratings:'rating'})[tab]:'');
  if(tab==='schedule')return '/schedules?season=2&type='+config.id;
  return '/'+(tab==='standings'?'standings':'stats')+'?season=2&division='+config.id;
}
function homeOverviewTeam(config,season,key) {
  const team=season.teams?.[key], name=team?.[0]||key;
  const href=config.id==='international'?'/internationals/teams/'+encodeURIComponent(key):'/clubs/'+encodeURIComponent(key)+'?season=2&division='+config.id;
  const image=typeof team?.[1]==='string'&&/^(?:\/[^/]|data:image\/svg\+xml,|https:\/\/)/.test(team[1])?team[1]:'/assets/ufl-mark.webp';
  if(config.worker)return '<a class="home-overview-team" href="/clubs/'+encodeURIComponent(key)+'?season='+(config.token||'3')+'&division='+config.id+'" data-link>'+escapeHtml(name)+'</a>';
  return `<a class="home-overview-team" href="${escapeHtml(href)}"${config.id==='international'?'':' data-link'}><img src="${escapeHtml(image)}" alt="" width="24" height="24" loading="lazy"><span>${escapeHtml(name)}</span></a>`;
}
function homeOverviewTable(config,season,registeredClubs=[]){
  const inactive=new Set(season.inactiveClubs||[]);
  const joinLinks=new Map(registeredClubs.filter(club=>club.joinUrl?.startsWith('/my-teams?join=')).map(club=>[club.teamId||club.name,club.joinUrl]));
  const standings=(season.standings||[]).filter(row=>!inactive.has(row[0])),listed=new Set(standings.map(row=>row[0]));
  const awaitingSchedule=registeredClubs.filter(club=>!listed.has(club.teamId)).map(club=>[club.teamId,0,0,0,0,0,0,0,0,club.name]);
  if(season.divisionGroups?.length){
    const divisions=season.divisionGroups.map(group=>{
      const rows=standings.filter(row=>group.teamIds.includes(row[0]));
      return '<h4>'+escapeHtml(group.label)+'</h4>'+homeStandingsTable(config,season,rows,group.label,joinLinks);
    }).join('');
    return divisions+(awaitingSchedule.length?'<h4>Registered clubs</h4>'+homeStandingsTable(config,season,awaitingSchedule,'Registered clubs',joinLinks):'');
  }
  return homeStandingsTable(config,season,[...standings,...awaitingSchedule],config.name,joinLinks);
}
function homeStandingsTable(config,season,rows,label,joinLinks) {
  if(!rows.length)return '<p class="home-overview-empty">'+(config.worker?'Registered clubs will appear here once confirmed.':'Standings will appear after results are published.')+'</p>';
  const hasRanks=!config.worker||rows.some(row=>row[1]>0);
  if(!hasRanks){
    const name=row=>row[9]||season.teams?.[row[0]]?.[0]||'';
    rows=rows.slice().sort((a,b)=>name(a).localeCompare(name(b)));
  }
  const clubCell=(key,registeredName)=>{
    const club=registeredName?escapeHtml(registeredName):homeOverviewTeam(config,season,key);
    const url=joinLinks.get(key||registeredName);
    const name=registeredName||season.teams?.[key]?.[0];
    return club+(url?`<a class="home-team-join" href="${escapeHtml(url)}" aria-label="Request to join ${escapeHtml(name)} in ${config.id}">Request to join</a>`:'');
  };
  return `<table class="home-overview-table"><caption class="sr-only">${escapeHtml(label)} standings</caption><thead><tr><th scope="col" aria-label="Position">#</th><th scope="col">${config.id==='international'?'Nation':'Club'}</th><th scope="col"><abbr title="Played">P</abbr></th><th scope="col"><abbr title="Goal difference">GD</abbr></th><th scope="col"><abbr title="Points">Pts</abbr></th></tr></thead><tbody>${rows.map(([key,p,w,d,l,gf,ga,gd,pts,registeredName],i)=>`<tr><td>${hasRanks&&!registeredName?i+1:'—'}</td><th scope="row">${clubCell(key,registeredName)}</th><td>${escapeHtml(p)}</td><td>${escapeHtml(signed(gd))}</td><td><strong>${escapeHtml(pts)}</strong></td></tr>`).join('')}</tbody></table>`;
}
function homeOverviewNextRound(season,now=Date.now()) {
  const matches=(season.weeks||[]).flatMap(week=>(week.matches||[]).map(match=>({week,match,at:(match[5]||week.scheduledAt)*1000})))
    .filter(({match,at})=>!Number.isFinite(match[3])&&!Number.isFinite(match[4])&&Number.isFinite(at)&&at>=now-3*3600000)
    .sort((a,b)=>a.at-b.at||a.match[0]-b.match[0]);
  return matches.length?matches.filter(row=>row.at===matches[0].at):[];
}
function homeOverviewSchedule(config,season,now=Date.now()) {
  const next=homeOverviewNextRound(season,now);
  if(!next.length)return '<p class="home-overview-empty">No upcoming fixtures are published yet. The full schedule includes previous results.</p>';
  const {week,match,at}=next[0],round=match[6];
  return `<div class="home-next-round"><span>${at<=now?'Current round':'Next round'}${round?' · Round '+escapeHtml(round):''}</span><time datetime="${new Date(at).toISOString()}">${escapeHtml(competitionKickoff(at/1000))}</time></div><ul class="home-overview-fixtures">${next.map(({match})=>`<li>${homeOverviewTeam(config,season,match[1])}<span class="home-fixture-vs">vs</span>${homeOverviewTeam(config,season,match[2])}</li>`).join('')}</ul><a class="home-picks-link" href="/pickems?${config.id==='international'?'competition=s1-internationals':(config.worker?'season='+(config.token||'3'):'season=2')+'&division='+config.id}&matchday=${week.week}" data-link>Matchday ${escapeHtml(week.week)} Pick’ems</a>`;
}
function homeOverviewLeaders(config,season,tab) {
  const key=homeOverviewStatKey[tab], board=season.leaderboards?.players?.[key];
  const rows=(board?.records||[]).filter(row=>Number.isFinite(row.stat)).slice().sort((a,b)=>b.stat-a.stat).slice(0,5);
  if(!rows.length)return '<p class="home-overview-empty">No published '+escapeHtml(tab==='ratings'?'ratings':tab)+' yet. Recorded statistics will appear here when available.</p>';
  return `<div class="home-leader-label"><span>Player / team</span><span>${tab==='ratings'?'Avg. rating':escapeHtml(tab[0].toUpperCase()+tab.slice(1))}</span></div><ol class="home-overview-leaders">${rows.map((row,i)=>{
    const context=config.id==='international'||config.worker?null:leagueViewContext(new URLSearchParams({season:'2',division:config.id}));
    const matches=context?.players?.filter(p=>p.name.toLowerCase()===String(row.data?.name||'').toLowerCase())||[];
    const name=escapeHtml(row.data?.name||'Player');
    const player=config.worker&&row.profile?'<a href="/players/'+encodeURIComponent(row.profile)+'?season='+(config.token||'3')+'&division='+config.id+'" data-link>'+name+'</a>':matches.length===1?`<a href="/players/${encodeURIComponent(matches[0].id)}?season=2&division=${config.id}" data-link>${name}</a>`:name;
    return `<li><span class="home-leader-rank" aria-hidden="true">${i+1}</span><div><strong>${player}</strong><small>${escapeHtml(row.team?.name||'Team to be confirmed')}${Number.isFinite(row.played)?' · '+row.played+' apps':''}</small></div><b>${tab==='ratings'?row.stat.toFixed(2):row.stat}</b></li>`;
  }).join('')}</ol>`;
}
function homeOverviewSeason(config) {
  const cached=homeOverviewCache.get(config.key);
  if(config.id!=='international'&&window.UFL_SEASON_BRIEFS)return window.UFL_SEASON_BRIEFS[config.key];
  const season=cached?.season||(config.id==='international'?null:leagueViewContext(new URLSearchParams({season:'2',division:config.id})).season);
  return season&&cached?.stats?{...season,leaderboards:cached.stats.leaderboards}:season;
}
function homeOverviewCard(config,tab) {
  const cached=homeOverviewCache.get(config.key)||{}, worker=cached.worker;
  if(cached.active)config={...config,worker:true,token:cached.active.token||'3',overview:'/competitions/'+config.id+'?season='+(cached.active.token||'3')};
  const season=cached.active?worker:homeOverviewSeason(config);
  const registered=cached.active?.registeredClubs;
  const count=Array.isArray(registered)?registered.length:cached.active?.teams;
  const status=cached.active&&!worker?'':worker?(worker.standings.some(r=>r[1]>0)?'ongoing':'upcoming'):config.id!=='international'&&window.UFL_SEASON_BRIEFS?'complete':cached.status, statusLabel=uflSeasonStatuses[status];
  const statsPending=homeOverviewStatKey[tab]&&cached.statsLoading&&!season?.leaderboards?.players?.[homeOverviewStatKey[tab]]?.records?.length;
  const content=tab==='standings'&&Array.isArray(registered)?homeOverviewTable(config,season||{},registered):statsPending?'<p class="home-overview-empty" role="status">Loading published statistics…</p>':season?(tab==='standings'?homeOverviewTable(config,season):tab==='schedule'?homeOverviewSchedule(config,season):homeOverviewLeaders(config,season,tab)):'<p class="home-overview-empty" role="status">'+(cached.error?'This competition is temporarily unavailable. Open its full page for details.':'Loading published competition data…')+'</p>';
  const stamp=season?.syncedAt, validStamp=stamp&&Number.isFinite(Date.parse(stamp));
  const archiveStats=!config.worker&&config.id!=='international'&&Object.hasOwn(homeOverviewStatKey,tab);
  const preseason=config.worker&&tab==='standings'&&!worker?.weeks?.length;
  const detail=preseason?'/season?series='+config.id:homeOverviewLink(config,tab);
  return `<article class="home-league-panel" aria-labelledby="home-league-${config.id}"><header><div><p class="section-kicker">${config.id==='international'?'Intercontinental Cup':cached.active?escapeHtml(cached.active.season):'Season 2'}</p><h3 id="home-league-${config.id}"><a href="${config.overview}"${config.id==='international'?'':' data-link'}>${config.name}</a></h3>${Number.isInteger(count)?`<p class="home-league-count">${count} registered ${count===1?'club':'clubs'}</p>`:''}</div>${statusLabel?`<span class="home-league-status" data-state="${status}">${escapeHtml(statusLabel)}</span>`:''}</header>${content}<footer><a href="${detail}"${config.id==='international'?'':' data-link'}>${preseason?'View competition':archiveStats?'Stats overview':tab==='schedule'?'Full schedule':tab==='standings'?'Full standings':'Full player stats'}</a>${validStamp?`<small>${cached.error?'Last saved update':'Published'} <time datetime="${escapeHtml(stamp)}">${escapeHtml(new Date(stamp).toLocaleDateString('en-US',{month:'short',day:'numeric'}))}</time></small>`:''}${cached.error?'<small class="home-overview-warning">Latest update unavailable. Check the full competition page.</small>':''}${homeOverviewStatKey[tab]&&cached.statsError?'<small class="home-overview-warning">Latest statistics unavailable. Showing the last published statistics.</small>':''}</footer></article>`;
}
function homeRegistrationCard(season){
  const detail='/season?series='+encodeURIComponent(season.series);
  return `<article class="home-registration-card">
    <div><span class="home-league-status" data-state="registration">Registration open</span><h3>${escapeHtml(season.name)}</h3></div>
    <div class="home-registration-actions">${seasonApplicationLink(season)}<a class="button button-secondary" href="/my-teams?division=${encodeURIComponent(season.series)}#find-team">Find my team</a><a href="${detail}" data-link>View season</a></div>
  </article>`;
}

function paintHomeOverview(root) {
  if(!root.isConnected)return;
  const tab=root.dataset.activeTab||'standings';
  const active=homeOverviewCompetitions.map(config=>homeOverviewCache.get(config.key)?.active).filter(Boolean);
  const open=active.filter(season=>season.registration&&season.applyUrl);
  const registration=root.querySelector('[data-home-registration]');
  const markup=open.map(homeRegistrationCard).join('');
  if(registration.dataset.entries!==markup){
    registration.innerHTML=markup;
    registration.dataset.entries=markup;
  }
  registration.hidden=!open.length;
  const seasons=new Set(active.map(entry=>entry.season));
  const awaitingCurrent=window.UFL_SEASON_BRIEFS&&homeDomesticStatus!=='ready';
  const status=root.querySelector('[data-home-season-status]');
  if(status)status.hidden=!awaitingCurrent;
  root.querySelector('#home-overview-title').textContent=seasons.size===1?active[0].season:active.length||awaitingCurrent?'UFL competitions':'UFL Season 2';
  const banner=root.querySelector('.league-champion-announcement');if(banner)banner.hidden=!!active.length||!!awaitingCurrent;
  const cards=active.length||awaitingCurrent?homeOverviewCompetitions.filter(config=>config.id==='international'||homeOverviewCache.get(config.key)?.active):homeOverviewCompetitions;
  root.querySelector('[data-home-overview-grid]').innerHTML=cards.map(config=>homeOverviewCard(config,tab)).join('');
}

function validHomeOverviewSeason(data,config) {
  return data?.key===config.key&&data.competitionId===config.competitionId&&data.seasonId===config.seasonId&&data.teams&&!Array.isArray(data.teams)&&Array.isArray(data.standings)&&Array.isArray(data.weeks);
}
async function loadHomeOverviewCompetition(config,root) {
  if(config.id!=='international'&&window.UFL_SEASON_BRIEFS)return;
  const old=homeOverviewCache.get(config.key)||{};
  if(old.loading)return;
  if(old.loadedAt&&Date.now()-old.loadedAt<300000){paintHomeOverview(root);return;}
  const entry={...old,loading:true};homeOverviewCache.set(config.key,entry);
  try {
    const response=await fetch('/api/league/approved?competition='+config.key,{cache:'no-store',signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Published data unavailable');
    const season=await response.json();if(!validHomeOverviewSeason(season,config))throw Error('Wrong competition');
    Object.assign(entry,{season,loadedAt:Date.now(),error:false});
  }catch {
    entry.error=true;entry.loadedAt=Date.now();
  }
  finally{entry.loading=false;paintHomeOverview(root);}
}
async function loadHomeOverviewStats(config,root) {
  if(config.id==='international'||window.UFL_SEASON_BRIEFS)return;
  const entry=homeOverviewCache.get(config.key)||{};homeOverviewCache.set(config.key,entry);
  if(entry.statsLoading||entry.statsLoadedAt&&Date.now()-entry.statsLoadedAt<300000)return;
  entry.statsLoading=true;paintHomeOverview(root);
  try {
    const response=await fetch('/api/league/live?division='+config.id+'&kind=stats',{signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Statistics unavailable');const data=await response.json();
    if(data.division!==config.id||data.season!=='2'||data.kind!=='stats'||!data.leaderboards?.players)throw Error('Wrong statistics');
    entry.stats=data;entry.statsError=false;
  }catch {entry.statsError=true;}
  finally{entry.statsLoading=false;entry.statsLoadedAt=Date.now();paintHomeOverview(root);}
}
function hydrateHomeOverview() {
  clearTimeout(homeOverviewTimer);
  const root=document.querySelector('[data-home-overview]');if(!root)return;
  if(root.dataset.hydrated)return;root.dataset.hydrated='true';
  root.dataset.activeTab=homeOverviewActiveTab;paintHomeOverview(root);
  const tabs=[...root.querySelectorAll('[data-home-tab]')];
  const choose=button=>{
    const tab=button.dataset.homeTab;root.dataset.activeTab=tab;homeOverviewActiveTab=tab;
    for(const el of tabs){el.setAttribute('aria-selected',String(el===button));el.tabIndex=el===button?0:-1;}
    root.querySelector('[role="tabpanel"]').setAttribute('aria-labelledby',button.id);paintHomeOverview(root);
    if(homeOverviewStatKey[tab])for(const config of homeOverviewCompetitions)loadHomeOverviewStats(config,root);
  };
  for(const [index,button] of tabs.entries()){
    button.addEventListener('click',()=>choose(button));
    button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(index+1)%tabs.length;else if(event.key==='ArrowLeft')next=(index+tabs.length-1)%tabs.length;else if(event.key==='Home')next=0;else if(event.key==='End')next=tabs.length-1;else return;event.preventDefault();tabs[next].focus();choose(tabs[next]);});
  }
  async function loadActiveDomestic(){
    if(!window.UFL_SEASON_BRIEFS)return;
    const notice=root.querySelector('[data-home-season-status]');
    if(notice)notice.textContent='Loading current competitions…';
    const active=await activeUflSeasons().catch(()=>null);
    if(!active){
      homeDomesticStatus='unavailable';
      if(notice){
        notice.innerHTML='Current season information is temporarily unavailable. <button type="button">Try again</button>';
        notice.querySelector('button').onclick=loadActiveDomestic;
      }
      paintHomeOverview(root);
      return;
    }
    homeDomesticStatus='ready';
    await Promise.all(homeOverviewCompetitions.filter(c=>c.id!=='international').map(async c=>{
      const entry=homeOverviewCache.get(c.key)||{};homeOverviewCache.set(c.key,entry);
      const current=active.find(s=>s.series===c.id&&s.matchday);if(entry.active?.leagueId!==current?.leagueId)delete entry.worker;entry.active=current;
      if(!current){delete entry.worker;return;}
      paintHomeOverview(root);
      const key='s'+(current.token||'3')+'-'+c.id;
      const response=await fetch('/api/league/approved?competition='+key,{signal:AbortSignal.timeout(15000)}).catch(()=>null);
      if(!response?.ok){entry.error=true;paintHomeOverview(root);return;}
      const season=await response.json();if(season.key!==key||season.status!=='published'){delete entry.worker;entry.error=true;return;}
      entry.error=false;
      const category=metric=>({records:season.players.filter(p=>Number.isFinite(p[metric])).sort((a,b)=>b[metric]-a[metric]).slice(0,5).map(p=>({data:{name:p.name},profile:p.profile,team:{name:season.teams[p.teamId]?.[0]},played:p.apps,stat:p[metric]}))});
      entry.worker={...season,leaderboards:{players:{goals:category('goals'),assists:category('assists'),average_match_rating:category('rating')}}};
    }));
    paintHomeOverview(root);
  }
  const refresh=async()=>{
    if(!root.isConnected)return;
    if(document.visibilityState!=='hidden'){
      await Promise.allSettled([...homeOverviewCompetitions.map(config=>loadHomeOverviewCompetition(config,root)),loadActiveDomestic()]);
      if(homeOverviewStatKey[root.dataset.activeTab])await Promise.allSettled(homeOverviewCompetitions.map(config=>loadHomeOverviewStats(config,root)));
    }
    if(root.isConnected)homeOverviewTimer=setTimeout(refresh,300000);
  };
  refresh();
  fetchUflSeasonStatuses().then(statuses=>{for(const config of homeOverviewCompetitions){const entry=homeOverviewCache.get(config.key)||{};entry.status=statuses[config.id]?.status;homeOverviewCache.set(config.key,entry);}paintHomeOverview(root);}).catch(()=>{});
  const events=document.querySelector('[data-home-community-dates]');
  fetch('/api/events?calendar=1').then(r=>r.ok?r.json():{}).then(data=>{if(!events?.isConnected||!Array.isArray(data.events)||!data.events.length)return;events.innerHTML='<details><summary>Community dates · '+data.events.length+'</summary><div class="home-community-links">'+data.events.map(event=>`<a href="${escapeHtml(eventSharePath(event))}" data-link><strong>${escapeHtml(event.title)}</strong><span>${event.startsAt?escapeHtml(window.UFLTime?.format(event.startsAt)||new Date(event.startsAt).toLocaleString()):'Date to be announced'}</span></a>`).join('')+'</div></details>';events.hidden=false;}).catch(()=>{});
}
