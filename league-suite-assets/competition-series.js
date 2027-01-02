import {planningRequest} from './season-planning.js';
import {rosterDefaults} from './competition-rules.js';
import {leagueDivisions} from './league-engine.js';
import {matchTeamReadiness} from './league-team-readiness.js?v=registration2';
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
  fields.divisionMode?.dispatchEvent(new Event('change'));
  fields.matchnightCount.dispatchEvent(new Event('change'));fields.size.dispatchEvent(new Event('input'));
  form.dispatchEvent(new Event('input',{bubbles:true}));
 };
}
function readinessItems(draft,row,teamRows,background){
 const s=draft.settings,teams=s.teams||[],fixtures=draft.fixtures||[];
 const groups=leagueDivisions(s);
 const links=teams.filter(team=>team.eaClubId).length;
 const worker=row||background;
 const feeds=teams.filter(team=>worker?.health?.openingCheck?.clubs?.[team.eaClubId]?.available).length;
 const heartbeat=Date.parse(String(worker?.checked_at||'').replace(/ (\d{2}:)/,'T$1')+(worker?.checked_at&&!/[zZ]|[+-]\d\d:\d\d$/.test(worker.checked_at)?'Z':''));
 const rows=teamRows?.map?teams.map(team=>matchTeamReadiness(teamRows,team)):null;
 const managers=rows?.filter(team=>team?.managers?.length).length;
 const min=s.competitionRules?.roster?.min??1,max=s.competitionRules?.roster?.max??s.maxTeamSize;
 const filled=rows?.filter(team=>team?.roster>=min&&team?.roster<=max).length;
 return [
  [!s.sharedPlanDirty,'Saved setup',s.sharedPlanDirty?'Save changes for all admins.':'Shared league settings available.'],
  [teams.length>=(groups.length?6:3)&&groups.every(group=>group.teamIds.length>=3),'Team entries',teams.length+' clubs entered'+(groups.length?' · '+groups.map(group=>group.label+' '+group.teamIds.length).join(' / '):'')],
  [!!teams.length&&managers===teams.length,'Manager access',rows?managers+' of '+teams.length+' clubs have managers.':teamRows===false?'Team readiness could not be loaded.':'Open this checklist to check manager access.'],
  [!!teams.length&&filled===teams.length,'Roster size',rows?filled+' of '+teams.length+' clubs have '+min+'–'+max+' players.':teamRows===false?'Roster counts could not be loaded.':'Open this checklist to check roster counts.'],
  [fixtures.length>0&&fixtures.every(f=>!f.datePending&&Number.isFinite(f.startsAt)),'Fixtures and kickoffs',fixtures.length?fixtures.length+' fixtures · '+fixtures.filter(f=>f.datePending||!Number.isFinite(f.startsAt)).length+' without a kickoff.':'Generate fixtures after team registration closes.'],
  [!!teams.length&&links===teams.length,'EA club IDs',links+' of '+teams.length+' clubs linked.'],
  [!!worker?.enabled&&Date.now()-heartbeat<=20*60000&&!worker.health?.error&&worker.health?.upstreamStatus!=='failed','EA worker',worker?.enabled?'Last heartbeat '+(Number.isFinite(heartbeat)?new Date(heartbeat).toLocaleString():'pending')+'.':'Enable background checks in Matches.'],
  [!!teams.length&&feeds===teams.length,'EA friendly feeds',feeds+' of '+teams.length+' clubs verified. Run the EA feed check in Matches.']
 ];
}

export function seriesControls(host,draft,getCollector,getBackground=()=>null){
 const s=draft.settings,id=s.serverLeagueId||s.trialSchedule||s.workspaceId;
 if(!id||!(s.sharedPlanRevision||s.collectionEnabled||s.trialSchedule))return;
 const key=s.internationalSchedule||s.competitionKind==='international'?'international':s.format;
 if(!['6v6','10v10','international'].includes(key))return;
 const panel=document.createElement('details');panel.className='rule-card';
 panel.innerHTML='<summary>Publish season &amp; opening checklist</summary><div data-readiness-checklist><h3>Opening readiness</h3><p>You can publish for registration while matchnight checks are still pending.</p><ul></ul><button type="button" data-check-teams>Refresh team readiness</button></div><h3>Competition defaults</h3><p>Save the shared playing, roster and matchnight settings for future seasons. New teams start with empty rosters.</p><button type="button" data-defaults>Save as competition defaults</button><p data-current></p><button type="button" data-active></button><p role="status"></p>';
 const defaults=panel.querySelector('[data-defaults]'),active=panel.querySelector('[data-active]'),status=panel.querySelector('[role=status]');
 const current=()=>records.get(key)||{revision:0};
 const list=panel.querySelector('[data-readiness-checklist] ul'),refresh=panel.querySelector('[data-check-teams]');
 let teamRows;
 function renderChecklist(){
  list.replaceChildren(...readinessItems(draft,getCollector(),teamRows,getBackground()).map(([done,label,detail])=>{
   const item=document.createElement('li'),title=document.createElement('strong');
   title.textContent=(done?'Ready · ':'Check · ')+label;
   item.append(title,document.createTextNode(' — '+detail));
   return item;
  }));
 }
 async function checkTeams(){
  if(refresh.disabled)return;
  refresh.disabled=true;
  try{
   const url='/api/league-suite/team-readiness?league='+encodeURIComponent(id)+(s.inviteBoardId?'&board='+encodeURIComponent(s.inviteBoardId):'');
   const response=await fetch(url,{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error();
   teamRows=(await response.json()).teams;
  }catch{teamRows=false;}
  finally{refresh.disabled=false;renderChecklist();}
 }
 panel.ontoggle=()=>{if(panel.open){renderChecklist();if(teamRows===undefined)checkTeams();}};
 refresh.onclick=checkTeams;
 renderChecklist();
 function render(){
  const selected=current().active_league===id;
  panel.querySelector('[data-current]').textContent=selected?'This is the published season for this competition.':'Publish this season as the current '+key+' competition on the player site.';
  panel.querySelector('[data-public-season]')?.remove();
  if(selected){
   const publicLink=document.createElement('a');
   publicLink.dataset.publicSeason='';
   publicLink.href='/season?series='+key;
   publicLink.textContent='Open public season →';
   panel.querySelector('[data-current]').after(publicLink);
  }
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
 active.onclick=()=>{
  const selected=current().active_league===id;
  const missing=readinessItems(draft,getCollector(),teamRows).filter(([done])=>!done).map(([,label])=>label);
  const message=(selected?'Deactivate ':'Publish as the current competition for players: ')+s.league+' · '+s.season+'?';
  if(confirm(message+(!selected&&missing.length?'\n\nChecks still pending: '+missing.join(', ')+'.':'')))save(selected?'series-clear':'series-activate');
 };
 render();host.append(panel);
}
