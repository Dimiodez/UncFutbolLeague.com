// Award teams are always an XI. League playing size and keeper rules never alter it.
import {FC27_FORMATIONS,FOOTBALL_POSITIONS,FORMATION_CATALOGUE_VERSION,formationSlots} from './fc27-formations.js';
export const AWARD_POSITIONS=FOOTBALL_POSITIONS;
export const AWARD_FORMATIONS=FC27_FORMATIONS;
const defaults={GK:['GK'],CB:['CB','LB','RB'],LB:['LB','LWB'],RB:['RB','RWB'],CDM:['CDM','CM'],CM:['CM','CDM'],CAM:['CAM','CM'],LM:['LM','LW'],RM:['RM','RW'],LW:['LW','LM'],RW:['RW','RM'],ST:['ST','CF']};
const qualifies=(positions,allowed,slot,manual)=>manual?(slot.position==='GK'?positions.includes('GK'):positions.some(p=>p!=='GK')):positions.some(p=>allowed.includes(p));
export function awardSlots(formation){
 return formationSlots(formation);
}
export const awardLeagueKey=settings=>settings.id||JSON.stringify([settings.season,settings.league,settings.format]);
export function defaultAwardBoard(settings){
 return {formationVersion:FORMATION_CATALOGUE_VERSION,type:'week',weekDate:settings.startDate,formation:'3-4-3',minAppearances:1,eligibility:Object.fromEntries(awardSlots('3-4-3').map(slot=>[slot.id,[...(defaults[slot.position]||[slot.position])]])),selections:{}};
}
export function awardBoardKey(board){return `${board.type}:${board.type==='week'?(board.gameweek?'gameweek:'+board.gameweek:board.weekDate):'season'}`;}
export function validateAwardBoard(board){
 if(!board||!['week','season'].includes(board.type))throw Error('Choose Team of the Week or Team of the Season.');
 // Preserve early prototype selections under their actual shape, without silently
 // reassigning players to new roles when correcting the formation catalogue.
 if(board.formationVersion===undefined){const legacy={'4-2-3-1':'4-2-3-1 Wide','3-5-2':'3-1-4-2','4-1-2-1-2':'4-1-2-1-2 Narrow'};board={...board,formation:legacy[board.formation]||board.formation};}
 else if(board.formationVersion!==FORMATION_CATALOGUE_VERSION)throw Error('Unsupported saved formation version.');
 if(typeof board.weekDate!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(board.weekDate)||!Number.isFinite(Date.parse(board.weekDate))||new Date(board.weekDate).toISOString().slice(0,10)!==board.weekDate)throw Error('Choose a valid week start date.');
 const gameweek=board.type==='week'?board.gameweek:undefined;
 if(gameweek!==undefined&&(!Number.isInteger(gameweek)||gameweek<1||gameweek>100))throw Error('Choose a valid league gameweek.');
 const minAppearances=Number(board.minAppearances);if(!Number.isInteger(minAppearances)||minAppearances<1||minAppearances>100)throw Error('Minimum appearances must be 1–100.');
 const slots=awardSlots(board.formation),eligibility={},selections={},seen=new Set();
 if(!board.eligibility||typeof board.eligibility!=='object'||!board.selections||typeof board.selections!=='object')throw Error('Invalid award selection settings.');
 for(const slot of slots){
  const allowed=board.eligibility[slot.id]??defaults[slot.position]??[slot.position];
  if(!Array.isArray(allowed)||!allowed.length||new Set(allowed).size!==allowed.length||allowed.some(position=>!AWARD_POSITIONS.includes(position)||(slot.position==='GK'?position!=='GK':position==='GK')))throw Error('Select at least one eligible position. Goalkeepers qualify only for goalkeeper.');
  eligibility[slot.id]=[...allowed];const player=board.selections[slot.id];if(!player)continue;
  if(typeof player.id!=='string'||!player.id||player.id.length>100||seen.has(player.id)||typeof player.name!=='string'||!player.name.trim()||player.name.length>100||typeof player.teamId!=='string'||typeof player.teamName!=='string'||player.teamName.length>100||!Array.isArray(player.positions)||!qualifies(player.positions,allowed,slot,board.manualPlacement===true)||!Number.isFinite(player.averageRating)||player.averageRating<0||player.averageRating>10||!Number.isInteger(player.appearances)||player.appearances<minAppearances)throw Error('Invalid or duplicate player in the award lineup.');
  const safeImage=url=>{if(!url)return '';if(typeof url!=='string'||url.length>2000)throw Error('Invalid player artwork.');if(/^\/assets\/[a-z0-9_./%-]+$/i.test(url)&&!url.includes('..'))return url;let parsed;try{parsed=new URL(url);}catch{throw Error('Invalid player artwork.');}if(parsed.protocol!=='https:'||parsed.username||parsed.password)throw Error('Use safe HTTPS artwork.');return url;};
  seen.add(player.id);selections[slot.id]={id:player.id,name:player.name,teamId:player.teamId,teamName:player.teamName,positions:[...player.positions],averageRating:player.averageRating,appearances:player.appearances,portraitUrl:safeImage(player.portraitUrl),badgeUrl:safeImage(player.badgeUrl)};
 }
 if(Object.keys(board.selections).some(id=>!slots.some(slot=>slot.id===id)))throw Error('Saved positions do not match the award formation.');
 const aiKeeper=board.aiKeeper??null;
 if(aiKeeper!==null&&(typeof aiKeeper!=='object'||typeof aiKeeper.name!=='string'||!aiKeeper.name.trim()||aiKeeper.name.length>80||selections['GK-1']))throw Error('Enter an AI keeper name, or clear the player keeper first.');
 return {formationVersion:FORMATION_CATALOGUE_VERSION,type:board.type,weekDate:board.weekDate,...(gameweek?{gameweek}:{}),formation:board.formation,minAppearances,eligibility,selections,...(board.manualPlacement===true?{manualPlacement:true}:{}),aiKeeper:aiKeeper?{name:aiKeeper.name.trim()}:null};
}
export function awardPeriod(board){
 const end=new Date(`${board.weekDate}T12:00:00Z`);end.setUTCDate(end.getUTCDate()+6);
 return board.type==='week'?{from:board.weekDate,to:end.toISOString().slice(0,10)}:{from:null,to:null};
}
export function rankAwardCandidates(records,{leagueKey,season,timeZone,board,slotId,gameweekFixtures,excludeDisconnectRatings=true}){
 const slot=slotId?awardSlots(board.formation).find(slot=>slot.id===slotId):null;
 if(slotId&&!slot)throw Error('Choose an award position.');
 const allowed=slot?(board.eligibility[slotId]||defaults[slot.position]||[slot.position]):null,period=awardPeriod(board),rows=new Map(),seen=new Set();
 const days=new Intl.DateTimeFormat('en-CA',{timeZone,year:'numeric',month:'2-digit',day:'2-digit'});
 for(const record of records){
  if(record.status!=='accepted'||record.statsUnderReview||record.leagueKey!==leagueKey||record.season!==season||!record.matchId||typeof record.playerId!=='string'||!record.playerId||typeof record.name!=='string'||!record.name.trim()||typeof record.teamId!=='string'||typeof record.teamName!=='string')continue;
  const timestamp=Number(record.timestamp);if(!Number.isFinite(timestamp))continue;
  if(board.type==='week'){
   if(board.gameweek){if(!gameweekFixtures?.has(record.fixtureId))continue;}
   else {const day=days.format(timestamp);if(day<period.from||day>period.to)continue;}
  }
  const key=JSON.stringify([record.fixtureId||record.matchId,record.playerId]);if(seen.has(key))continue;seen.add(key);
  let player=rows.get(record.playerId);if(!player){player={id:record.playerId,name:record.name,teamId:record.teamId,teamName:record.teamName,portraitUrl:record.portraitUrl||'',badgeUrl:record.badgeUrl||'',appearances:0,ratingCount:0,ratingTotal:0,positions:[],matchRatings:[]};rows.set(record.playerId,player);}
  const position=record.position||'UNK';
  player.appearances++;if(!player.positions.includes(position))player.positions.push(position);
  const rating=record.rating;if(typeof rating==='number'&&Number.isFinite(rating)&&rating>0&&rating<=10&&!(excludeDisconnectRatings&&rating===3)){player.ratingCount++;player.ratingTotal+=rating;player.matchRatings.push({fixtureId:record.fixtureId,rating});}
 }
 return [...rows.values()].filter(player=>player.appearances>=board.minAppearances&&player.ratingCount&&(!slot||qualifies(player.positions,allowed,slot,board.manualPlacement===true))).map(player=>({...player,averageRating:player.ratingTotal/player.ratingCount})).sort((a,b)=>b.averageRating-a.averageRating||b.appearances-a.appearances||a.name.localeCompare(b.name));
}
export function suggestAwardLineup(board,records,scope,{includeKeeper=false}={}){
 const next=validateAwardBoard(board);
 const rankedBoard={...next,manualPlacement:false};
 const used=new Set(Object.values(next.selections).map(p=>p.id));
 const openings=awardSlots(board.formation)
  .filter(s=>!next.selections[s.id]&&(s.position!=='GK'||includeKeeper&&!board.aiKeeper))
  .map(slot=>({slot,candidates:rankAwardCandidates(records,{...scope,board:rankedBoard,slotId:slot.id}).filter(p=>!used.has(p.id))}))
  .sort((a,b)=>a.candidates.length-b.candidates.length);
 for(const {slot,candidates} of openings){
  const player=candidates.find(p=>!used.has(p.id));
  if(player){next.selections[slot.id]=player;used.add(player.id);}
 }
 return validateAwardBoard(next);
}

export function assignAwardCandidate(board,slotId,player){
 if(Object.entries(board.selections).some(([id,selected])=>id!==slotId&&selected.id===player.id))throw Error('That player is already selected. Remove them from their current slot first.');
 return validateAwardBoard({...board,selections:{...board.selections,[slotId]:player}});
}
