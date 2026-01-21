import * as server from '../entries/pages/billing/_page.server.ts.js';

export const index = 7;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/billing/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/billing/+page.server.ts";
export const imports = ["_app/immutable/nodes/7.fLuNuI8q.js","_app/immutable/chunks/eYWguvpp.js","_app/immutable/chunks/BUsqSjvk.js"];
export const stylesheets = [];
export const fonts = [];
