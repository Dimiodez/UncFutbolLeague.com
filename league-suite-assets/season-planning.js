const endpoint='/api/league-suite/season-planning';
export async function planningRequest(body){
 const response=await fetch(endpoint,{cache:'no-store',signal:AbortSignal.timeout(20000),...(body?{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)}:{})});
 let data;
 try{data=await response.json();}catch{throw Error('Shared seasons could not be loaded. Reload to retry.');}
 if(!response.ok)throw Error(data.error||'Shared season request failed. Reload to retry.');
 return data;
}

export const planningSeasons=new Map();
const records=new Map();
const baselines=new Map();
export function rememberPlan(draft){baselines.set(draft.settings.workspaceId,JSON.stringify(draftPlan(draft)));draft.settings.sharedPlanDirty=false;}
export function markPlanEdits(draft){const baseline=baselines.get(draft.settings.workspaceId);if(baseline)draft.settings.sharedPlanDirty=baseline!==JSON.stringify(draftPlan(draft));}
export function findPlanningSeason(name){
 return [...planningSeasons.values()].find(season=>season.name.toLowerCase()===name.trim().toLowerCase());
}
export async function saveSeason(name,previous){
 const trimmed=name.trim();
 if(!trimmed||trimmed.length>80)throw Error('Enter a season name up to 80 characters.');
 const result=await planningRequest({action:'season',name:trimmed,id:previous?.id||crypto.randomUUID(),revision:previous?.revision||0});
 const season={...result,name:trimmed};
 planningSeasons.set(season.id,season);
 return season;
}
export function draftPlan(draft){
 const {sharedPlanRevision,sharedPlanDirty,...settings}=draft.settings;
 return {settings,registrationOpen:draft.registrationOpen,scheduleGenerated:draft.scheduleGenerated};
}
export function sharedRecord(draft){return records.get(draft.settings.workspaceId);}
export async function savePlan(draft,season){
 if(!season)throw Error('Create a shared season first.');
 if(draft.acceptedResults?.length||draft.pendingResults?.length)throw Error('Use the results workspace for a league with match records.');
 const id=draft.settings.workspaceId;
 for(const team of draft.settings.teams){
  if(!team.remoteTeamId&&!team.seasonTeamKey)team.seasonTeamKey=crypto.randomUUID();
 }
 const payload=draftPlan(draft);
 const result=await planningRequest({action:'league',id,revision:draft.settings.sharedPlanRevision||0,seasonId:season.id,draft:payload});
 records.set(id,{...result,season_id:season.id,draft:payload});
 baselines.set(id,JSON.stringify(payload));
 markPlanEdits(draft);
 return result.revision;
}
export async function loadPlanning(){
 const data=await planningRequest();
 if(!Array.isArray(data.seasons)||!Array.isArray(data.leagues))throw Error('Shared season list unavailable. Reload to retry.');
 for(const s of data.seasons)planningSeasons.set(s.id,s);
 for(const row of data.leagues)records.set(row.id,row);
 return data;
}
export function sharedControls(host,draft,commit,discard){
 if(draft.settings.trialSchedule||draft.settings.serverLeagueId||draft.settings.collectionEnabled)return;
 const season=findPlanningSeason(draft.settings.season);
 if(!season)return;
 const record=sharedRecord(draft);
 const panel=document.createElement('section');panel.className='rule-card';
 const label=document.createElement('p');label.setAttribute('role','status');
 label.textContent=record?'Shared season · '+season.name+' · Revision '+record.revision+'. Save applied changes here for the other admins.':'This league is on this device. Share it with the season admins.';
 const button=document.createElement('button');button.type='button';button.className='button button-primary';
 button.textContent=record?'Save changes for all admins':'Share league with admins';
 button.onclick=async()=>{
  button.disabled=true;
  try{
   if(host.querySelector('form[data-unsaved="true"]'))throw Error('Apply or cancel the open form before saving the league.');
   await commit(season);
   label.textContent='Saved for all League Suite admins.';
  }catch(error){label.textContent=error.message;}finally{button.disabled=false;}
 };
 panel.append(label,button);
 if(record&&draft.settings.sharedPlanRevision!==record.revision){
  label.textContent='Another admin updated this league. Your edits are saved on this device. Download a draft backup before loading the shared copy.';
  button.disabled=true;
  const reload=document.createElement('button');reload.type='button';reload.textContent='Load shared copy';
  reload.onclick=()=>{if(confirm('Replace your local edits with the shared league?'))discard(record);};
  panel.append(reload);
 }host.querySelector('.league-page-hero').after(panel);
}
export function seasonControls(host,onCreate,onRename){
 const panel=document.createElement('details');panel.className='rule-card';panel.dataset.seasonDirectory='';
 const summary=document.createElement('summary');summary.textContent='Shared seasons';
 const list=document.createElement('div'),status=document.createElement('p');status.setAttribute('role','status');
 for(const season of planningSeasons.values()){
  const row=document.createElement('div'),name=document.createElement('strong'),button=document.createElement('button');
  name.textContent=season.name;button.type='button';button.textContent='Rename season';button.onclick=async()=>{
   const value=window.prompt('New name for '+season.name,season.name);if(!value||value.trim()===season.name)return;
   button.disabled=true;try{await onRename(value,season);}catch(error){status.textContent=error.message;}finally{button.disabled=false;}
  };row.append(name,' ',button);list.append(row);
 }
 const form=document.createElement('form');
 form.innerHTML='<label>New season name<input name="name" maxlength="80" required></label><button type="submit">Create shared season</button>';
 form.onsubmit=async event=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;try{await onCreate(form.elements.name.value);}catch(error){status.textContent=error.message;}finally{button.disabled=false;}};
 panel.append(summary,list,form,status);host.replaceChildren(panel);
}
