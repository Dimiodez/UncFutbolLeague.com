import {activeWorkerLeague,nativeDivision,seasonToken} from './worker-season.js';
import {APPROVED_COMPETITIONS,loadApprovedSeason} from './approved-results.js';
import {buildLeagueSchedule} from '../../league-suite-runtime/league-engine.js';
import {acceptedAppearances} from '../../league-suite-runtime/league-results.js';
import {awardCompetition,awardGameweeks} from '../../league-suite-runtime/league-award-gameweeks.js';
import {awardLeagueKey,awardSlots,rankAwardCandidates,validateAwardBoard} from '../../league-suite-runtime/league-awards-model.js';

const domestic=new Set(['s2-6v6','s2-10v10']);

export async function confirmPublicAward(checked,key,env){
  const native=!!nativeDivision(key);
  const active=native?await activeWorkerLeague(env.LEAGUE_SUITE_DB,key):null;
  const config=native&&active?{division:nativeDivision(key),leagueId:active.id,name:JSON.parse(active.draft_json||active.payload).settings.league}:APPROVED_COMPETITIONS[key];
  if(!native&&!domestic.has(key)||!config||checked.leagueKey!==(native?config.leagueId:key)||checked.settings.format!==config.division)throw Error('Choose the linked 6v6 or 10v10 competition.');

  const row=native?active:await env.LEAGUE_SUITE_DB.prepare('SELECT draft_json FROM preview_league_results WHERE id=?').bind(config.leagueId).first();
  if(!row?.draft_json)throw Error('Shared competition records are unavailable.');
  const saved=JSON.parse(row.draft_json);
  if(!native&&awardCompetition(saved.settings)!==key)throw Error('Shared competition identity does not match.');
  const draft={...buildLeagueSchedule(saved.settings),acceptedResults:saved.acceptedResults||[]};
  const scope={leagueKey:awardLeagueKey(draft.settings),season:draft.settings.season,timeZone:draft.settings.timeZone,board:checked.board,excludeDisconnectRatings:draft.settings.pageContent?.stats?.excludeDisconnectRatings??true};
  if(checked.board.type==='week'){
    const season=native?null:await loadApprovedSeason(env,key);
    const week=awardGameweeks(draft,season).find(day=>day.number===checked.board.gameweek);
    if(!week?.fixtures.length)throw Error('Select an official gameweek with linked fixtures before publishing.');
    scope.gameweekFixtures=new Set(week.fixtures.map(f=>f.id));
    if(week.date)scope.board={...scope.board,weekDate:week.date};
  }
  const scheduled=new Set(draft.fixtures.map(f=>f.id));
  const records=acceptedAppearances(draft).filter(record=>scheduled.has(record.fixtureId));
  const selections={};
  for(const [slotId,player] of Object.entries(scope.board.selections)){
    const candidate=rankAwardCandidates(records,{...scope,slotId}).find(p=>p.id===player.id);
    if(!candidate)throw Error('Refresh '+player.name+'’s selection using verified ratings for this competition and period.');
    selections[slotId]={...candidate,portraitUrl:player.portraitUrl,badgeUrl:player.badgeUrl};
  }
  return {...checked,settings:{league:config.name,season:native?'Season 3':'Season 2',format:config.division,timeZone:draft.settings.timeZone},board:validateAwardBoard({...scope.board,selections}),publicCompetition:key};
}

export async function publicLeagueAwards(request,env){
  const headers={'cache-control':'no-cache, max-age=0, must-revalidate'};
  if(!['GET','HEAD'].includes(request.method))return Response.json({error:'Read-only awards.'},{status:405,headers:{...headers,allow:'GET, HEAD'}});
  if(!env.LEAGUE_SUITE_DB)return Response.json({error:'Published awards are unavailable.'},{status:503,headers});
  try{
    const rows=await env.LEAGUE_SUITE_DB.prepare(`SELECT snapshot FROM preview_award_publications
      WHERE json_extract(snapshot,'$.publicCompetition') IS NOT NULL ORDER BY published_at DESC LIMIT 250`).all();
    const current=new Map();
    for(const division of new Set(rows.results.map(r=>nativeDivision(JSON.parse(r.snapshot).publicCompetition)).filter(Boolean))){
      const series=await env.LEAGUE_SUITE_DB.prepare('SELECT p.id,p.season_id FROM suite_competition_series s JOIN suite_planning_leagues p ON p.id=s.active_league WHERE s.series=?').bind(division).first();
      if(series)current.set('s'+seasonToken(series.season_id,series.id)+'-'+division,series.id);
    }
    const publications=rows.results.flatMap(row=>{
      const record=JSON.parse(row.snapshot);
      const native=nativeDivision(record.publicCompetition);
      if(native?current.get(record.publicCompetition)!==record.leagueKey:!domestic.has(record.publicCompetition))return [];
      const {board,weekNumber}=record;
      const players=awardSlots(board.formation).flatMap(slot=>{
        const player=board.selections[slot.id];
        if(player)return [{name:player.name,teamName:player.teamName,rating:player.averageRating,appearances:player.appearances,image:player.portraitUrl,position:slot.position,x:slot.x,y:slot.y,width:slot.width}];
        return slot.position==='GK'&&board.aiKeeper?[{name:board.aiKeeper.name,position:'GK',ai:true,x:slot.x,y:slot.y,width:slot.width}]:[];
      });
      return [{published:true,season:native?record.publicCompetition.slice(1,-(native.length+1)):'2',division:nativeDivision(record.publicCompetition)||APPROVED_COMPETITIONS[record.publicCompetition].division,kind:board.type==='week'?'totw':'tots',gameweek:weekNumber,formation:board.formation,players}];
    });
    return request.method==='HEAD'?new Response(null,{headers}):Response.json({publications},{headers});
  }catch{return Response.json({error:'Published awards are temporarily unavailable.'},{status:503,headers});}
}
