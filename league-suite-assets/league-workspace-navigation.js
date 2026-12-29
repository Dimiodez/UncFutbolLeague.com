// One navigation set across the workspace destinations; no production data changes.
const overview='/league-suite';
const primary=[[overview,'Overview'],[overview+'#competitions','Competitions'],[overview+'/matchday','Matchday'],[overview+'/preview','Fan Preview']];
const tools=[[overview+'/view','League centre'],[overview+'/matchday#reschedule','Edit public schedule'],[overview+'/ea-clubs','EA club lookup'],['/players?season=2&division=6v6&workspace=1','Player directory'],[overview+'/dashboard','Test registrations'],['/team-hub','Team hubs'],['/help?section=staff','League Suite guides'],[overview+'#suite-tools','Settings, access & backups']];
function workspacePath(){
 const path=location.pathname.replace(/\.html$/,'').replace(/\/$/,'')||'/';
 if(path==='/league-suite-assets/league-workshop')return '/league-suite';
 if(path==='/league-suite-assets/ea-clubs')return '/league-suite/ea-clubs';
 if(path==='/league-suite-assets/league-dashboard')return '/league-suite/dashboard';
 return path;
}
export function installWorkspaceNavigation(main=document.querySelector('main.workshop')){
 const path=workspacePath();
 if(!document.querySelector('#suite-compact-styles')){const css=document.createElement('link');css.id='suite-compact-styles';css.rel='stylesheet';css.href='/league-suite-assets/league-suite-compact.css?v=20261203-suite';document.head.append(css);}
 let nav=main.querySelector('.workshop-nav');
 if(!nav){
  nav=document.createElement('nav');const title=main.querySelector(':scope > header');
  if(title)title.after(nav);else main.prepend(nav);
 }
 nav.className='workshop-nav suite-navigation';nav.setAttribute('aria-label','League Suite');nav.replaceChildren();
 const more=document.createElement('details');more.className='workspace-more';more.innerHTML='<summary>Tools</summary><div></div>';
 const makeLink=([href,label])=>{const link=document.createElement('a');link.href=href;link.textContent=label;return link;};
 const links=primary.map(makeLink);
 function highlight(){
  const query=new URLSearchParams(location.search);
  const competition=path===overview&&(query.has('league')||location.hash==='#competitions');
  const active=path===overview?(competition?1:0):primary.findIndex(([href])=>href===path);
  links.forEach((link,i)=>{if(i===active)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current');});
 }
 nav.append(...links,more);
 for(const [href,label] of tools){const link=makeLink([href,label]);if(path===href.split('?')[0])link.setAttribute('aria-current','page');more.querySelector('div').append(link);}
 highlight();
 window.addEventListener('hashchange',highlight);
 window.addEventListener('popstate',highlight);
 main.addEventListener('suite-navigation-change',highlight);
 nav.addEventListener('keydown',event=>{if(event.key==='Escape'&&more.open){more.open=false;more.querySelector('summary').focus();}});
 nav.addEventListener('click',event=>{if(event.target.closest('a'))more.open=false;});
}

// The existing player directory uses the public site router. Retain that router,
// portraits and links; add a workspace return bar only when opened from here.
if(new URLSearchParams(location.search).get('workspace')==='1'&&location.pathname.startsWith('/players')){
 const main=document.querySelector('#main');
 if(main){const bar=document.createElement('section');bar.className='workspace-directory-navigation';const header=document.createElement('header');bar.append(header);main.before(bar);installWorkspaceNavigation(bar);const css=document.createElement('link');css.rel='stylesheet';css.href='/league-suite-assets/league-workspace-navigation.css';document.head.append(css);}
}
