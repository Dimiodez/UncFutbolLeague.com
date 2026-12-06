import {installWorkshopBrand} from './league-workshop-brand.js?v=20261206-worker-preview';
import {mountMatchdayCalendar} from './matchday-calendar.js?v=20261203-suite';
import {matchdayLocation, matchdayReviewLink, readMatchdayLocation} from './matchday-location.js';

const $ = selector => document.querySelector(selector);
const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const time = stamp => stamp ? (window.UFLTime?.format?.(Date.parse(stamp)) || new Date(stamp).toLocaleString()) : 'Not recorded';
const localLink = url => typeof url==='string' && url.startsWith('/') && !url.startsWith('//') ? url : '#';
const dateLabel = date => new Date(date+'T12:00:00Z').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',timeZone:'UTC'});
const stages = {
  scheduled:'Scheduled', awaiting:'Awaiting EA', collected:'Archived · awaiting acceptance', review:'Needs review',
  accepted:'Saved · publication pending', published:'Published', difference:'Score difference', mapping:'Check mapping',
};
const collectorNames = {idle:'Collector ready',collecting:'Collecting matches',failed:'Collection needs attention',late:'Heartbeat overdue',paused:'Collection paused'};
const issueNames={'waiting-for-ea':'Waiting for EA','feed-failed':'EA fetch failed','missing-club-id':'Club ID missing','multiple-records':'Multiple EA records','archive-unavailable':'EA archive unavailable','collector-late':'Collector overdue','missing-result':'Missing EA result',paused:'Collection paused'};
const initial = new URLSearchParams(location.search);
const state = {...readMatchdayLocation(initial),leagues:[],loading:false,lastLoaded:null};
const current = () => state.leagues.find(league=>league.id===state.id);
const calendarCompetition = () => {
  const league = current();
  const byId = {'ufl-6v6-20261015':'s2-6v6','ufl-10v10-20261020':'s2-10v10'};
  const competition = league?.competition || byId[state.id] || (!league ? initial.get('competition') : '');
  return ['s2-6v6','s2-10v10'].includes(competition) ? competition : '';
};
let restoreReturn = true;

installWorkshopBrand();
const editor = mountMatchdayCalendar($('.mc-page > header'), {
  context:()=>({competition:calendarCompetition(),date:state.date,timeZone:current()?.timeZone}),
  onPublished:load,
});
const diagnostics = $('#mc-diagnostics');
const filters = $('.mc-filters');
if(location.hash==='#collector') diagnostics.open=true;
window.addEventListener('hashchange',()=>{if(location.hash==='#collector'){diagnostics.open=true;diagnostics.scrollIntoView({block:'start'});}});

function saveLocation(){
  history.replaceState(null,'',matchdayLocation(state)+location.hash);
}

function pipeline(fixture) {
  const steps = [['scheduled','Scheduled'],['collected','Collected'],['review','Review'],['accepted','Accepted'],['published','Published']];
  return '<ol class="mc-pipeline" aria-label="Result progress">'+steps.map(([key,label])=>{
    const step = fixture.steps[key];
    return '<li class="'+(step?'done':step===null?'unknown':'')+'"><span aria-hidden="true">'+(step?'✓':step===null?'?':'·')+'</span>'+label+'</li>';
  }).join('')+'</ol>';
}

function renderFixture(f, league) {
  const kickoff = new Date(f.startsAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',timeZoneName:'short',timeZone:window.UFLTime?.zone?.()||league.timeZone});
  const missing = f.issue==='missing-result'||!f.issue&&f.stage==='awaiting'&&f.attention&&league.collector.evidenceAvailable;
  const stage = issueNames[f.issue]||(missing?'Missing EA result':stages[f.stage]);
  const action = f.stage==='review' || f.issue==='multiple-records' ? 'Review EA records' : f.stage==='published' ? 'View fixture' : 'Open fixture';
  const reviewHref = matchdayReviewLink(f.links.review,state,f.id);
  const next=f.issue==='missing-club-id'&&f.links.teamSetup?`<a class="mc-fixture-action" href="${esc(localLink(f.links.teamSetup))}">Link EA club</a>`:['feed-failed','archive-unavailable','collector-late','paused'].includes(f.issue)?'<a class="mc-fixture-action" href="#collector" data-open-collector>Collector details</a>':'';
  return `<article class="mc-fixture ${f.attention?'attention':''}" data-fixture-card="${esc(f.id)}">
    <div class="mc-fixture-main">
      <div>
        <div class="mc-fixture-top"><strong class="mc-stage ${esc(missing?'missing':f.stage)}">${esc(stage)}</strong><span>Round ${esc(f.round)} · ${esc(kickoff)}</span></div>
        <h3>${esc(f.home.name)} <span>vs</span> ${esc(f.away.name)}</h3>
        <div class="mc-score">${f.acceptedScore?'Shared <b>'+f.acceptedScore.join('–')+'</b>':''}${f.publishedScore?'Public <b>'+f.publishedScore.join('–')+'</b>':''}</div>
      </div>
      ${next||`<a class="mc-fixture-action ${f.stage==='review'?'mc-fixture-review':''}" data-fixture-review="${esc(f.id)}" href="${esc(reviewHref)}">${action}</a>`}
    </div>
    <details class="mc-fixture-details"><summary>Result details</summary>
      ${pipeline(f)}
      <p class="mc-reason">${esc(f.reason)}</p>
      <div class="mc-row-links">${next?`<a data-fixture-review="${esc(f.id)}" href="${esc(reviewHref)}">Open fixture ↗</a>`:''}<a href="${esc(localLink(f.links.accepted))}">Accepted results ↗</a>${f.links.published?'<a href="'+esc(localLink(f.links.published))+'">Public schedule ↗</a>':''}${f.statsStatus?'<span>Player stats: '+esc(f.statsStatus)+'</span>':''}</div>
    </details>
  </article>`;
}

function renderRows(){
  const league = current();
  if(!league) return;
  const dateRows = league.fixtures.filter(f=>!state.date||f.date===state.date);
  const search = state.search.toLowerCase().trim();
  const rows = dateRows.filter(f=>(!state.status||(state.status==='attention'?f.attention:f.stage===state.status))&&(!search||(f.home.name+' '+f.away.name).toLowerCase().includes(search)));
  $('[data-quick-status="attention"]').textContent = 'Needs attention ('+dateRows.filter(f=>f.attention).length+')';
  for(const button of document.querySelectorAll('[data-quick-status]')) button.setAttribute('aria-pressed',String(button.dataset.quickStatus===state.status));
  $('#mc-count').textContent = rows.length+' fixture'+(rows.length===1?'':'s')+(state.status==='attention'?' needing attention':'');
  const expanded = new Set(Array.from(document.querySelectorAll('.mc-fixture-details[open]'),detail=>detail.closest('[data-fixture-card]').dataset.fixtureCard));
  $('#mc-matches').innerHTML = rows.length ? rows.map(f=>renderFixture(f,league)).join('') :
    '<div class="mc-empty"><h2>No fixtures match these filters</h2><p>Choose another matchnight or clear the search.</p><button data-clear-filters>Clear filters</button></div>';
  for(const card of document.querySelectorAll('[data-fixture-card]')) if(expanded.has(card.dataset.fixtureCard)) card.querySelector('details').open=true;
  saveLocation();
  if(restoreReturn){
    restoreReturn=false;
    try {
      const saved=JSON.parse(sessionStorage.getItem('ufl-matchday-return'));
      if(saved?.url!==matchdayLocation(state)) return;
      sessionStorage.removeItem('ufl-matchday-return');
      filters.querySelector('details').open=Boolean(saved.moreFilters);
      diagnostics.open=Boolean(saved.diagnostics);
      requestAnimationFrame(()=>{
        const link=[...document.querySelectorAll('[data-fixture-review]')].find(a=>a.dataset.fixtureReview===saved.fixture);
        window.scrollTo(0,saved.y);
        (link||filters.querySelector('[aria-pressed="true"]')||$('#mc-count')).focus({preventScroll:true});
      });
    } catch {}
  }
}

function render() {
  const league = current();
  if(!league) return;
  $('#mc-league').replaceChildren(...state.leagues.map(value=>new Option(value.name,value.id,false,value.id===league.id)));
  $('#mc-date').replaceChildren(new Option('All matchnights',''),...league.nights.map(n=>new Option(dateLabel(n.date),n.date,false,n.date===state.date)));
  $('#mc-status').value=state.status;
  $('#mc-search').value=state.search;
  const collector = league.collector;
  $('#mc-health-summary').innerHTML='<span class="mc-health-badge '+esc(collector.status)+'">'+esc(collectorNames[collector.status])+'</span><small>Last checked '+esc(time(collector.lastCheck))+'</small>';
  $('#mc-summary').innerHTML = [['Expected',league.summary.fixtures],['EA archived',collector.evidenceAvailable?league.summary.collected:'?'],['Needs review',league.summary.review],['Accepted',league.summary.accepted],['Public results',league.summary.published]].map(([label,count])=>'<div><strong>'+esc(count)+'</strong><span>'+label+'</span></div>').join('');
  $('#mc-health').innerHTML='<div><p>Last heartbeat <b>'+esc(time(collector.lastCheck))+'</b></p><p>Last successful EA fetch <b>'+esc(time(collector.lastFeedSuccess))+'</b></p></div><div><span class="mc-health-badge '+(league.publication.available?'idle':'late')+'">'+(league.publication.available?'Public feed available':'Public feed unverified')+'</span><p>Public feed updated <b>'+esc(time(league.publication.syncedAt))+'</b></p><p>Collection checks every five minutes.</p></div>';
  $('#mc-dates').replaceChildren(...league.nights.map(n=>{
    const button=document.createElement('button');
    button.type='button';
    button.dataset.date=n.date;
    button.setAttribute('aria-pressed',String(state.date===n.date));
    button.innerHTML='<strong>'+esc(dateLabel(n.date))+'</strong><small>'+n.total+' games'+(n.attention?' · '+n.attention+' to check':'')+'</small>';
    return button;
  }));
  $('#mc-feed').hidden=!league.publication.feed;
  $('#mc-feed').href=localLink(league.publication.feed);
  editor.trigger.hidden=!calendarCompetition();
  filters.hidden=diagnostics.hidden=false;
  renderRows();
  if(location.hash==='#collector'&&diagnostics.open&&!diagnostics.dataset.jumped){
    diagnostics.dataset.jumped='true';
    requestAnimationFrame(()=>diagnostics.scrollIntoView({block:'start'}));
  }
}

async function load() {
  if(state.loading) return;
  state.loading=true;
  $('#mc-refresh').disabled=true;
  $('#mc-matches').setAttribute('aria-busy','true');
  try {
    const response=await fetch('/api/league-suite/matchday-control',{cache:'no-store'});
    if(!response.ok) throw Error([401,403].includes(response.status)?'Sign in through League Suite with an authorized owner/admin account.':'Matchday status is temporarily unavailable.');
    const data=await response.json();
    if(!Array.isArray(data.leagues)) throw Error('Invalid status response.');
    state.leagues=data.leagues;
    if(!current()){state.id=data.leagues[0]?.id;state.date=null;}
    if(current()&&state.date!==''&&!current().nights.some(n=>n.date===state.date)) state.date=current().defaultDate;
    if(!state.lastLoaded&&!initial.size&&current()?.nights.some(n=>n.date===state.date&&n.attention)) state.status='attention';
    state.lastLoaded=new Date();
    $('#mc-message').textContent='';
    $('#mc-updated').textContent='Page refreshed '+state.lastLoaded.toLocaleTimeString();
    if(current()) render();
    else {
      editor.trigger.hidden=false;
      filters.hidden=diagnostics.hidden=true;
      $('#mc-matches').innerHTML='<div class="mc-empty"><h2>No shared leagues are configured</h2><a href="/league-suite">Open League Suite</a></div>';
    }
  } catch(error) {
    $('#mc-message').textContent=error.message+(state.lastLoaded?' Showing the last successfully loaded status.':'');
    if(!state.lastLoaded) $('#mc-matches').innerHTML='<div class="mc-empty"><h2>Unable to load matchday status</h2><p>Refresh this page after checking your sign-in.</p><button type="button" data-retry>Refresh status</button></div>';
  } finally {
    state.loading=false;
    $('#mc-refresh').disabled=false;
    $('#mc-matches').setAttribute('aria-busy','false');
  }
}

$('#mc-league').onchange=event=>{state.id=event.target.value;state.date=current().defaultDate;render();};
$('#mc-date').onchange=event=>{state.date=event.target.value;render();};
$('#mc-status').onchange=event=>{state.status=event.target.value;renderRows();};
$('#mc-search').oninput=event=>{state.search=event.target.value;renderRows();};
$('#mc-refresh').onclick=load;
document.addEventListener('click',event=>{
  if(event.target.closest('[data-open-collector]')){event.preventDefault();diagnostics.open=true;diagnostics.scrollIntoView({block:'start'});diagnostics.querySelector('summary').focus({preventScroll:true});}
  const link=event.target.closest('[data-fixture-review]');
  if(link&&!event.ctrlKey&&!event.metaKey&&!event.shiftKey&&!event.altKey) {
    try {sessionStorage.setItem('ufl-matchday-return',JSON.stringify({url:matchdayLocation(state),y:window.scrollY,fixture:link.dataset.fixtureReview,moreFilters:filters.querySelector('details').open,diagnostics:diagnostics.open}));} catch {}
  }
  const button=event.target.closest('button');
  if(!button) return;
  if(button.hasAttribute('data-date')) {state.date=button.dataset.date;render();document.querySelector('[data-date][aria-pressed="true"]')?.focus();}
  if(button.hasAttribute('data-quick-status')) {state.status=button.dataset.quickStatus;$('#mc-status').value=state.status;renderRows();}
  if(button.hasAttribute('data-clear-filters')) {state.status='';state.search='';render();$('#mc-search').focus();}
  if(button.hasAttribute('data-retry')) load();
});
window.addEventListener('ufl-timezone-change',render);
window.addEventListener('popstate',()=>{Object.assign(state,readMatchdayLocation(new URLSearchParams(location.search)));if(current())render();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!editor.isOpen())load();});
setInterval(()=>{if(!document.hidden&&!editor.isOpen()&&!filters.matches(':focus-within')&&!$('#mc-matches').matches(':focus-within'))load();},60000);
load();
