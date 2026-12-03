// Operator approved 2026-12-03. Kept in the release to avoid rewriting Pages Secrets.
// Existing explicit environment false values still act as an emergency override.
export const visitObservationPolicy=Object.freeze({approved:true,revision:'2026-12-03',lastDayValidityDays:365});
export const visitFeatureEnabled=(env,name)=>env[name]===undefined?visitObservationPolicy.approved:env[name]==='true';
