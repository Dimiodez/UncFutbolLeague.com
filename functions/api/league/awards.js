import {publicLeagueAwards} from '../../_lib/public-league-awards.js';
export const onRequest=({request,env})=>publicLeagueAwards(request,env);
