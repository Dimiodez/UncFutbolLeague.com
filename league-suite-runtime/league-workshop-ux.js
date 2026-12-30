import {installTransferWindow,creationTransferWindow,transferOptionsText} from './league-window-controls.js';
import {installTaskOverview} from './league-task-overview.js?v=20261203-followup';
import {registrationSummary,nextMatchText} from './league-workspace-status.js';
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let wizard,creating=false,query='',seasonFilter='';
const steps=[
 ['League details','Choose an existing season or enter a new season name. Give this competition a name admins will recognize.'],
 ['Playing rules','Choose the team format, roster limit and scoring rules for this league.'],
 ['Matchnights','Choose the playing nights and kickoff times. You can reschedule individual fixtures later.'],
 ['Review & create','Check the details below. You can edit any section before creating the league.']
];

export function cleanWizardClone(form){
 delete form.dataset.unsaved;
 form.removeAttribute('novalidate');
 form.querySelectorAll('[data-wizard-part]').forEach(part=>{part.hidden=false;delete part.dataset.wizardPart;});
 form.elements.divisionMode?.closest('fieldset').remove();
 form.elements.firstTransferWindow?.closest('fieldset').remove();
 form.querySelector('.creation-review')?.remove();form.querySelector('[data-series-picker]')?.remove();
 const submit=form.querySelector('[type="submit"]');
 const navigation=form.querySelector('.creation-navigation');
 if(navigation){navigation.before(submit);navigation.remove();}
 submit.hidden=false;
}

function reviewLeague(form){
 const fields=form.elements;
 const selected=name=>fields[name].selectedOptions[0].textContent;
 const days=[selected('weekday')];
 if(fields.matchnightCount.value==='2')days.push(selected('secondWeekday'));
 const [hour,minute]=fields.time.value.split(':').map(Number);
 const first=hour*60+minute,second=first+Number(fields.spacingMinutes.value);
 const kickoff=minutes=>{
  const h=Math.floor(minutes/60)%24;
  return (h%12||12)+':'+String(minutes%60).padStart(2,'0')+(h>=12?' PM':' AM')+(minutes>=1440?' (+1 day)':'');
 };
 const section=(index,rows)=>`<section><div class="review-section-title"><h3>${steps[index][0]}</h3><button type="button" data-edit-step="${index}" aria-label="Edit ${steps[index][0].toLowerCase()}">Edit</button></div><dl>${rows.map(([label,value])=>`<div><dt>${label}</dt><dd>${escape(value)}</dd></div>`).join('')}</dl></section>`;
 const rules=[['Format',selected('format')+' · '+fields.size.value+' per side'],['Roster',(fields.rosterMin?fields.rosterMin.value+'–':'')+fields.maxTeamSize.value+' players · keepers '+(fields.keepersEnabled.checked?'enabled':'disabled')]];
 if(fields.divisionMode&&fields.format.value==='6v6'){rules.push(['Divisions',selected('divisionMode')]);if(fields.divisionMode.value==='promotion-relegation')rules.push(['Clubs moving each way',fields.promotionPlaces.value]);}
 if(fields.pointsSystem)rules.push(['Points system',selected('pointsSystem')],['Forfeit score',fields.forfeitScore.value+'–0'],['Player stats lock',fields.statsLockHours.value===''?'Off':fields.statsLockHours.value==='0'?'Immediately':fields.statsLockHours.value+' hours after posting']);
 if(fields.signing)rules.push(['Midseason signings',selected('signing')],['Manager releases',selected('managerRelease')],['Player self-releases',selected('selfRelease')]);
 const calendar=[['Playing nights',days.join(' & ')+' · '+selected('repeatWeeks')],['Kickoffs',kickoff(first)+' and '+kickoff(second)+' · '+selected('timeZone')],['Start on or after',fields.startDate.value]];
 const transfer=creationTransferWindow(form)[0];
 if(transfer){
  calendar.push(['Transfer window',transfer.name+' · '+transfer.from+' to '+transfer.to]);
  const overrides=transferOptionsText(transfer);
  if(overrides)calendar.push(['Window overrides',overrides]);
 }
 if(fields.endDate)calendar.push(['Season end',fields.endDate.value||'Open-ended']);
 calendar.push(['Odd-team byes',fields.divisionMode?.value&&fields.divisionMode.value!=='single'?'By division':selected('byePolicy')]);
 return section(0,[['League',fields.league.value],['Season',fields.season.value]])+section(1,rules)+section(2,calendar);
}

export function installWizard(form,{onClose,saveHint}={}){
 const divisions=document.createElement('fieldset');
 divisions.innerHTML='<legend>6v6 divisions</legend><label>League format<select name="divisionMode"><option value="single">Single table</option><option value="promotion-relegation">Two tiers · promotion and relegation</option><option value="north-south">North / South</option></select></label><label>Clubs moving each way<input name="promotionPlaces" type="number" min="1" max="19" value="1"></label><small data-division-hint></small>';
 form.elements.format.closest('.workshop-pair').after(divisions);
 const syncDivisions=()=>{
  const {format,divisionMode,promotionPlaces}=form.elements;
  divisionMode.disabled=format.value!=='6v6';
  if(divisionMode.disabled)divisionMode.value='single';
  divisions.hidden=divisionMode.disabled||format.closest('.workshop-pair').hidden;
  promotionPlaces.disabled=divisionMode.disabled||divisionMode.value!=='promotion-relegation';
  promotionPlaces.closest('label').hidden=promotionPlaces.disabled;
  divisions.querySelector('[data-division-hint]').textContent=divisionMode.value==='north-south'?'Clubs play their own division twice and the other division once.':divisionMode.value==='promotion-relegation'?'Clubs play their own tier twice. Completed standings suggest next-season moves when you import teams.':'Use one table with home and away fixtures.';
 };
 form.elements.format.addEventListener('change',syncDivisions);
 form.elements.divisionMode.addEventListener('change',syncDivisions);
 form.addEventListener('input',syncDivisions);
 syncDivisions();
 installTransferWindow(form);
 const byeLabel=document.createElement('label');
 byeLabel.innerHTML='Odd-team byes<select name="byePolicy"><option value="fullNight">Full night off</option></select><small>With an odd number of teams, one team sits out both kickoffs. This schedule needs at least five teams.</small>';
 form.elements.spacingMinutes.closest('label').after(byeLabel);
 const card=form.parentElement;
 card.classList.add('creation-card');
 card.querySelector('h2').textContent='Create a league';
 form.noValidate=true;
 const fieldGroups=[['season','league'],['format','maxTeamSize','keepersEnabled','pointsSystem','divisionMode'],['matchnightCount','weekday','startDate','time','repeatWeeks','spacingMinutes','byePolicy','endDate','firstTransferWindow']];
 fieldGroups.forEach((names,index)=>names.forEach(name=>{
  let element=form.elements.namedItem(name);
  if(!element)return;
  while(element.parentElement!==form)element=element.parentElement;
  element.dataset.wizardPart=index;
 }));
 form.querySelector('[data-team-rules-help]').dataset.wizardPart=1;
 const note=form.querySelector(':scope > small:not([data-team-rules-help])');
 note.dataset.wizardPart=3;
 note.textContent=saveHint||(form.elements.pointsSystem?'Create saves this league for all League Suite admins. Next, add or import teams and assign managers.':'After creation, add teams and generate fixtures from the Teams section.');
 const chrome=document.createElement('div');
 chrome.className='creation-chrome';
 chrome.innerHTML=`<button type="button" data-close-create>Back to competitions</button><ol class="creation-steps" aria-label="League setup steps">${steps.map(([title],i)=>`<li><button type="button" data-go-step="${i}" aria-label="Step ${i+1}, ${title}"><span>${i+1}</span>${['Details','Rules','Nights','Review'][i]}</button></li>`).join('')}</ol><h3 tabindex="-1" data-step-title></h3><p data-step-description></p><p role="alert" data-setup-error></p>`;
 form.before(chrome);
 const review=document.createElement('section');
 review.className='creation-review';
 review.setAttribute('aria-label','Review league settings');
 note.before(review);
 const submit=form.querySelector('[type="submit"]');
 const actions=document.createElement('div');
 actions.className='creation-navigation';
 actions.innerHTML='<button type="button" data-previous>Back</button><button type="button" class="button button-primary" data-next></button>';
 submit.before(actions);actions.append(submit);
 const title=chrome.querySelector('[data-step-title]'),error=chrome.querySelector('[data-setup-error]');
 const next=actions.querySelector('[data-next]'),previous=actions.querySelector('[data-previous]');
 let step=0,editing=false;
 let leagues=[];
 function show(index,focus=false){
  step=index;
  form.querySelectorAll('[data-wizard-part]').forEach(part=>part.hidden=Number(part.dataset.wizardPart)!==step||part===divisions&&form.elements.format.value!=='6v6');
  title.textContent=`Step ${step+1} of 4 · ${steps[step][0]}`;
  chrome.querySelector('[data-step-description]').textContent=steps[step][1];
  for(const button of chrome.querySelectorAll('[data-go-step]')){
   if(Number(button.dataset.goStep)===step)button.setAttribute('aria-current','step');
   else button.removeAttribute('aria-current');
  }
  review.hidden=submit.hidden=step!==3;
  previous.hidden=step===0;
  next.hidden=step===3;
  next.textContent=editing||step===2?'Review league':'Next · '+(steps[step+1]?.[0]||'');
  error.textContent='';
  if(step===3){review.innerHTML=reviewLeague(form);editing=false;}
  if(focus){title.focus({preventScroll:true});chrome.scrollIntoView({block:'start'});}
 }
 function validThrough(target){
  const fields=form.elements;
  if(fields.endDate)fields.endDate.min=fields.startDate.value;
  if(fields.rosterMin)fields.rosterMin.max=fields.maxTeamSize.value;
  for(const name of ['season','league'])fields[name].setCustomValidity(fields[name].value.trim()?'':'Enter a '+name+' name.');
  const key=value=>value.trim().toLowerCase();
  if(fields.league.value.trim()&&leagues.some(({settings})=>key(settings.season)===key(fields.season.value)&&key(settings.league)===key(fields.league.value))){
   fields.league.setCustomValidity('This season already has a league with that name. Choose another league name or season.');
  }
  for(let i=0;i<=target;i++){
   const invalid=[...form.querySelectorAll(`[data-wizard-part="${i}"] input,[data-wizard-part="${i}"] select`)].find(input=>!input.checkValidity());
   if(invalid){
    show(i);
    error.textContent=invalid===fields.endDate?'Choose an end date on or after the start date.':invalid.validationMessage;
    invalid.focus();invalid.reportValidity();return false;
   }
  }
  return true;
 }
 function advance(){
  const target=editing?3:step+1;
  if(validThrough(target-1))show(target,true);
 }
 next.onclick=advance;
 previous.onclick=()=>{editing=false;show(step-1,true);};
 chrome.querySelectorAll('[data-go-step]').forEach(button=>button.onclick=()=>{
  const target=Number(button.dataset.goStep);
  if(target<=step||validThrough(target-1)){editing=false;show(target,true);}
 });
 review.onclick=event=>{
  const button=event.target.closest('[data-edit-step]');
  if(button){editing=true;show(Number(button.dataset.editStep),true);}
 };
 chrome.querySelector('[data-close-create]').onclick=()=>{
  if(onClose){onClose();return;}
  creating=false;card.hidden=true;document.querySelector('main.workshop').classList.remove('is-creating-league');
  document.querySelector('.league-library-heading').hidden=false;document.querySelector('.league-library-filters').hidden=false;
  document.querySelector('.suite-task-overview').hidden=false;document.querySelector('[data-new-league]').focus();
 };
 form.addEventListener('submit',event=>{
  if(step===3){
   if(!validThrough(2)){event.preventDefault();event.stopImmediatePropagation();}
   return;
  }
  event.preventDefault();event.stopImmediatePropagation();advance();
 },true);
 show(0);
 return {card,setLeagues:value=>{leagues=value;},focus:()=>show(step,true),reset:()=>{delete form.dataset.unsaved;editing=false;show(0);}};
}
export function enhanceLeagueWorkshop({drafts,activeLeague,activeTab,pageHost,sectionOnly=false}){
 if(sectionOnly){enhanceLeaguePage({draft:drafts[activeLeague],activeTab,pageHost});return;}
 const form=document.querySelector('#league-builder');
 if(!wizard){
  wizard=installWizard(form);document.querySelector('.workshop-layout').classList.add('league-library-layout');
  const top=document.createElement('section');top.id='competitions';top.className='league-library-heading';top.innerHTML='<h2>Competitions</h2><div class="workshop-toolbar"><a href="/league-suite/practice">Practice league creation</a><a href="/archives">Season archives</a><button type="button" class="button button-primary" data-new-league>+ Create league</button></div>';
  const library=document.querySelector('#league-drafts'),tools=document.createElement('div');tools.className='league-library-filters';tools.innerHTML='<label>Find a league<input type="search" placeholder="Search leagues" data-library-query></label><label>Season<select data-library-season><option value="">All seasons</option></select></label><p role="status" data-library-count></p>';library.before(tools);tools.querySelector('input').oninput=event=>{query=event.target.value;filterCards();};tools.querySelector('select').onchange=event=>{seasonFilter=event.target.value;filterCards();};
  const boundary=document.querySelector('.workshop>.workshop-boundary');boundary.textContent='Shared League Suite, browser drafts and public records are separate.';
  const toolbar=document.querySelector('.workshop-layout>section:last-child>.workshop-toolbar');toolbar.classList.add('draft-file-tools');toolbar.querySelector('h2').textContent='Draft backups';
  const advanced=document.createElement('details');advanced.id='suite-tools';advanced.className='workspace-advanced';advanced.innerHTML='<summary>Settings, access &amp; backups <span>Permissions, EA diagnostics and season tools</span></summary>';document.querySelector('.workshop-layout').after(advanced);advanced.append(boundary,document.querySelector('.ea-test-lab'),document.querySelector('#league-overview'),toolbar);
  document.querySelector('.workshop-layout>section:last-child').prepend(top);
  top.querySelector('button').onclick=()=>{creating=true;wizard.card.hidden=false;document.querySelector('main.workshop').classList.add('is-creating-league');top.hidden=true;tools.hidden=true;wizard.focus();};
  const openAnchor=()=>{if(!['#suite-tools','#competitions'].includes(location.hash))return;if(location.hash==='#suite-tools')advanced.open=true;requestAnimationFrame(()=>document.querySelector(location.hash)?.scrollIntoView({block:'start'}));};
  window.addEventListener('hashchange',openAnchor);openAnchor();
 }
 wizard.setLeagues(drafts);
 installTaskOverview(document.querySelector('.league-library-heading'),document.querySelector('#league-drafts'));
 const active=activeLeague!==null;document.querySelector('.suite-task-overview').hidden=active||creating;document.querySelector('.league-library-heading').hidden=active||creating;document.querySelector('.league-library-filters').hidden=active||creating;wizard.card.hidden=active||!creating;if(active){creating=false;wizard.reset();}
 document.querySelector('main.workshop').classList.toggle('is-creating-league',creating&&!active);
 document.querySelector('main.workshop').classList.toggle('is-managing-league',active);
 const overview=document.querySelector('#league-overview');const folded=document.createElement('details');folded.className='season-event-tools';folded.innerHTML='<summary>Season & event tools <span>Create seasons or reserve cup / holiday dates</span></summary>';while(overview.firstChild)folded.append(overview.firstChild);overview.append(folded);
 overview.querySelector('h2').textContent='Season administration';overview.querySelector('h2+p').textContent='Manage season names and reserve dates here. Draw and schedule cups inside a league’s Cups & finals section.';
 const select=document.querySelector('[data-library-season]'),seasons=[...new Set(drafts.map(d=>d.settings.season))];select.innerHTML='<option value="">All seasons</option>'+seasons.map(s=>`<option>${escape(s)}</option>`).join('');if(!seasons.includes(seasonFilter))seasonFilter='';select.value=seasonFilter;
 document.querySelectorAll('#league-drafts>.workshop-league').forEach((card,i)=>{
  const draft=drafts[i],settings=draft.settings;
  card.dataset.search=settings.league.toLowerCase();card.dataset.season=settings.season;card.classList.add('league-library-card');
  const open=[...card.children].find(child=>child.tagName==='BUTTON');
  open.textContent='Manage';open.setAttribute('aria-label','Manage '+settings.league);open.classList.add('button','button-primary');
  const summary=document.createElement('div');summary.className='league-card-status';
  summary.innerHTML=`<span>${draft.settings.teams.length} teams · ${draft.fixtures.length} fixtures</span><strong>${draft.scheduleGenerated?'Schedule ready':draft.registrationOpen?'Registration open':'Ready to schedule'}</strong>`;
  card.append(summary);
  const shared=settings.collectionEnabled||settings.trialSchedule;
  if(shared&&/^UFL (6v6|10v10) · .+ EA Trial$/.test(settings.league))card.querySelector('h2').textContent='UFL '+settings.format;
  card.querySelector('.section-kicker').textContent=`${settings.season.replace(/ · EA Test$/,'')} · ${shared?'Shared collection':settings.pagePublished?'Browser preview':'Browser draft'}`;
 });filterCards();
 if(active)enhanceLeaguePage({draft:drafts[activeLeague],activeTab,pageHost});
 document.querySelector('main.workshop').dispatchEvent(new Event('suite-navigation-change'));
}
function filterCards(){const cards=[...document.querySelectorAll('#league-drafts>.workshop-league')];let count=0;cards.forEach(card=>{card.hidden=!!(query&&!card.dataset.search.includes(query.toLowerCase())||seasonFilter&&card.dataset.season!==seasonFilter);if(!card.hidden)count++;});const status=document.querySelector('[data-library-count]');if(status)status.textContent=cards.length?`${count} of ${cards.length} leagues`:'';}
function enhanceLeaguePage({draft,activeTab,pageHost}){
 const publication=pageHost.querySelector('[data-publication]');publication.textContent=draft.settings.pagePublished?'Hide draft preview':'Show draft preview';
 const publicationLine=pageHost.querySelector('.league-page-hero>p:last-of-type');publicationLine.textContent=publicationLine.textContent.replace('Preview page published on this device','Browser preview visible · Test league').replace('Unpublished preview page','Browser preview hidden · Test league');
 if(draft.settings.trialSchedule){const linked=draft.settings.teams.filter(t=>t.eaClubId).length,ready=draft.fixtures.filter(f=>f.home.eaClubId&&f.away.eaClubId).length;const summary=document.createElement('section');summary.className='league-tracking-summary';summary.setAttribute('aria-label','EA league tracking');summary.innerHTML=`<strong>Browser recovery checks · Test results</strong><p>${linked}/${draft.settings.teams.length} clubs linked · ${ready}/${draft.fixtures.length} fixtures ready to track · ${draft.acceptedResults?.length||0} results recorded</p><p>Win 3 · Draw 1 · Loss 0. Only matching scheduled fixtures count. Missing IDs remain pending, not forfeits.</p><p>Browser recovery checks run every 5 minutes while open. Connected server collection has its own status below and continues with this browser closed. Browser-only changes need an account backup to move devices.</p>`;pageHost.querySelector('.league-page-hero').append(summary);const status=document.querySelector('[data-auto-trial-status]');if(status)summary.append(status);}
 pageHost.classList.add('league-dashboard');const hero=pageHost.querySelector('.league-page-hero');
 const tabs=pageHost.querySelector('.league-page-tabs');tabs.setAttribute('aria-label','Manage league');tabs.querySelector('[data-tab="finals"]').textContent='Cups & finals';tabs.querySelector('[data-tab="matches"]').textContent='Schedule & results';
 const tabGroups=[['Matchday',['matches']],['Teams & registration',['teams','players']],['Setup & cups',['rules','finals']],['Reporting & media',['standings','stats','awards','videos']]];
 const sectionPicker=document.createElement('label');sectionPicker.className='league-section-picker';sectionPicker.textContent='League section';
 const sections=document.createElement('select');sections.dataset.leagueSection='';
 sections.add(new Option('Overview','overview'));
 for(const [label,keys] of tabGroups){const group=document.createElement('optgroup');group.label=label;for(const key of keys){const button=tabs.querySelector('[data-tab="'+key+'"]');if(button)group.append(new Option(button.textContent,key));}sections.append(group);}
 sections.value=activeTab;sections.onchange=()=>{tabs.querySelector('[data-tab="'+sections.value+'"]').click();sections.value=activeTab;};
 sectionPicker.append(sections);tabs.after(sectionPicker);
 const accepted=draft.acceptedResults?.length||0;const progress=document.createElement('div');progress.className='league-lifecycle';progress.innerHTML=[['League created',true],['Teams added',draft.settings.teams.length>0],['Fixtures generated',draft.scheduleGenerated],[`${accepted} results recorded`,accepted>0]].map(([label,done])=>`<span class="${done?'is-complete':''}"><b aria-hidden="true">${done?'✓':'○'}</b>${label}</span>`).join('');hero.append(progress);
 const timing=document.createElement('div');timing.className='league-timing';timing.innerHTML=`<p><strong>${escape(registrationSummary(draft.settings,draft.registrationOpen))}</strong></p><p><strong>Next scheduled test match</strong><br>${escape(nextMatchText(draft))}</p>`;hero.append(timing);
 const body=pageHost.querySelector('[data-page-body]'),admin=pageHost.querySelector('[data-page-admin]');
 hero.querySelector('.league-lifecycle').hidden=activeTab!=='overview';
 hero.querySelector('.league-timing').hidden=activeTab!=='overview';
 if(activeTab==='overview'){
  const start=document.createElement('section');start.className='league-next-actions';const settings=draft.settings,id=settings.serverLeagueId||settings.trialSchedule;
  const matchday=id?'/league-suite/matchday?'+new URLSearchParams({league:id}):null;
  start.innerHTML=`<div class="league-matchday-actions"><h3>Matchday</h3>${matchday?`<a class="button button-primary" href="${escape(matchday)}">Open Matchday</a>`:'<button type="button" data-quick-tab="matches">Open schedule</button>'}</div><div class="league-task-groups"></div>`;
  if(settings.sharedPlanRevision&&!id&&!draft.scheduleGenerated){
   const count=settings.teams.length;
   const guide=start.querySelector('.league-matchday-actions');
   guide.className='league-setup-next';
   guide.innerHTML=`<h3>${count?'Prepare teams for matchnight':'Add teams to your league'}</h3><p>${count?'Save team changes for all admins, then assign managers. Managers can send signup links from their team hubs. When the field is ready, close registration and generate fixtures in Teams.':'Import returning clubs with their EA IDs or register a new team. Each club starts this season with a fresh roster.'}</p><div><button type="button" class="button button-primary" data-setup-target="${count?'managers':'import'}">${count?'Assign team managers':'Import returning teams'}</button><button type="button" data-setup-target="${count?'registration':'add'}">${count?'Manage registration & fixtures':'Register a team'}</button></div>`;
   for(const button of guide.querySelectorAll('[data-setup-target]'))button.onclick=()=>{
    tabs.querySelector('[data-tab="teams"]').click();
    const selectors={import:'.season-team-import',add:'.team-add-panel',managers:'[data-load]',registration:'.workshop-registration [data-registration]'};
    const target=pageHost.querySelector(selectors[button.dataset.setupTarget]);
    if(!target)return;
    if(target.tagName==='DETAILS')target.open=true;
    const focus=target.querySelector('summary')||target;
    focus.focus({preventScroll:true});focus.scrollIntoView({block:'center'});
   };
  }
  if(settings.sharedPlanRevision&&!id&&draft.scheduleGenerated){
   const guide=start.querySelector('.league-matchday-actions');
   guide.className='league-setup-next';
   guide.innerHTML='<h3>Your fixtures are ready</h3><p>Review the schedule and confirm each team’s EA club ID before enabling background result collection.</p><div><button type="button" class="button button-primary" data-open-tracking>Set up result collection</button><button type="button" data-quick-tab="matches">Review fixtures</button></div>';
   guide.querySelector('[data-open-tracking]').onclick=()=>{
    tabs.querySelector('[data-tab="matches"]').click();
    const control=pageHost.querySelector('[data-register-collection]');
    if(control){control.closest('details').open=true;control.focus();control.scrollIntoView({block:'center'});}
   };
  }
  const groups=start.querySelector('.league-task-groups');
  for(const [label,keys] of tabGroups.slice(1)){
   const group=document.createElement('details'),title=document.createElement('summary');title.textContent=label;group.append(title);
   for(const key of keys){const target=tabs.querySelector('[data-tab="'+key+'"]');if(!target)continue;const button=document.createElement('button');button.type='button';button.dataset.quickTab=key;button.textContent=target.textContent;group.append(button);}
   groups.append(group);
  }
  body.prepend(start);
  start.querySelectorAll('[data-quick-tab]').forEach(button=>button.onclick=()=>tabs.querySelector('[data-tab="'+button.dataset.quickTab+'"]').click());
 }
 if(activeTab==='matches'){
  const calendar=body.querySelector('.season-calendar'),nights=[...body.querySelectorAll(':scope>details:not(.fixture-schedule-editor):not([data-draft-preview])')],centre=body.querySelector('.match-management');if(calendar&&centre){const modes=document.createElement('div');modes.className='schedule-view-switch';modes.setAttribute('aria-label','Schedule view');modes.innerHTML='<button type="button" aria-pressed="true">Match centre</button><button type="button" aria-pressed="false">Calendar</button><button type="button" aria-pressed="false">EA fixture review</button>';body.prepend(modes);const buttons=[...modes.children];const show=view=>{centre.hidden=view!==0;calendar.hidden=view!==1;nights.forEach(n=>n.hidden=view!==2);buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===view)));};buttons.forEach((b,i)=>b.onclick=()=>show(i));show(0);}
  const collectionButton=body.querySelector('[data-register-collection]');
  const collection=collectionButton?.parentElement;
  if(collection){const advanced=document.createElement('details');advanced.className='schedule-configuration';advanced.innerHTML='<summary>Background collection settings</summary>';advanced.append(collection);body.append(advanced);}
  pageHost.querySelector('.league-page-panel>h2').textContent='Schedule & results';
  if(draft.settings.trialSchedule||draft.settings.collectionEnabled)body.querySelectorAll('.league-page-text').forEach(note=>{if(note.textContent.startsWith('Only explicitly accepted'))note.textContent='Only matched scheduled fixtures count. Manual corrections are protected; missing EA statistics remain unavailable until entered.';});
  const windows=admin.querySelector(':scope > .workshop-windows');
  windows?.remove();
  if(admin.children.length){
   const settings=document.createElement('details');
   settings.className='schedule-configuration';
   settings.innerHTML='<summary>Schedule settings & breaks</summary>';
   while(admin.firstChild)settings.append(admin.firstChild);
   admin.append(settings);
  }
  if(windows)admin.prepend(windows);
 }
 if(activeTab==='teams'){
  const registration=body.querySelector('.workshop-registration'),form=registration?.querySelector('form');if(form&&!registration.querySelector('.team-add-panel')){const add=document.createElement('details');add.className='team-add-panel';add.innerHTML='<summary>+ Register a team</summary>';form.before(add);add.append(form);}
 }
}
