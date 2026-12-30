import {leagueWindowState} from './league-engine.js';
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const labels={registration:'Team registration',transfer:'Midseason transfers / substitutes',bye:'League-wide bye',holiday:'Holiday',cup:'Cup break',break:'Other break'};
const moveLabels={signing:'Player signings',managerRelease:'Manager releases',selfRelease:'Player self-releases'};
function transferOptions(){
 return '<details data-transfer-options><summary>Signing and release options for this window</summary>'+Object.entries(moveLabels).map(([key,label])=>
  '<label>'+label+'<select name="window_'+key+'"><option value="">Use season rule</option><option value="allow">Allow in this window</option><option value="block">Block in this window</option></select></label>'
 ).join('')+'<small>Overrides apply only during this window. If windows overlap, a block takes priority.</small></details>';
}
function transferOverrides(form){
 const roster=Object.fromEntries(Object.keys(moveLabels).map(key=>[key,form.elements['window_'+key].value]).filter(([,value])=>value));
 return Object.keys(roster).length?{roster}:{};
}
function showTransferOptions(form,enabled,roster){
 form.querySelector('[data-transfer-options]').hidden=!enabled;
 for(const key of Object.keys(moveLabels)){
  const select=form.elements['window_'+key];
  select.disabled=!enabled;
  if(roster)select.value=roster[key]||'';
 }
}
export function transferOptionsText(window){
 return Object.entries(window?.roster||{}).map(([key,value])=>moveLabels[key]+': '+(value==='allow'?'allow':'block')).join(' · ');
}

function dateOffset(date,days){
 const value=new Date(date+'T12:00:00Z');
 value.setUTCDate(value.getUTCDate()+days);
 return Number.isFinite(+value)?value.toISOString().slice(0,10):'';
}

function bindWindowDates({from,to,days}){
 const syncLength=()=>{
  const length=(Date.parse(to.value)-Date.parse(from.value))/86400000+1;
  days.value=Number.isInteger(length)&&length>0?length:'';
  to.min=from.value;
 };
 from.addEventListener('input',syncLength);
 to.addEventListener('input',syncLength);
 days.addEventListener('input',()=>{
  const length=days.valueAsNumber;
  if(from.value&&Number.isInteger(length)&&length>0)to.value=dateOffset(from.value,length-1);
 });
 return syncLength;
}

export function creationTransferWindow(form){
 const window=form.elements.firstTransferWindow;
 return window?.checked?[{type:'transfer',name:form.elements.transferName.value.trim(),from:form.elements.transferFrom.value,to:form.elements.transferTo.value,...transferOverrides(form)}]:[];
}

export function installTransferWindow(form){
 const box=document.createElement('fieldset');
 box.innerHTML='<legend>Transfer window</legend><label class="workshop-checkbox"><input type="checkbox" name="firstTransferWindow"> Schedule a transfer window now</label><div data-window-dates><label>Window name<input name="transferName" maxlength="80" value="Midseason transfers" required></label><div class="workshop-pair"><label>Opens<input type="date" name="transferFrom" required></label><label>Closes<input type="date" name="transferTo" required></label></div><label>Length in calendar days<input name="transferDays" type="number" min="1"></label>'+transferOptions()+'</div><small>Both dates are included in the league timezone. Add or edit windows after creation in Matches.</small>';
 let anchor=form.elements.spacingMinutes.closest('label');
 if(form.elements.endDate){
  anchor=form.elements.endDate.closest('label');
  while(anchor.parentElement!==form)anchor=anchor.parentElement;
 }
 anchor.after(box);
 const {firstTransferWindow,transferName,transferFrom,transferTo,transferDays,startDate}=form.elements;
 const syncDates=bindWindowDates({from:transferFrom,to:transferTo,days:transferDays});
 const sync=()=>{
  box.querySelector('[data-window-dates]').hidden=!firstTransferWindow.checked;
  for(const input of [transferName,transferFrom,transferTo,transferDays])input.disabled=!firstTransferWindow.checked;
  showTransferOptions(form,firstTransferWindow.checked);
  transferFrom.min=startDate.value;
  syncDates();
 };
 firstTransferWindow.onchange=sync;
 startDate.addEventListener('input',sync);
 sync();
}

export function renderLeagueWindows(card,index,draft,updateLeague,report){
 const settings=draft.settings,windows=settings.windows||[],section=document.createElement('details');section.className='workshop-windows';
 section.innerHTML=`<summary>Registration, transfers & break windows</summary><p>Dates include the whole start and end day in ${escape(settings.timeZone)}. Transfer windows can use season rules or override signing and release permissions. Calendar break windows postpone draft fixtures.</p><ul>${windows.map((window,i)=>`<li><strong>${escape(window.name)}</strong> · ${labels[window.type]} · ${escape(window.from)}–${escape(window.to)} · ${leagueWindowState(window,settings.timeZone)}${window.roster?'<small>'+escape(transferOptionsText(window))+'</small>':''} <button type="button" data-edit-window="${i}">Edit window</button> <button type="button" data-remove-window="${i}">Remove window</button></li>`).join('')||'<li>No dated windows set. Team registration follows the manual Open/Close control.</li>'}</ul><form><label>Window type<select name="type">${Object.entries(labels).map(([value,label])=>`<option value="${value}">${label}</option>`).join('')}</select></label><label>Window name<input name="name" maxlength="80" required placeholder="Winter transfers"></label><div class="workshop-pair"><label>Opens / begins<input type="date" name="from" required></label><label>Closes / ends<input type="date" name="to" required></label></div><label>Length in calendar days<input name="days" type="number" min="1"></label>${transferOptions()}<button type="submit">Add window</button> <button type="button" data-cancel-window hidden>Cancel edit</button></form><p role="status" data-window-status></p>`;
 const form=section.querySelector('form'),{type,name,from,to,days}=form.elements;
 const submit=form.querySelector('[type="submit"]'),cancel=form.querySelector('[data-cancel-window]');
 const syncLength=bindWindowDates({from,to,days});
 let editing=null;
 const updateType=()=>{from.min=type.value==='transfer'?settings.startDate:'';showTransferOptions(form,type.value==='transfer');};
 type.onchange=updateType;
 function select(i){
  editing=i;
  const item=windows[i];
  type.value=item?.type||'registration';
  name.value=item?.name||'';
  from.value=item?.from||'';
  to.value=item?.to||'';
  submit.textContent=item?'Save window':'Add window';
  cancel.hidden=!item;
  updateType();
  showTransferOptions(form,type.value==='transfer',item?.roster||{});
  syncLength();
 }
 const reportHere=message=>{section.querySelector('[data-window-status]').textContent=message;report(message);};
 async function save(next){
  submit.disabled=true;
  try{await updateLeague(index,{...settings,windows:next});}
  catch(error){reportHere(error.message);}
  finally{submit.disabled=false;}
 }
 form.onsubmit=event=>{
  event.preventDefault();
  const next=[...windows],entry={type:type.value,name:name.value.trim(),from:from.value,to:to.value,...(type.value==='transfer'?transferOverrides(form):{})};
  if(editing===null)next.push(entry);else next[editing]=entry;
  save(next);
 };
 section.querySelectorAll('[data-edit-window]').forEach(button=>button.onclick=()=>{select(Number(button.dataset.editWindow));name.focus();});
 section.querySelectorAll('[data-remove-window]').forEach(button=>button.onclick=()=>{
  if(submit.disabled)return;
  save(windows.filter((_,i)=>i!==Number(button.dataset.removeWindow)));
 });
 cancel.onclick=()=>select(null);
 select(null);
 card.querySelector('p').after(section);
}
