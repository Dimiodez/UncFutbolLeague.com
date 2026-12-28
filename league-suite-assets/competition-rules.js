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
 return {endDate,pointsSystem,forfeitScore,statsLockHours};
}
export function statsLocked(settings,result,now=Date.now()){
 const hours=settings.competitionRules?.statsLockHours;
 return hours!=null&&Number.isFinite(result?.timestamp)&&now>=result.timestamp+hours*3600000;
}
export function pointsDescription(settings){
 return settings.competitionRules?.pointsSystem==='standard'?'Win 3 · Draw 1 · Loss 0, including overtime':'Regulation win 3 · Overtime win 2 · Draw or overtime loss 1 · Regulation loss 0';
}
