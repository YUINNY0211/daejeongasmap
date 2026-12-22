import {performanceAbout} from './_lib/public-performance.js';
export const onRequestGet=context=>performanceAbout(context);
