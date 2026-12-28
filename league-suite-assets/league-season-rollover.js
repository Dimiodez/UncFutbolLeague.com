async function registrations(query){
 const response=await fetch('/api/league-suite/registration?'+query,{cache:'no-store'});
 const data=await response.json();
 if(!response.ok)throw Error(data.error||'Could not load registration boards.');
 return data;
}
export async function registrationSources(settings){
 const {boards}=await registrations('mine=1');
 return boards.filter(b=>b.settings.format===settings.format&&b.settings.size===settings.size&&b.settings.startDate<settings.startDate&&b.settings.season.trim().toLowerCase()!==settings.season.trim().toLowerCase());
}
export async function registrationSource(board){
 const {teams}=await registrations('board='+encodeURIComponent(board.id));
 return {...board.settings,teams:teams.filter(t=>t.status==='approved').map(t=>({id:t.id,name:t.name,eaClubId:t.ea_id}))};
}
