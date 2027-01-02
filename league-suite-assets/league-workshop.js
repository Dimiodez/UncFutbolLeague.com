import {creationTransferWindow} from './league-window-controls.js';
import {setSeries,installDefaultsPicker,seriesControls} from './competition-series.js?v=opening-checklist';
import {leagueDivisions,createLeagueDraft,registerLeagueTeam,buildLeagueSchedule,fixtureCandidates,zonedTimestamp,validateScheduleSettings,validateTeamRules,registrationAllowed,upgradeDraftByePolicy} from './league-engine.js?v=season3-divisions';
import {mergeSharedTestDraft} from './league-va-schedule.js';
import {reconcileSharedLeagues} from './league-shared-workspace.js';
import {EA_TRIAL_ID,upgradeTrialClubIds} from './league-ea-trial.js?v=20261016-arsenal1';
import {EA_TEN_TRIAL_ID} from './league-ea-ten-trial.js';
import {validWorkshopTeamId} from './league-team-identity.js';
import {acceptPendingResult,restorePendingResults} from './league-pending-results.js';
import {bindTeamRuleControls,readTeamRuleControls} from './team-rule-controls.js';
import {bindMatchnightControls} from './league-matchnight-controls.js';
import {renderAdministration} from './league-administration.js?v=shared-seasons1';
import {competitionEditor,installCompetitionFields,readCompetitionRules} from './competition-rule-editor.js';
import {renderLeaguePage} from './league-page.js?v=opening-checklist';
import {linkDraftTeamClub} from './league-team-linking.js';
import {eaClubRequest,mountTeamClubSearch} from './league-team-search.js?v=20261112-link1';
import {renderTeamImport} from './league-team-import.js?v=season3-divisions';
import {installInternationalTeamSetup} from './league-international-setup.js?v=20261112-link1';
import {editDraftTeam,removeDraftTeam,updatePageSettings} from './league-page-model.js';
import {acceptFixtureResult,restoreAcceptedResults} from './league-results.js?v=20261016-suite1';
import {enhanceLeagueWorkshop} from './league-workshop-ux.js?v=season2-archived';
import {registrationRequest} from './league-registration-invites.js';
import {installWorkshopBrand} from './league-workshop-brand.js?v=20261206-worker-preview';
import {watchUnsaved,registrationTeamRows} from './league-workspace-status.js?v=20261211-registration';
import {installAccountDrafts} from './league-account-drafts.js';
import {installEaTestLab} from './league-ea-test.js?v=20261015-ux1';
import {correctFixture} from './league-result-corrections.js';
import {workspaceId,workspaceLocation,workspaceUrl} from './workspace-location.js';
import {LEAGUE_TABS} from './league-page-model.js';
const uxStyle=document.createElement('link');uxStyle.rel='stylesheet';uxStyle.href='/league-suite-assets/league-workshop-ux.css?v=creation-guide1';document.head.append(uxStyle);
const clubLinkStyle=document.createElement('link');clubLinkStyle.rel='stylesheet';clubLinkStyle.href='/league-suite-assets/league-team-search.css?v=20261112-link1';document.head.append(clubLinkStyle);
installWorkshopBrand();
installEaTestLab();
const markLocalSaved=watchUnsaved(document.querySelector('main.workshop'));
const form=document.querySelector('#league-builder'),message=document.querySelector('#workshop-message'),root=document.querySelector('#league-drafts'),review=document.querySelector('#candidate-review'),save=document.querySelector('#save-drafts'),download=document.querySelector('#export-drafts');
const escape=value=>String(value??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const KEY='ufl-v2-workshop-drafts-v1';let drafts=[],seasons=[],competitions=[];
import {addDeleteDraft} from './delete-draft-control.js';
import {planningSeasons,findPlanningSeason,saveSeason,savePlan,loadPlanning,rememberPlan,markPlanEdits,sharedControls,seasonControls} from './season-planning.js?v=season-team-access1';
let planningStatus='',planningReady=false;
const deletedDraftIds=new Set();
const directory=document.createElement('div');directory.className='shared-season-directory';
const sharedLeagues=new Map(),backgroundChecks=new Map(),archivedBrowserDrafts=new Map();let syncingShared=false;
const retiredIds=new Set([EA_TRIAL_ID,EA_TEN_TRIAL_ID]);
installInternationalTeamSetup(document.querySelector('#league-drafts').parentElement);
let draftStorageReadable=true;
let activeLeague=null,activeTab='overview',migratedByeCount=0;
const pageHost=document.createElement('section');pageHost.className='league-page';pageHost.hidden=true;
document.querySelector('.workshop-layout').before(message,pageHost);
let accountDrafts;
function persistDrafts(){drafts.forEach(markPlanEdits);localStorage.setItem(KEY,JSON.stringify(draftFile()));markLocalSaved('Browser settings · Saved on this device at '+new Date().toLocaleTimeString());accountDrafts?.changed();}
function pageReport(text){message.textContent=text;const status=pageHost.querySelector('[data-page-status]');if(status)status.textContent=text;}
let pendingCalendarChange=null;
function approveCalendarChange(signature,index){
 if(pendingCalendarChange===signature){pendingCalendarChange=null;return true;}
 pendingCalendarChange=signature;
 const target=activeLeague!==null?pageHost:index===undefined?document.querySelector('#league-overview'):document.querySelector(`#league-${index}`);
 document.querySelectorAll('.calendar-confirmation').forEach(notice=>notice.remove());
 const notice=document.createElement('p');notice.className='calendar-confirmation workshop-warning';notice.setAttribute('role','status');notice.textContent='This will rebuild the draft schedule. Submit the same change again to confirm. Teams and matchups are preserved; no live results are affected.';target.append(notice);
 message.textContent=notice.textContent;return false;
}
form.elements.startDate.value=new Date().toLocaleDateString('en-CA',{timeZone:'America/Chicago'});
installCompetitionFields(form,{},true);
bindTeamRuleControls(form);
bindMatchnightControls(form);
form.elements.format.addEventListener('change',()=>{if(form.elements.format.value!=='Custom'){form.elements.weekday.value=form.elements.format.value==='10v10'?'2':'4';form.elements.weekday.dispatchEvent(new Event('change'));}});
function settingsFrom(values){
 if(values?.inviteBoardId!==undefined&&(typeof values.inviteBoardId!=='string'||!/^[A-Za-z0-9_-]{24}$/.test(values.inviteBoardId)))throw Error('Invalid shared registration board.');
 const officialInvite=typeof values?.managerInviteUrl==='string'&&/^https:\/\/(?:www\.)?uncfutbolleague\.com\/league-join\.html#[A-Za-z0-9_-]{43}$/.test(values.managerInviteUrl);
 if(!officialInvite&&values?.managerInviteUrl!==undefined&&(typeof values.managerInviteUrl!=='string'||!/^https:\/\/(?:[a-zA-Z0-9-]+\.)?ufl-major-update-preview\.pages\.dev\/league-join\.html#[A-Za-z0-9_-]{43}$/.test(values.managerInviteUrl)))throw Error('Invalid preview registration invitation URL.');
 if(!values||typeof values.season!=='string'||typeof values.league!=='string'||!values.season.trim()||!values.league.trim()||values.season.length>80||values.league.length>80)throw Error('Enter a season and league name.');
if(!Array.isArray(values.teams)||values.teams.some(team=>!team.name?.trim()||team.name.length>80||!validWorkshopTeamId(team.id,values.trialSchedule,values.internationalSchedule)||team.eaClubId&&!/^\d{1,20}$/.test(team.eaClubId)))throw Error('Use valid team names and numeric EA club IDs.');
 const ids=values.teams.map(team=>team.eaClubId).filter(Boolean);if(new Set(ids).size!==ids.length)throw Error('Two teams cannot use the same EA club within this league.');
 if(values.pagePublished!==undefined&&typeof values.pagePublished!=='boolean')throw Error('Invalid preview publication state.');
 if(values.pageContent!==undefined){
  if(!values.pageContent||typeof values.pageContent!=='object'||Array.isArray(values.pageContent))throw Error('Invalid league page content.');
  let validated={...values,pageContent:{}};
  for(const [section,content] of Object.entries(values.pageContent)){
   if(!content||typeof content!=='object'||Array.isArray(content)||content.text!==undefined&&typeof content.text!=='string'||content.links!==undefined&&(!Array.isArray(content.links)||content.links.some(link=>typeof link!=='string')))throw Error('Invalid league section content.');
   validated=updatePageSettings(validated,section,{...content,links:(content.links||[]).join('\n')});
  }
  values=validated;
 }
 return validateScheduleSettings({...values,workspaceId:workspaceId(values),byePolicyRevision:2});
}
function renderDrafts({sectionOnly=false}={}){
 history.replaceState(history.state,'',workspaceUrl(location.href,activeLeague===null?null:drafts[activeLeague]?.settings,activeTab));
 pendingCalendarChange=null;
 if(!sectionOnly){
 root.after(review);
 save.disabled=download.disabled=!(drafts.length||archivedBrowserDrafts.size||seasons.length||competitions.length);
 root.innerHTML=drafts.length?drafts.map((draft,index)=>`<article class="card workshop-league"><span class="section-kicker">${escape(draft.settings.season)} · ${escape(draft.settings.format)} · Draft only</span><h2>${escape(draft.settings.league)}</h2><p>${draft.settings.teams.length} teams · ${draft.fixtures.length} fixtures · ${draft.nights.length} nights${draft.scheduleGenerated?' · Fixtures generated':' · Waiting for teams'}</p>${draft.warnings.map(warning=>`<p class="workshop-warning">${escape(warning)}</p>`).join('')}${draft.nights.map(night=>`<details ${night.week===1?'open':''}><summary>Night ${night.week} · ${escape(night.date)}</summary>${night.fixtures.map(fixture=>`<div class="workshop-fixture"><div><strong>${escape(fixture.home.name)} vs ${escape(fixture.away.name)}</strong><time>${escape(new Intl.DateTimeFormat('en-US',{timeZone:globalThis.UFLTime?.zone()||draft.settings.timeZone,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}).format(fixture.startsAt))}</time></div><button data-league="${index}" data-fixture="${escape(fixture.id)}" ${fixture.home.eaClubId&&fixture.away.eaClubId?'':'disabled'}>Check EA candidates</button></div>`).join('')}</details>`).join('')}</article>`).join(''):'<p class="empty-state">Loading shared leagues. You can also create a new draft.</p>';
 root.querySelectorAll('[data-fixture]').forEach(button=>button.addEventListener('click',()=>checkFixture(Number(button.dataset.league),button.dataset.fixture,button)));
 root.querySelectorAll('.workshop-league').forEach((card,index)=>{
  const draft=drafts[index],section=document.createElement('section');section.className='workshop-registration';
  section.innerHTML=`<h3>Teams · Registration ${draft.registrationOpen?'open':'closed'}</h3><p>${draft.scheduleGenerated?'Draft schedule generated. Reopening registration clears it so new teams can be included.':'No schedule yet. Add teams now or return later; at least 3 teams are needed only when generating fixtures.'}</p><ul>${registrationTeamRows(draft.settings.teams)}</ul><form data-register="${index}"><div class="workshop-pair"><label>Team name<input name="name" maxlength="80" required ${draft.registrationOpen?'':'disabled'}></label><label>EA club ID (optional)<input name="eaClubId" inputmode="numeric" pattern="[0-9]{1,20}" ${draft.registrationOpen?'':'disabled'}></label></div><button type="submit" ${draft.registrationOpen?'':'disabled'}>Register team in this draft</button></form><div class="workshop-toolbar"><button data-registration="${index}">${draft.registrationOpen?'Close registration':'Reopen registration'}</button><button data-generate="${index}" ${draft.settings.teams.length<3||draft.registrationOpen?'disabled':''}>${draft.scheduleGenerated?'Regenerate':'Generate'} draft fixtures</button></div><small>Close registration when your teams are ready. Names and IDs entered here do not prove EA ownership or grant manager permissions.</small>`;
  card.querySelector('p').after(section);
  if(!registrationAllowed(draft)){section.querySelectorAll('form input,form button').forEach(control=>control.disabled=true);if(draft.registrationOpen)section.querySelector('h3').textContent='Teams · Outside registration window';}
 });
  root.querySelectorAll('[data-register]').forEach(teamForm=>{
   let selection=null;
   if(!teamForm.elements.name.disabled){const searchArea=mountTeamClubSearch({host:teamForm,name:()=>teamForm.elements.name.value,onLink:async club=>{
    const data=await eaClubRequest('/verify',{club});selection=data.club;teamForm.elements.eaClubId.value=selection.id;
    return `${selection.name} · EA ${selection.id} selected. Register the team below to save this link.`;
   }});const submit=teamForm.querySelector('button[type="submit"]');teamForm.insertBefore(searchArea,submit);
   const manual=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Enter an EA club ID manually (optional)';manual.append(summary,teamForm.elements.eaClubId.closest('label'));teamForm.insertBefore(manual,submit);}
   teamForm.addEventListener('submit',event=>{event.preventDefault();try{
    const index=Number(teamForm.dataset.register);let next=registerLeagueTeam(drafts[index],Object.fromEntries(new FormData(teamForm)));
    if(selection?.id===teamForm.elements.eaClubId.value)next=linkDraftTeamClub(next,next.settings.teams.at(-1).id,selection);
    drafts[index]=next;persistDrafts();renderDrafts();pageReport('Team registered and saved on this device. Save drafts online to continue on another device.');
   }catch(error){message.textContent=error.message;}});
  });
 root.querySelectorAll('[data-registration]').forEach(button=>button.addEventListener('click',async()=>{
  const index=Number(button.dataset.registration),draft=drafts[index];if(!draft.registrationOpen&&draft.scheduleGenerated&&!confirm('Reopen registration and clear this draft schedule? Teams are preserved. No live results are affected.'))return;
  button.disabled=true;try{
   const changed=draft.registrationOpen?{...draft,registrationOpen:false}:createLeagueDraft(draft.settings);
   if(draft.settings.sharedPlanRevision&&!draft.settings.collectionEnabled)changed.settings.sharedPlanRevision=await savePlan(changed,findPlanningSeason(changed.settings.season));
   drafts[index]=changed;review.hidden=true;persistDrafts();renderDrafts();
   if(draft.settings.inviteBoardId){
    try{await registrationRequest({action:'update',boardId:draft.settings.inviteBoardId,settings:draft.settings,open:changed.registrationOpen});}
    catch{pageReport('League registration saved. Use Update invite settings in Teams to retry syncing the signup board.');return;}
   }
   pageReport('Registration updated and saved.');
  }catch(error){button.disabled=false;pageReport(`Registration was not changed: ${error.message}`);}
 }));
 root.querySelectorAll('[data-generate]').forEach(button=>button.addEventListener('click',()=>{try{const index=Number(button.dataset.generate);drafts[index]=buildLeagueSchedule(drafts[index].settings);renderDrafts();pageReport('Draft fixtures generated. Save the schedule for all admins before publishing.');}catch(error){pageReport(error.message);}}));
 renderAdministration({drafts,seasons:[...new Set([...seasons,...[...planningSeasons.values()].map(s=>s.name)])],competitions,updateLeague,updateWindows,addSeason,addCompetition,report:text=>message.textContent=text});
 root.querySelectorAll('[data-registration],[data-generate]').forEach(button=>{const index=Number(button.dataset.registration??button.dataset.generate);if(drafts[index].acceptedResults?.length){button.disabled=true;button.title='Accepted results exist. Export a backup before starting a new season draft.';}});
 root.querySelectorAll('.workshop-league').forEach((card,index)=>{
  const button=document.createElement('button');button.type='button';button.textContent='Open league tabs';button.onclick=()=>{try{persistDrafts();navigateWorkspace(index,'overview');pageHost.scrollIntoView({block:'start'});}catch(error){message.textContent=`Could not save this draft: ${error.message}`;}};card.querySelector('h2').after(button);
  const sharedId=drafts[index].settings.serverLeagueId||drafts[index].settings.trialSchedule;
  if(sharedLeagues.has(sharedId)){const link=document.createElement('a');link.className='button button-secondary';link.href='/league-suite/view?league='+encodeURIComponent(sharedId);link.textContent='View league centre →';button.after(link);}
 });
 }
 if(activeLeague!==null&&!drafts[activeLeague])activeLeague=null;
 document.querySelector('.workshop-layout').hidden=activeLeague!==null;
 document.querySelector('#league-overview').hidden=activeLeague!==null;
 pageHost.hidden=activeLeague===null;
 if(activeLeague===null){pageHost.querySelectorAll('form[data-unsaved]').forEach(form=>delete form.dataset.unsaved);pageHost.hasUnsavedWorkspace=()=>false;}
 if(activeLeague!==null){
  const index=activeLeague;
  renderLeaguePage({host:pageHost,card:root.querySelector(`#league-${index}`),draft:drafts[index],allDrafts:drafts,index,tab:activeTab,
   onTab:tab=>{if(tab===activeTab)return;navigateWorkspace(activeLeague,tab,true);const panel=pageHost.querySelector('[role="tabpanel"]');panel.scrollIntoView({block:'start'});const compact=pageHost.querySelector("[data-league-section]"),selected=compact?.offsetWidth?compact:pageHost.querySelector(`[data-tab="${tab}"]`);selected.scrollIntoView({block:'nearest',inline:'nearest'});selected.focus({preventScroll:true});},onClose:()=>{navigateWorkspace(null);document.querySelector('.league-library-heading').scrollIntoView({block:'start'});document.querySelector('[data-new-league]').focus({preventScroll:true});},
   onSettings:settings=>{updateLeague(index,settings);persistDrafts();},
   onCorrect:async(fixtureId,values,destination)=>{if(destination==='online'){const id=drafts[index].settings.serverLeagueId||drafts[index].settings.trialSchedule,row=sharedLeagues.get(id);if(!row)throw Error('Enable shared collection for this league first.');const response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,revision:row.revision,fixtureId,values,...(values.acceptNight||values.acceptPending?{operation:values.acceptNight?'accept-night':'accept-pending',matchId:values.eaMatchId,reviewKey:values.reviewKey}:{})})}),data=await response.json();if(!response.ok)throw Error(data.error);await syncSharedResults(true);pageReport('Correction saved online. Future EA checks will not overwrite it.');}else{drafts[index]=values.acceptPending?acceptPendingResult(drafts[index],fixtureId,values.eaMatchId,values):correctFixture(drafts[index],fixtureId,values,{staffOverride:true});drafts[index].acceptedResults.find(r=>r.fixtureId===fixtureId).correction.localOnly=true;persistDrafts();renderDrafts();pageReport('Correction saved on this device only. EA data retained; totals recalculated.');}},
   onRegisterCollection:async()=>{try{const setup=drafts[index];
    if(setup.settings.sharedPlanRevision){
     setup.settings.sharedPlanRevision=await savePlan(setup,findPlanningSeason(setup.settings.season));
    }
    const id=setup.settings.serverLeagueId||setup.settings.trialSchedule||(setup.settings.sharedPlanRevision?setup.settings.workspaceId:crypto.randomUUID()),response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({operation:'register',id,draft:{settings:{...drafts[index].settings,serverLeagueId:id,collectionEnabled:true},acceptedResults:drafts[index].acceptedResults||[]}})}),data=await response.json();if(!response.ok)throw Error(data.error);drafts[index].settings.serverLeagueId=id;drafts[index].settings.collectionEnabled=true;persistDrafts();await syncSharedResults();pageReport('Shared server collection enabled. Browser can be closed.');}catch(error){pageReport(error.message);}},
   onSave:()=>{persistDrafts();pageReport('All league drafts saved on this device. Use Save drafts online above to continue on mobile or another PC.');},
   onTeamEdit:(id,values)=>{drafts[index]=editDraftTeam(drafts[index],id,values);renderDrafts();persistDrafts();pageReport('Team changes saved on this device.');},
   onTeamLink:async(teamId,club)=>{
    const current=drafts[index],leagueId=current.settings.serverLeagueId||current.settings.trialSchedule,row=sharedLeagues.get(leagueId);
    linkDraftTeamClub(current,teamId,club);
    const data=await eaClubRequest(row?'/team-link':'/verify',row?{leagueId,revision:row.revision,teamId,club}:{club});
    if(row){await syncSharedResults(true);pageReport('EA club linked and saved online for this league. Existing results and permissions are unchanged.');return data.note;}
    if(drafts[index]!==current)throw Error('The draft changed while EA was checking. Search again; no club link was saved.');
    const next=linkDraftTeamClub(current,teamId,data.club);
    drafts[index]=next;persistDrafts();renderDrafts();pageReport('EA club linked and saved on this device. Use Save drafts online to keep it across devices.');return 'EA club linked to this draft.';
   },
   onImportTeam:(team,{checkOnly=false}={})=>{
    const existing=drafts[index].settings.teams.find(t=>t.remoteTeamId===team.id);
    const profile=existing?.seasonProfileEdited?existing:null;
    const verifiedClub=profile?profile.eaClubLink:team.ea_id&&team.ea_verified_at?{id:String(team.ea_id),name:team.in_game_name,verifiedAt:team.ea_verified_at,platform:'common-gen5'}:null;
    if(drafts[index].scheduleGenerated&&existing&&!existing.eaClubId&&verifiedClub&&!drafts[index].settings.collectionEnabled){
     const linked=linkDraftTeamClub(drafts[index],existing.id,verifiedClub);
     if(!checkOnly){drafts[index]=linked;persistDrafts();renderDrafts();}
     return;
    }
    const identity=profile?{name:profile.name,eaClubId:profile.eaClubId}:{name:team.name,eaClubId:team.ea_id};
    let next=existing?editDraftTeam(drafts[index],existing.id,identity):registerLeagueTeam(drafts[index],identity);
    if(checkOnly)return;
    const added=existing?next.settings.teams.find(t=>t.id===existing.id):next.settings.teams.at(-1);added.remoteTeamId=team.id;added.managerDiscordId=team.manager_id;added.inGameName=(profile?profile.inGameName:team.in_game_name)||'';
    if(verifiedClub)next=linkDraftTeamClub(next,added.id,verifiedClub);
    drafts[index]=next;persistDrafts();renderDrafts();
   },
   onTeamRemove:id=>{drafts[index]=removeDraftTeam(drafts[index],id);renderDrafts();persistDrafts();pageReport('Team removed from this draft league only. No live data was changed. Restore an exported draft backup to recover it.');},onReport:pageReport});
 }
 enhanceLeagueWorkshop({drafts,activeLeague,activeTab,pageHost,sectionOnly});
 refreshOpeningCards();
 const heading=document.querySelector('.league-library-heading');
 heading.after(directory);
 directory.hidden=activeLeague!==null;
 if(planningReady){
  seasonControls(directory,addSeason,async(name,old)=>{
   const renamed=await saveSeason(name,old);
   for(const d of drafts)if(!d.settings.serverLeagueId&&d.settings.season===old.name)d.settings.season=renamed.name;
   seasons=seasons.map(value=>value===old.name?renamed.name:value);
   competitions=competitions.map(c=>c.season===old.name?{...c,season:renamed.name}:c);
   persistDrafts();location.reload();
  });
 }else directory.textContent=planningStatus;
 if(activeLeague!==null){
  const current=drafts[activeLeague];
  if(['overview','rules','standings'].includes(activeTab))competitionEditor(pageHost.querySelector('[data-page-body]'),current,async rules=>{
   const id=current.settings.serverLeagueId||current.settings.trialSchedule;
   if(id){
    const row=sharedLeagues.get(id);if(!row)throw Error('Reload the shared league before saving.');
    const response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({id,operation:'competition-settings',revision:row.revision,rules})}),data=await response.json();
    if(!response.ok)throw Error(data.error||'Could not save competition settings.');
    await syncSharedResults(true);
   }else{
    const next={...current,settings:{...current.settings,...(rules.roster?{maxTeamSize:rules.roster.max}:{}),competitionRules:rules}};
    if(current.settings.sharedPlanRevision)next.settings.sharedPlanRevision=await savePlan(next,findPlanningSeason(next.settings.season));
    drafts[drafts.indexOf(current)]=next;persistDrafts();renderDrafts();
   }
   const msg=id||current.settings.sharedPlanRevision?'Competition settings saved for all admins.':'Competition settings saved on this device.';
   pageReport(msg);return msg;
  });
  if(['overview','rules'].includes(activeTab))seriesControls(pageHost.querySelector('[data-page-body]'),current,()=>sharedLeagues.get(current.settings.serverLeagueId||current.settings.trialSchedule||current.settings.workspaceId),()=>backgroundChecks.get(current.settings.workspaceId));
  if(activeTab==='overview'&&planningReady&&!competitions.some(c=>c.league===current.settings.league&&c.season===current.settings.season)){
   addDeleteDraft(pageHost.querySelector('[data-page-body]'),current,()=>{
    const id=current.settings.workspaceId;deletedDraftIds.add(id);
    drafts=drafts.filter(d=>d.settings.workspaceId!==id);review.hidden=true;
    navigateWorkspace(null);persistDrafts();message.textContent='Unused league draft deleted.';
   });
  }
  sharedControls(pageHost,current,async season=>{
   const revision=await savePlan(current,season);
   current.settings.sharedPlanRevision=revision;persistDrafts();
  },row=>{drafts[activeLeague]=restorePlan(row);persistDrafts();renderDrafts();});
 }
 for(const [i,draft] of drafts.entries()){
  if(draft.settings.sharedPlanRevision&&!draft.settings.collectionEnabled){
   const label=root.querySelector('#league-'+i+' .section-kicker');
   if(label)label.textContent=draft.settings.season+' · Shared admin setup';
  }
 }
 if(activeLeague!==null&&['teams','overview'].includes(activeTab)){
  const index=activeLeague,current=drafts[index];
  renderTeamImport(pageHost.querySelector('[data-page-body]'),current,drafts,sharedLeagues,next=>{
   if(drafts[index]!==current||activeLeague!==index)throw Error('The league changed. Reopen the import and review your selection.');
   drafts[index]=next;
   try{persistDrafts();}catch(error){drafts[index]=current;throw error;}
   const count=next.settings.teams.length-current.settings.teams.length;
   renderDrafts();
   const feedback=count+(count===1?' team imported':' teams imported')+' and saved on this device. Review EA club IDs in Teams before scheduling.';
   const panel=pageHost.querySelector('.season-team-import');
   const saved=document.createElement('p');saved.setAttribute('role','status');saved.textContent=feedback;
   panel.after(saved);panel.querySelector('summary').focus({preventScroll:true});panel.scrollIntoView({block:'center'});
  });
  if(activeTab==='teams')renderDivisionAssignments(pageHost.querySelector('[data-page-body]'),current,async teams=>{
   const next={...current,settings:settingsFrom({...current.settings,teams})};
   if(current.settings.sharedPlanRevision)next.settings.sharedPlanRevision=await savePlan(next,findPlanningSeason(next.settings.season));
   drafts[index]=next;persistDrafts();renderDrafts();pageReport('Division assignments saved.');
  });
 }
 const guide=pageHost.querySelector('.league-setup-next')?.closest('.league-next-actions');
 if(guide)guide.parentElement.prepend(guide);
 showCollectorHealth();
}
function renderDivisionAssignments(host,draft,onSave){
 const groups=leagueDivisions(draft.settings);
 if(!groups.length)return;
 const section=document.createElement('details');
 section.className='rule-card';
 section.open=!draft.scheduleGenerated;
 const title=document.createElement('summary');
 title.textContent='Division assignments';
 const note=document.createElement('p');
 note.textContent=draft.scheduleGenerated?'Assignments are fixed after fixtures are generated.':'Assign each club before generating fixtures. Each division needs at least three clubs.';
 const form=document.createElement('form');
 const picks=new Map();
 for(const team of draft.settings.teams){
  const label=document.createElement('label'),select=document.createElement('select');
  label.append(team.name);
  select.add(new Option('Unassigned',''));
  for(const group of groups)select.add(new Option(group.label,group.id));
  select.value=team.division||'';
  select.disabled=draft.scheduleGenerated;
  label.append(select);form.append(label);
  picks.set(team.id,select);
 }
 const submit=document.createElement('button'),status=document.createElement('p');
 submit.type='submit';submit.textContent='Save division assignments';
 status.setAttribute('role','status');
 if(picks.size&&!draft.scheduleGenerated)form.append(submit);
 form.onsubmit=async event=>{
  event.preventDefault();submit.disabled=true;
  try{
   await onSave(draft.settings.teams.map(team=>({...team,division:picks.get(team.id).value||undefined})));
  }catch(error){status.textContent=error.message;}
  finally{submit.disabled=false;}
 };
 form.onchange=()=>{form.dataset.unsaved='true';};
 section.append(title,note,form,status);
 host.prepend(section);
}

async function updateWindows(index,values){
 const draft=drafts[index],id=draft.settings.serverLeagueId||draft.settings.trialSchedule;
 const rosterWindows=list=>(list||[]).filter(w=>['registration','transfer'].includes(w.type));
 const calendarWindows=list=>(list||[]).filter(w=>!['registration','transfer'].includes(w.type));
 const calendarChanged=JSON.stringify(calendarWindows(values.windows))!==JSON.stringify(calendarWindows(draft.settings.windows));
 if(id&&calendarChanged)throw Error('Use Matchday Control to move fixtures for a tracked league.');
 if(!id){
  if(draft.settings.sharedPlanRevision&&!calendarChanged){
   const next={...draft,settings:settingsFrom(values)};
   next.settings.sharedPlanRevision=await savePlan(next,findPlanningSeason(next.settings.season));
   drafts[index]=next;persistDrafts();renderDrafts();pageReport('League windows saved for all admins.');
  }else{
   updateLeague(index,values);
   const next=drafts[index];
   if(next!==draft&&draft.settings.sharedPlanRevision){
    next.settings.sharedPlanRevision=await savePlan(next,findPlanningSeason(next.settings.season));persistDrafts();pageReport('League windows saved for all admins.');
   }
  }
  return;
 }
 const row=sharedLeagues.get(id);if(!row)throw Error('Reload the shared league before saving windows.');
 const response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({operation:'roster-windows',id,revision:row.revision,windows:rosterWindows(values.windows)})});
 const data=await response.json();if(!response.ok)throw Error(data.error||'Could not save roster windows.');
 await syncSharedResults(true);pageReport('Roster windows saved for all admins.');
}
function updateLeague(index,values){
 const settings=settingsFrom(values),draft=drafts[index];
 if(drafts.some((other,otherIndex)=>otherIndex!==index&&other.settings.season.trim().toLowerCase()===settings.season.trim().toLowerCase()&&other.settings.league.trim().toLowerCase()===settings.league.trim().toLowerCase()))throw Error('That league already exists in this season.');
 const calendarKey=value=>JSON.stringify([value.startDate,value.weekday,Number(value.matchnightCount??1),Number(value.matchnightCount??1)===2?Number(value.secondWeekday):null,value.time,value.timeZone,value.spacingMinutes,value.repeatWeeks,value.byePolicy??'split',value.breaks,(value.windows||[]).filter(window=>['bye','holiday','cup','break'].includes(window.type))]);
 const calendarChanged=calendarKey(settings)!==calendarKey(draft.settings);
 if(calendarChanged&&draft.acceptedResults?.length)throw Error('Accepted test results exist. Export a backup and create a new league draft instead of rebuilding its fixtures.');
 if(settings.trialSchedule){for(const result of draft.acceptedResults||[]){const f=draft.fixtures.find(x=>x.id===result.fixtureId);for(const t of [f.home,f.away])if(settings.teams.find(x=>x.id===t.id)?.eaClubId!==t.eaClubId)throw Error('Cannot change a club ID already used by an accepted result.');}}
 const updated=settings.trialSchedule?{...buildLeagueSchedule(settings),acceptedResults:draft.acceptedResults||[]}:draft.scheduleGenerated&&calendarChanged?buildLeagueSchedule(settings):{...draft,settings};
 if(draft.scheduleGenerated&&calendarChanged&&!approveCalendarChange(`league-${index}:${JSON.stringify(settings)}`,index))return;
 // Keep competition references consistent when a draft league is renamed or moved.
 competitions=competitions.map(cup=>cup.season===draft.settings.season&&cup.league===draft.settings.league?{...cup,season:settings.season,league:settings.league}:cup);
 drafts[index]=updated;review.hidden=true;renderDrafts();message.textContent='League calendar updated. Save drafts to keep this change.';
 if(settings.inviteBoardId)registrationRequest({action:'update',boardId:settings.inviteBoardId,settings,open:updated.registrationOpen}).then(()=>pageReport('League settings and shared invitation updated.')).catch(error=>pageReport(`Local settings saved; shared invitation was not updated: ${error.message}. Use Teams → Update invite settings before sharing.`));
}
async function addSeason(value){
 const season=await saveSeason(value);
 form.elements.season.value=season.name;renderDrafts();pageReport('Shared season created for all League Suite admins.');
}
function addCompetition(fields){
 fields=validateTeamRules(fields);
 const name=String(fields.name||'').trim();
 if(!name||name.length>80||!['Cup','Playoffs','Other'].includes(fields.type))throw Error('Enter a competition name and type.');
 if(![...seasons,...[...planningSeasons.values()].map(s=>s.name),...drafts.map(draft=>draft.settings.season)].includes(fields.season))throw Error('Choose an existing season.');
 if(competitions.length>=100)throw Error('This preview supports up to 100 competitions.');
 if(competitions.some(cup=>cup.season===fields.season&&cup.name.toLowerCase()===name.toLowerCase()))throw Error('That competition name already exists in this season.');
 zonedTimestamp(fields.from,'12:00','America/Chicago');zonedTimestamp(fields.to,'12:00','America/Chicago');
 if(fields.from>fields.to)throw Error('Competition end must be on or after its start.');
 const targets=drafts.map((draft,index)=>({draft,index})).filter(({draft})=>draft.settings.season===fields.season&&(!fields.league||draft.settings.league===fields.league));
 if(fields.pause&&targets.some(({draft})=>draft.acceptedResults?.length))throw Error('Accepted results exist. Do not rebuild this season calendar; export a backup and plan a new draft.');
 if(fields.league&&!targets.length)throw Error('Choose a league in this season.');
 const proposed=fields.pause?targets.map(({draft,index})=>{const settings=settingsFrom({...draft.settings,breaks:[...(draft.settings.breaks||[]),{from:fields.from,to:fields.to,reason:name}]});return {index,draft:draft.scheduleGenerated?buildLeagueSchedule(settings):{...draft,settings}};}):[];
 if(fields.pause&&targets.some(({draft})=>draft.scheduleGenerated)&&!approveCalendarChange(`competition:${JSON.stringify(fields)}`))return;
 if(fields.pause)for(const change of proposed)drafts[change.index]=change.draft;
 competitions.push({...fields,name});renderDrafts();message.textContent='Competition calendar draft added. Cup draws/results are not connected yet. Save drafts to keep it.';
}
form.addEventListener('submit',async event=>{event.preventDefault();const submit=form.querySelector('[type=submit]');if(submit.disabled)return;submit.disabled=true;try{
 const fields=readTeamRuleControls(form);
 const competitionRules=readCompetitionRules(form,fields.startDate);
 for(const key of [...Object.keys(competitionRules),'rosterMin','signing','managerRelease','selfRelease','firstTransferWindow','transferName','transferFrom','transferTo','transferDays','window_signing','window_managerRelease','window_selfRelease'])delete fields[key];
 const settings=settingsFrom({...fields,competitionRules,windows:creationTransferWindow(form),size:Number(fields.size),teams:[]});
 if(drafts.length>=20)throw Error('This preview supports up to 20 league drafts.');
 zonedTimestamp(settings.startDate,settings.time,settings.timeZone);
 if(drafts.some(draft=>draft.settings.season.trim().toLowerCase()===settings.season.trim().toLowerCase()&&draft.settings.league.trim().toLowerCase()===settings.league.trim().toLowerCase()))throw Error('That league already exists in this season draft. Use another name.');
 if(!planningReady)throw Error('Reload League Suite to reconnect to shared seasons before creating a league.');
 const season=findPlanningSeason(settings.season)||await saveSeason(settings.season);
 settings.season=season.name;settings.workspaceId=crypto.randomUUID();
 const draft=createLeagueDraft(settings);
 settings.sharedPlanRevision=draft.settings.sharedPlanRevision=await savePlan(draft,season);
 drafts.push(draft);activeLeague=drafts.length-1;activeTab='overview';renderDrafts();persistDrafts();
 const next=pageHost.querySelector('.season-opening > h3')||pageHost.querySelector('.league-page-hero h1');
 if(next){next.tabIndex=-1;next.focus({preventScroll:true});next.scrollIntoView({block:'center'});}
 pageReport('League saved for all admins. Use the opening checklist to publish the season and check team applications. Add or import clubs in Teams.');
 }catch(error){
  const notice=form.parentElement.querySelector('[data-setup-error]');
  if(notice&&!form.parentElement.hidden){notice.textContent=error.message;notice.tabIndex=-1;notice.focus();}
  else message.textContent=error.message;
 }finally{submit.disabled=false;}});
function draftFile(){return {version:4,seasons,competitions,leagues:[...drafts,...archivedBrowserDrafts.values()].map(draft=>({settings:draft.settings,registrationOpen:draft.registrationOpen,scheduleGenerated:draft.scheduleGenerated,acceptedResults:draft.acceptedResults||[],pendingResults:draft.pendingResults||[],...(draft.internationalBaseline?{internationalBaseline:draft.internationalBaseline}:{})}))};}
function restoreDrafts(data){
 migratedByeCount=0;
 if(Array.isArray(data))data={version:1,leagues:data};
 if(!data||![1,2,3,4].includes(data.version)||!Array.isArray(data.leagues)||data.leagues.length>20+retiredIds.size)throw Error('Not a supported UFL draft file.');
 const loaded=data.leagues.map(entry=>{
  const original=data.version===1?entry:entry.settings;
  const upgraded=upgradeDraftByePolicy(original,entry.acceptedResults||[]);
  if(upgraded.byePolicy==='fullNight'&&original.byePolicy!=='fullNight'&&original.teams?.length%2===1&&original.teams.length>=5)migratedByeCount++;
  const settings=settingsFrom(upgraded);
  if(settings.trialSchedule===EA_TRIAL_ID)settings.teams=upgradeTrialClubIds(settings.teams,entry.acceptedResults||[]);
  zonedTimestamp(settings.startDate,settings.time,settings.timeZone);
  let validated=createLeagueDraft({...settings,teams:[]});
  for(const team of settings.teams)validated=registerLeagueTeam(validated,team,{restoring:true});
  validated.settings.teams=settings.teams.map(team=>({...team}));
if(data.version===1||entry.scheduleGenerated)return {...restorePendingResults(restoreAcceptedResults(buildLeagueSchedule(validated.settings),entry.acceptedResults||[]),entry.pendingResults||[]),...(entry.internationalBaseline?{internationalBaseline:entry.internationalBaseline}:{})};
  return {...validated,registrationOpen:entry.registrationOpen!==false};
 });
 const savedSeasons=data.version>=3?data.seasons:[],savedCups=data.version>=3?data.competitions:[];
 if(!Array.isArray(savedSeasons)||savedSeasons.length>50||savedSeasons.some(name=>typeof name!=='string'||!name.trim()||name.length>80)||!Array.isArray(savedCups)||savedCups.length>100)throw Error('Invalid season or competition drafts.');
 const seasonNames=[...savedSeasons,...loaded.map(draft=>draft.settings.season)];
 for(const cup of savedCups){
  if(!cup||typeof cup.name!=='string'||!cup.name.trim()||cup.name.length>80||!seasonNames.includes(cup.season)||!['Cup','Playoffs','Other'].includes(cup.type)||cup.league&&!loaded.some(draft=>draft.settings.season===cup.season&&draft.settings.league===cup.league))throw Error('Invalid competition draft.');
  zonedTimestamp(cup.from,'12:00','America/Chicago');zonedTimestamp(cup.to,'12:00','America/Chicago');if(cup.from>cup.to)throw Error('Invalid competition dates.');
  // Older calendar-only cups had no playing rules; retain that state rather than inventing a format.
  if(cup.format)Object.assign(cup,validateTeamRules(cup));
 }
 const active=loaded.filter(d=>!retiredIds.has(workspaceId(d.settings)));
 if(active.length>20)throw Error('This workspace supports up to 20 active draft leagues.');
 for(const draft of loaded)if(retiredIds.has(workspaceId(draft.settings)))archivedBrowserDrafts.set(workspaceId(draft.settings),draft);
 seasons=savedSeasons;competitions=savedCups;return active.filter(d=>!deletedDraftIds.has(d.settings.workspaceId));
}
save.addEventListener('click',()=>{try{persistDrafts();message.textContent='Saved on this device. Use Save drafts online to keep a copy in your Discord account.';}catch{message.textContent='This browser could not save the draft. Download the file instead.';}});
download.addEventListener('click',()=>{const blob=new Blob([JSON.stringify(draftFile(),null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),link=document.createElement('a');link.href=url;link.download='ufl-league-drafts.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
document.querySelector('#import-drafts').addEventListener('change',async event=>{try{const file=event.target.files[0];if(!file)return;if(file.size>1000000)throw Error('Choose a draft file smaller than 1 MB.');const data=JSON.parse(await file.text());const loaded=restoreDrafts(data);drafts=loaded;renderDrafts();message.textContent='Draft file opened. Nothing was registered or published.';}catch(error){message.textContent=error.message;}finally{event.target.value='';}});
try{
 const previous=localStorage.getItem(KEY)||'[]';drafts=restoreDrafts(JSON.parse(previous));
 if(migratedByeCount){localStorage.setItem(KEY+'-before-full-night-byes',previous);persistDrafts();message.textContent=`Corrected ${migratedByeCount} odd-team draft(s) to full-night byes. Existing results were not changed. A pre-update backup is saved on this device.`;}
}catch{draftStorageReadable=false;/* Leave invalid or older drafts untouched in storage. */}
function navigateWorkspace(index,tab='overview',sectionOnly=false){
 history.pushState(history.state,'',workspaceUrl(location.href,index===null?null:drafts[index].settings,tab));
 activeLeague=index;activeTab=tab;renderDrafts({sectionOnly});
}
function restoreWorkspace(){
 const next=workspaceLocation(location.href,drafts,LEAGUE_TABS.map(([key])=>key));
 activeLeague=next.index;activeTab=next.tab;
 if(activeLeague!==null&&!drafts[activeLeague].settings.trialSchedule&&!drafts[activeLeague].settings.collectionEnabled&&['stats','standings'].includes(activeTab))activeTab='overview';
}
function restorePlan(row){
 const settings=settingsFrom({...row.draft.settings,workspaceId:row.id,sharedPlanRevision:row.revision});
 const draft=row.draft.scheduleGenerated?buildLeagueSchedule(settings):{...createLeagueDraft(settings),registrationOpen:row.draft.registrationOpen};
 rememberPlan(draft);return draft;
}
try{
 const catalog=await loadPlanning();
 for(const id of catalog.deletedDraftIds||[])deletedDraftIds.add(id);
 drafts=drafts.filter(d=>!deletedDraftIds.has(d.settings.workspaceId));
 for(const row of catalog.leagues){
  const index=drafts.findIndex(d=>d.settings.workspaceId===row.id);
  if(index>=0&&drafts[index].settings.serverLeagueId)continue;
  if(index>=0&&drafts[index].settings.sharedPlanDirty)continue;
  const draft=restorePlan(row);
  if(index<0)drafts.push(draft);else drafts[index]=draft;
 }
 setSeries(catalog.series);
 form.querySelector('[data-series-picker]')?.remove();installDefaultsPicker(form);
 planningReady=true;
 form.elements.season.value=findPlanningSeason('UFL Season 3')?.name||planningSeasons.values().next().value?.name||form.elements.season.value;
}catch(error){planningStatus='Shared seasons unavailable. '+error.message;}
restoreWorkspace();renderDrafts();
window.addEventListener('popstate',()=>{
 if((document.querySelector('form[data-unsaved="true"]')||pageHost.hasUnsavedWorkspace?.())&&!confirm('Discard unapplied form or award edits and change workspace section?')){
  history.pushState(history.state,'',workspaceUrl(location.href,activeLeague===null?null:drafts[activeLeague].settings,activeTab));return;
 }
 restoreWorkspace();renderDrafts();
});
window.addEventListener('beforeunload',event=>{if(document.querySelector('form[data-unsaved="true"]')||pageHost.hasUnsavedWorkspace?.()){event.preventDefault();event.returnValue='';}});
window.addEventListener('ufl-timezone-change',()=>{
 if(document.querySelector('form[data-unsaved="true"]')||pageHost.hasUnsavedWorkspace?.()){pageReport('Display timezone updated. Your open edits are retained; reopen the section after saving to refresh displayed times.');return;}
 renderDrafts({sectionOnly:activeLeague!==null});
});
accountDrafts=installAccountDrafts({getData:draftFile,saveLocal:persistDrafts,
 hasUnappliedChanges:()=>!!document.querySelector('form[data-unsaved="true"]'),
 onSaved:()=>markLocalSaved('Browser settings saved · Account backup updated'),
 loadData:data=>{
  const before=draftFile(),oldSeasons=seasons,oldCompetitions=competitions;
  let loaded;try{loaded=restoreDrafts(data);}catch(error){seasons=oldSeasons;competitions=oldCompetitions;throw error;}
  const nextSeasons=seasons,nextCompetitions=competitions;seasons=oldSeasons;competitions=oldCompetitions;
  localStorage.setItem(KEY+'-before-account-open',JSON.stringify(before));
  localStorage.setItem(KEY,JSON.stringify(data));
  seasons=nextSeasons;competitions=nextCompetitions;
  document.querySelector('[data-close-create]')?.click();form.reset();delete form.dataset.unsaved;
  drafts=loaded;activeLeague=null;review.hidden=true;renderDrafts();pageHost.replaceChildren();
 },recoverLocal:()=>{
  const backup=localStorage.getItem(KEY+'-before-account-open');if(!backup)throw Error('No browser backup from an account opening is available on this device yet.');
  const loaded=restoreDrafts(JSON.parse(backup));drafts=loaded;activeLeague=null;review.hidden=true;persistDrafts();renderDrafts();
 }});
document.querySelector('.workspace-advanced').before(document.querySelector('.account-drafts'));
document.querySelector('.account-drafts').prepend(document.querySelector('main.workshop>.save-state'));
async function checkFixture(index,id,button){
 const draft=drafts[index],fixture=draft.fixtures.find(game=>game.id===id);button.disabled=true;review.hidden=false;review.innerHTML='<h2>Checking scheduled matchup…</h2>';
 if(activeLeague!==null)pageHost.querySelector('[data-page-body]').append(review);
 try{const response=await fetch(`/api/league-suite/ea/clubs/${encodeURIComponent(fixture.home.eaClubId)}/matches`),data=await response.json();if(!response.ok)throw Error(data.error);const result=fixtureCandidates(fixture,data.matches,{timeZone:draft.settings.timeZone,acceptedMatchIds:(draft.acceptedResults||[]).map(r=>r.matchId)}),labels={waiting:'No unused matching result in the scheduled window',review:'One candidate—staff approval required',ambiguous:'Multiple candidates—staff must choose the correct game',unlinked:'Link both EA clubs first'};
 review.innerHTML=`<span class="section-kicker">Result review · Not counted</span><h2>${escape(fixture.home.name)} vs ${escape(fixture.away.name)}</h2><h3>${labels[result.status]}</h3><p>Checks require both EA club IDs and a timestamp from 15 minutes before to 90 minutes after kickoff. Finding a game does not prove it was the official fixture. No goals, standings, or awards are updated by this check.${data.partial?' Some EA feeds were unavailable.':''}</p>${result.candidates.map(game=>`<article><strong>${Object.values(game.clubs).map(club=>`${escape(club.clubName??club.name)} ${escape(club.score??club.goals)}`).join(' vs ')}</strong><p>${escape(new Date(Number(game.timestamp)*1000).toLocaleString())}</p><small>EA game ${escape(game.matchId)} · Pending review</small></article>`).join('')}`;
 review.querySelectorAll('article').forEach((article,i)=>{const controls=document.createElement('div');controls.innerHTML='<label>Confirmed finish<select><option value="">Select after reviewing the game</option><option value="regular">Regular time (3 / 0 points)</option><option value="extraTime">Extra time (2 / 1 points)</option></select></label><button type="button">Accept into this local test league</button><p>Confirm this was the scheduled league game, not a practice/rematch. This is a local preview approval, not a secured official result.</p>';article.append(controls);controls.querySelector('button').onclick=()=>{try{drafts[index]=acceptFixtureResult(drafts[index],id,result.candidates[i],controls.querySelector('select').value);persistDrafts();review.hidden=true;renderDrafts();pageReport('Scheduled result accepted locally. Only accepted fixtures feed this draft’s table, player totals and TOTW candidates.');}catch(error){pageReport(error.message);}};});
 }catch(error){review.innerHTML=`<h2>Could not check EA</h2><p>${escape(error.message)}</p>`;}finally{button.disabled=false;}
}

async function syncSharedResults(force=false){
 if(syncingShared||(!force&&(document.querySelector('form[data-unsaved="true"]')||pageHost.hasUnsavedWorkspace?.())))return;syncingShared=true;
 try{const response=await fetch('/api/league-suite/league-results',{cache:'no-store'}),data=await response.json();if(!response.ok)throw Error(data.error||'Could not load shared leagues.');
  const activeRows=data.leagues.filter(row=>!row.archivedAt&&!retiredIds.has(row.id));
  const local=drafts.map(d=>{
   if(!d.settings.sharedPlanRevision||d.settings.serverLeagueId)return d;
   const row=activeRows.find(r=>r.id===d.settings.workspaceId);
   return row?buildLeagueSchedule({...d.settings,...row.draft.settings,serverLeagueId:row.id,collectionEnabled:true}):d;
  });
  const updated=reconcileSharedLeagues(local,activeRows),changed=JSON.stringify(updated)!==JSON.stringify(drafts);
  sharedLeagues.clear();for(const row of data.leagues)sharedLeagues.set(row.id,row);
  backgroundChecks.clear();for(const row of data.backgroundChecks||[])backgroundChecks.set(row.league_id,row);
  if(changed){drafts=updated;restoreWorkspace();renderDrafts();if(draftStorageReadable){try{persistDrafts();}catch{message.textContent='Shared leagues loaded. Browser backup could not be saved; server records are safe.';}}}
  refreshOpeningCards();showCollectorHealth();
 }catch(error){message.textContent=`Shared leagues could not be loaded: ${error.message}. Existing browser drafts and server records have not been cleared. Reload to retry.`;const status=document.querySelector('[data-collector-health]');if(status)status.textContent=message.textContent;}finally{syncingShared=false;}
}
function openingStatus(draft,row){
 if(!row){const check=backgroundChecks.get(draft.settings.workspaceId);return check?.enabled?backgroundStatus(check):'Match tracking off';}
 if(!row.enabled)return 'Collector paused';
 const teams=draft.settings.teams,ids=teams.map(t=>t.eaClubId).filter(Boolean);
 const checked=row.health?.openingCheck?.clubs||{},ok=ids.filter(id=>checked[id]?.available).length,failed=ids.filter(id=>checked[id]?.checkedAt&&!checked[id]?.available).length;
 const stamp=row.checked_at&&Date.parse(row.checked_at.includes('T')?row.checked_at:row.checked_at.replace(' ','T')+'Z');
 const heartbeat=!stamp?'Awaiting first worker run':Date.now()-stamp>20*60000?'Worker overdue':'Worker running';
 const when=Object.values(checked).map(c=>c.checkedAt).filter(Boolean).sort().at(-1);
 return heartbeat+(row.health?.error||row.health?.upstreamStatus==='failed'?' · Latest collection failed':'')+' · '+ids.length+'/'+teams.length+' EA clubs linked · '+ok+'/'+teams.length+' friendly feeds verified'+(failed?' · '+failed+' failed':'')+(when?' · checked '+new Date(when).toLocaleString():'')+' · '+(row.draft.acceptedResults?.length||0)+' accepted games · '+(row.draft.pendingResults?.length||0)+' in review';
}
function refreshOpeningCards(){
 document.querySelectorAll('#league-drafts>.workshop-league').forEach((card,index)=>{
  const draft=drafts[index],s=draft?.settings;if(!s||s.trialSchedule||s.internationalSchedule)return;
  const summary=card.querySelector('.league-card-status');if(!summary)return;
  const info=summary.querySelector('[data-opening-status]')||document.createElement('span');
  info.dataset.openingStatus='';info.textContent=openingStatus(draft,sharedLeagues.get(s.serverLeagueId||s.workspaceId));summary.append(info);
 });
}
function backgroundStatus(check){
 if(!check?.enabled)return 'Background checks off';
 const last=Date.parse(check.checked_at||'');
 if(!Number.isFinite(last))return 'Background checks on · Awaiting first worker heartbeat';
 if(Date.now()-last>20*60000)return 'Background checks on · Worker heartbeat overdue';
 return check.health?.error?'Worker ran · Feed check error':'Worker running · Last check '+new Date(last).toLocaleString();
}
async function saveBackgroundState(body){
 const response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json();if(!response.ok)throw Error(data.error);
 await syncSharedResults(true);
}
function showBackgroundChecks(draft){
 const host=pageHost.querySelector('[data-background-checks]'),s=draft?.settings;
 if(!host||!s)return;
 const id=s.workspaceId,eligible=s.sharedPlanRevision&&['6v6','10v10'].includes(s.format)&&!s.collectionEnabled&&!s.trialSchedule&&!s.vaSchedule&&!s.internationalSchedule;
 host.hidden=!eligible;
 if(!eligible)return;
 const check=backgroundChecks.get(id);
 const status=document.createElement('p');status.setAttribute('role','status');status.textContent=backgroundStatus(check);
 const help=document.createElement('p');help.textContent='Background checks verify the worker heartbeat and saved EA club feeds during setup. You can turn them on before entering clubs or creating fixtures.';
 const records=check?.health?.openingCheck?.clubs||{};
 const teams=document.createElement('ul');
 for(const team of s.teams){
  const row=document.createElement('li'),feed=records[team.eaClubId];
  row.textContent=team.name+' · '+(!team.eaClubId?'EA club ID needed':feed?.available?'EA feed verified':feed?.checkedAt?'EA feed unavailable':feed?.requestedAt?'Check queued':'Awaiting check');
  teams.append(row);
 }
 const button=(label,body)=>{
  const control=document.createElement('button');control.type='button';control.textContent=label;
  control.onclick=async()=>{
   control.disabled=true;status.textContent='Saving…';
   try{await saveBackgroundState({id,...body});}catch(error){status.textContent=error.message;control.disabled=false;}
  };
  return control;
 };
 host.replaceChildren(help,status,button(check?.enabled?'Turn off background checks':'Enable background checks for this league',{operation:'background-checks',enabled:!check?.enabled}));
 if(check?.enabled){
  host.append(button('Check EA feeds now',{operation:'background-check-now'}));
  if(teams.childElementCount)host.append(teams);
 }
}
function showCollectorHealth(){
 const draft=activeLeague===null?null:drafts[activeLeague],id=draft?.settings.serverLeagueId||draft?.settings.trialSchedule,row=sharedLeagues.get(id);
 showBackgroundChecks(draft);
 document.querySelector('[data-collector-health]')?.remove();if(!row||pageHost.hidden)return;
 pageHost.querySelectorAll('.league-tracking-summary').forEach(el=>el.remove());
 const status=document.createElement('section');status.dataset.collectorHealth='';status.className='league-tracking-summary';status.setAttribute('role','status');
 const label=document.createElement('strong');label.textContent=`Server collector · every 5 minutes · ${row.health?.upstreamStatus==='failed'?'Friendly feed failed — attention required':row.health?.mode==='catchup'?'Recovering missed games':row.health?.polling?'Polling active':'Outside scheduled match window'}`;
 const detail=document.createElement('p');detail.textContent=`Last scheduler check: ${row.checked_at?row.checked_at+' UTC':'awaiting first cron'} · Last EA attempt: ${row.health?.lastEAcheck||'not attempted'} · Last successful friendly check: ${row.health?.lastEAsuccess||'not verified'} · Revision ${row.revision}.`;
 const schedule=document.createElement('p');schedule.textContent='Live EA checks run from 15 minutes before the first kickoff until 120 minutes after the last kickoff. Missed fixtures are retried every 30 minutes for seven days. Pending reviews do not count until accepted.';
 const health=document.createElement('p');health.textContent=row.health?.error||row.health?.warnings?.join(' ')||'No collection errors recorded.';
 const disclosure=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Collection status & diagnostics';disclosure.append(summary,detail,schedule,health);status.append(label);
 const diagnostics=document.createElement('button');diagnostics.type='button';diagnostics.textContent='Recent collection runs';
 diagnostics.addEventListener('click',async()=>{diagnostics.disabled=true;try{const response=await fetch(`/api/league-suite/league-results?diagnostics=${encodeURIComponent(id)}`,{cache:'no-store'}),data=await response.json();if(!response.ok)throw Error(data.error);const output=document.createElement('div');for(const run of data.runs||[]){const line=document.createElement('p');line.textContent=`${run.checked_at} · ${run.mode} · ${run.status} · ${run.diagnostics.added||0} added · ${run.diagnostics.pending||0} pending${run.diagnostics.error?' · '+run.diagnostics.error:''}`;output.append(line);}disclosure.append(output);}catch(error){const line=document.createElement('p');line.textContent=error.message;disclosure.append(line);diagnostics.disabled=false;}});disclosure.append(diagnostics);
 if(draft.settings.vaSchedule){const calendar=document.createElement('p'),next=draft.fixtures.find(f=>f.startsAt>=Date.now());calendar.textContent=`Full VA calendar · ${draft.fixtures.length} fixtures · refreshes automatically every 6 hours. ${next?'Next kickoff: '+new Date(next.startsAt).toLocaleString('en-US',{timeZone:globalThis.UFLTime?.zone()||draft.settings.timeZone,weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit',timeZoneName:'short'}):'No remaining fixtures.'}`;status.append(calendar);}
 if(draft.settings.collectionEnabled&&!draft.settings.trialSchedule&&!draft.settings.internationalSchedule&&!draft.settings.vaSchedule){
  const readiness=document.createElement('p');readiness.textContent=openingStatus(draft,row);status.append(readiness);
  const records=row.health?.openingCheck?.clubs||{};
  for(const team of draft.settings.teams){
   const feed=records[team.eaClubId],line=document.createElement('p');
   line.textContent=team.name+' · '+(!team.eaClubId?'Missing EA club ID':feed?.available?'Feed verified · '+feed.count+' recent friendlies':feed?.checkedAt?'Feed unavailable':feed?.requestedAt?'Check queued':'Awaiting check');disclosure.append(line);
  }
  const check=document.createElement('button');check.type='button';check.textContent='Check EA feeds';check.onclick=async()=>{
   check.disabled=true;
   try{const response=await fetch('/api/league-suite/league-results',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({operation:'opening-check',id,revision:row.revision})}),out=await response.json();if(!response.ok)throw Error(out.error);readiness.textContent='Check queued. The worker checks up to four clubs per batch.';}catch(e){readiness.textContent=e.message;check.disabled=false;}
  };status.append(check);
 }
 status.append(disclosure);pageHost.querySelector('.league-page-hero').append(status);
}
setInterval(syncSharedResults,60000);syncSharedResults();

import {installSuiteAccessControls} from './league-suite-access.js';installSuiteAccessControls();
