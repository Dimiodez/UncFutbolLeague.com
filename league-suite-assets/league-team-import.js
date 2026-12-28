import {registerLeagueTeam,registrationAllowed} from './league-engine.js';
import {escape} from './league-workspace-status.js';

const seasonName=s=>s.season.trim().replace(/\s*·\s*EA Test$/i,'').trim();
const international=s=>Boolean(s.internationalSchedule||s.competitionKind==='international');
const nameKey=name=>name.trim().toLowerCase();
const sharedId=s=>s.serverLeagueId||s.trialSchedule;

function compatible(to,s){
 return s!==to&&(!sharedId(to)||sharedId(s)!==sharedId(to))&&s.teams.length&&
  s.format===to.format&&s.size===to.size&&international(s)===international(to)&&
  s.startDate<to.startDate&&nameKey(seasonName(s))!==nameKey(seasonName(to));
}

export function earlierLeagues(target,drafts,shared){
 // Use the saved shared teams, including inactive collectors, over this device's trial seed.
 const sources=[...shared.values()].map(row=>row.draft.settings);
 for(const {settings:s} of drafts){
  if(shared.has(sharedId(s))||s.trialSchedule&&!s.vaSchedule)continue;
  sources.push(s);
 }
 return sources.filter(s=>compatible(target.settings,s))
  .sort((a,b)=>b.startDate.localeCompare(a.startDate));
}

export function importOptions(target,source){
 const existing=target.settings.teams;
 return source.teams.map(team=>{
  const change=team.eaClubReplacement;
  const current=change&&change.from<=target.settings.startDate;
  const name=(current?change.name:team.name).trim();
  const eaClubId=String(current&&team.eaClubId===change.previousId?'':team.eaClubId||'').trim();
  const duplicate=existing.some(t=>nameKey(t.name)===nameKey(name)||eaClubId&&String(t.eaClubId)===eaClubId);
  return {id:team.id,name,eaClubId,duplicate};
 });
}

export function importSeasonTeams(target,source,ids){
 if(!compatible(target.settings,source))throw Error('Choose a previous season of the same format.');
 if(target.scheduleGenerated||target.fixtures.length||target.acceptedResults?.length||target.pendingResults?.length)throw Error('Only drafts without fixtures or results can import teams.');
 const selected=importOptions(target,source).filter(t=>ids.includes(t.id));
 if(!selected.length||selected.length!==ids.length||selected.some(t=>t.duplicate))throw Error('Review your selection. Choose only teams that are new to this league.');
 // Reuse normal registration checks and fresh IDs. Never reuse a manager, invite or verification.
 return selected.reduce((draft,team)=>registerLeagueTeam(draft,team),target);
}

export function renderTeamImport(host,target,drafts,shared,onSave){
 if(target.scheduleGenerated||target.fixtures.length||target.settings.trialSchedule||target.settings.internationalSchedule)return;
 const panel=document.createElement('details');
 panel.className='rule-card season-team-import';
 panel.innerHTML='<summary>Import teams from a previous season</summary><div data-content></div>';
 host.prepend(panel);
 const area=panel.querySelector('[data-content]');
 panel.ontoggle=()=>{
  if(!panel.open){area.replaceChildren();return;}
  if(!registrationAllowed(target)){area.textContent='Open registration for this league before importing teams.';return;}
  const sources=earlierLeagues(target,drafts,shared);
  if(!sources.length){
   area.textContent='No earlier '+target.settings.format+' teams available. Check that the new league has a different season name and a later start date. Shared leagues load automatically. Open a saved draft to use another local season.';
   return;
  }
  const form=document.createElement('form');
  // Selection is temporary. Keep the workspace save indicator for actual edits.
  form.addEventListener('input',event=>event.stopPropagation());
  form.innerHTML=`<label>Previous league<select name="source">${sources.map((s,i)=>`<option value="${i}">${escape(seasonName(s))} · ${escape(s.trialSchedule?'UFL '+s.format:s.league)} (${s.teams.length})</option>`).join('')}</select></label>
   <p>Copy team names and EA club IDs into <strong>${escape(target.settings.league)} · ${escape(target.settings.season)}</strong>. Check the IDs before scheduling. Managers, players and results stay in the original season.</p>
   <label class="import-choice"><input type="checkbox" data-all> Select all available teams</label>
   <div class="import-options"></div><p role="status"></p><button type="submit" class="button button-primary" disabled>Import selected teams</button>`;
  area.replaceChildren(form);
  const select=form.elements.source,all=form.querySelector('[data-all]'),list=form.querySelector('.import-options'),status=form.querySelector('[role=status]'),submit=form.querySelector('button');
  const source=()=>sources[Number(select.value)];
  const choices=()=>[...list.querySelectorAll('input:enabled')];
  const selected=()=>choices().filter(box=>box.checked).map(box=>box.value);
  const update=()=>{
   const count=selected().length,total=choices().length,room=40-target.settings.teams.length;
   all.disabled=!total;all.checked=!!total&&count===total;all.indeterminate=count>0&&count<total;
   status.textContent=!total?'All teams are already in this league.':count>room?'Only '+room+' more teams fit in this league.':count+' of '+total+' available teams selected';
   submit.disabled=!count||count>room;
   submit.textContent=count?'Import '+count+(count===1?' team':' teams'):'Import selected teams';
   if(count)form.dataset.unsaved='true';else delete form.dataset.unsaved;
  };
  const show=()=>{
   list.innerHTML=importOptions(target,source()).map(t=>`<label class="import-choice"><input type="checkbox" value="${escape(t.id)}" ${t.duplicate?'disabled':''}><span>${escape(t.name)}<small>${t.duplicate?'Already in this league':t.eaClubId?'EA '+escape(t.eaClubId):'EA club ID needed'}</small></span></label>`).join('');
   update();
  };
  select.onchange=show;list.onchange=update;
  all.onchange=()=>{for(const box of choices())box.checked=all.checked;update();};
  form.onsubmit=event=>{
   event.preventDefault();
   try{
    if(host.closest('.league-page').querySelector('form[data-unsaved="true"]:not(.season-team-import form)'))throw Error('Save your other edits before importing teams.');
    const next=importSeasonTeams(target,source(),selected());
    delete form.dataset.unsaved;
    onSave(next);
   }catch(error){update();status.textContent=error.message;}
  };
  show();
 };
}
