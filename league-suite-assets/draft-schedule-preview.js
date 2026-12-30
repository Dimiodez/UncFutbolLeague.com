import {buildLeagueSchedule,leagueDivisions} from './league-engine.js';
import {renderSeasonCalendar} from './league-season-tools.js';

export function addSchedulePreview(host,draft){
 if(draft.scheduleGenerated||draft.settings.collectionEnabled||draft.settings.serverLeagueId)return;
 const panel=document.createElement('details'),title=document.createElement('summary'),content=document.createElement('div');
 panel.className='rule-card';panel.dataset.draftPreview='';title.textContent='Preview schedule';panel.append(title,content);host.prepend(panel);
 panel.ontoggle=()=>{
  if(!panel.open)return;
  const groups=leagueDivisions(draft.settings);
  let teams=draft.settings.teams.map(team=>({...team}));
  const count=teams.length;
  let sampleAssignments=false;
  if(groups.length){
   const totals=groups.map(group=>group.teamIds.length);
   for(const team of teams){
    if(team.division)continue;
    const next=totals[0]<=totals[1]?0:1;
    team.division=groups[next].id;totals[next]++;sampleAssignments=true;
   }
   for(const [i,group] of groups.entries()){
    const minimum=Math.max(3,(draft.settings.promotionPlaces||0)+1);
    while(totals[i]<minimum){
     const id='sample-'+(teams.length+1);
     teams.push({id,name:'Sample club '+(teams.length+1),division:group.id});
     totals[i]++;
    }
   }
  }else if(count<3){
   for(let i=1;teams.length<4;i++){
    const name='Sample club '+i;
    if(!teams.some(t=>t.name.toLowerCase()===name.toLowerCase()))teams.push({id:'sample-'+i,name});
   }
  }
  try{
   const preview=buildLeagueSchedule({...draft.settings,teams});
   const note=document.createElement('p');note.textContent=(teams.length>count?'Includes '+(teams.length-count)+' sample clubs. ':'')+(sampleAssignments?'Unassigned clubs use temporary divisions for this preview. ':'')+preview.fixtures.length+' proposed fixtures. You can keep registering players while you review these dates.';
   content.replaceChildren(note);renderSeasonCalendar({host:content,draft:preview});
  }catch(error){content.textContent=error.message;}
 };
}
