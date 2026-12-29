import {planningRequest,findPlanningSeason,sharedRecord} from './season-planning.js?v=season-team-access1';

export function renderFixtureScheduleEditor(host,draft){
 const s=draft.settings,id=s.serverLeagueId||s.workspaceId;
 if(!id||!draft.scheduleGenerated||!['6v6','10v10'].includes(s.format)||s.trialSchedule||s.vaSchedule||s.internationalSchedule)return;
 const season=sharedRecord(draft)?.season_id||findPlanningSeason(s.season||'')?.id;
 if(season!=='season-3')return;
 const panel=document.createElement('details');
 panel.className='rule-card fixture-schedule-editor';
 panel.innerHTML=`<summary><strong>Reschedule fixtures</strong></summary>
 <form style="display:grid;gap:.8rem;max-width:50rem;min-width:0;margin-top:1rem">
 <fieldset style="display:grid;gap:.75rem;min-width:0;border:0;padding:0;margin:0">
 <label>Change scope<select name="scope"><option value="fixture">One fixture</option><option value="league">Remaining league schedule</option></select></label>
 <div data-single><label>Fixture<select name="fixtureId" style="width:100%;max-width:100%"></select></label>
 <div style="display:flex;flex-wrap:wrap;gap:.8rem"><label>New date<input type="date" name="date" required></label><label>Local kickoff<input type="time" name="time" required></label></div></div>
 <div data-bulk hidden><label>Shift by days<input type="number" min="-365" max="365" step="1" name="days" value="7"></label><small>Use a positive number for later or a negative number for earlier. This moves every upcoming fixture except games with a saved result or a result under review.</small></div>
 <small data-zone></small><div><button type="submit">Preview changes</button></div>
 </fieldset><div data-preview></div><div><button type="button" data-publish hidden>Publish schedule change</button> <button type="button" data-reload hidden>Reload schedule</button></div><p role="status" aria-live="polite"></p></form>`;
 host.prepend(panel);
 const form=panel.querySelector('form'),field=form.elements,status=form.querySelector('[role=status]'),preview=form.querySelector('[data-preview]'),publish=form.querySelector('[data-publish]'),reload=form.querySelector('[data-reload]'),fieldset=form.querySelector('fieldset');
 let state,confirmation,busy=false;
 const stamp=at=>new Intl.DateTimeFormat('en-US',{timeZone:state.zone,weekday:'short',month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(at);
 function clear(){confirmation=null;publish.hidden=true;preview.replaceChildren();status.textContent='';}
 function resetKickoff(){
  const f=state?.fixtures.find(item=>item.id===field.fixtureId.value);
  if(f){field.date.value=f.date;field.time.value=new Intl.DateTimeFormat('en-GB',{timeZone:state.zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(f.at);}
 }
 function switchScope(){
  const bulk=field.scope.value==='league';
  form.querySelector('[data-single]').hidden=bulk;form.querySelector('[data-bulk]').hidden=!bulk;
  for(const control of [field.fixtureId,field.date,field.time])control.disabled=bulk;
  field.days.disabled=!bulk;
 }
 async function read(){
  if(busy)return;
  clear();fieldset.disabled=true;reload.hidden=true;busy=true;status.textContent='Loading shared fixtures…';
  try{
   state=await planningRequest({action:'schedule-read',id,revision:0});
   field.fixtureId.replaceChildren(...state.fixtures.map(f=>new Option('Round '+f.round+' · '+f.home+' vs '+f.away+' · '+stamp(f.at),f.id)));
   resetKickoff();switchScope();fieldset.disabled=!state.fixtures.length;
   form.querySelector('[data-zone]').textContent='League time zone · '+state.zone;
   status.textContent=state.fixtures.length?'':'All fixtures have a saved result or are under review.';
  }catch(e){status.textContent=e.message;reload.hidden=false;}finally{busy=false;}
 }
 panel.ontoggle=()=>{if(panel.open&&!state){if(s.sharedPlanDirty){fieldset.disabled=true;status.textContent='Save your shared league edits, then reopen the schedule.';}else read();}};
 form.oninput=()=>{clear();form.dataset.unsaved='true';};
 form.onchange=e=>{clear();if(e.target===field.scope)switchScope();if(e.target===field.fixtureId)resetKickoff();};
 const line=(parent,text)=>{const p=document.createElement('p');p.textContent=text;parent.append(p);};
 async function submit(save){
  if(busy||!state)return;
  const scope=field.scope.value,body={id,scope,revision:state.revision,source:state.source,...(scope==='league'?{days:Number(field.days.value)}:{fixtureId:field.fixtureId.value,date:field.date.value,time:field.time.value})};
  busy=true;fieldset.disabled=true;publish.disabled=true;reload.hidden=true;
  try{
   const result=await planningRequest({...body,action:save?'schedule-publish':'schedule-preview',confirmation});
   if(save){
    clear();status.textContent='Published '+result.count+' fixture change'+(result.count===1?'':'s')+'. Reload to see the updated calendar.';
    delete form.dataset.unsaved;reload.hidden=false;return;
   }
   clear();confirmation=result.confirmation;
   const count=result.changes.length,box=document.createElement(count>1?'details':'div');
   if(count>1){const summary=document.createElement('summary');summary.textContent='Review '+count+' fixture changes';box.append(summary);}
   for(const c of result.changes)line(box,c.home+' vs '+c.away+' · '+stamp(c.before)+' → '+stamp(c.after));
   preview.append(box);
   for(const d of result.deadlines)line(preview,'Gameweek '+d.week+' Pick’ems · '+(d.closed?'Already locked':d.before===d.after?'Lock stays at '+stamp(d.after*1000):'Lock moves from '+stamp(d.before*1000)+' to '+stamp(d.after*1000)));
   publish.hidden=false;form.dataset.unsaved='true';status.textContent='Preview ready. Publish to apply.';
  }catch(e){clear();status.textContent=e.message;reload.hidden=false;}
  finally{busy=false;publish.disabled=false;fieldset.disabled=save&&reload.hidden===false&&status.textContent.startsWith('Published');}
 }
 form.onsubmit=e=>{e.preventDefault();submit(false);};publish.onclick=()=>submit(true);
 reload.onclick=()=>{if(fieldset.disabled&&state){delete form.dataset.unsaved;location.reload();}else read();};
}
