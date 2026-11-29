import {approvedResultsApi} from '../../_lib/approved-results.js';
export const onRequest=({request,env})=>approvedResultsApi(request,env);
