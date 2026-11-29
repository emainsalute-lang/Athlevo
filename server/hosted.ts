import {runAutomations} from './communications';
import { api, type Bindings } from './api';
import { assets } from '../outputs/assets.generated';
export default { async scheduled(_event:ScheduledController,env:Bindings,ctx:ExecutionContext){ctx.waitUntil(runAutomations(env));}, async fetch(request: Request, env: Bindings, ctx: ExecutionContext) {
        const url = new URL(request.url);
        if (url.pathname.startsWith('/api/')) {
            const apiUrl = new URL(request.url);
            apiUrl.pathname = url.pathname.slice(4);
            return api.fetch(new Request(apiUrl, request), env, ctx);
        }
        if (!['GET', 'HEAD'].includes(request.method))
            return new Response('Method not allowed', { status: 405 });
        const key = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname;
        const asset = assets[key] || assets[url.pathname + '/index.html'];
        if (!asset)
            return new Response('Not found', { status: 404, headers: { 'Content-Type': 'text/plain' } });
        const data = Uint8Array.from(atob(asset.body), c => c.charCodeAt(0));
        return new Response(request.method === 'HEAD' ? null : data, { headers: { 'Content-Type': asset.type, 'Cache-Control': key.startsWith('/_next/') ? 'public,max-age=31536000,immutable' : 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', 'X-Frame-Options': 'SAMEORIGIN' } });
    } };
