import {installTaskOverview} from './league-task-overview.js?v=20261203-suite';
import {registrationSummary,nextMatchText} from './league-workspace-status.js';
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
let wizard,creating=false,query='',seasonFilter='';
const steps=[['League details','Give this league a name and a season.'],['Playing rules','Set the format and space for substitutes.'],['Matchnights','Choose when league games take place.'],['Review & create','Create now. Teams can register later.']];
export function cleanWizardClone(form){delete form.dataset.unsaved;form.removeAttribute('novalidate');form.querySelectorAll('[data-wizard-part]').forEach(part=>{part.hidden=false;delete part.dataset.wizardPart;});form.querySelector('.creation-review')?.remove();form.querySelector('[type="submit"]').hidden=false;}
function installWizard(form){
 const byeLabel=document.createElement('label');byeLabel.innerHTML='Odd-team byes<select name="byePolicy"><option value="fullNight">Full-night double bye — two games or a night off</option></select><small>One team has both kickoff slots off. Full-night byes need at least 5 teams; everyone still faces each opponent twice. Three teams cannot meet the two-different-opponents requirement with a full-night bye.</small>';form.elements.spacingMinutes.closest('label').after(byeLabel);
 const card=form.parentElement;card.classList.add('creation-card');card.querySelector('h2').textContent='Create a league';form.noValidate=true;
 const controls={season:0,league:0,format:1,size:1,maxTeamSize:1,keepersEnabled:1,matchnightCount:2,secondWeekday:2,weekday:2,startDate:2,time:2,timeZone:2,repeatWeeks:2,spacingMinutes:2,byePolicy:2};
 for(const [name,step] of Object.entries(controls)){let element=form.elements.namedItem(name);while(element.parentElement!==form)element=element.parentElement;element.dataset.wizardPart=step;}
 form.querySelector('[data-team-rules-help]').dataset.wizardPart=1;form.querySelector(':scope > small:not([data-team-rules-help])').dataset.wizardPart=3;
 const chrome=document.createElement('div');chrome.className='creation-chrome';chrome.innerHTML=`<button type="button" data-close-create>Cancel setup</button><ol class="creation-steps" aria-label="League setup steps">${steps.map(([title],i)=>`<li><button type="button" data-go-step="${i}"><span>${i+1}</span>${title}</button></li>`).join('')}</ol><p data-step-description></p><p role="alert" data-setup-error></p>`;form.before(chrome);
 const review=document.createElement('section');review.className='creation-review';review.setAttribute('aria-label','Review league settings');form.querySelector('[type="submit"]').before(review);
 const actions=document.createElement('div');actions.className='creation-navigation';actions.innerHTML='<button type="button" data-previous>Back</button><button type="button" class="button button-primary" data-next>Continue</button>';form.after(actions);
 let step=0;
 const show=next=>{step=next;form.querySelectorAll('[data-wizard-part]').forEach(part=>part.hidden=Number(part.dataset.wizardPart)!==step);form.querySelector('[type="submit"]').hidden=step!==3;review.hidden=step!==3;actions.querySelector('[data-previous]').hidden=step===0;actions.querySelector('[data-next]').hidden=step===3;chrome.querySelector('[data-step-description]').textContent=steps[step][1];chrome.querySelectorAll('[data-go-step]').forEach(button=>{if(Number(button.dataset.goStep)===step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current');});chrome.querySelector('[data-setup-error]').textContent='';
  if(step===3){const value=name=>form.elements.namedItem(name).value,day=[form.elements.weekday.selectedOptions[0].textContent,...(form.elements.matchnightCount.value==='2'?[form.elements.secondWeekday.selectedOptions[0].textContent]:[])].join(' & '),zone=form.elements.timeZone.selectedOptions[0].textContent;review.innerHTML=`<div class="review-heading"><span class="section-kicker">Ready to create</span><h3>${escape(value('league'))}</h3><p>${escape(value('season'))} · ${escape(value('format'))}</p></div><dl><div><dt>On the pitch</dt><dd>${escape(value('size'))} per side · keepers ${form.elements.keepersEnabled.checked?'enabled':'disabled'}</dd></div><div><dt>Roster capacity</dt><dd>${escape(value('maxTeamSize'))}, including substitutes</dd></div><div><dt>Matchnight</dt><dd>${escape(day)} · ${escape(value('time'))} · ${escape(zone)}</dd></div><div><dt>Starts on or after</dt><dd>${escape(value('startDate'))}</dd></div><div><dt>Recurrence</dt><dd>${escape(value('matchnightCount'))} night(s) every ${escape(value('repeatWeeks'))} week(s) · two different opponents per night</dd></div><div><dt>Second game</dt><dd>${escape(value('spacingMinutes'))} minutes after the first</dd></div></dl><p class="setup-note">No teams needed yet. Next, configure rules and registration, then add teams and generate fixtures. Nothing goes live from this wizard.</p>`;}
  if(step===3)review.querySelector('dl').insertAdjacentHTML('beforeend',`<div><dt>Odd-team byes</dt><dd>${form.elements.byePolicy.value==='fullNight'?'Full-night double bye — two games or a night off (5+ teams)':'Split byes — some nights may have one game'}</dd></div>`);
 };
 const validThrough=target=>{for(let i=0;i<=target;i++){const invalid=[...form.querySelectorAll(`[data-wizard-part="${i}"] input,[data-wizard-part="${i}"] select`)].find(input=>!input.checkValidity());if(invalid){show(i);chrome.querySelector('[data-setup-error]').textContent=invalid.validationMessage;invalid.focus();return false;}}return true;};
 const focusStep=()=>{chrome.scrollIntoView({block:'start'});const target=form.querySelector('[data-wizard-part]:not([hidden]) input:not([readonly]),[data-wizard-part]:not([hidden]) select')||review;target.tabIndex=target===review?-1:target.tabIndex;target.focus({preventScroll:true});};
 actions.querySelector('[data-next]').onclick=()=>{if(validThrough(step)){show(step+1);focusStep();}};actions.querySelector('[data-previous]').onclick=()=>{show(Math.max(0,step-1));focusStep();};chrome.querySelectorAll('[data-go-step]').forEach(button=>button.onclick=()=>{const target=Number(button.dataset.goStep);if(target<step||validThrough(target-1)){show(target);focusStep();}});
 chrome.querySelector('[data-close-create]').onclick=()=>{creating=false;card.hidden=true;document.querySelector('main.workshop').classList.remove('is-creating-league');document.querySelector('.league-library-heading').hidden=false;document.querySelector('.league-library-filters').hidden=false;document.querySelector('[data-new-league]').focus();};
 form.addEventListener('submit',event=>{if(step!==3){event.preventDefault();event.stopImmediatePropagation();if(validThrough(step))show(step+1);}else if(!validThrough(2)){event.preventDefault();event.stopImmediatePropagation();}},true);
 show(0);return {card,focus:focusStep,reset:()=>{delete form.dataset.unsaved;show(0);}};
}
export function enhanceLeagueWorkshop({drafts,activeLeague,activeTab,pageHost,sectionOnly=false}){
 if(sectionOnly){enhanceLeaguePage({draft:drafts[activeLeague],activeTab,pageHost});return;}
 const form=document.querySelector('#league-builder');
 if(!wizard){
  wizard=installWizard(form);document.querySelector('.workshop-layout').classList.add('league-library-layout');
  const top=document.createElement('section');top.id='competitions';top.className='league-library-heading';top.innerHTML='<h2>Competitions</h2><button type="button" class="button button-primary" data-new-league>+ Create league</button>';
  const library=document.querySelector('#league-drafts'),tools=document.createElement('div');tools.className='league-library-filters';tools.innerHTML='<label>Find a league<input type="search" placeholder="Search leagues" data-library-query></label><label>Season<select data-library-season><option value="">All seasons</option></select></label><p role="status" data-library-count></p>';library.before(tools);tools.querySelector('input').oninput=event=>{query=event.target.value;filterCards();};tools.querySelector('select').onchange=event=>{seasonFilter=event.target.value;filterCards();};
  const boundary=document.querySelector('.workshop>.workshop-boundary');boundary.textContent='Shared League Suite, browser drafts and public records are separate.';
  const toolbar=document.querySelector('.workshop-layout>section:last-child>.workshop-toolbar');toolbar.classList.add('draft-file-tools');toolbar.querySelector('h2').textContent='Draft backups';
  const advanced=document.createElement('details');advanced.id='suite-tools';advanced.className='workspace-advanced';advanced.innerHTML='<summary>Settings, access &amp; backups <span>Permissions, EA diagnostics and season tools</span></summary>';document.querySelector('.workshop-layout').after(advanced);advanced.append(boundary,document.querySelector('.ea-test-lab'),document.querySelector('#league-overview'),toolbar);
  document.querySelector('.workshop-layout>section:last-child').prepend(top);
  top.querySelector('button').onclick=()=>{creating=true;wizard.card.hidden=false;document.querySelector('main.workshop').classList.add('is-creating-league');top.hidden=true;tools.hidden=true;wizard.focus();};
  const openAnchor=()=>{if(!['#suite-tools','#competitions'].includes(location.hash))return;if(location.hash==='#suite-tools')advanced.open=true;requestAnimationFrame(()=>document.querySelector(location.hash)?.scrollIntoView({block:'start'}));};
  window.addEventListener('hashchange',openAnchor);openAnchor();
  chromeSetupChecklist(form);
 }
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
function chromeSetupChecklist(form){const note=document.createElement('aside');note.className='setup-checklist';note.innerHTML='<strong>After creation</strong><ol><li>Choose scoring and eligibility in Rules.</li><li>Set registration and transfer windows in Schedule & results.</li><li>Prepare invitations and add teams in Teams & registration.</li><li>Close registration and generate fixtures when ready.</li></ol><p>Creating a draft or showing its preview does not publish it to the live site.</p>';form.parentElement.append(note);}
function filterCards(){const cards=[...document.querySelectorAll('#league-drafts>.workshop-league')];let count=0;cards.forEach(card=>{card.hidden=!!(query&&!card.dataset.search.includes(query.toLowerCase())||seasonFilter&&card.dataset.season!==seasonFilter);if(!card.hidden)count++;});const status=document.querySelector('[data-library-count]');if(status)status.textContent=cards.length?`${count} of ${cards.length} leagues`:'';}
function enhanceLeaguePage({draft,activeTab,pageHost}){
 const publication=pageHost.querySelector('[data-publication]');publication.textContent=draft.settings.pagePublished?'Hide draft preview':'Show draft preview';
 const publicationLine=pageHost.querySelector('.league-page-hero>p:last-of-type');publicationLine.textContent=publicationLine.textContent.replace('Preview page published on this device','Browser preview visible · Test league').replace('Unpublished preview page','Browser preview hidden · Test league');
 if(draft.settings.trialSchedule){const linked=draft.settings.teams.filter(t=>t.eaClubId).length,ready=draft.fixtures.filter(f=>f.home.eaClubId&&f.away.eaClubId).length;const summary=document.createElement('section');summary.className='league-tracking-summary';summary.setAttribute('aria-label','EA league tracking');summary.innerHTML=`<strong>Browser recovery checks · Test results</strong><p>${linked}/${draft.settings.teams.length} clubs linked · ${ready}/${draft.fixtures.length} fixtures ready to track · ${draft.acceptedResults?.length||0} results recorded</p><p>Win 3 · Draw 1 · Loss 0. Only matching scheduled fixtures count. Missing IDs remain pending, not forfeits.</p><p>Browser recovery checks run every 5 minutes while open. Connected server collection has its own status below and continues with this browser closed. Browser-only changes need an account backup to move devices.</p>`;pageHost.querySelector('.league-page-hero').append(summary);const status=document.querySelector('[data-auto-trial-status]');if(status)summary.append(status);}
 pageHost.classList.add('league-dashboard');const hero=pageHost.querySelector('.league-page-hero'),boundary=pageHost.querySelector('.workshop-boundary');boundary.textContent='Local league draft · Save or export a backup. Fixtures and publication stay local; registrations, manager access and approved rosters are saved in shared preview storage.';
 boundary.textContent='Draft workspace · League settings and collected results are saved in this browser. Save drafts online to copy them to your Discord account. Showing a draft preview does not publish to the live site. Shared registrations and roster permissions are separate.';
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
 boundary.textContent='Test league · Server collection and shared test registrations are separate from browser settings. Official public standings are unchanged.';
 if(activeTab==='overview'){
  const start=document.createElement('section');start.className='league-next-actions';const settings=draft.settings,id=settings.serverLeagueId||settings.trialSchedule;
  const matchday=id?'/league-suite/matchday?'+new URLSearchParams({league:id}):null;
  start.innerHTML=`<div class="league-matchday-actions"><h3>Matchday</h3>${matchday?`<a class="button button-primary" href="${escape(matchday)}">Open Matchday</a>`:'<button type="button" data-quick-tab="matches">Open schedule</button>'}</div><div class="league-task-groups"></div>`;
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
  const calendar=body.querySelector('.season-calendar'),nights=[...body.querySelectorAll(':scope>details')],centre=body.querySelector('.match-management');if(calendar&&centre){const modes=document.createElement('div');modes.className='schedule-view-switch';modes.setAttribute('aria-label','Schedule view');modes.innerHTML='<button type="button" aria-pressed="true">Match centre</button><button type="button" aria-pressed="false">Calendar</button><button type="button" aria-pressed="false">EA fixture review</button>';body.prepend(modes);const buttons=[...modes.children];const show=view=>{centre.hidden=view!==0;calendar.hidden=view!==1;nights.forEach(n=>n.hidden=view!==2);buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===view)));};buttons.forEach((b,i)=>b.onclick=()=>show(i));show(0);}
  const collectionButton=body.querySelector('[data-register-collection]');
  const collection=collectionButton?.parentElement;
  if(collection){const advanced=document.createElement('details');advanced.className='schedule-configuration';advanced.innerHTML='<summary>Background collection settings</summary>';advanced.append(collection);body.append(advanced);}
  pageHost.querySelector('.league-page-panel>h2').textContent='Schedule & results';
  if(draft.settings.trialSchedule||draft.settings.collectionEnabled)body.querySelectorAll('.league-page-text').forEach(note=>{if(note.textContent.startsWith('Only explicitly accepted'))note.textContent='Only matched scheduled fixtures count. Manual corrections are protected; missing EA statistics remain unavailable until entered.';});
  if(admin.children.length){const settings=document.createElement('details');settings.className='schedule-configuration';settings.innerHTML='<summary>Schedule settings, registration windows & breaks</summary>';while(admin.firstChild)settings.append(admin.firstChild);admin.append(settings);}
 }
 if(activeTab==='teams'){
  const registration=body.querySelector('.workshop-registration'),form=registration?.querySelector('form');if(form&&!registration.querySelector('.team-add-panel')){const add=document.createElement('details');add.className='team-add-panel';add.innerHTML='<summary>+ Register a team</summary>';form.before(add);add.append(form);}
 }
}
