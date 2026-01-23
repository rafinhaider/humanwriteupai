import * as server from '../entries/pages/ai-detector/_page.server.ts.js';

export const index = 5;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/ai-detector/_page.svelte.js')).default;
export { server };
export const server_id = "src/routes/ai-detector/+page.server.ts";
export const imports = ["_app/immutable/nodes/5.HYIgRiWm.js","_app/immutable/chunks/eYWguvpp.js","_app/immutable/chunks/BUsqSjvk.js"];
export const stylesheets = [];
export const fonts = [];
