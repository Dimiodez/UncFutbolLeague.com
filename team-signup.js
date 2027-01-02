const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
async function api(query='',body){const response=await fetch('/api/team-invites'+query,{cache:'no-store',method:body?'POST':'GET',headers:body?{'content-type':'application/json'}:{},...(body?{body:JSON.stringify(body)}:{})}),data=await response.json();if(!response.ok)throw Error(data.error||'Signup is unavailable.');return data;}
export function installTeamSignup(root,context){
 if(context.team.rosterPolicies?.length){
  const panel=document.createElement('details');panel.className='rule-card';
  panel.innerHTML='<summary>Roster moves</summary><p role="status"></p>';
  const own='account:'+context.accountId;
  const players=context.roster.filter(p=>p.accountMember&&p.membershipRole==='player'&&(context.team.canEdit||p.id===own));
  for(const p of players){
   const button=document.createElement('button');button.type='button';button.textContent=p.id===own?'Leave team':'Release '+p.name;
   button.onclick=async()=>{if(!confirm('Release '+p.name+' from '+context.team.name+'?'))return;button.disabled=true;
    try{await api('',{action:'release',teamId:context.team.id,userId:p.id.slice(8),accountId:context.accountId});if(p.id===own)location.assign('/my-teams');else location.reload();}
    catch(error){panel.querySelector('[role=status]').textContent=error.message;button.disabled=false;}};
   panel.append(button);
  }
  if(players.length)root.querySelector('.hub-hero')?.after(panel);
 }
 if(context.team.canEdit||context.team.canAssign&&['season','member'].includes(context.team.kind)){
  const inbox=document.createElement('details');inbox.id='player-requests';
  root.querySelector('.hub-hero')?.after(inbox);
  import('/assets/help/team-requests.js?v=season-player-requests').then(({installRequests})=>{if(inbox.isConnected)installRequests(inbox,context.accountId,context.team.id);}).catch(()=>{inbox.textContent='Reload to view player requests.';});
 }
 if(!context.team.canEdit)return;
 const section=document.createElement('section');section.className='rule-card team-signup-tools';section.innerHTML='<details><summary>Invite players to this team</summary><p>A signup link registers members as players with view access. Links expire after 14 days. Creating a new link replaces your previous link.</p><button type="button" data-create>Create team signup link</button><div data-new-link></div><div data-links></div><p role="status" aria-live="polite" data-status></p></details>';
 if(context.team.rosterLeagueId||context.team.kind==='season'){
  const format=context.team.division;
  section.querySelector('summary').textContent='Invite '+format+' players';
  section.querySelector('p').textContent='This link joins the '+format+' roster. It lasts 14 days. Generating a replacement affects only this roster link.';
  section.querySelector('[data-create]').textContent='Create '+format+' signup link';
 }
 section.id='invite-players';root.querySelector('.hub-hero')?.after(section);if(location.hash==='#invite-players'){section.querySelector('details').open=true;requestAnimationFrame(()=>section.scrollIntoView({block:'center'}));}const status=section.querySelector('[data-status]');let loaded=false;
 const renderLinks=async()=>{const data=await api('?team='+encodeURIComponent(context.team.id));if(!section.isConnected)return;section.querySelector('[data-links]').innerHTML=data.links.filter(l=>!l.revoked&&l.expiresAt>Date.now()).map(l=>'<p>Active link · expires '+esc(new Date(l.expiresAt).toLocaleDateString())+' <button type="button" data-revoke="'+esc(l.id)+'">Revoke link</button></p>').join('')||'<p>No active signup link created by you.</p>';section.querySelectorAll('[data-revoke]').forEach(button=>button.onclick=async()=>{button.disabled=true;try{await api('',{action:'revoke',teamId:context.team.id,accountId:context.accountId,id:button.dataset.revoke});section.querySelector('[data-new-link]').replaceChildren();status.textContent='Signup link revoked.';await renderLinks();}catch(error){status.textContent=error.message;button.disabled=false;}});};
 section.querySelector('details').addEventListener('toggle',async()=>{if(!section.querySelector('details').open||loaded)return;loaded=true;try{await renderLinks();}catch(error){loaded=false;status.textContent=error.message;}});
 section.querySelector('[data-create]').onclick=async event=>{event.currentTarget.disabled=true;status.textContent='Creating team link…';try{const data=await api('',{action:'create',teamId:context.team.id,accountId:context.accountId});if(!section.isConnected)return;const box=section.querySelector('[data-new-link]');box.innerHTML='<label>Share this team signup link<input type="url" readonly data-url aria-label="Team signup link"></label><button type="button" data-copy>Copy signup link</button>';box.querySelector('input').value=data.url;box.querySelector('[data-copy]').onclick=async()=>{try{await navigator.clipboard.writeText(data.url);status.textContent='Link copied. Send it to your team members.';}catch{box.querySelector('input').select();status.textContent='Select and copy the link above.';}};status.textContent='Link ready. Players join '+context.team.name+(context.team.rosterLeagueId?' · '+context.team.division:'')+'.';await renderLinks();}catch(error){status.textContent=error.message;}finally{if(section.isConnected)section.querySelector('[data-create]').disabled=false;}};
}
export async function renderJoinTeam(root){
 const older=/^\/league-join(?:\.html)?\/?$/.test(location.pathname);
 const invite=older?location.hash.slice(1):new URLSearchParams(location.search).get('invite');
 if(!invite){root.innerHTML='<p>Have an invite? Open the complete link your manager sent you.</p><a href="/my-teams#find-team">Find a team and request to join →</a>';return;}
 async function legacy(action,accountId){
  const r=await fetch('/api/league/registration-link',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({token:invite,action,accountId})});
  const data=await r.json();if(!r.ok)throw Error(data.error||'Registration is unavailable.');return data;
 }
 try{
  const data=older?await legacy('check'):await api('?invite='+encodeURIComponent(invite));
  if(data.applyUrl){location.replace(data.applyUrl);return;}
  if(data.preview){location.replace('/league-suite/join#'+encodeURIComponent(invite));return;}
  root.innerHTML='<span class="season-chip">'+esc(data.team.division+' · '+data.team.season)+'</span><h2>'+esc(data.team.name)+'</h2><p>'+(older?'Request a place on this team. League staff review your request.':'Join this team as a player to view its private Team Hub and saved tactics.')+'</p><p>Link expires '+esc(new Date(data.expiresAt).toLocaleString())+'.</p><div data-action></div><p role="status" aria-live="polite" data-status></p>';
  const action=root.querySelector('[data-action]'),status=root.querySelector('[data-status]');
  function link(label,path){
   const a=document.createElement('a');a.className='button button-primary';a.textContent=label;a.href=path;action.replaceChildren(a);
  }
  if(!data.authenticated){link('Sign in with Discord to join','/account?returnTo='+encodeURIComponent(location.pathname+location.search+location.hash));return;}
  if(data.alreadyJoined){link('Open my Team Hub','/team-hub?team='+encodeURIComponent(data.team.id));status.textContent='You already belong to this team.';return;}
  if(data.joinMessage){status.textContent=data.joinMessage;return;}
  const button=document.createElement('button');button.type='button';button.className='button button-primary';
  button.textContent=(older?'Request to join ':'Join ')+data.team.name;action.append(button);
  button.onclick=async()=>{
   button.disabled=true;status.textContent='Registering your team membership…';
   try{
    const joined=older?await legacy('join',data.accountId):await api('',{action:'join',invite,accountId:data.accountId});
    if(joined.requested){action.replaceChildren();status.textContent='Your request is awaiting league staff approval.';return;}
    link('Open my Team Hub',joined.hubUrl);status.textContent='You are registered to '+joined.team.name+' with player view access.';
   }catch(error){status.textContent=error.message;button.disabled=false;}
  };
 }catch(error){root.textContent=error.message;}
}
const joinRoot=document.querySelector('[data-join-team-root]');if(joinRoot)renderJoinTeam(joinRoot);
