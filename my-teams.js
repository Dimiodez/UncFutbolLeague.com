import {teamDissolveSettings} from './assets/league/team-dissolve.js?v=20270101-dissolve-team';
const root=document.querySelector('#teams-root'),status=document.querySelector('#teams-status');
const e=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let current,hubTeams=[],hubError='';
async function request(body,query=''){
 const response=await fetch('/api/my-teams'+query,{cache:'no-store',signal:AbortSignal.timeout(25000),...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({accountId:current.accountId,...body})}:{})});
 const data=await response.json().catch(()=>null);
 if(!response.ok||!data){
  const message=response.status===429?'Your teams are temporarily busy. Please wait a moment and try again.':data?.error||'Your teams could not be loaded. Please try again.';
  const error=Error(message);error.status=response.status;throw error;
 }
 return data;
}
async function save(button,body,message){button.disabled=true;status.textContent='Saving…';try{await request(body);if(await load())status.textContent=message;}catch(error){status.textContent=error.message;}finally{button.disabled=false;}}
const managerOptions=selected=>current.users.map(u=>`<option value="${e(u.id)}" ${u.id===selected?'selected':''}>${e(u.name||u.username)} (@${e(u.username)})</option>`).join('');
function clubSearch(host,onSelect){
 host.innerHTML='<form><label>Find an EA club<input name="query" minlength="2" maxlength="80" required autocomplete="off" placeholder="In-game team name"></label><button class="button button-secondary" type="submit">Search clubs</button></form><p role="status" aria-live="polite"></p><div data-results></div>';
 const form=host.querySelector('form'),note=host.querySelector('[role=status]'),results=host.querySelector('[data-results]');
 form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;note.textContent='Searching EA clubs…';results.replaceChildren();try{
  const data=await request(null,'?search='+encodeURIComponent(form.elements.query.value));note.textContent=data.clubs.length?'Choose the correct club. Finding a club does not prove ownership.':'No matching clubs found. Try the exact in-game name.';
  for(const club of data.clubs){const row=document.createElement('div');row.className='search-result';const label=document.createElement('span');label.textContent=club.name+' · EA '+club.id;const link=document.createElement('button');link.type='button';link.className='button button-secondary';link.textContent='Link club';link.onclick=async()=>{link.disabled=true;try{await onSelect(club);note.textContent='Selected '+club.name+' · EA '+club.id;}catch(error){note.textContent=error.message;}finally{link.disabled=false;}};row.append(label,link);results.append(row);}
 }catch(error){note.textContent=error.message;}finally{button.disabled=false;}};
}
function render(){

 root.innerHTML=`<div class="team-actions"><a class="button button-primary" href="#create-team">Create a team</a><button class="button button-secondary" type="button" data-refresh>Refresh teams</button>${current.staff?'<a href="/league-suite">League Suite →</a>':''}</div><section class="my-team-shortcuts" aria-label="My team access"><h2>My teams</h2><div class="team-grid" data-hub-teams></div><p role="status" data-hub-error></p></section><details id="find-team"></details><details class="team-help"><summary>How team access works</summary><p>Managers edit and invite. Players view their private Team Hub. Managers can manage multiple clubs and count toward roster limits. A player can join one team per league. League staff approve new team applications.</p></details><details class="team-registration-tools" id="team-applications"><summary>Team registration & management</summary><section aria-label="Your teams"><h2>${current.staff?'Teams & managers':'Teams I manage'}</h2><div class="team-grid" data-teams></div></section></details><details class="card" id="create-team"><summary>Create a team</summary><h2>${current.staff?'Create a team & assign its manager':'Create your team'}</h2><form data-create><label>Team name<input name="name" maxlength="80" required autocomplete="off"></label>${current.staff?`<label>Manager<select name="managerId" required>${managerOptions(current.accountId)}</select></label>`:'<p>You will be this team’s manager. Owner/admin can reassign the team later.</p>'}<p data-selected>Create a separate club for each format you manage. You can apply before linking its EA club. Link it before match tracking starts.</p><button class="button button-primary" type="submit">Create team</button></form><details><summary>Link an EA club</summary><div data-create-search></div></details></details>${current.staff?'<section class="card" data-registration><h2>League registration</h2><p>Choose which saved leagues accept team applications. Acceptance saves the team’s entry; league staff still control schedules and publication.</p><div data-league-list></div><form data-league-form></form></section>':''}`;
 const directory=root.querySelector('#find-team');
 const queue=current.staff?document.createElement('details'):null;
 if(queue){queue.id='player-requests';directory.after(queue);}
 import('/assets/help/team-requests.js?v=season-player-requests').then(({installRequests})=>{
  if(directory.isConnected)installRequests(directory,current.accountId);
  if(queue?.isConnected)installRequests(queue,current.accountId,'',{reviewAll:true});
 }).catch(()=>{
  directory.textContent='Reload this page to find a team.';
  if(queue)queue.textContent='Reload this page to review player requests.';
 });
 root.querySelector('[data-refresh]').onclick=load;
 root.querySelector('a[href="#create-team"]').onclick=()=>{root.querySelector('#create-team').open=true;};
 const hubList=root.querySelector('[data-hub-teams]');
 const assigned=hubTeams.filter(t=>t.membershipRole!=='inspection');
 const card=t=>{const item=document.createElement('article');item.className='card my-team-card';const hub='/team-hub?team='+encodeURIComponent(t.id);const publicUrl=t.kind==='international'?'/internationals/teams/'+encodeURIComponent(t.key):t.kind==='house'?'/teams/house/'+encodeURIComponent(t.key):t.publicUrl;item.innerHTML='<span class="season-chip">'+e(t.canEdit?'Manager':t.membershipRole==='inspection'?'Staff inspection':'Player')+'</span><h3>'+e(t.name)+'</h3><p>'+e(/^\d+$/.test(t.season)?'Season '+t.season:t.season)+' · '+e(t.division)+'</p><div class="team-actions">'+(publicUrl&&publicUrl!=='/my-teams'?'<a class="button button-secondary" href="'+e(publicUrl)+'">Club page</a>':'')+'<a class="button button-primary" href="'+hub+'">Team Hub</a>'+(t.canEdit?'<a href="'+hub+'">Manage team →</a>':'')+'</div>';return item;};
 assigned.forEach(t=>hubList.append(card(t)));
 if(!assigned.length)hubList.innerHTML='<p>No team assignments yet. Your registered teams and applications are available below.</p>';
 root.querySelector('[data-hub-error]').textContent=hubError;
 const inspection=hubTeams.filter(t=>t.membershipRole==='inspection');if(inspection.length){const details=document.createElement('details');details.className='staff-team-inspection';const summary=document.createElement('summary');summary.textContent='Staff inspection · '+inspection.length+' other teams';details.append(summary);const grid=document.createElement('div');grid.className='team-grid';inspection.forEach(t=>grid.append(card(t)));details.append(grid);hubList.parentElement.append(details);}
 if(!assigned.length&&current.teams.length)root.querySelector('.team-registration-tools').open=true;
 const create=root.querySelector('[data-create]');let selectedClub=null;
 clubSearch(root.querySelector('[data-create-search]'),club=>{selectedClub=club;create.querySelector('[data-selected]').textContent='Selected '+club.name+' · EA '+club.id;});
 create.onsubmit=event=>{event.preventDefault();save(create.querySelector('button'),{action:'create',name:create.elements.name.value,...(current.staff?{managerId:create.elements.managerId.value}:{}),...(selectedClub?{club:selectedClub}:{})},'Team created and saved online. Apply to an open league when you’re ready.');};
 const requestedLeague=new URLSearchParams(location.search).get('apply');
 const teams=root.querySelector('[data-teams]'),applicationFocus=!!requestedLeague||location.hash==='#team-applications';
 if(requestedLeague){
  const league=current.leagues.find(l=>l.id===requestedLeague);
  const heading=root.querySelector('#team-applications h2');
  heading.textContent=league?'Apply to '+league.name+' · '+league.season:'Team application';
  if(!league?.open){
   const note=document.createElement('p');note.textContent='This competition is currently closed to new team applications.';heading.after(note);
  }else if(!current.teams.length){
   root.querySelector('#create-team').open=true;
   teams.textContent='Create your team below to apply. You can link its EA club any time before match tracking starts.';
  }
 }
 const targetTeam=applicationFocus?new URLSearchParams(location.search).get('team'):null;
 if(applicationFocus){const registration=teams.closest('details');registration.open=true;if(!targetTeam||!current.teams.some(t=>t.id===targetTeam))requestAnimationFrame(()=>registration.scrollIntoView({block:'start'}));}
 if(!current.teams.length&&!requestedLeague)teams.innerHTML='<p>No new team registrations. Your assigned Team Hubs are shown above.</p>';
 for(const team of current.teams){
  const card=document.createElement('article');card.className='card';
  const applications=current.applications.filter(a=>a.team_id===team.id);
  const active=applications.filter(a=>['pending','approved'].includes(a.status));
  const needsOtherClub=l=>l.separateDomesticClub&&active.some(a=>a.season===l.season&&a.format===(l.format==='6v6'?'10v10':'6v6'));
  const open=current.leagues.filter(l=>l.open&&(!requestedLeague||requestedLeague===l.id));
  const available=open.filter(l=>!needsOtherClub(l)&&!active.some(a=>a.league_id===l.id));
  card.innerHTML=`<h3>${e(team.name)}</h3><p>Manager: ${e(team.manager_name)}</p><p>${team.ea_club_id?e(team.ea_club_name)+' · EA '+e(team.ea_club_id):'EA club not linked yet'}</p><details><summary>Edit team name</summary><form data-name><label>Team name<input name="name" maxlength="80" required value="${e(team.name)}"></label><button type="submit" class="button button-secondary">Save team name</button></form></details>${!team.ea_club_id||!applications.some(a=>['pending','approved'].includes(a.status))?'<details><summary>Link or change EA club</summary><p>Link the correct in-game club before the season starts so the match tracker can find your games.</p><div data-club-search></div></details>':'<p class="team-note">EA club locked while this team has a pending or accepted league entry.</p>'}${current.staff?`<details><summary>Assign or replace manager</summary><p>The selected member takes over this team. The team and its league entries stay together; the previous manager loses access.</p><form data-manager><label>New manager<select name="managerId" required>${managerOptions(team.manager_id)}</select></label><button class="button button-secondary" type="submit">Assign manager</button></form></details>`:''}<h4>League applications</h4><div data-applications></div>${available.length?`<form data-apply><label>Choose a league<select name="leagueId" required><option value="">Select an open league</option>${available.map(l=>`<option value="${e(l.id)}">${e(l.name)} · ${e(l.season)} · ${e(l.format)}</option>`).join('')}</select></label><button class="button button-primary" type="submit">Apply to league</button></form>`:open.some(needsOtherClub)?'<p>Use a separate club to apply in the other format. You can create and manage it from this account.</p>':'<p>No additional leagues are currently accepting team applications. Your team is saved for when registration opens.</p>'}`;
  card.append(teamDissolveSettings({teamId:'member:'+team.id,name:team.name,accountId:current.accountId,onDissolved:async()=>{
   if(await load())status.textContent='Team dissolved. Historical records are preserved.';
  }}));
  teams.append(card);
  if(targetTeam===team.id)requestAnimationFrame(()=>card.scrollIntoView({block:'start'}));
  const approved=applications.filter(a=>a.hubUrl);
  if(approved.length===1){const hub=document.createElement('a');hub.className='button button-primary';hub.href=approved[0].hubUrl;hub.textContent='Open team hub →';card.querySelector('h3').after(hub);}else if(!approved.length){const note=document.createElement('p');note.className='team-note';note.textContent='Your team hub is created automatically when owner/admin accepts your team into a league.';card.querySelector('h3').after(note);}
  const form=card.querySelector('[data-name]');form.onsubmit=event=>{event.preventDefault();save(form.querySelector('button'),{action:'rename',teamId:team.id,revision:team.revision,name:form.elements.name.value},'Team name saved online.');};
  if(card.querySelector('[data-club-search]'))clubSearch(card.querySelector('[data-club-search]'),async club=>{await request({action:'link-club',teamId:team.id,revision:team.revision,club});await load();status.textContent='EA club linked and saved online.';});
  const manager=card.querySelector('[data-manager]');if(manager)manager.onsubmit=event=>{event.preventDefault();save(manager.querySelector('button'),{action:'handoff',teamId:team.id,revision:team.revision,managerId:manager.elements.managerId.value},'Manager reassigned. The team and its league entries are preserved.');};
  const apply=card.querySelector('[data-apply]');if(apply&&requestedLeague)apply.elements.leagueId.value=requestedLeague;if(apply)apply.onsubmit=event=>{event.preventDefault();save(apply.querySelector('button'),{action:'apply',teamId:team.id,revision:team.revision,leagueId:apply.elements.leagueId.value},'Application submitted. League staff will review it.');};
  const list=card.querySelector('[data-applications]');if(!applications.length)list.textContent='No league applications yet.';
  for(const application of applications){const row=document.createElement('section');row.className='application';row.innerHTML=`<strong>${e(application.league_name)}</strong><p>${e(application.season)} · ${e(application.format)} · <b>${e(application.status)}</b></p>${application.status==='approved'?'<p>Accepted for this league. Staff will confirm fixtures.</p>':''}`;
   if(application.hubUrl){const invite=document.createElement('a');invite.href=application.hubUrl+'#invite-players';invite.textContent='Invite '+application.format+' players from Team Hub →';row.append(invite);}
   if(application.status==='pending'){const actions=document.createElement('div');actions.className='team-actions';row.append(actions);const choices=current.staff?[['Approve','review','approved'],['Reject','review','rejected'],['Withdraw','withdraw']]:[['Withdraw application','withdraw']];for(const [label,action,status] of choices){const button=document.createElement('button');button.type='button';button.className='button button-secondary';button.textContent=label;button.onclick=()=>save(button,{action,status,teamId:team.id,revision:team.revision,leagueId:application.league_id,applicationRevision:application.revision},'League application updated.');actions.append(button);}}
   list.append(row);
  }
 }
 if(current.staff){
  const list=root.querySelector('[data-league-list]');for(const league of current.leagues){const row=document.createElement('p');row.textContent=league.name+' · '+league.season+' · '+(league.open?'Accepting applications':league.enabled?'Outside registration window':'Closed');list.append(row);}
  const selectedLeague=new URLSearchParams(location.search).get('league');
  const form=root.querySelector('[data-league-form]');form.innerHTML=current.sources.length?`<label>Saved league<select name="leagueId" required><option value="">Choose a saved league</option>${current.sources.map(l=>`<option value="${e(l.id)}" ${l.id===selectedLeague?'selected':''}>${e(l.name)} · ${e(l.season)}</option>`).join('')}</select></label><label>Registration<select name="open"><option value="true">Open to member applications</option><option value="false">Close applications</option></select></label><button type="submit" class="button button-secondary">Save registration</button>`:'<p>Open a league’s Teams section in League Suite and choose Set up member team registration first. You can do this before generating fixtures.</p>';
  form.onsubmit=event=>{event.preventDefault();save(form.querySelector('button'),{action:'league',leagueId:form.elements.leagueId.value,open:form.elements.open.value==='true'},'League registration updated. Existing teams and applications are preserved.');};
 }
}
let pendingLoad;
function load(){
 if(pendingLoad)return pendingLoad;
 pendingLoad=loadTeams().finally(()=>{pendingLoad=null;});
 return pendingLoad;
}
async function loadTeams(){
 status.textContent='Loading your teams…';
 try{
  const teams=await request();
  if(current?.accountId!==teams.accountId)hubTeams=[];
  current=teams;
  try{
   const response=await fetch('/api/team-hub',{cache:'no-store',signal:AbortSignal.timeout(25000)});
   if(!response.ok)throw Error('Team Hubs unavailable');
   hubTeams=(await response.json()).teams||[];
   hubError='';
  }catch{hubError='Team Hubs could not be refreshed. Try loading teams again.';}
  render();
  const dissolved=new URLSearchParams(location.search).get('teamDissolved')==='1';
  if(dissolved){
   const url=new URL(location.href);url.searchParams.delete('teamDissolved');history.replaceState(null,'',url);
  }
  status.textContent=dissolved?'Team dissolved. Historical records are preserved.':'Saved online · '+hubTeams.filter(t=>t.membershipRole!=='inspection').length+' assigned teams · '+current.teams.length+' registered teams.';
  if(hubError)addLoadRetry();
  return !hubError;
 }catch(error){
  status.textContent=error instanceof TypeError||['TimeoutError','AbortError'].includes(error.name)?'Your teams could not be reached. Please try again.':error.message;
  if(error.status===401){
   current=null;hubTeams=[];
   const joining=new URLSearchParams(location.search).has('join');
   root.innerHTML=`<div class="card"><h2>${joining?'Sign in to request a roster spot':'Sign in to manage your teams'}</h2><p>${joining?'After signing in, you’ll return to the team you selected.':'Use your Discord account. You do not need administrator access to create a team.'}</p><a class="button button-primary" href="/account?returnTo=${encodeURIComponent(location.pathname+location.search+location.hash)}">Sign in with Discord</a></div>`;
  }else addLoadRetry();
  return false;
 }
}
function addLoadRetry(){
 if(root.querySelector('[data-teams-retry]'))return;
 const retry=document.createElement('button');
 retry.type='button';retry.className='button button-secondary';retry.dataset.teamsRetry='';
 retry.textContent='Try loading teams again';retry.onclick=load;
 root.prepend(retry);
}

load();
