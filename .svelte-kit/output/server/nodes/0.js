import * as server from '../entries/pages/_layout.server.ts.js';

export const index = 0;
let component_cache;
export const component = async () => component_cache ??= (await import('../entries/pages/_layout.svelte.js')).default;
export { server };
export const server_id = "src/routes/+layout.server.ts";
export const imports = ["_app/immutable/nodes/0.Cq-Jw4f4.js","_app/immutable/chunks/eYWguvpp.js","_app/immutable/chunks/BUsqSjvk.js","_app/immutable/chunks/BFfS2bAb.js","_app/immutable/chunks/DaLww8S5.js"];
export const stylesheets = ["_app/immutable/assets/0.C0hqz6Wc.css"];
export const fonts = [];
