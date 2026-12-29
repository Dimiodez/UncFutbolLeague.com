import {planningRequest,sharedRecord} from './season-planning.js?v=season-team-access1';

export function addDeleteDraft(host,draft,onDelete){
 const s=draft.settings;
 if(s.serverLeagueId||s.collectionEnabled||s.trialSchedule||s.vaSchedule||s.internationalSchedule||s.inviteBoardId||s.pagePublished||draft.acceptedResults?.length||draft.pendingResults?.length||s.teams.some(t=>t.managerDiscordId||t.remoteTeamId))return;
 const record=sharedRecord(draft),name=record?.name||s.league;
 if(s.sharedPlanRevision&&!record)return;
 const panel=document.createElement('details');panel.className='rule-card';
 panel.innerHTML='<summary>Delete unused draft</summary><form><p>League Suite checks for registrations, team activity, published awards and EA collection before removing a shared draft.</p><label><span></span><input name="confirmName" autocomplete="off" required></label><button type="submit" disabled>Delete unused draft</button><p role="status"></p></form>';
 panel.querySelector('label span').textContent='Type “'+name+'” to confirm';
 const form=panel.querySelector('form'),button=form.querySelector('button'),input=form.elements.confirmName,status=form.querySelector('[role=status]');
 input.oninput=()=>{button.disabled=input.value!==name;if(input.value)form.dataset.unsaved='true';else delete form.dataset.unsaved;};
 form.onsubmit=async event=>{
  event.preventDefault();if(input.value!==name||button.disabled)return;
  button.disabled=true;input.disabled=true;
  try{
   if(record)await planningRequest({action:'delete-unused-draft',id:s.workspaceId,revision:s.sharedPlanRevision,name:input.value});
   delete form.dataset.unsaved;onDelete();
  }catch(error){status.textContent=error.message;button.disabled=false;input.disabled=false;}
 };
 host.append(panel);
}
