const normalize=name=>String(name).normalize('NFKD').toLowerCase().replace(/\p{M}/gu,'').replace(/^ufl\s+/,'').replace(/[^a-z0-9]/g,'');
const only=rows=>rows.length===1?rows[0]:null;
const inviteLabel={active:'Active link',expired:'Expired',none:'No active link',approval:'Awaiting approval',inbox:'Check registration inbox'};
const esc=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

export function matchTeamReadiness(teams,local){
 if(local.seasonTeamKey){const match=only(teams.filter(row=>row.seasonTeamKey===local.seasonTeamKey));if(match)return match;}
 if(local.remoteTeamId)return only(teams.filter(row=>row.remoteId===local.remoteTeamId));
 return (local.eaClubId&&only(teams.filter(row=>row.eaClubId===local.eaClubId)))||
  only(teams.filter(row=>!row.remoteId&&normalize(row.name)===normalize(local.name)));
}

export function renderTeamReadiness(host,draft){
 const settings=draft.settings,league=settings.serverLeagueId||settings.trialSchedule||(settings.sharedPlanRevision&&settings.workspaceId),board=settings.inviteBoardId;
 const section=document.createElement('section');
 section.className='card team-readiness';
 section.id='team-readiness';
 section.innerHTML='<h3>Team readiness</h3><p role="status" data-readiness-status></p><div class="workshop-toolbar"><button type="button" data-readiness-refresh>Refresh readiness</button><a href="/admin?tab=members">Assign team access</a><a href="#league-registration-inbox">Workshop registration inbox</a></div><div class="team-readiness-list"></div>';
 host.append(section);
 const list=section.querySelector('.team-readiness-list'),status=section.querySelector('[data-readiness-status]'),refresh=section.querySelector('[data-readiness-refresh]');
 function render(teams){
  const matches=settings.teams.map(local=>({local,row:matchTeamReadiness(teams,local)}));
  const used=new Set(matches.map(entry=>entry.row));
  for(const row of teams)if(row.remoteId&&(row.pending||row.registration==='approved')&&!used.has(row))matches.push({local:null,row});
  list.replaceChildren();
  for(const {local,row} of matches){
   const card=document.createElement('article'),clubId=local?local.eaClubId:row?.eaClubId;
   card.className='team-readiness-row';
   const manageLeague=row?.leagueId||(board?'board:'+board:league);
   const registrations=row?.preview?'#league-registration-inbox':manageLeague?'/my-teams?league='+encodeURIComponent(manageLeague)+(row?.remoteId?'&team='+encodeURIComponent(row.remoteId):'')+'#team-applications':'/my-teams#team-applications';
   const linked=local?local.eaClubLink?.id===clubId:row?.verified;
   const hasApplication=Boolean(row?.remoteId);
   card.innerHTML=`<h4>${esc(local?.name||row.name)}</h4><dl><div><dt>Managers</dt><dd>${esc(row?row.managers.join(', ')||'None assigned':'—')}</dd></div><div><dt>EA club</dt><dd>${clubId?esc(clubId+(linked?' · Verified':'')):'Missing ID'}</dd></div><div><dt>Roster</dt><dd>${row?.roster??'—'}</dd></div><div><dt>Pending</dt><dd>${row?row.pending||0:'—'}</dd></div><div><dt>Player invite</dt><dd>${inviteLabel[row?.invite]||'—'}</dd></div></dl><div class="team-readiness-actions">${local?'<button type="button" data-readiness-ea>EA club setup</button>':''}${hasApplication?'<a href="'+registrations+'">Applications</a>':''}${row?.id&&row.registration!=='pending'?'<a href="/team-hub?team='+encodeURIComponent(row.id)+'">Team Hub</a>':''}</div>`;
   const link=card.querySelector('[data-readiness-ea]');
   if(link)link.onclick=()=>{const detail=[...host.querySelectorAll('[data-ea-setup-team]')].find(target=>target.dataset.eaSetupTeam===local.id);if(detail){detail.open=true;detail.querySelector('summary').focus();detail.scrollIntoView({block:'start'});}};
   list.append(card);
  }
  if(!matches.length){const empty=document.createElement('p');empty.textContent='No teams or applications yet.';list.append(empty);}
 }
 async function load(){
  if(!league&&!board){render([]);status.textContent='This browser draft has no shared league or registration board.';return;}
  refresh.disabled=true;status.textContent='Checking shared team records…';
  try{
   const query=new URLSearchParams({league:league||'',board:board||''});
   const response=await fetch('/api/league-suite/team-readiness?'+query,{signal:AbortSignal.timeout(15000),cache:'no-store'}),data=await response.json();
   if(!response.ok)throw Error();
   render(data.teams);status.textContent='Updated just now. A dash means no shared team match.';
  }catch{status.textContent='Shared team readiness is unavailable. Refresh to try again.';}finally{refresh.disabled=false;}
 }
 refresh.onclick=load;render([]);load();
 if(location.hash==='#team-readiness')requestAnimationFrame(()=>section.scrollIntoView({block:'start'}));
}
