import {planningRequest} from './season-planning.js';
import {rosterDefaults} from './competition-rules.js';
const records=new Map();
export function setSeries(rows=[]){records.clear();for(const row of rows)records.set(row.series,row);}
export function installDefaultsPicker(form){
 const label=document.createElement('label');
 label.dataset.wizardPart='0';label.dataset.seriesPicker='';
 label.innerHTML='Start with competition defaults<select><option value="">Choose settings manually</option></select>';
 const select=label.querySelector('select');
 for(const row of records.values())if(row.defaults)select.add(new Option(row.series+' defaults',row.series));
 if(select.options.length===1)return;
 form.elements.league.closest('label').after(label);
 select.onchange=()=>{
  const defaults=records.get(select.value)?.defaults;if(!defaults)return;
  const fields=form.elements;
  fields.format.value=defaults.format;fields.format.dispatchEvent(new Event('change'));
  for(const [key,value] of Object.entries(defaults)){
   if(!fields[key]||key==='format')continue;
   if(fields[key].type==='checkbox')fields[key].checked=value;else fields[key].value=value;
  }
  const rules=defaults.competitionRules||{},roster=rules.roster||rosterDefaults(defaults.format);
  fields.rosterMin.value=roster.min;fields.maxTeamSize.value=rules.roster?.max??defaults.maxTeamSize??roster.max;
  for(const key of ['signing','managerRelease','selfRelease'])fields[key].value=roster[key];
  fields.pointsSystem.value=rules.pointsSystem||'overtime';fields.forfeitScore.value=rules.forfeitScore??3;fields.statsLockHours.value=rules.statsLockHours??'';
  fields.matchnightCount.dispatchEvent(new Event('change'));fields.size.dispatchEvent(new Event('input'));
  form.dispatchEvent(new Event('input',{bubbles:true}));
 };
}
export function seriesControls(host,draft){
 const s=draft.settings,id=s.serverLeagueId||s.trialSchedule||s.workspaceId;
 if(!id||!(s.sharedPlanRevision||s.collectionEnabled||s.trialSchedule))return;
 const key=s.internationalSchedule||s.competitionKind==='international'?'international':s.format;
 if(!['6v6','10v10','international'].includes(key))return;
 const panel=document.createElement('details');panel.className='rule-card';
 panel.innerHTML='<summary>Competition defaults & active season</summary><p>Save the shared playing, roster and matchnight settings for future seasons. New teams start with empty rosters.</p><button type="button" data-defaults>Save as competition defaults</button><p data-current></p><button type="button" data-active></button><p role="status"></p>';
 const defaults=panel.querySelector('[data-defaults]'),active=panel.querySelector('[data-active]'),status=panel.querySelector('[role=status]');
 const current=()=>records.get(key)||{revision:0};
 function render(){
  const selected=current().active_league===id;
  panel.querySelector('[data-current]').textContent=selected?'This is the published season for this competition.':'Publish this season as the current '+key+' competition on the player site.';
  active.textContent=selected?'Unpublish active season':'Publish as active season';
 }
 async function save(action){
  if(s.sharedPlanDirty){status.textContent='Save changes for all admins first.';return;}
  defaults.disabled=active.disabled=true;
  try{
   const row=current(),data=await planningRequest({action,id,revision:row.revision});
   records.set(key,{...row,revision:data.revision,...(action==='series-defaults'?{defaults:data.defaults}:{active_league:data.activeLeague})});
   status.textContent=action==='series-defaults'?'Competition defaults saved.':'Public active season updated.';render();
   const builder=document.querySelector('#league-builder');
   builder.querySelector('[data-series-picker]')?.remove();installDefaultsPicker(builder);
  }catch(error){status.textContent=error.message;}finally{defaults.disabled=active.disabled=false;}
 }
 defaults.onclick=()=>save('series-defaults');
 active.onclick=()=>{const selected=current().active_league===id;if(confirm((selected?'Deactivate ':'Publish as the current competition for players: ')+s.league+' · '+s.season+'?'))save(selected?'series-clear':'series-activate');};
 render();host.append(panel);
}
