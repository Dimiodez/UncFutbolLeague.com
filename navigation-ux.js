/* Shared navigation and safe, same-tab login handoff. No permissions or auth tokens. */
(() => {
 const routeKey=url=>url.pathname+'|'+(url.searchParams.get('season')||'2')+'|'+(url.searchParams.get('division')||url.searchParams.get('type')||'');
 const returnRoutes = new Set([
  '/team-hub', '/join-team', '/league-join', '/league-join.html', '/my-teams', '/pickems', '/coaching', '/coaching/new', '/arcade', '/arcade/cleat',
  '/arcade/loosey-goosey', '/arcade/sandy-uppy', '/arcade/mountain-mayhem',
  '/league-suite', '/league-suite/ea-clubs', '/league-suite/dashboard', '/league-suite/join',
  '/league-suite/view', '/league-suite/matchday', '/league-suite/awards', '/admin',
 ]);
 const guidePath = /^\/coaching\/[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}(?:\/edit)?$/i;
 const safeReturn = value => {
  if (typeof value !== 'string' || value.length > 600 || !value.startsWith('/') || value.startsWith('//') || /[\\\u0000-\u0020]/.test(value)) return null;
  try {
    const url = new URL(value, 'https://www.uncfutbolleague.com');
    if (url.origin !== 'https://www.uncfutbolleague.com') return null;
    if (returnRoutes.has(url.pathname) || guidePath.test(url.pathname)) return url.pathname + url.search + url.hash;
  } catch {}
  return null;
 };
 const matchdayFragment = /^#matchday-\d+$/;
 let pending = typeof location !== 'undefined' && location.hash ? {hash:location.hash} : null;
 function rememberReturn(value){const path=safeReturn(value);if(!path)return false;try{sessionStorage.setItem('ufl-login-return',JSON.stringify({path,at:Date.now()}));return true;}catch{return false;}}
 function completeLoginReturn(state){
  if(!state?.authenticated||location.pathname!=='/account')return false;
  const requested=safeReturn(new URLSearchParams(location.search).get('returnTo'));
  let saved;try{saved=JSON.parse(sessionStorage.getItem('ufl-login-return')||'null');}catch{}
  const path=requested||(new URLSearchParams(location.search).get('login')==='success'&&saved&&Date.now()-saved.at>=0&&Date.now()-saved.at<1800000?safeReturn(saved.path):null);
  if(!path)return false;try{sessionStorage.removeItem('ufl-login-return');}catch{}location.replace(path);return true;
 }
 function closeMenus(focus=false){
  const menu = document.querySelector('.menu-button');
  const nav = document.querySelector('.main-nav');
  const overlayWasOpen = nav?.classList.contains('open');
  const focusedGroup = document.activeElement?.closest('.nav-group');
  const openGroups = [...document.querySelectorAll('.nav-group.open')];
  const focusedDropdown = document.activeElement?.closest('.nav-menu');
  const returnToGroup = openGroups.includes(focusedGroup) || focusedDropdown ? focusedGroup : null;

  nav?.classList.remove('open');
  document.querySelectorAll('.league-nav-section[open]').forEach(section=>section.open=false);
  const accountMenu=document.activeElement?.closest('.account-more[open]');document.querySelectorAll('.account-more[open]').forEach(menu=>menu.open=false);
  menu?.setAttribute('aria-expanded', 'false');
  syncOverlay();
  for (const group of openGroups) {
    group.classList.remove('open');
    group.querySelector(':scope > button')?.setAttribute('aria-expanded', 'false');
  }
  if (!focus) return;
  if (overlayWasOpen) {
    menu?.focus();
    return;
  }
  if(accountMenu){accountMenu.querySelector('summary')?.focus();return;}
  if (returnToGroup?.matches(':hover')) {
    returnToGroup.classList.add('nav-dismissed');
    returnToGroup.addEventListener('mouseleave', () => returnToGroup.classList.remove('nav-dismissed'), {once: true});
  }
  returnToGroup?.querySelector(':scope > button')?.focus();
 }
 function saveScroll(){try{history.replaceState({...history.state,uflScroll:{left:scrollX,top:scrollY}},'',location.href);}catch{}}
 function afterRender(main){
  enhancePage(main);
  if(location.pathname==='/account')rememberReturn(new URLSearchParams(location.search).get('returnTo'));
  if(!pending)return;
  const intent=pending;pending=null;
  if(intent.restore){scrollTo({...intent.restore,behavior:'instant'});return;}
  if (intent.hash) {
    let target;
    try { target = document.getElementById(decodeURIComponent(intent.hash.slice(1))); } catch {}
    if (location.pathname === '/schedules' && matchdayFragment.test(intent.hash) && target) {
      target.open = true;
      target.querySelector('summary')?.focus({preventScroll: true});
    }
    target?.scrollIntoView({behavior: 'instant'});
    return;
  }
  if (intent.competitionTab) {
    main.querySelector('[data-competition-shell] [aria-current="page"]')?.focus({preventScroll: true});
    return;
  }
  if (intent.clubTab) {
    main.querySelector('[aria-label="Club sections"] [aria-current="page"]')?.focus({preventScroll: true});
    return;
  }
  if(intent.newPage){scrollTo({left:0,top:0,behavior:'instant'});const h=main.querySelector('h1')||main;h.setAttribute('tabindex','-1');h.focus({preventScroll:true});}
 }
 function scrollCompetitionTabs(main){
  for(const nav of main.querySelectorAll?.('.competition-context-tabs, .rankings-categories')||[]){const active=nav.querySelector('[aria-current="page"]');if(active&&nav.scrollWidth>nav.clientWidth)nav.scrollLeft+=active.getBoundingClientRect().left-nav.getBoundingClientRect().left-(nav.clientWidth-active.offsetWidth)/2;}
 }
 function describeOverflowingTabs(main){
  for(const nav of main.querySelectorAll('.competition-context-tabs')){
   let hint=nav.nextElementSibling;
   if(!hint?.classList.contains('competition-tab-hint')){
    hint=document.createElement('p');hint.className='competition-tab-hint';
    hint.textContent='Swipe to see more sections';
    nav.after(hint);
   }
   hint.hidden=nav.scrollWidth<=nav.clientWidth;
  }
 }
 function enhancePage(main){
  scrollCompetitionTabs(main);
  describeOverflowingTabs(main);
  const path=location.pathname,home=path==='/',heading=main.querySelector('h1')||main.querySelector('h2');
  document.body.classList.toggle('interior-route',!home);
  const toolTitles={'/func':'FUNC Card Studio','/wheel':'Unc Wheel','/pickems':'Pick’ems','/arcade/cleat':'Cleat Arcade','/arcade/loosey-goosey':'Loosey Goosey','/arcade/sandy-uppy':'Sandy Uppy','/arcade/mountain-mayhem':'Mountain Mayhem'};
  const internationals = path === '/internationals' || path.startsWith('/internationals/');
  if (!home && heading && !internationals) document.title = heading.textContent.trim() + ' · UNC Futbol League';
  else if (home) document.title = 'UNC Futbol League';
  if(toolTitles[path])document.title=toolTitles[path]+' · UNC Futbol League';
  let bar=main.querySelector(':scope > .page-context');
  if(!bar){bar=document.createElement('nav');bar.className='page-context';bar.setAttribute('aria-label','Page context');main.prepend(bar);}
  bar.replaceChildren();
  if(!home && path !== '/arcade/sandy-uppy'){const parent=path.startsWith('/arcade/')?['/arcade','← Back to Arcade']:path.startsWith('/teams/house/')?['/teams?division=house','← All house teams']:path.startsWith('/league-suite')?['/league','← League hub']:path.startsWith('/wheel')?['/utility','← Utility hub']:['/','← Home'];const link=document.createElement('a');link.href=parent[0];link.textContent=parent[1];if(document.body.dataset.standaloneNavigation!=='true')link.setAttribute('data-link','');bar.append(link);}
  if (home || main.querySelector('[data-competition-shell]') || ['/account', '/season'].includes(path) ||
    /^\/(?:schedules|competitions\/|clubs\/|teams\/house\/|internationals|league-suite|team-hub)/.test(path)) {
    window.UFLTime?.control(bar);
  }
  bar.hidden = !bar.childElementCount;
  if(home){const overview=main.querySelector('.home-overview-heading');if(overview)overview.append(bar);else main.querySelector('#home-calendar')?.prepend(bar);}
  if(path==='/ufb'||path.startsWith('/coaching/'))installGuideNavigation(main);
  if(path==='/ufb'){
   const intro=main.querySelector('.ufb-reference > .card');
   if(intro&&!intro.querySelector('details')){const notes=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Guide scope & integration notes';notes.append(summary);[...intro.querySelectorAll(':scope > p')].slice(1).forEach(p=>notes.append(p));intro.append(notes);}
  }
  main.querySelectorAll('.league-explorer > .sync-note').forEach(note=>{if(!/^(Provisional|Public collaborator)/.test(note.textContent))return;const details=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Roster source & verification';note.before(details);details.append(summary,note);});
  if(/^\/(clubs|players)\//.test(path)&&heading)main.querySelectorAll('h2').forEach(h=>{if(h.textContent.trim()===heading.textContent.trim())h.classList.add('sr-only');});
 }
 function installGuideNavigation(main){
  if(main.querySelector('[data-guide-navigation]'))return;
  const headings=[...main.querySelectorAll('h2,h3,.ufb-category > summary')].filter(h=>h.textContent.trim());if(headings.length<3)return;
  const panel=document.createElement('details');panel.dataset.guideNavigation='';panel.className='guide-navigation';
  const summary=document.createElement('summary');summary.textContent='Jump to a guide section';panel.append(summary);
  const search=document.createElement('input');search.type='search';search.placeholder='Find a section';search.setAttribute('aria-label','Find a guide section');panel.append(search);
  const list=document.createElement('nav');list.setAttribute('aria-label','Guide sections');headings.forEach((h,index)=>{if(!h.id)h.id='guide-section-'+index;const a=document.createElement('a');a.href='#'+h.id;a.textContent=h.textContent;a.onclick=()=>{const section=h.closest('details');if(section)section.open=true;};list.append(a);});panel.append(list);
  search.oninput=()=>list.querySelectorAll('a').forEach(a=>a.hidden=!a.textContent.toLowerCase().includes(search.value.toLowerCase()));
  (main.querySelector('.page-context')||main.firstElementChild).after(panel);
 }
 function syncAccountMenu(state){
  const signed=!!state?.authenticated;
  document.querySelectorAll('[data-account-teams],[data-account-signout]').forEach(el=>el.hidden=!signed);
  document.querySelectorAll('[data-member-cta],[data-home-join]').forEach(el=>{el.textContent=signed?'My teams':el.hasAttribute('data-home-join')?'Join UFL':'Request invite';el.href=signed?'/my-teams':'/contact';if(signed)el.removeAttribute('data-link');else el.setAttribute('data-link','');});
 }
 function session(state){const note=document.querySelector('.arcade-signup-note');if(note&&state.authenticated){note.replaceChildren();const strong=document.createElement('strong');strong.textContent='Signed in as '+state.user.displayName;note.append(strong,' · Your eligible personal bests can appear on the leaderboard.');}}
 function syncLeagueSuiteMenu(state,allowed){
  document.querySelectorAll('[data-league-suite-link]').forEach(link=>link.remove());
  const staff=!!state?.authenticated&&['owner','admin'].includes(state.user?.role),menu=document.querySelector('[data-nav-hub="league"] .nav-menu');
  if(!staff||!allowed||!menu)return false;
  const link=document.createElement('a');link.href='/league-suite';link.dataset.leagueSuiteLink='';link.innerHTML='<b>League Suite</b><small>Private league management</small>';menu.append(link);return true;
 }
 let standaloneAccount;
 function hydrateLeagueNavigationAccount(){
  if(standaloneAccount)return standaloneAccount;
  standaloneAccount=(async()=>{
   try{
    const response=await fetch('/api/auth/session',{credentials:'same-origin',cache:'no-store'});if(!response.ok)return;const state=await response.json(),account=document.querySelector('#account-nav');
    if(account)account.textContent=state.authenticated?state.user.displayName:'Sign in';
    syncAccountMenu(state);
    syncLeagueSuiteMenu(state,false);
    const staff=!!state.authenticated&&['owner','admin'].includes(state.user?.role);if(!staff)return;
    if(account&&!document.querySelector('#admin-nav')){const admin=document.createElement('a');admin.href='/admin';admin.id='admin-nav';admin.textContent='Admin';account.before(admin);}
    const accessResponse=await fetch('/api/league-suite/access',{cache:'no-store'});if(!accessResponse.ok)return;const access=await accessResponse.json();syncLeagueSuiteMenu(state,access.allowed===true);
   }catch{/* Public navigation remains usable when account status is unavailable. */}
  })();return standaloneAccount;
 }
 window.UFLUX={safeReturn,rememberReturn,completeLoginReturn,closeMenus,afterRender,enhancePage,scrollCompetitionTabs,installGuideNavigation,session,syncAccountMenu,syncLeagueSuiteMenu,hydrateLeagueNavigationAccount};
 if(typeof document==='undefined')return;
 if('scrollRestoration'in history)history.scrollRestoration='manual';
 document.addEventListener('click',event=>{
  const link=event.target.closest('a');if(!link||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||link.target||link.hasAttribute('download'))return;
  const next=new URL(link.href,location.href);if(next.origin!==location.origin)return;
  if(next.pathname==='/account')rememberReturn(next.searchParams.get('returnTo'));
  if(!link.hasAttribute('data-link'))return;
  saveScroll();
  pending = {
    newPage: routeKey(next) !== routeKey(new URL(location.href)),
    hash: next.hash,
    competitionTab: !!link.closest('[data-competition-shell] .competition-context-tabs'),
    clubTab: !!link.closest('[aria-label="Club sections"]'),
  };
  closeMenus();
 },true);
 window.addEventListener('popstate', event => {
  const restore = event.state?.uflScroll;
  pending = !restore && location.hash
    ? {hash: location.hash}
    : {restore: restore || {left: 0, top: 0}};
 });
 function overlayOpen(){return document.querySelector('.main-nav.open')&&getComputedStyle(document.querySelector('.menu-button')).display!=='none';}
 const obscured=new Map();
 function syncOverlay(){
  if(overlayOpen()){
   document.querySelectorAll('body > main, body > footer, body > aside, #main, .site-footer').forEach(el=>{if(!obscured.has(el)){obscured.set(el,el.inert);el.inert=true;}});
  }else{for(const [el,inert] of obscured)el.inert=inert;obscured.clear();}
 }
 document.addEventListener('keydown',event=>{
  if(event.key==='Escape'){
   const section=document.activeElement?.closest('.league-nav-section[open]');
   if(section){event.preventDefault();section.open=false;section.querySelector('summary')?.focus();return;}
   closeMenus(true);return;
  }
  if(event.key!=='Tab'||!overlayOpen())return;
  const items=[...document.querySelectorAll('.site-header a[href], .site-header button:not([disabled]), .site-header select, .site-header summary')].filter(el=>el.getClientRects().length&&!el.closest('[hidden]'));
  const first=items[0],last=items.at(-1);if(!first)return;
  if(event.shiftKey&&(document.activeElement===first||!document.activeElement.closest('.site-header'))){event.preventDefault();last.focus();}
  else if(!event.shiftKey&&(document.activeElement===last||!document.activeElement.closest('.site-header'))){event.preventDefault();first.focus();}
 });
 window.addEventListener('resize',()=>{
  syncOverlay();
  const main=document.querySelector('main');
  if(main)describeOverflowingTabs(main);
 });
 document.addEventListener('click',event=>{if(!event.target.closest('.site-header'))closeMenus();});
 function installMobileMatchdayLinks(){
  const group=document.querySelector('[data-nav-hub="league"] .nav-menu');
  if(!group||group.querySelector('.mobile-matchday-links'))return;
  const shortcuts=document.createElement('div');
  shortcuts.className='mobile-matchday-links';
  shortcuts.setAttribute('role','group');
  shortcuts.setAttribute('aria-label','Matchday shortcuts');
  for(const [division,label] of [['6v6','6v6'],['10v10','10v10'],['international','Internationals']]){
   const source=group.querySelector('[data-league-nav="'+division+'"] a[href^="'+(division==='international'?'/internationals/schedules':'/schedules?')+'"]');
   if(!source)continue;
   const link=source.cloneNode(false);
   link.textContent=label+' schedule';
   shortcuts.append(link);
  }
  if(shortcuts.childElementCount)group.prepend(shortcuts);
 }
 function init(){
  for(const menu of document.querySelectorAll('[data-league-nav="6v6"],[data-league-nav="10v10"]')){
   for(const link of menu.querySelectorAll('a[href]')){
    const url=new URL(link.href);if(url.searchParams.get('season')!=='2')continue;
    url.searchParams.set('season','current');if(!url.searchParams.has('type'))url.searchParams.set('division',menu.dataset.leagueNav);
    link.href=url.pathname+url.search+url.hash;
   }
  }
  installMobileMatchdayLinks();
  document.addEventListener('change',event=>{if(event.target.matches('[data-competition-season]')){const url=new URL(event.target.value,location.origin);if(url.origin!==location.origin)return;
   if (typeof render==='function'&&event.target.closest('[data-competition-shell]')) {
    saveScroll();history.pushState({},'',url.pathname+url.search+url.hash);render();
    document.querySelector('[data-competition-shell] [data-competition-season]')?.focus({preventScroll:true});
   } else location.assign(url.pathname+url.search+url.hash);}});
  document.querySelector('[data-account-signout]')?.addEventListener('click',async event=>{const button=event.currentTarget,note=document.querySelector('[data-account-status]');button.disabled=true;try{const response=await fetch('/api/auth/logout',{method:'POST',credentials:'same-origin'});if(!response.ok)throw Error();location.assign('/account');}catch{if(note)note.textContent='Could not sign out. Please try again.';button.disabled=false;}});
  document.addEventListener('click',event=>{document.querySelectorAll('.account-more[open]').forEach(menu=>{if(!menu.contains(event.target))menu.open=false;});});
  document.addEventListener('keydown',event=>{if(event.key==='Escape'){const menu=document.querySelector('.account-more[open]');if(menu){menu.open=false;menu.querySelector('summary').focus();event.preventDefault();}}});
  const sections=[...document.querySelectorAll('.league-nav-section')];
  for(const section of sections)section.addEventListener('toggle',()=>{if(section.open)for(const other of sections)if(other!==section)other.open=false;});
  const watchedNav=document.querySelector('.main-nav');
  if (watchedNav) {
    new MutationObserver(syncOverlay).observe(watchedNav, {attributes: true, attributeFilter: ['class']});
    const hubs = watchedNav.querySelector('.nav-hubs');
    const actions = watchedNav.querySelector('.nav-actions');
    const compact = window.matchMedia?.('(max-width: 1240px)');
    if (hubs && actions && compact) {
      const order = () => {
        if (compact.matches) hubs.before(actions);
        else hubs.after(actions);
      };
      order();
      compact.addEventListener('change', order);
    }
  }
  if(location.pathname==='/account')rememberReturn(new URLSearchParams(location.search).get('returnTo'));
  if(document.body.dataset.standaloneNavigation!=='true')return;
  hydrateLeagueNavigationAccount();
  const standaloneMain=document.querySelector('main');if(standaloneMain)enhancePage(standaloneMain);
  const menu=document.querySelector('.menu-button'),nav=document.querySelector('.main-nav');
  menu?.addEventListener('click',()=>{const open=nav.classList.toggle('open');menu.setAttribute('aria-expanded',String(open));});
  document.querySelectorAll('.nav-group-caret').forEach(button=>button.addEventListener('click',()=>{
   const group=button.closest('.nav-group'),open=!group.classList.contains('open');
   document.querySelectorAll('.nav-group.open').forEach(other=>{other.classList.remove('open');other.querySelector(':scope > button')?.setAttribute('aria-expanded','false');});
   group.classList.toggle('open',open);button.setAttribute('aria-expanded',String(open));
  }));
  document.querySelectorAll('[data-theme-choice]').forEach(button=>button.addEventListener('click',()=>{
   document.documentElement.dataset.theme=button.dataset.themeChoice;try{localStorage.setItem('ufl-theme',button.dataset.themeChoice);}catch{}
   document.querySelectorAll('[data-theme-choice]').forEach(b=>{b.setAttribute('aria-pressed',String(b===button));b.classList.toggle('active',b===button);});
  }));
  document.querySelectorAll('[data-theme-choice]').forEach(button=>{const selected=button.dataset.themeChoice===document.documentElement.dataset.theme;button.setAttribute('aria-pressed',String(selected));button.classList.toggle('active',selected);});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();

