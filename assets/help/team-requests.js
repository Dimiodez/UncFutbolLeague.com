async function api(params,body){
 const response=await fetch('/api/team-requests'+params,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Could not load team requests.');return data;
}
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}

export function installRequests(panel,accountId,teamId=''){
 const manager=!!teamId,query=new URLSearchParams(location.search);
 panel.className='card team-requests';
 panel.innerHTML='<summary></summary><p data-info></p><div data-controls></div><p role="status" aria-live="polite"></p><ul data-list></ul>';
 panel.querySelector('summary').textContent=manager?'Player join requests':'Find a team to join';
 panel.querySelector('[data-info]').textContent=manager?'Approve a player to add them to this roster and give them Team Hub access.':'Request a roster place with your Discord account. A team manager reviews your request.';
 const controls=panel.querySelector('[data-controls]'),status=panel.querySelector('[role=status]'),list=panel.querySelector('ul');
 const filter=node('input','');filter.type='search';filter.value=query.get('find')||'';
 if(!manager){const label=node('label','Search by team, division or season');label.append(filter);controls.append(label);}
 let rows=[],busy=false;
 async function load(){
  const data=await api(manager?'?team='+encodeURIComponent(teamId):'');rows=manager?data.requests:data.teams;draw();
 }
 function button(label,action,row){
  const btn=node('button',label);btn.type='button';btn.className='button button-secondary';
  btn.onclick=async()=>{
   if(busy)return;busy=true;btn.disabled=true;
   try{await api('',{accountId,action,teamId:teamId||row.id,id:manager?row.id:row.request?.id});await load();
    status.textContent={approve:'Player added to the team roster.',decline:'Request declined.',request:'Request sent to the team managers.',withdraw:'Request withdrawn.'}[action];
   }catch(err){status.textContent=err.message;}finally{btn.disabled=false;busy=false;}
  };return btn;
 }
 function draw(){
  list.replaceChildren();
  const visible=manager?rows:rows.filter(t=>[t.name,t.division,t.season,t.league].join(' ').toLowerCase().includes(filter.value.trim().toLowerCase()));
  for(const row of visible){
   const li=document.createElement('li');li.append(node('strong',row.name));
   if(manager){li.append(node('p','@'+row.username),button('Approve','approve',row),button('Decline','decline',row));}
   else{
    li.append(node('p',[row.division,row.season,row.league].filter(Boolean).join(' · ')));
    if(row.role){const a=node('a','Open Team Hub →');a.href='/team-hub?team='+encodeURIComponent(row.id);li.append(a);}
    else if(row.request?.status==='pending'){li.append(node('p','Awaiting manager review'),button('Withdraw request','withdraw',row));}
    else{if(row.request?.status==='declined')li.append(node('p','Previous request declined'));
     if(row.closed)li.append(node('p',row.closed));else li.append(button('Request to join','request',row));}
   }
   list.append(li);
  }
  if(!visible.length)list.append(node('li',manager?'No pending player requests.':filter.value?'No matching teams. Try another name or division.':'No teams are currently taking requests.'));
 }
 filter.oninput=draw;
 async function refresh(){status.textContent='Loading…';try{await load();status.textContent='';}catch(err){status.textContent=err.message;}}
 panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
 if(location.hash==='#'+panel.id||(!manager&&query.has('find'))){panel.open=true;requestAnimationFrame(()=>panel.scrollIntoView());}
}
