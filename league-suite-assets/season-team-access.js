async function memberships(query,body){
 const response=await fetch('/api/team-memberships'+query,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Could not load team access.');
 return data;
}

export function renderSeasonTeamAccess(host,draft,edit){
 const section=document.createElement('section');
 section.className='rule-card';
 section.innerHTML='<h3>Season teams and rosters</h3><p></p><button type="button" data-load>Load season teams</button><div data-content></div><p role="status"></p>';
 section.querySelector('p').textContent=edit?'Save imported teams for all admins, then assign their managers here. Each manager can invite players from the private team hub.':'Players appear here after joining this season’s team.';
 host.append(section);
 const content=section.querySelector('[data-content]'),status=section.querySelector('[role=status]'),load=section.querySelector('[data-load]');
 async function refresh(selected){
  const data=await memberships('?league='+encodeURIComponent(draft.settings.workspaceId));
  content.replaceChildren();
  if(!data.teams.length){status.textContent='Save a league with imported teams to start assigning managers.';return;}
  content.innerHTML='<label>Team<select data-team></select></label><p data-managers></p><p data-players></p><a data-hub>Open private team hub →</a>';
  const team=content.querySelector('[data-team]'),hub=content.querySelector('[data-hub]');
  for(const t of data.teams)team.add(new Option(t.name,t.id));
  if(data.teams.some(t=>t.id===selected))team.value=selected;
  let account,assign;
  if(edit){
   const form=document.createElement('form');
   form.innerHTML='<label>Registered manager<select required><option value="">Choose a member</option></select></label><button type="submit">Assign manager</button>';
   content.append(form);account=form.querySelector('select');assign=form.querySelector('button');
   for(const u of data.users)account.add(new Option((u.name||u.username)+' (@'+u.username+')',u.id));
   form.onsubmit=async event=>{
    event.preventDefault();const userId=account.value,teamId=team.value;
    assign.disabled=true;team.disabled=true;account.disabled=true;load.disabled=true;
    try{
     const current=await memberships('?user='+encodeURIComponent(userId));
     const assignments=current.assignments.filter(a=>a.teamId!==teamId).map(({teamId,role})=>({teamId,role}));
     assignments.push({teamId,role:'manager'});
     await memberships('',{accountId:data.accountId,userId,revision:current.revision,assignments});
     await refresh(teamId);status.textContent='Manager assigned. They can open this team hub and create a player signup link.';
    }catch(error){status.textContent=error.message;}
    finally{assign.disabled=false;team.disabled=false;account.disabled=false;load.disabled=false;}
   };
  }
  const rosterLink=document.createElement('a');rosterLink.href='/admin?tab=members';rosterLink.textContent='Edit roster assignments';const rosterActions=document.createElement('p');rosterActions.append(rosterLink);content.append(rosterActions);
  const show=()=>{
   const members=data.members.filter(m=>m.team_id===team.value);
   const names=role=>members.filter(m=>m.role===role).map(m=>m.name).join(', ');
   content.querySelector('[data-managers]').textContent='Managers · '+(names('manager')||'Unassigned');
   content.querySelector('[data-players]').textContent='Players · '+(names('player')||'No players have joined');
   hub.href='/team-hub?team='+encodeURIComponent(team.value);status.textContent='';
  };
  team.onchange=show;show();
 }
 load.onclick=async()=>{load.disabled=true;try{await refresh(content.querySelector('[data-team]')?.value);}catch(error){status.textContent=error.message;}finally{load.disabled=false;}};
}
