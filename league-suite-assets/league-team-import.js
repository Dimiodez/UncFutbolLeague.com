import {leagueStandings} from './league-results.js';
import {registerLeagueTeam,registrationAllowed,buildLeagueSchedule,leagueDivisions} from './league-engine.js';
import {registrationSources,registrationSource} from './league-season-rollover.js?v=team-only1';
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

function promotionAssignments(draft){
 if(draft.settings.divisionMode!=='promotion-relegation'||!draft.fixtures?.length)return null;
 const accepted=new Set((draft.acceptedResults||[]).map(result=>result.fixtureId));
 if(!draft.fixtures.every(fixture=>accepted.has(fixture.id)))return null;
 const places=draft.settings.promotionPlaces??1;
 const standings=leagueStandings(draft);
 const upper=new Set(standings.filter(team=>draft.settings.teams.find(t=>t.id===team.id)?.division==='upper').slice(-places).map(team=>team.id));
 const lower=new Set(standings.filter(team=>draft.settings.teams.find(t=>t.id===team.id)?.division==='lower').slice(0,places).map(team=>team.id));
 return Object.fromEntries(draft.settings.teams.map(team=>[team.id,upper.has(team.id)?'lower':lower.has(team.id)?'upper':team.division]));
}
const sourceSettings=draft=>{
 const proposedDivisions=promotionAssignments(draft);
 return proposedDivisions?{...draft.settings,proposedDivisions}:draft.settings;
};

export function earlierLeagues(target,drafts,shared){
 // Use the saved shared teams, including inactive collectors, over this device's trial seed.
 const sources=[...shared.values()].map(({draft})=>sourceSettings({
  ...draft,fixtures:draft.settings.divisionMode==='promotion-relegation'?buildLeagueSchedule(draft.settings).fixtures:[]
 }));
 for(const {settings:s} of drafts){
  if(shared.has(sharedId(s))||s.trialSchedule&&!s.vaSchedule)continue;
  sources.push(sourceSettings(drafts.find(draft=>draft.settings===s)));
 }
 return sources.filter(s=>compatible(target.settings,s))
  .sort((a,b)=>b.startDate.localeCompare(a.startDate));
}

export function importOptions(target,source){
 const existing=target.settings.teams;
 const groups=leagueDivisions(target.settings);
 return source.teams.map(team=>{
  const change=team.eaClubReplacement;
  const current=change&&change.from<=target.settings.startDate;
  const name=(current?change.name:team.name).trim();
  const eaClubId=String(current&&team.eaClubId===change.previousId?'':team.eaClubId||'').trim();
  const duplicate=existing.some(t=>nameKey(t.name)===nameKey(name)||eaClubId&&String(t.eaClubId)===eaClubId);
  const proposed=source.proposedDivisions?.[team.id]||team.division;
  const group=groups.find(group=>group.id===proposed);
  const division=group?.id;
  return {id:team.id,name,eaClubId,duplicate,...(division?{division,divisionLabel:group.label,moving:division!==team.division}:{})};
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
  const boards=new Map();
  const form=document.createElement('form');
  // Selection is temporary. Keep the workspace save indicator for actual edits.
  form.addEventListener('input',event=>event.stopPropagation());
  form.innerHTML=`<label>Previous league<select name="source">${sources.map((s,i)=>`<option value="${i}">${escape(seasonName(s))} · ${escape(s.trialSchedule?'UFL '+s.format:s.league)} (${s.teams.length})</option>`).join('')}</select></label><button data-boards type="button">Find previous registration boards</button>
   <p>Copy team names and EA club IDs into <strong>${escape(target.settings.league)} · ${escape(target.settings.season)}</strong>. Check the IDs and division assignments before scheduling. Completed tier standings suggest promotions and relegations when available. Managers, players and results stay in the original season.</p>
   <label class="import-choice"><input type="checkbox" data-all> Select all available teams</label>
   <div class="import-options"></div><p role="status"></p><button type="submit" class="button button-primary" disabled>Import selected teams</button>`;
  area.replaceChildren(form);
  const select=form.elements.source,all=form.querySelector('[data-all]'),list=form.querySelector('.import-options'),status=form.querySelector('[role=status]'),submit=form.querySelector('[type=submit]');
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
   if(!source()){list.replaceChildren();update();status.textContent='Choose an earlier league or find a registration board.';return;}
   list.innerHTML=importOptions(target,source()).map(t=>`<label class="import-choice"><input type="checkbox" value="${escape(t.id)}" ${t.duplicate?'disabled':''}><span>${escape(t.name)}<small>${t.duplicate?'Already in this league':t.eaClubId?'EA '+escape(t.eaClubId):'EA club ID needed'}${t.divisionLabel?' · '+escape(t.divisionLabel)+(t.moving?' (suggested move)':''):''}</small></span></label>`).join('');
   update();
  };
  select.onchange=async()=>{
   const value=select.value,board=boards.get(value);
   if(!board||sources[value]){show();return;}
   show();status.textContent='Loading approved teams…';
   try{sources[value]=await registrationSource(board);if(select.value===value)show();}
   catch(error){if(select.value===value)status.textContent=error.message;}
  };
  const lookup=form.querySelector('[data-boards]');
  lookup.onclick=async()=>{
   lookup.disabled=true;
   try{
    const previous=await registrationSources(target.settings);
    for(const b of previous){
     const value=String(sources.length);sources.push(null);boards.set(value,b);
     select.add(new Option(b.settings.season+' · '+b.settings.league+' (registrations)',value));
    }
    if(previous.length){select.value=[...boards.keys()][0];await select.onchange();}
    else status.textContent='No earlier registration boards for this season and format.';
   }catch(error){status.textContent=error.message;lookup.disabled=false;}
  };
  list.onchange=update;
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
