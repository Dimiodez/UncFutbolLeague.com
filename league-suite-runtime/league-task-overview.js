// Read-only projection of existing collector and registration APIs.
const e=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function taskSummary(leagues,now=Date.now()){
 const fixtures=leagues.flatMap(l=>(l.fixtures||[]).map(f=>({...f,leagueId:l.id,leagueName:l.name})));
 return {missing:fixtures.filter(f=>f.stage==='awaiting'&&f.attention),review:fixtures.filter(f=>['review','difference','mapping','collected','accepted'].includes(f.stage)),upcoming:fixtures.filter(f=>f.stage==='scheduled'&&f.startsAt>=now).sort((a,b)=>a.startsAt-b.startsAt),failed:leagues.filter(l=>['failed','late'].includes(l.collector?.status))};
}
let host,loading=false;
export function installTaskOverview(before){
 if(!before||host)return;
 host=document.createElement('section');host.className='suite-task-overview';host.setAttribute('aria-label','League tasks');host.innerHTML='<header><div><span class="section-kicker">League operations</span><h2>Needs attention</h2></div><button type="button" class="button button-secondary" data-task-refresh>Refresh status</button></header><div data-task-status role="status">Loading shared league status…</div><div data-task-content></div>';
 before.before(host);host.querySelector('button').onclick=load;load();
}
async function load(){
 if(loading)return;loading=true;const note=host.querySelector('[data-task-status]'),button=host.querySelector('button');button.disabled=true;
 try{
  const responses=await Promise.allSettled(['/api/league-suite/matchday-control','/api/my-teams'].map(async url=>{const r=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(25000)});if(!r.ok)throw Error();return r.json();}));
  if(responses[0].status!=='fulfilled')throw Error('Shared collector status is unavailable. Open Matchday control or refresh to retry.');
  const data=responses[0].value,summary=taskSummary(data.leagues||[]),applications=responses[1].status==='fulfilled'?responses[1].value.applications.filter(a=>a.status==='pending'):null;
  const tile=(label,count,href)=>'<a href="'+href+'"><strong>'+e(count)+'</strong><span>'+label+'</span></a>';
  host.querySelector('[data-task-content]').innerHTML='<div class="task-counts">'+tile('Missing results',summary.missing.length,'/league-suite/matchday?status=awaiting')+tile('Result review',summary.review.length,'/league-suite/matchday?status=attention')+tile('Team applications',applications?.length??'Unavailable','/my-teams')+'</div>'+summary.failed.map(l=>'<p class="task-failure"><strong>'+e(l.name)+': '+(l.collector.status==='failed'?'Collection failed':'Collector heartbeat overdue')+'</strong> <a href="/league-suite/matchday?league='+encodeURIComponent(l.id)+'">Check collection →</a></p>').join('')+'<h3>Upcoming games</h3>'+(summary.upcoming.length?'<ul class="task-upcoming">'+summary.upcoming.slice(0,3).map(f=>'<li><div><strong>'+e(f.home.name)+' vs '+e(f.away.name)+'</strong><small>'+e(f.leagueName)+' · '+e(globalThis.UFLTime?.format(f.startsAt)||new Date(f.startsAt).toLocaleString())+'</small></div><a href="/league-suite/matchday?league='+encodeURIComponent(f.leagueId)+'&date='+e(f.date)+'">Open →</a></li>').join('')+'</ul>':'<p>No upcoming games in the shared collector.</p>')+'<p class="team-note">Shared collection status. Browser drafts and public results remain separate.</p>';
  note.textContent='Status refreshed '+new Date().toLocaleTimeString()+(applications===null?' · Team applications could not be checked.':'');
 }catch(error){note.textContent=error.message;}finally{loading=false;button.disabled=false;}
}
