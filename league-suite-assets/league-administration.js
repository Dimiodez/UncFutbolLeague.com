import {bindTeamRuleControls,readTeamRuleControls} from './team-rule-controls.js';
import {bindMatchnightControls} from './league-matchnight-controls.js';
import {renderLeagueWindows} from './league-window-controls.js';
import {registrationAllowed} from './league-engine.js';
import {cleanWizardClone} from './league-workshop-ux.js';
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');

// Local draft administration only. Authorization and durable records must be wired before promotion.
export function renderAdministration({drafts,seasons,competitions,updateLeague,updateWindows=updateLeague,addSeason,addCompetition,report}){
 const overview=document.querySelector('#league-overview');
 const names=[...new Set([...seasons,...drafts.map(draft=>draft.settings.season),...competitions.map(cup=>cup.season)])];
 let suggestions=document.querySelector('#season-options');if(!suggestions){suggestions=document.createElement('datalist');suggestions.id='season-options';document.body.append(suggestions);document.querySelector('#league-builder').elements.season.setAttribute('list','season-options');}suggestions.innerHTML=names.map(name=>`<option value="${escape(name)}"></option>`).join('');
 overview.innerHTML=`<h2>Seasons, leagues & competitions</h2><p>Shared seasons and leagues are available to League Suite admins. Cup entries reserve calendar space only; cup draws and results are not implemented yet.</p>${names.map(season=>`<details open><summary><strong>${escape(season)}</strong></summary><ul>${drafts.map((draft,index)=>draft.settings.season===season?`<li><a href="#league-${index}">${escape(draft.settings.league)}</a> · ${escape(draft.settings.format)} · ${draft.settings.teams.length} teams · registration ${registrationAllowed(draft)?'open':draft.registrationOpen?'outside window':'closed'}</li>`:'').join('')}${competitions.filter(cup=>cup.season===season).map(cup=>`<li>${escape(cup.name)} · ${escape(cup.type)}${cup.league?` · ${escape(cup.league)}`:' · Season-wide'} · ${escape(cup.from)}–${escape(cup.to)} · ${cup.format?`${escape(cup.format)} · roster max ${escape(cup.maxTeamSize)} · keepers ${cup.keepersEnabled?'enabled':'disabled'}`:'Playing rules not set'} · calendar draft</li>`).join('')}</ul></details>`).join('')||'<p>No seasons or leagues created yet.</p>'}<div class="workshop-pair"><form id="create-season"><h3>Create a season</h3><label>Season name<input name="season" maxlength="80" required></label><button>Create shared season</button></form><form id="create-competition"><h3>Add a cup / event</h3><label>Cup / Event name<input name="name" maxlength="80" required></label><label>Season<select name="season" required>${names.map(name=>`<option>${escape(name)}</option>`).join('')}</select></label><label>League<select name="league"><option value="">Season-wide</option></select></label><label>Event type<select name="type"><option>Cup</option><option>Playoffs</option><option>Other</option></select></label><div class="workshop-pair"><label>Format<select name="format"><option>6v6</option><option>10v10</option><option>Custom</option></select></label><label>Players on pitch per side<input name="size" type="number" min="1" max="11" value="6" readonly required></label></div><label>Maximum roster size (including substitutes)<input name="maxTeamSize" type="number" min="6" max="100" value="12" required></label><label class="workshop-checkbox"><input name="keepersEnabled" type="checkbox">Keepers enabled</label><small>Keepers count within the format, not as an extra player. Cup/event rules are independent of league rules.</small><div class="workshop-pair"><label>Starts<input type="date" name="from" required></label><label>Ends<input type="date" name="to" required></label></div><label class="workshop-checkbox"><input type="checkbox" name="pause" checked>Reserve these dates: pause linked league games</label><button ${names.length?'':'disabled'}>Add competition draft</button></form></div>`;
 overview.querySelector('#create-season').addEventListener('submit',async event=>{event.preventDefault();try{await addSeason(new FormData(event.target).get('season'));}catch(error){report(error.message);}});
 const cupForm=overview.querySelector('#create-competition');bindTeamRuleControls(cupForm);
 const syncLeagues=()=>{cupForm.elements.league.innerHTML='<option value="">Season-wide</option>'+drafts.filter(draft=>draft.settings.season===cupForm.elements.season.value).map(draft=>`<option>${escape(draft.settings.league)}</option>`).join('');};
 syncLeagues();cupForm.elements.season.addEventListener('change',syncLeagues);
 cupForm.addEventListener('submit',event=>{event.preventDefault();try{const fields=readTeamRuleControls(cupForm);addCompetition({...fields,pause:fields.pause==='on'});}catch(error){report(error.message);}});

 document.querySelectorAll('.workshop-league').forEach((card,index)=>{
  card.id=`league-${index}`;const draft=drafts[index],settings=draft.settings;
  const rules=document.createElement('p');rules.textContent=`${settings.size} players per side · roster max ${settings.maxTeamSize??settings.size} including substitutes · keepers ${settings.keepersEnabled?'enabled':'disabled'}`;card.querySelector('p').after(rules);
  const section=document.createElement('details');section.className='workshop-settings';
  section.innerHTML='<summary>League settings & calendar breaks</summary><p>Changing calendar settings rebuilds an existing draft schedule. All matchups are retained; no live results are changed.</p>';
  const settingsForm=document.querySelector('#league-builder').cloneNode(true);settingsForm.removeAttribute('id');settingsForm.querySelector(':scope > small:not([data-team-rules-help])').remove();settingsForm.querySelector('button[type="submit"]').textContent='Save league settings';
  settingsForm.querySelectorAll('[data-comp-fields]').forEach(fields=>fields.remove());
  cleanWizardClone(settingsForm);
  if(settings.byePolicy==='split'&&draft.acceptedResults?.length&&settingsForm.elements.byePolicy){const legacy=document.createElement('option');legacy.value='split';legacy.textContent='Historical split byes — locked because results exist';settingsForm.elements.byePolicy.append(legacy);settingsForm.elements.byePolicy.disabled=true;}
  for(const [key,value] of Object.entries(settings))if(settingsForm.elements.namedItem(key))settingsForm.elements.namedItem(key).value=value;
  settingsForm.elements.repeatWeeks.value=settings.repeatWeeks??1;
  settingsForm.elements.matchnightCount.value=settings.matchnightCount??1;
  settingsForm.elements.secondWeekday.value=settings.secondWeekday??(Number(settings.weekday)===2?4:2);
  bindMatchnightControls(settingsForm);
  settingsForm.elements.keepersEnabled.checked=settings.keepersEnabled===true;
  settingsForm.elements.maxTeamSize.value=settings.maxTeamSize??settings.size;
  bindTeamRuleControls(settingsForm);
  settingsForm.addEventListener('submit',event=>{event.preventDefault();try{updateLeague(index,{...settings,...readTeamRuleControls(settingsForm),teams:settings.teams});}catch(error){report(error.message);}});
  section.append(settingsForm);
  const breaks=document.createElement('div');breaks.className='workshop-breaks';
  breaks.innerHTML=`<h3>Weeks / dates off</h3><p>Dates are inclusive in the league timezone. League nights within a break move to the next recurring slot; cup games are not generated by a break.</p><ul>${(settings.breaks||[]).map((pause,pauseIndex)=>`<li>${escape(pause.from)}–${escape(pause.to)} · ${escape(pause.reason)} <button type="button" data-remove-break="${pauseIndex}">Remove break</button></li>`).join('')||'<li>No breaks scheduled.</li>'}</ul><form><div class="workshop-pair"><label>Break starts<input type="date" name="from" required></label><label>Break ends<input type="date" name="to" required></label></div><label>Reason<input name="reason" maxlength="80" placeholder="Holiday, cup week, midseason break…" required></label><button>Add break</button></form>${draft.skippedDates?.length?`<p>Skipped matchnights: ${draft.skippedDates.map(pause=>`${escape(pause.date)} (${pause.reasons.map(escape).join(', ')})`).join(' · ')}</p>`:''}`;
  breaks.querySelector('form').addEventListener('submit',event=>{event.preventDefault();try{updateLeague(index,{...settings,breaks:[...(settings.breaks||[]),Object.fromEntries(new FormData(event.target))]});}catch(error){report(error.message);}});
  breaks.querySelectorAll('[data-remove-break]').forEach(button=>button.addEventListener('click',()=>{try{updateLeague(index,{...settings,breaks:(settings.breaks||[]).filter((_,pauseIndex)=>pauseIndex!==Number(button.dataset.removeBreak))});}catch(error){report(error.message);}}));
  section.append(breaks);card.querySelector('p').after(section);
  renderLeagueWindows(card,index,draft,updateWindows,report);
 });
}
