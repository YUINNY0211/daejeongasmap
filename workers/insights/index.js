import {collectScheduled} from '../../functions/_lib/insight-jobs.js';
// EIA uses the established official XLS/Python pipeline in GitHub Actions.
// This Worker only collects the existing weather/air publication slots.
export default {async scheduled(event,env,ctx){if(env.INSIGHT_COLLECTION_ENABLED!=='true')return;ctx.waitUntil(collectScheduled(env,event.scheduledTime));},async fetch(){return new Response('Not found',{status:404});}};
