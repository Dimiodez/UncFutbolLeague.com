import {seasonPlanningApi} from '../../_lib/season-planning.js';
import {suiteAccess,suiteAccessApi,suiteDenied,privateSuiteResponse} from '../../_lib/league-suite-access.js';
import {previewLeagueResultsApi} from '../../../league-suite-runtime/functions/_lib/preview-league-results.js';
import {previewDraftsApi} from '../../../league-suite-runtime/functions/_lib/preview-drafts.js';
import {previewEaApi} from '../../../league-suite-runtime/functions/_lib/preview-ea.js';
import {previewRegistrationApi} from '../../../league-suite-runtime/functions/_lib/preview-registration.js';
import {previewAwardsApi} from '../../../league-suite-runtime/functions/_lib/preview-awards.js';
import {previewTeamHubApi} from '../../../league-suite-runtime/functions/_lib/preview-team-hub.js';
import {leagueCentreApi} from '../../_lib/league-centre.js';
import {matchdayControlApi} from '../../_lib/matchday-control.js';
import {matchdayCalendarApi} from '../../_lib/matchday-calendar.js';
import {loadApprovedSeason} from '../../_lib/approved-results.js';
import {internationalTeamLinksApi} from '../../_lib/international-team-links.js';
import {internationalTrackerApi} from '../../_lib/international-tracker.js';
import {teamReadinessApi} from '../../_lib/team-readiness.js';
import {confirmPublicAward} from '../../_lib/public-league-awards.js';
export async function onRequest({request,env}){
 const url=new URL(request.url),path=url.pathname.replace('/api/league-suite/','');
 if(path==='access')return suiteAccessApi(request,env);
 const access=await suiteAccess(request,env);if(!access.allowed)return suiteDenied(access);
 if(path==='team-readiness'){
  try{return privateSuiteResponse(await teamReadinessApi(request,env));}
  catch{return privateSuiteResponse(Response.json({error:'Team readiness is temporarily unavailable.'},{status:503}));}
 }
 if(path==='matchday-calendar')return privateSuiteResponse(await matchdayCalendarApi(request,{...env,SUITE_ACTOR:access.user},(scoped,key)=>loadApprovedSeason(scoped,key,{applyCalendar:false})));
 if(path==='international-setup')return privateSuiteResponse(await internationalTeamLinksApi(request,{...env,SUITE_ACTOR:access.user}));
 if(path==='international-tracker')return privateSuiteResponse(await internationalTrackerApi(request,{...env,SUITE_ACTOR:access.user}));
 if(!env.LEAGUE_SUITE_DB)return new Response('Suite test storage unavailable',{status:503});
 const scoped={...env,PUBLIC_DB:env.DB,DB:env.LEAGUE_SUITE_DB,SUITE_ACTOR:access.user};
 const handlers={'season-planning':seasonPlanningApi,display:leagueCentreApi,'worker-preview':(input,db)=>leagueCentreApi(input,db,{fanPreview:true}),'matchday-control':matchdayControlApi,'league-results':previewLeagueResultsApi,drafts:previewDraftsApi,registration:previewRegistrationApi,awards:(request,scoped)=>previewAwardsApi(request,scoped,{confirmPublic:(checked,key)=>confirmPublicAward(checked,key,env)}),'team-hub':previewTeamHubApi};
 url.pathname='/api/'+path;const internal=new Request(url,request),handler=path.startsWith('ea/')?previewEaApi:handlers[path];
 return handler?privateSuiteResponse(await handler(internal,scoped)):new Response('Not found',{status:404});
}
