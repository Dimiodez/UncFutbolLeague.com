// Read-only projection of existing collector and registration APIs.
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function taskSummary(leagues,now=Date.now()){
 const fixtures=leagues.flatMap(l=>(l.fixtures||[]).map(f=>({...f,leagueId:l.id,leagueName:l.name})));
 return {missing:fixtures.filter(f=>f.stage==='awaiting'&&f.attention&&(!f.issue||f.issue==='missing-result')),blocked:fixtures.filter(f=>f.stage==='awaiting'&&f.attention&&f.issue&&f.issue!=='missing-result'),review:fixtures.filter(f=>['review','difference','mapping','collected','accepted'].includes(f.stage)),upcoming:fixtures.filter(f=>f.stage==='scheduled'&&f.startsAt>=now).sort((a,b)=>a.startsAt-b.startsAt),failed:leagues.filter(l=>['failed','late'].includes(l.collector?.status))};
}
let host,upcoming,loading=false;
export function installTaskOverview(before,after){
 if(!before||host)return;
 host=document.createElement('section');host.className='suite-task-overview';host.setAttribute('aria-label','League tasks');host.innerHTML='<div data-task-content></div><details class="task-refresh"><summary>Shared status</summary><p data-task-status role="status">Loading shared league status…</p><button type="button" class="button button-secondary" data-task-refresh>Refresh status</button></details>';
 upcoming=document.createElement('section');upcoming.className='suite-upcoming';upcoming.hidden=true;
 before.before(host);host.querySelector('button').onclick=load;load();
 after?.after(upcoming);
}
async function load(){
 if(loading)return;loading=true;const note=host.querySelector('[data-task-status]'),button=host.querySelector('button');button.disabled=true;
 try{
  const responses=await Promise.allSettled(['/api/league-suite/matchday-control','/api/my-teams'].map(async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();return r.json();}));
  if(responses[0].status!=='fulfilled')throw Error('Shared collector status is unavailable. Open Matchday control or refresh to retry.');
  const data=responses[0].value,summary=taskSummary(data.leagues||[]),applications=responses[1].status==='fulfilled'?(responses[1].value.applications||[]).filter(a=>a.status==='pending'):null;
  const pendingPublication=summary.review.filter(f=>f.stage==='accepted').length;
  const review=summary.review.length-pendingPublication;
  const total=summary.missing.length+summary.blocked.length+summary.review.length;
  const status=[summary.missing.length?summary.missing.length+' missing EA':'',summary.blocked.length?summary.blocked.length+' collection blocked':'',review?review+' to review':'',pendingPublication?pendingPublication+' saved · publication pending':''].filter(Boolean).join(' · ');
  const next=summary.upcoming[0], nextLeague=total?data.leagues.find(l=>l.fixtures?.some(f=>f.attention)):null;
  const nextQuery=new URLSearchParams({status:'attention',date:''});
  if(nextLeague)nextQuery.set('league',nextLeague.id);
  host.querySelector('[data-task-content]').innerHTML=`<a class="suite-attention" href="/league-suite/matchday${total?'?'+e(nextQuery):''}"><span><strong>${total?total+' fixture'+(total===1?'':'s')+' need'+(total===1?'s':'')+' attention':'No fixtures need attention'}</strong>${status?'<small>'+e(status)+'</small>':''}</span><span aria-hidden="true">→</span></a>
   <a class="suite-applications" href="/my-teams">${applications?.length?applications.length+' pending team application'+(applications.length===1?'':'s'):'Team applications'} →</a>
   ${summary.failed.map(l=>'<a class="task-failure" href="/league-suite/matchday?league='+encodeURIComponent(l.id)+'#collector"><strong>'+e(l.name)+' · '+(l.collector.status==='failed'?'Collection failed':'Collector heartbeat overdue')+'</strong> →</a>').join('')}`;
  upcoming.hidden=!next;
  if(next)upcoming.innerHTML='<div class="suite-upcoming-heading"><h2>Upcoming games</h2><a href="/league-suite/matchday">Open Matchday →</a></div><ul class="task-upcoming">'+summary.upcoming.slice(0,3).map(f=>'<li><div><strong>'+e(f.home.name)+' vs '+e(f.away.name)+'</strong><small>'+e(f.leagueName)+' · '+e(globalThis.UFLTime?.format(f.startsAt)||new Date(f.startsAt).toLocaleString())+'</small></div><a href="/league-suite/matchday?league='+encodeURIComponent(f.leagueId)+'&date='+e(f.date)+'">Open →</a></li>').join('')+'</ul>';
  note.textContent='Status refreshed '+new Date().toLocaleTimeString()+(applications===null?' · Team applications could not be checked.':'');
 }catch(error){note.textContent=error.message;note.closest('details').open=true;}finally{loading=false;button.disabled=false;}
}
