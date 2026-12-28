export function rosterDefaults(format){
 const min=format==='10v10'?6:format==='6v6'?3:1;
 const max=format==='10v10'?14:format==='6v6'?8:12;
 return {min,max,signing:'window',managerRelease:'window',selfRelease:'window'};
}
export function validateRosterRule(input){
 const {min,max,signing,managerRelease,selfRelease}=input||{};
 if(!Number.isInteger(min)||!Number.isInteger(max)||min<1||max<min||max>100)throw Error('Choose a minimum and maximum roster size between 1 and 100.');
 if(![signing,managerRelease,selfRelease].every(mode=>['window','always','closed'].includes(mode)))throw Error('Choose a policy for each roster move.');
 return {min,max,signing,managerRelease,selfRelease};
}
export function validateCompetitionRules(input,startDate){
 if(!input||typeof input!=='object'||Array.isArray(input))throw Error('Invalid competition settings.');
 const {endDate='',pointsSystem='existing'}=input;
 if(typeof endDate!=='string'||endDate&&(!/^\d{4}-\d\d-\d\d$/.test(endDate)||!Number.isFinite(Date.parse(endDate))||new Date(endDate).toISOString().slice(0,10)!==endDate||endDate<startDate))throw Error('Choose a real season end date on or after the start date.');
 if(!['existing','standard','overtime'].includes(pointsSystem))throw Error('Choose a league points system.');
 const integer=(value,min,max,message)=>{
  if(!['number','string'].includes(typeof value)||!/^\d+$/.test(String(value))||!Number.isSafeInteger(Number(value))||Number(value)<min||Number(value)>max)throw Error(message);
  return Number(value);
 };
 const forfeitScore=integer(input.forfeitScore??3,1,100,'Choose a forfeit score from 1 to 100.');
 const hours=input.statsLockHours;
 const statsLockHours=hours==null||hours===''?null:integer(hours,0,Math.floor(Number.MAX_SAFE_INTEGER/3600000),'Use whole hours for the stats lock or leave it blank.');
 return {endDate,pointsSystem,forfeitScore,statsLockHours,...(input.roster?{roster:validateRosterRule(input.roster)}:{})};
}
export function statsLocked(settings,result,now=Date.now()){
 const hours=settings.competitionRules?.statsLockHours;
 const posted=result?.postedAt??result?.timestamp; // Legacy EA records only stored kickoff.
 return hours!=null&&Number.isFinite(posted)&&now>=posted+hours*3600000;
}
export function pointsDescription(settings){
 return settings.competitionRules?.pointsSystem==='standard'?'Win 3 · Draw 1 · Loss 0, including overtime':'Regulation win 3 · Overtime win 2 · Draw or overtime loss 1 · Regulation loss 0';
}
