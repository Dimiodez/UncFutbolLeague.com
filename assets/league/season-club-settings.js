import {clubSearch} from './ea-club-picker.js?v=20270102-club-settings';

export function installSeasonClubSettings(root,context,save,onSaved){
 let profile=context.clubProfile;
 if(!profile)return;
 const panel=document.createElement('details');
 panel.id='club-settings';panel.className='rule-card';
 panel.innerHTML='<summary>Club settings</summary><p data-club-current></p><p role="status" aria-live="polite"></p>';
 root.querySelector('.hub-hero').after(panel);
 const current=panel.querySelector('[data-club-current]'),status=panel.querySelector('[role=status]');
 const show=()=>{current.textContent=profile.clubId?'Linked EA club · '+[profile.clubName,profile.clubId].filter(Boolean).join(' · '):'EA club not linked yet.';};
 show();
 if(location.hash==='#club-settings'){panel.open=true;requestAnimationFrame(()=>panel.scrollIntoView({block:'start'}));}
 if(!profile.editable){
  status.textContent='Manager edits are available during registration, before the season starts.';
  return;
 }
 const form=document.createElement('form');
 form.innerHTML='<label>Team name<input name="teamName" maxlength="80" required></label><button class="button button-secondary" type="submit">Save team name</button>';
 const field=form.elements.teamName;
 field.value=profile.name;
 const picker=document.createElement('div');
 panel.append(form,picker);
 let saving=false;
 async function update(values){
  if(saving)throw Error('A club change is already saving.');
  saving=true;status.textContent='Saving club settings…';
  try{
   const response=await save({action:'edit-season-club',teamId:context.team.id,accountId:context.accountId,revision:profile.revision,...values});
   profile=response.profile;context.clubProfile=profile;field.value=profile.name;
   show();onSaved(profile);status.textContent=values.club?'EA club saved for this season.':'Team name saved for this season.';
  }finally{saving=false;}
 }
 form.onsubmit=async event=>{
  event.preventDefault();const button=form.querySelector('button');button.disabled=true;
  try{await update({name:field.value});}
  catch(error){status.textContent=error.message;}
  finally{button.disabled=false;}
 };
 clubSearch(picker,async name=>{
  const response=await fetch('/api/my-teams?search='+encodeURIComponent(name),{cache:'no-store'});
  const data=await response.json();
  if(!response.ok)throw Error(data.error||'EA club search is unavailable.');
  return data;
 },async club=>{
  try{await update({club});}
  catch(error){status.textContent=error.message;throw error;}
 });
}
