export function teamDissolveSettings({teamId,name,accountId,onDissolved}){
 const panel=document.createElement('details');
 panel.className='rule-card';panel.dataset.teamDissolve='';
 panel.innerHTML='<summary>Dissolve team</summary><form><p>Closes the Team Hub, roster and signup links. Past results and archived records are kept. Staff can review any remaining fixtures in League Suite.</p><label><span></span><input name="confirmName" autocomplete="off" required></label><button type="submit" class="button button-secondary" disabled>Dissolve team</button><p role="status" aria-live="polite"></p></form>';
 panel.querySelector('label span').textContent='Type “'+name+'” to confirm';
 const form=panel.querySelector('form'),input=form.elements.confirmName,button=form.querySelector('button'),status=form.querySelector('[role=status]');
 input.oninput=()=>{button.disabled=input.value!==name;};
 form.onsubmit=async event=>{
  event.preventDefault();if(button.disabled||input.value!==name)return;
  button.disabled=true;input.disabled=true;status.textContent='Dissolving team…';
  try{
   const response=await fetch('/api/team-hub',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({action:'dissolve',teamId,accountId,confirmName:input.value})});
   const result=await response.json();
   if(!response.ok||!result.dissolved)throw Error(result.error||'The team could not be dissolved. Try again.');
   await onDissolved();
  }catch(error){status.textContent=error.message;input.disabled=false;button.disabled=input.value!==name;}
 };
 return panel;
}
