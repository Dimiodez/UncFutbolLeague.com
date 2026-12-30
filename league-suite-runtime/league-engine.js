import {EA_TRIAL_ID,buildEaTrial} from './league-ea-trial.js?v=20261014-trial1';
import {EA_TEN_TRIAL_ID,buildEaTenTrial} from './league-ea-ten-trial.js';
import {buildVaSchedule} from './league-va-schedule.js';
import {buildInternationalSchedule} from './league-international-schedule.js';
import {validateCompetitionRules} from './competition-rules.js';
const DIVISIONS={
 'promotion-relegation':[{id:'upper',label:'Division 1'},{id:'lower',label:'Division 2'}],
 'north-south':[{id:'north',label:'North'},{id:'south',label:'South'}]
};
export function leagueDivisions(settings){
 return (DIVISIONS[settings.divisionMode]||[]).map(group=>({...group,teamIds:(settings.teams||[]).filter(team=>team.division===group.id).map(team=>team.id)}));
}
function roundRobin(teams){
 const rotation=[...teams];
 if(rotation.length%2)rotation.push(null);
 const rounds=[];
 for(let round=0;round<rotation.length-1;round++){
  const fixtures=[];
  for(let index=0;index<rotation.length/2;index++){
   const a=rotation[index],b=rotation[rotation.length-1-index];
   if(a&&b)fixtures.push({home:round%2?b:a,away:round%2?a:b});
  }
  rounds.push(fixtures);
  rotation.splice(1,0,rotation.pop());
 }
 return rounds;
}
const reverseRounds=rounds=>rounds.map(fixtures=>fixtures.map(({home,away})=>({home:away,away:home})));

function dividedRounds(settings){
 const groups=leagueDivisions(settings),teams=settings.teams;
 const [first,second]=groups.map(group=>teams.filter(team=>group.teamIds.includes(team.id)));
 if(first.length+second.length!==teams.length)throw Error('Assign every club to a division before generating fixtures.');
 if(first.length<3||second.length<3)throw Error('Each division needs at least three clubs.');
 if(settings.divisionMode==='promotion-relegation'&&settings.promotionPlaces>=Math.min(first.length,second.length))throw Error('The promotion and relegation places must be fewer than the clubs in either division.');
 const [a,b]=[roundRobin(first),roundRobin(second)],within=[];
 for(let i=0;i<Math.max(a.length,b.length);i++)within.push([...(a[i]||[]),...(b[i]||[])]);
 if(settings.divisionMode==='promotion-relegation')return [...within,...reverseRounds(within)];
 const cross=[],slots=Math.max(first.length,second.length);
 for(let round=0;round<slots;round++){
  const fixtures=[];
  first.forEach((home,index)=>{
   const opponent=(index+round)%slots,away=second[opponent];
   if(away)fixtures.push((index+opponent)%2?{home:away,away:home}:{home,away});
  });
  cross.push(fixtures);
 }
 return [...within,...cross,...reverseRounds(within)];
}

// Shared schedule and candidate matching logic. Never treats raw EA games as league results.
export function validateTeamRules(values){
 if(!['6v6','10v10','Custom'].includes(values.format))throw Error('Choose a valid format.');
 const size=values.format==='6v6'?6:values.format==='10v10'?10:Number(values.size);
 const maxTeamSize=Number(values.maxTeamSize??size);
 if(!Number.isInteger(size)||size<1||size>11)throw Error('Custom formats need 1–11 players per side.');
 if(!Number.isInteger(maxTeamSize)||maxTeamSize<size||maxTeamSize>100)throw Error(`Maximum roster size must be ${size}–100, including substitutes.`);
 if(![undefined,true,false,'on'].includes(values.keepersEnabled))throw Error('Choose whether keepers are enabled.');
 return {...values,size,maxTeamSize,keepersEnabled:values.keepersEnabled===true||values.keepersEnabled==='on'};
}
export function validateScheduleSettings(settings){
 settings=validateTeamRules(settings);
 if(settings.competitionRules?.roster)settings={...settings,competitionRules:{...settings.competitionRules,roster:{...settings.competitionRules.roster,max:settings.maxTeamSize}}};
 if(settings.competitionRules!==undefined)settings={...settings,competitionRules:validateCompetitionRules(settings.competitionRules,settings.startDate)};
 const divisionMode=settings.divisionMode||'single';
 if(!['single',...Object.keys(DIVISIONS)].includes(divisionMode)||divisionMode!=='single'&&settings.format!=='6v6')throw Error('Two divisions are available for 6v6 only.');
 const promotionPlaces=Number(settings.promotionPlaces??1);
 if(divisionMode==='promotion-relegation'&&(!Number.isInteger(promotionPlaces)||promotionPlaces<1||promotionPlaces>19))throw Error('Choose 1–19 promotion and relegation places.');
 for(const team of Array.isArray(settings.teams)?settings.teams:[]){
  if(team.division&&!DIVISIONS[divisionMode]?.some(group=>group.id===team.division))throw Error('Choose a division from this league’s format.');
 }
 const byePolicy=settings.byePolicy??'split';
 if(!['split','fullNight'].includes(byePolicy))throw Error('Choose split byes or a full-night double bye.');
 const interval=Number(settings.repeatWeeks??1),weekday=Number(settings.weekday),spacing=Number(settings.spacingMinutes);
 const matchnightCount=Number(settings.matchnightCount??1),secondWeekday=Number(settings.secondWeekday);
 if(![1,2].includes(matchnightCount))throw Error('Choose one or two matchnights per week.');
 if(matchnightCount===2&&(settings.secondWeekday==null||settings.secondWeekday===''||!Number.isInteger(secondWeekday)||secondWeekday<0||secondWeekday>6||secondWeekday===weekday))throw Error('Choose two different matchnights.');
 if(!Number.isInteger(interval)||interval<1||interval>4)throw Error('Repeat games every 1–4 weeks.');
 if(!Number.isInteger(weekday)||weekday<0||weekday>6||!Number.isInteger(spacing)||spacing<15||spacing>180)throw Error('Choose a valid matchnight and 15–180 minutes between games.');
 zonedTimestamp(settings.startDate,settings.time,settings.timeZone);
 const breaks=settings.breaks??[];
 if(!Array.isArray(breaks)||breaks.length>100)throw Error('Use at most 100 breaks per league.');
 for(const pause of breaks){
  zonedTimestamp(pause.from,'12:00',settings.timeZone);zonedTimestamp(pause.to,'12:00',settings.timeZone);
  if(pause.from>pause.to)throw Error('A break must end on or after it starts.');
  if(typeof pause.reason!=='string'||!pause.reason.trim()||pause.reason.length>80)throw Error('Name each break (holiday, cup, or other reason).');
 }
 const windows=settings.windows??[];
 if(!Array.isArray(windows)||windows.length>100)throw Error('Use at most 100 league windows.');
 for(const window of windows){
  if(!['registration','transfer','bye','holiday','cup','break'].includes(window.type))throw Error('Choose a valid window type.');
  zonedTimestamp(window.from,'12:00',settings.timeZone);zonedTimestamp(window.to,'12:00',settings.timeZone);
  if(window.from>window.to)throw Error('The window must end on or after it starts.');
  if(typeof window.name!=='string'||!window.name.trim()||window.name.length>80)throw Error('Name the window (up to 80 characters).');
  if(window.type==='transfer'&&window.from<settings.startDate)throw Error('Midseason transfers must start on or after the league start date.');
  if(window.roster!==undefined&&(window.type!=='transfer'||!window.roster||typeof window.roster!=='object'||Array.isArray(window.roster)||
    Object.entries(window.roster).some(([key,value])=>!['signing','managerRelease','selfRelease'].includes(key)||!['allow','block'].includes(value))))throw Error('Choose valid signing and release options for the transfer window.');
 }
 return {...settings,...(divisionMode==='single'?{}:{divisionMode,...(divisionMode==='promotion-relegation'?{promotionPlaces}:{})}),matchnightCount,secondWeekday:matchnightCount===2?secondWeekday:null,byePolicy,repeatWeeks:interval,breaks,windows};
}
export function leagueWindowState(window,timeZone,now=Date.now()){
 const end=new Date(window.to+'T12:00:00Z');end.setUTCDate(end.getUTCDate()+1);
 const opens=zonedTimestamp(window.from,'00:00',timeZone),closes=zonedTimestamp(end.toISOString().slice(0,10),'00:00',timeZone);
 return now<opens?'upcoming':now>=closes?'closed':'open';
}
export function registrationAllowed(draft,now=Date.now()){
 const windows=(draft.settings.windows||[]).filter(window=>window.type==='registration');
 return draft.registrationOpen&&(!windows.length||windows.some(window=>leagueWindowState(window,draft.settings.timeZone,now)==='open'));
}
export function zonedTimestamp(date,time,timeZone){
 const [year,month,day]=date.split('-').map(Number),[hour,minute]=time.split(':').map(Number);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time))throw Error('Choose a valid date and time.');
 if(new Date(Date.UTC(year,month-1,day)).toISOString().slice(0,10)!==date)throw Error('Choose a real calendar date.');
 const target=Date.UTC(year,month-1,day,hour,minute),formatter=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 let guess=target;
 const wall=stamp=>{const p=Object.fromEntries(formatter.formatToParts(stamp).map(part=>[part.type,part.value]));return Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);};
 for(let iteration=0;iteration<4;iteration++){const difference=target-wall(guess);if(!difference)return guess;guess+=difference;}
 if(wall(guess)!==target)throw Error('That local time does not exist because the clocks change. Choose another time.');
 return guess;
}
export function createLeagueDraft(settings){
 return {settings:{...settings,teams:[...(settings.teams||[])]},registrationOpen:true,scheduleGenerated:false,fixtures:[],nights:[],warnings:[]};
}
// Upgrade the former UI default once, without moving any accepted fixtures.
export function upgradeDraftByePolicy(settings,acceptedResults=[]){
 const odd=settings.teams?.length%2===1,eligible=odd&&settings.teams.length>=5;
 const intended=eligible||!odd?'fullNight':'split';
 if(settings.byePolicyRevision===2&&(settings.byePolicy===intended||acceptedResults.length))return settings;
 const byePolicy=acceptedResults.length?(settings.byePolicy??'split'):intended;
 return {...settings,byePolicy,byePolicyRevision:2};
}
export function registerLeagueTeam(draft,team,{now=Date.now(),restoring=false}={}){
 if(!restoring&&!registrationAllowed(draft,now))throw Error('Registration is closed or outside this league’s registration window.');
 if(draft.scheduleGenerated)throw Error('Reopen registration before changing teams. This clears the draft schedule.');
 const name=String(team.name||'').trim(),eaClubId=String(team.eaClubId||'').trim();
 if(!name||name.length>80||eaClubId&&!/^\d{1,20}$/.test(eaClubId))throw Error('Enter a team name and, optionally, a numeric EA club ID.');
 const teams=draft.settings.teams;
 if(teams.length>=40)throw Error('This draft supports up to 40 teams.');
 if(teams.some(existing=>existing.name.trim().toLowerCase()===name.toLowerCase()||eaClubId&&existing.eaClubId===eaClubId))throw Error('That team name or EA club is already registered in this league.');
 const nextId=Math.max(0,...teams.map(existing=>Number(existing.id.replace('team-',''))))+1;
 return {...draft,settings:{...draft.settings,teams:[...teams,{id:`team-${nextId}`,name,eaClubId,...(team.division?{division:team.division}:{})}]}};
}
export function buildLeagueSchedule(settings){
 settings=validateScheduleSettings(settings);
 if(settings.internationalSchedule)return buildInternationalSchedule(settings);
 if(settings.vaSchedule)return buildVaSchedule(settings);
 if(settings.trialSchedule===EA_TRIAL_ID)return buildEaTrial(settings,zonedTimestamp);
 if(settings.trialSchedule===EA_TEN_TRIAL_ID)return buildEaTenTrial(settings,zonedTimestamp);
 const teams=settings.teams||[];
 if(teams.length<3||teams.length>40)throw Error('Choose 3–40 teams. Two different opponents per night need at least three teams.');
 if(new Set(teams.map(team=>team.id)).size!==teams.length)throw Error('A team can only be entered once.');
 const names=teams.map(team=>team.name.trim().toLowerCase());if(new Set(names).size!==teams.length)throw Error('Team names must be unique within this league.');
 const weekday=Number(settings.weekday),spacing=Number(settings.spacingMinutes);
 if(!Number.isInteger(weekday)||weekday<0||weekday>6||!Number.isInteger(spacing)||spacing<15||spacing>180)throw Error('Choose a valid matchnight and 15–180 minutes between games.');
 zonedTimestamp(settings.startDate,settings.time,settings.timeZone);
 const startDate=new Date(settings.startDate+'T12:00:00Z');
 const days=settings.matchnightCount===2?[weekday,settings.secondWeekday]:[weekday];
 // Keep legacy single-day recurrence anchored to its first eligible night.
 // With two days, active weeks start on Monday; neither day precedes startDate.
 const weekAnchor=new Date(startDate);weekAnchor.setUTCDate(weekAnchor.getUTCDate()-(weekAnchor.getUTCDay()+6)%7);
 if(settings.matchnightCount===1)startDate.setUTCDate(startDate.getUTCDate()+(weekday-startDate.getUTCDay()+7)%7);
 const divided=leagueDivisions(settings).length>0;
 const rounds=divided?[]:roundRobin(teams);
 let allRounds=divided?dividedRounds(settings):[...rounds,...reverseRounds(rounds)];
 if(!divided&&teams.length%2&&settings.byePolicy==='fullNight'){
  if(teams.length<5)throw Error('A full-night bye needs at least 5 teams so everyone else has two different opponents. Use split byes for 3 teams.');
  // Rotations of this graceful cycle cover every pair twice, omitting one
  // team per night. Alternating edges give two clash-free kickoff slots.
  const half=(teams.length-1)/2,graceful=[];
  for(let low=1,high=half;low<=high;low++,high--){graceful.push(low);if(low!==high)graceful.push(high);}
  const cycle=[...graceful,...[...graceful].reverse().map(value=>value+half)],seen=new Set();allRounds=[];
  for(let bye=0;bye<teams.length;bye++){
   const slots=[[],[]];
   cycle.forEach((value,i)=>{const a=teams[(value+bye)%teams.length],b=teams[(cycle[(i+1)%cycle.length]+bye)%teams.length],key=[a.id,b.id].sort().join('|');
    const ordered=a.id<b.id?[a,b]:[b,a],home=seen.has(key)?ordered[1]:ordered[0],away=seen.has(key)?ordered[0]:ordered[1];seen.add(key);slots[i%2].push({home,away});});
   allRounds.push(...slots);
  }
 }
 const fixtures=[],nights=[],skippedDates=[];
 const scheduledDates=[],cursor=new Date(startDate),calendarBreaks=[...settings.breaks,...settings.windows.filter(window=>['bye','holiday','cup','break'].includes(window.type)).map(window=>({from:window.from,to:window.to,reason:window.name})),...(settings.pageContent?.finals?.cupPlans||[]).flatMap(cup=>cup.fixtures.map(f=>({from:f.date,to:f.date,reason:cup.name})))];
 for(let attempt=0;scheduledDates.length<Math.ceil(allRounds.length/2);attempt++){
  if(attempt>28000)throw Error('Too many skipped dates. Shorten the breaks.');
  if(settings.matchnightCount===2){
   const weekOffset=Math.floor((cursor-weekAnchor)/(7*86400000));
   if(!days.includes(cursor.getUTCDay())||weekOffset%settings.repeatWeeks!==0){cursor.setUTCDate(cursor.getUTCDate()+1);continue;}
  }
  const date=cursor.toISOString().slice(0,10),pauses=calendarBreaks.filter(pause=>date>=pause.from&&date<=pause.to);
  if(pauses.length)skippedDates.push({date,reasons:pauses.map(pause=>pause.reason)});else scheduledDates.push(date);
  cursor.setUTCDate(cursor.getUTCDate()+(settings.matchnightCount===2?1:settings.repeatWeeks*7));
 }
 for(let round=0;round<allRounds.length;round++){
  const night=Math.floor(round/2),localDate=scheduledDates[night];
  if(!nights[night])nights[night]={week:night+1,date:localDate,fixtures:[]};
  const timestamp=zonedTimestamp(localDate,settings.time,settings.timeZone)+(round%2)*spacing*60000;
  for(const game of allRounds[round]){const fixture={id:`fixture-${fixtures.length+1}`,week:night+1,round:round+1,date:localDate,startsAt:timestamp,home:game.home,away:game.away,status:'scheduled'};fixtures.push(fixture);nights[night].fixtures.push(fixture);}
 }
 // Keep fixture IDs, opponents and gameweeks when an admin changes kickoff.
 const moves=settings.fixtureSchedule?.moves;
 if(moves&&Object.keys(moves).length){
  const formatter=new Intl.DateTimeFormat('en-CA',{timeZone:settings.timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
  const groups=new Map();
  for(const f of fixtures){
   const move=moves[f.id];
   if(move){
    if(move.home!==f.home.id||move.away!==f.away.id||!Number.isSafeInteger(move.at))throw Error('A saved kickoff no longer matches the fixture. Reload the shared schedule.');
    f.startsAt=move.at;f.date=formatter.format(f.startsAt);
   }
   const key=f.week+'/'+f.date;
   if(!groups.has(key))groups.set(key,{week:f.week,date:f.date,fixtures:[]});
   groups.get(key).fixtures.push(f);
  }
  nights.splice(0,nights.length,...[...groups.values()].sort((a,b)=>a.date.localeCompare(b.date)||a.week-b.week));
  for(const n of nights)n.fixtures.sort((a,b)=>a.startsAt-b.startsAt);
 }
 const playingByDate=new Map();
 for(const f of fixtures){
  if(!playingByDate.has(f.date))playingByDate.set(f.date,new Set());
  const playing=playingByDate.get(f.date);playing.add(f.home.id);playing.add(f.away.id);
 }
 for(const night of nights)night.byes=teams.filter(team=>!playingByDate.get(night.date)?.has(team.id));
 return {settings,registrationOpen:false,scheduleGenerated:true,fixtures,nights,skippedDates,warnings:divided?['Division scheduling may produce a single game or a bye on some nights.']:teams.length%2?[settings.byePolicy==='fullNight'?'Full-night double byes: each team has one night off and two different opponents on every playing night. Byes award no points or appearances.':'An odd number of teams requires byes; some teams will have one game rather than two on a night.']:[]};
}
export function fixtureCandidates(fixture,games,{beforeMinutes=15,afterMinutes=120,acceptedMatchIds=[],timeZone}={}){
 if(fixture.datePending)return {status:'waiting',candidates:[]};
 const home=String(fixture.home.eaClubId||''),away=String(fixture.away.eaClubId||'');
 if(!home||!away||home===away)return {status:'unlinked',candidates:[]};
 const unique=new Map(),used=new Set(acceptedMatchIds.map(String));
 for(const game of games){
  const id=String(game.matchId??game.id),clubs=Array.isArray(game.clubs)?game.clubs.map(club=>String(club.id)):Object.keys(game.clubs||{});
  const playedAt=game.playedAt??Number(game.timestamp)*1000;
  if(id==='undefined'||used.has(id)||clubs.length!==2||!clubs.includes(home)||!clubs.includes(away)||!Number.isFinite(playedAt))continue;
  if(playedAt<fixture.startsAt-beforeMinutes*60000||playedAt>fixture.startsAt+afterMinutes*60000)continue;
  if(timeZone&&new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'}).format(playedAt)!==fixture.date)continue;
  unique.set(id,game);
 }
 const candidates=[...unique.values()];
 return {status:candidates.length>1?'ambiguous':candidates.length===1?'review':'waiting',candidates};
}
