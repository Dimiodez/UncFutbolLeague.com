// Public award presentation only. Never reads workshop drafts or browser storage.
(() => {
 const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#039;');
 const divisions=['6v6','10v10'];
 const sources=Object.freeze({'1':Object.freeze({'6v6':'https://ufl.virtualarena.app/competitions/1/seasons/1/squads'}),'2':Object.freeze({
  '6v6':'https://ufl.virtualarena.app/competitions/1/seasons/2/squads',
  '10v10':'https://ufl.virtualarena.app/competitions/3/seasons/5/squads'
 })});
 function gameweeks(season){
  const days=new Map(), numbered=season?.scheduleFormat==='matchdays-v1';
  for(const week of season?.weeks||[]){
   const stamp=Number(week.scheduledAt||week.matches?.find(m=>m[5])?.[5]);
   const date=stamp?new Intl.DateTimeFormat('en-CA',{timeZone:season.timeZone||'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(stamp*1000):`week-${week.week}`;
   const key=numbered?week.week:date;
   if(!days.has(key))days.set(key,{date,stamp,number:week.week,label:week.date||'',matches:new Map(),rounds:new Set()});
   const day=days.get(key);
   for(const match of week.matches||[])day.matches.set(String(match[0]),match);
   for(const round of week.rounds||[])day.rounds.add(round.round);
  }
  return [...days.values()].sort((a,b)=>numbered?a.number-b.number:(a.stamp||Infinity)-(b.stamp||Infinity)).map((day,index)=>({...day,number:numbered?day.number:index+1,fixtureCount:day.matches.size,roundCount:day.rounds.size||new Set([...day.matches.values()].map(m=>m[6]).filter(Boolean)).size}));
 }
 const publications=window.UFL_ARCHIVED_AWARDS||[];
 let announced=[],loaded=false,loading=false;
 const safeImage=value=>{try{const url=new URL(value,location.origin);return url.protocol==='https:'||url.origin===location.origin?escape(url.href):'';}catch{return '';}};
 const positions=['ST','CAM','ST','LM','CDM','CDM','RM','CB','CB','CB'];
 function publishedLineup(record){
  if(!record?.players?.length||!record.players.every(p=>[p.x,p.y,p.width].every(Number.isFinite)))return '';
  const average=p=>Number.isFinite(p.rating)?p.rating.toFixed(2):'—';
  return `<div class="award-lineup"><div class="award-lineup-heading"><strong>${escape(record.formation)}</strong><span>Official UFL selection</span></div><div class="award-pitch award-pitch-live" role="group" aria-label="Published ${escape(record.formation)} formation"><div class="award-pitch-lines" aria-hidden="true"><i></i><b></b></div>${record.players.map(p=>`<div class="award-player" style="--x:${p.x}%;--y:${p.y}%;--slot-width:${p.width}%"><div class="award-player-avatar"><span aria-hidden="true">${escape(p.ai?'AI':p.name.slice(0,1))}</span>${p.image&&safeImage(p.image)?`<img src="${safeImage(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</div><span class="award-player-name" title="${escape(p.name)}">${escape(p.name)}</span><small>${escape(p.position)} · ${p.ai?'AI keeper':average(p)}</small></div>`).join('')}</div>
   <table class="award-ratings-table"><caption>${record.kind==='tots'?'Season':'Gameweek'} player ratings</caption><thead><tr><th scope="col">Player</th><th scope="col">Apps</th><th scope="col">Avg rating</th></tr></thead><tbody>${record.players.filter(p=>!p.ai).map(p=>`<tr><th scope="row">${escape(p.name)} <small>${escape(p.teamName)}</small></th><td>${p.appearances}</td><td><strong>${average(p)}</strong></td></tr>`).join('')}</tbody></table></div>`;
 }
 function lineup(record){
  if(record?.formation!=='352'||!Array.isArray(record.players)||record.players.length!==10)return '';
  return `<div class="award-lineup"><div class="award-lineup-heading"><strong>3–5–2</strong><span>Season 1 archive · 6v6</span></div><div class="award-pitch" role="group" aria-label="Gameweek ${record.gameweek} official 3-5-2 lineup"><div class="award-pitch-lines" aria-hidden="true"><i></i><b></b></div>${record.players.map(p=>`<div class="award-player award-slot-${p.slot}"><div class="award-player-avatar"><span aria-hidden="true">${escape(p.name.slice(0,1))}</span>${safeImage(p.image)?`<img src="${safeImage(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:''}</div><span class="award-player-name" title="${escape(p.name)}">${escape(p.name)}</span><small>${positions[p.slot-1]}</small></div>`).join('')}</div><p class="award-lineup-note">Official archived selection · 10 outfield players · No goalkeeper selected</p></div>`;
 }
 function page(params){
  const season=selectedLeagueSeason(params),kind=params.get('award')==='tots'?'tots':'totw';
  const availableDivisions=divisions.filter(d=>season.divisions[d]);
  const hashDivision=location.hash?.match(/^#award-(6v6|10v10)$/)?.[1];
  const selectedDivision=params.get('division')||hashDivision;
  const divisionFilter=availableDivisions.includes(selectedDivision)?selectedDivision:'';
  const activeDivisions=divisionFilter?[divisionFilter]:availableDivisions;
  const calendars=Object.fromEntries(activeDivisions.map(d=>[d,gameweeks(leagueSeasonFor(d,season.id))]));
  const records=[...announced,...publications].filter(p=>p.published===true&&String(p.season)===season.id&&activeDivisions.includes(p.division));
  const archivedWeeks=records.filter(p=>p.kind==='totw').map(p=>Number(p.gameweek)||0);
  const scheduledWeeks=Object.values(calendars).flatMap(days=>days.map(day=>day.number));
  const count=season.id==='1'&&archivedWeeks.length?Math.max(...archivedWeeks):Math.max(0,...archivedWeeks,...scheduledWeeks);
  const requested=Number(params.get('week'));
  const recent=season.id==='1'?1:Math.max(1,...Object.values(calendars).flatMap(days=>days.filter(day=>[...day.matches.values()].some(match=>Number.isInteger(match[3])&&Number.isInteger(match[4]))).map(day=>day.number)));
  const week=Number.isInteger(requested)&&requested>=1&&requested<=count?requested:params.has('week')?1:recent;
  const href=(overrides={})=>'/totw?'+escape(new URLSearchParams({season:season.id,division:divisionFilter||'all',award:kind,...(kind==='totw'?{week:String(week)}:{}),...overrides}).toString());
  const cards=activeDivisions.map(division=>{
   const calendar=calendars[division],day=calendar.find(d=>d.number===week),available=!!season.divisions[division];
   const record=records.find(p=>p.division===division&&p.kind===kind&&(kind==='tots'||Number(p.gameweek)===week));
   const image=record?.imageUrl?safeImage(record.imageUrl):'',pitch=publishedLineup(record)||lineup(record);
   const date=day?.stamp?new Intl.DateTimeFormat('en-US',{timeZone:leagueSeasonFor(division,season.id)?.timeZone||'America/New_York',weekday:'short',month:'short',day:'numeric',year:'numeric'}).format(day.stamp*1000):day?.label;
   return `<article class="award-division" id="award-${division}"><header><span class="section-kicker">${division} · ${escape(season.label)}</span><h3>${kind==='totw'?`Gameweek ${week}`:'Team of the Season'}</h3><p>${record?.rounds?`Rounds ${record.rounds.join('–')} · Official archived selection`:kind==='tots'?'Full-season selection':date?`${escape(date)}${day.roundCount?` · ${day.roundCount} rounds`:''}${day.fixtureCount?` · ${day.fixtureCount} fixtures`:''}`:'Match day to be confirmed'}</p></header>${pitch|| (image?`<figure><img src="${image}" alt="${escape(record.title||`${division} ${kind.toUpperCase()} ${kind==='totw'?`Gameweek ${week}`:season.label}`)}" loading="lazy"><figcaption>${escape(record.title||'Official league selection')}</figcaption></figure>`:`<div class="award-empty"><img src="/assets/ufl-mark.webp" alt="" width="72" height="84"><strong>${!available?'Not contested':kind==='totw'&&!day&&count?'No match day scheduled':'Not announced yet'}</strong><p>${!available?`${division} was not played in ${escape(season.label)}.`:kind==='totw'&&!day&&count?'This division does not have a scheduled match day for this gameweek.':`The official ${division} ${kind==='totw'?'Team of the Week':'Team of the Season'} will appear here once announced.`}</p></div>`)}${kind==='totw'&&sources[season.id]?.[division]?`<footer class="award-source"><a class="button button-secondary" href="${record?.source||sources[season.id][division]}" target="_blank" rel="noopener noreferrer">Open VA TOTW archive ↗</a><small>Official ${division} selections on Virtual Arena</small></footer>`:''}</article>`;
  }).join('');
  const tab=(text,url,active)=>`<a class="tab ${active?'active':''}" href="${url}" data-link ${active?'aria-current="page"':''}>${text}</a>`;
  const divisionsNav=availableDivisions.length>1?`<nav class="tabs award-league-tabs" aria-label="Award league">${tab('Both leagues',href({division:'all'}),!divisionFilter)}${availableDivisions.map(d=>tab(d,href({division:d}),divisionFilter===d)).join('')}</nav>`:'';
  const weeklyControls=kind==='totw'&&count?`<label class="award-week-picker">Gameweek<select data-award-week>${Array.from({length:count},(_,i)=>`<option value="${i+1}" ${i+1===week?'selected':''}>Gameweek ${i+1}</option>`).join('')}</select></label>
   <nav class="award-week-tabs" aria-label="Award gameweek">${Array.from({length:count},(_,i)=>tab('Gameweek '+(i+1),href({week:String(i+1)}),i+1===week)).join('')}</nav>`:'';
  return pageHero('UFL · League awards','League awards','Team of the Week and Team of the Season selections for 6v6 and 10v10.')+
   `<section class="section award-page" data-award-division="${divisionFilter}">
    <label class="award-season-picker">Season<select data-award-season><option value="3">Season 3 · FC27</option>${leagueSeasonOptions.map(option=>`<option value="${escape(option.id)}" ${option.id===season.id?'selected':''}>${escape(option.label)} · ${escape(option.game)}</option>`).join('')}</select></label>
    ${divisionsNav}<nav class="tabs award-type-tabs" aria-label="Award type">${tab('Team of the Week',href({award:'totw',week:String(week)}),kind==='totw')}${tab('Team of the Season',href({award:'tots',week:''}),kind==='tots')}</nav>
    ${weeklyControls}<div class="award-division-grid ${activeDivisions.length===1?'award-division-grid-single':''}">${cards}</div>
    <details class="award-competition-links"><summary>Competition pages</summary>${leagueViewNavigation('/totw',leagueViewContext(params))}</details></section>`;
 }
 window.UFLAwards={gameweeks,page,sources,publishedLineup};
 window.hydrateLeagueAwards=()=>{
 document.querySelectorAll('.award-player-avatar img').forEach(img=>{
  const fallback=()=>img.remove();
  img.addEventListener('error',fallback,{once:true});
  if(img.complete&&!img.naturalWidth)fallback();
 });
 document.querySelector('[data-award-season]')?.addEventListener('change',event=>{
  const params=new URLSearchParams(location.search);params.set('season',event.target.value);params.delete('week');
  params.set('division',document.querySelector('.award-page').dataset.awardDivision||'all');
  if(location.pathname==='/tots')params.set('award','tots');
  history.pushState({},'',`/totw?${params}`);render();
 });
 document.querySelector('[data-award-week]')?.addEventListener('change',event=>{
  const params=new URLSearchParams(location.search);
  params.set('division',document.querySelector('.award-page').dataset.awardDivision||'all');
  params.set('week',event.target.value);params.set('award','totw');
  history.pushState({},'',`/totw?${params}`);render();
 });
 if(new URLSearchParams(location.search).get('season')==='1'||loaded||loading)return;
 loading=true;
 fetch('/api/league/awards',{cache:'no-store',signal:AbortSignal.timeout(10000)})
  .then(response=>{if(!response.ok)throw Error('Published awards are unavailable');return response.json();})
  .then(data=>{
   loaded=true;
   announced=Array.isArray(data.publications)?data.publications:[];
   if(announced.length&&['/totw','/tots'].includes(location.pathname))render();
  }).catch(()=>{
   const root=document.querySelector('.award-page');
   if(root&&!root.querySelector('[data-award-feed-error]')){
    const note=document.createElement('p');note.dataset.awardFeedError='';note.setAttribute('role','status');note.textContent='Published selections are temporarily unavailable.';root.append(note);
   }
  }).finally(()=>{loading=false;});
 };
})();
