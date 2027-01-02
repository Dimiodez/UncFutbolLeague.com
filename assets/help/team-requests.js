async function api(params,body){
 const response=await fetch('/api/team-requests'+params,{cache:'no-store',...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Could not load team requests.');return data;
}
function node(tag,text){const el=document.createElement(tag);el.textContent=text;return el;}

export function installRequests(panel,accountId,teamId='',{reviewAll=false}={}){
 const reviewer=!!teamId||reviewAll,query=new URLSearchParams(location.search);
 let target=reviewer?'':query.get('join')||'';
 let division=reviewer?'':query.get('division')||'';
 panel.className='card team-requests';
 panel.innerHTML='<summary></summary><p data-info></p><div data-controls></div><p role="status" aria-live="polite"></p><ul data-list></ul>';
 panel.querySelector('summary').textContent=reviewer?'Player join requests':target?'Request a roster spot':'Find a team to join';
 panel.querySelector('[data-info]').textContent=reviewer?'Approval adds the player to that season’s roster and gives them Team Hub access.':'Request a roster spot with your Discord account. The team manager or league staff will review it.';
 const controls=panel.querySelector('[data-controls]'),status=panel.querySelector('[role=status]'),list=panel.querySelector('ul');
 const filter=node('input','');filter.type='search';filter.value=query.get('find')||'';
 const label=node('label',reviewAll?'Filter by club, division or player':'Search by team, division or season');label.append(filter);
 if(reviewAll||!reviewer)controls.append(label);
 if(target||division){
  label.hidden=!!target;
  const browse=node('button','Browse all teams');browse.type='button';browse.className='button button-secondary';
  browse.onclick=()=>{target='';division='';label.hidden=false;browse.remove();draw();filter.focus();};
  controls.append(browse);
 }
 let rows=[],busy=false;
 async function load(){
  const data=await api(reviewAll?'?review=1':teamId?'?team='+encodeURIComponent(teamId):'');rows=reviewer?data.requests:data.teams;draw();
 }
 function button(label,action,row){
  const btn=node('button',label);btn.type='button';btn.className='button button-secondary';
  btn.onclick=async()=>{
   if(busy)return;busy=true;btn.disabled=true;
   try{await api('',{accountId,action,teamId:row.teamId||teamId||row.id,id:reviewer?row.id:row.request?.id});await load();
    status.textContent={approve:'Player added to the team roster.',decline:'Request declined.',request:'Request submitted for review.',withdraw:'Request withdrawn.'}[action];
   }catch(err){status.textContent=err.message;}finally{btn.disabled=false;busy=false;}
  };return btn;
 }
 function draw(){
  list.replaceChildren();
  const term=filter.value.trim().toLowerCase();
  const visible=target?rows.filter(t=>t.id===target):rows.filter(t=>(!division||t.division===division)&&[t.name,t.teamName,t.username,t.division,t.season,t.league].join(' ').toLowerCase().includes(term));
  for(const row of visible){
   const li=document.createElement('li');li.append(node('strong',row.name));
   if(reviewer){
    li.append(node('p','@'+row.username));
    if(reviewAll)li.append(node('p',[row.teamName,row.division].filter(Boolean).join(' · ')));
    li.append(button('Approve','approve',row),button('Decline','decline',row));
   }
   else{
    li.append(node('p',[row.division,row.season,row.league].filter(Boolean).join(' · ')));
    if(row.role){const a=node('a','Open Team Hub →');a.href='/team-hub?team='+encodeURIComponent(row.id);li.append(a);}
    else if(row.request?.status==='pending'){li.append(node('p','Awaiting review'),button('Withdraw request','withdraw',row));}
    else{if(row.request?.status==='declined')li.append(node('p','Previous request declined'));
     if(row.closed)li.append(node('p',row.closed));else li.append(button('Request to join','request',row));}
   }
   list.append(li);
  }
  if(!visible.length)list.append(node('li',target?'This team is currently unavailable for requests.':term?'No matches. Try a different search.':reviewer?'No pending player requests.':'No teams are currently taking requests.'));
 }
 filter.oninput=draw;
 async function refresh(){status.textContent='Loading…';try{await load();status.textContent='';}catch(err){status.textContent=err.message;}}
 panel.addEventListener('toggle',()=>{if(panel.open)refresh();});
 if(location.hash==='#'+panel.id||target||(!reviewer&&query.has('find'))){panel.open=true;requestAnimationFrame(()=>panel.scrollIntoView());}
}
