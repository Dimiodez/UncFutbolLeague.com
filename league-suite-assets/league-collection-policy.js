import {activeCollectionFixtures,collectionWindow} from './league-collection-window.js';
export const LEGACY_EA_RECHECK_REASON='3–0 result with missing/3.0 ratings or no recorded player goals: confirm the regulation score.';
const needsRecheck = review => review.eaRecheck===true || review.reason===LEGACY_EA_RECHECK_REASON;
export function collectionPlan(draft,health={},now=Date.now()){
 const live=activeCollectionFixtures(draft,now),accepted=new Set((draft.acceptedResults||[]).map(r=>r.fixtureId));
 const held=new Set((draft.pendingResults||[]).filter(p=>p.staffReviewRequired===true&&!needsRecheck(p)).map(p=>p.fixtureId));
 const missing=draft.fixtures.filter(f=>!f.datePending&&!accepted.has(f.id)&&!held.has(f.id)&&f.startsAt<=now&&now-f.startsAt<=7*86400000&&now>collectionWindow(draft,f).to+15*60000);
 const last=Date.parse(health.lastCatchupCheck||'');
 const catchup=!live.length&&missing.length&&(!Number.isFinite(last)||now-last>=30*60000);
 return {mode:live.length?'live':catchup?'catchup':'idle',fixtures:live.length?live:catchup?missing:[],missingCount:missing.length};
}

export function collectionClubBatch(draft,fixtures,mode,now){
 const size=mode==='catchup'?10:6,tick=Math.floor(now/300000);
 const all=[...new Set(fixtures.flatMap(f=>[f.home.eaClubId,f.away.eaClubId]).filter(Boolean))];
 if(!all.length)return [];
 const offset=(tick*size)%all.length;
 const reviewIds=new Set((draft.pendingResults||[]).filter(needsRecheck).map(p=>p.fixtureId));
 const review=fixtures.filter(f=>reviewIds.has(f.id)&&f.home.eaClubId&&f.away.eaClubId);
 const pair=review.length?review[tick%review.length]:null;
 const priority=pair?[pair.home.eaClubId,pair.away.eaClubId]:[];
 return [...new Set([...priority,...all.slice(offset),...all.slice(0,offset)])].slice(0,size);
}
