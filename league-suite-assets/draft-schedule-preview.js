import {buildLeagueSchedule} from './league-engine.js';
import {renderSeasonCalendar} from './league-season-tools.js';

export function addSchedulePreview(host,draft){
 if(draft.scheduleGenerated||draft.settings.collectionEnabled||draft.settings.serverLeagueId)return;
 const panel=document.createElement('details'),title=document.createElement('summary'),content=document.createElement('div');
 panel.className='rule-card';panel.dataset.draftPreview='';title.textContent='Preview schedule';panel.append(title,content);host.prepend(panel);
 panel.ontoggle=()=>{
  if(!panel.open)return;
  const teams=[...draft.settings.teams],count=teams.length;
  if(count<3){
   for(let i=1;teams.length<4;i++){
    const name='Sample club '+i;
    if(!teams.some(t=>t.name.toLowerCase()===name.toLowerCase()))teams.push({id:'sample-'+i,name});
   }
  }
  try{
   const preview=buildLeagueSchedule({...draft.settings,teams});
   const note=document.createElement('p');note.textContent=(count<3?'Includes '+(teams.length-count)+' sample clubs. ':'')+preview.fixtures.length+' proposed fixtures. You can keep registering players while you review these dates.';
   content.replaceChildren(note);renderSeasonCalendar({host:content,draft:preview});
  }catch(error){content.textContent=error.message;}
 };
}
