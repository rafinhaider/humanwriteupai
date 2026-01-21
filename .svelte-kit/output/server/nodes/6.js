import * as server from '../entries/pages/ai-rewriter/_page.server.ts.js';

export const index = 6;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/ai-rewriter/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/ai-rewriter/+page.server.ts";
export const imports = ["_app/immutable/nodes/6.HYIgRiWm.js","_app/immutable/chunks/eYWguvpp.js","_app/immutable/chunks/BUsqSjvk.js"];
export const stylesheets = [];
export const fonts = [];
