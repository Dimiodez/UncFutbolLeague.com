import {validateCompetitionRules,rosterDefaults} from './competition-rules.js';

function installRosterFields(form,rules,settings,creating){
 const fields=form.elements.pointsSystem.closest('[data-comp-fields]');
 const policy=rules.roster||rosterDefaults(settings.format||form.elements.format?.value);
 const group=document.createElement('fieldset');
 group.innerHTML='<legend>Season roster rules</legend><label>Minimum roster<input type="number" name="rosterMin" min="1" max="100" required></label>';
 if(!creating)group.insertAdjacentHTML('beforeend','<label>Maximum roster<input type="number" name="rosterMax" min="1" max="100" required></label>');
 for(const [key,label] of [['signing','Midseason signings'],['managerRelease','Manager releases'],['selfRelease','Player self-releases']]){
  group.insertAdjacentHTML('beforeend','<label>'+label+'<select name="'+key+'"><option value="window">During transfer windows</option><option value="always">Any time</option><option value="closed">Closed</option></select></label>');
  group.querySelector('[name="'+key+'"]').value=policy[key];
 }
 group.insertAdjacentHTML('beforeend','<small>Players can join during initial registration. Afterward the midseason signing rule applies.</small>');
 fields.append(group);
 form.elements.rosterMin.value=policy.min;
 if(!creating)form.elements.rosterMax.value=rules.roster?.max??settings.maxTeamSize??policy.max;
 else{
  const apply=()=>{const defaults=rosterDefaults(form.elements.format.value);form.elements.rosterMin.value=defaults.min;form.elements.maxTeamSize.value=defaults.max;};
  form.elements.format.addEventListener('change',apply);apply();
 }
}
export function installCompetitionFields(form,rules={},creating=false,settings={}){
 const fields=document.createElement('div');fields.className='workshop-pair';fields.dataset.compFields='';
 fields.innerHTML='<label>Points system<select name="pointsSystem"><option value="overtime">3/2/1/0 · Regulation and overtime</option><option value="standard">3/1/0 · Win, draw, loss</option></select><small>A regulation draw gives each team one point under either preset.</small></label><label>Forfeit win score<input name="forfeitScore" type="number" min="1" max="100" required><small>The forfeiting team scores zero.</small></label><label>Player stats lock (hours)<input name="statsLockHours" type="number" min="0" step="1" placeholder="Off"><small>Hours from first posting the accepted result. Staff can correct stats afterward. Zero locks immediately.</small></label>';
 const dates=document.createElement('label');dates.dataset.compFields='';dates.innerHTML='Season end date<input type="date" name="endDate"><small>Optional. Rescheduled fixtures can extend beyond this date.</small>';
 if(creating){form.elements.startDate.closest('label').parentElement.after(dates);form.elements.format.closest('label').parentElement.after(fields);}
 else form.append(dates,fields);
 const select=form.elements.pointsSystem;
 if(!creating&&(!rules.pointsSystem||rules.pointsSystem==='existing'))select.add(new Option('Keep existing scoring rules','existing'),0);
 select.value=rules.pointsSystem||(creating?'overtime':'existing');
 form.elements.forfeitScore.value=rules.forfeitScore??3;
 form.elements.statsLockHours.value=rules.statsLockHours??'';
 form.elements.endDate.value=rules.endDate||'';
 if(creating||settings.sharedPlanRevision||rules.roster)installRosterFields(form,rules,settings,creating);
}
export function readCompetitionRules(form,startDate){
 const values=Object.fromEntries(['endDate','forfeitScore','statsLockHours','pointsSystem'].map(key=>[key,form.elements[key].value]));
 const fields=form.elements;
 if(fields.rosterMin)values.roster={min:Number(fields.rosterMin.value),max:Number((fields.rosterMax||fields.maxTeamSize).value),signing:fields.signing.value,managerRelease:fields.managerRelease.value,selfRelease:fields.selfRelease.value};
 return validateCompetitionRules(values,startDate);
}
export function competitionEditor(host,draft,commit){
 const section=document.createElement('details');section.className='rule-card';section.innerHTML='<summary>Competition settings</summary><form></form><p role="status"></p>';
 const form=section.querySelector('form'),status=section.querySelector('[role=status]');
 installCompetitionFields(form,draft.settings.competitionRules,false,draft.settings);
 const note=document.createElement('p');note.textContent='Changing the points system recalculates standings for all accepted results in this competition.';
 const save=document.createElement('button');save.type='submit';save.textContent='Save competition settings';form.append(note,save);
 form.oninput=()=>{form.dataset.unsaved='true';};
 form.onsubmit=async event=>{event.preventDefault();save.disabled=true;try{
  const rules=readCompetitionRules(form,draft.settings.startDate);
  const message=await commit(rules);delete form.dataset.unsaved;status.textContent=message;
 }catch(error){status.textContent=error.message;}finally{save.disabled=false;}};
 host.prepend(section);
}
