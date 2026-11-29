import { requestErrorText } from './ui-copy';
import type { Snapshot, Workspace } from './domain';
import type { AuthState, PortalUser } from './auth-types';
const base=()=>{if(process.env.NEXT_PUBLIC_API_ORIGIN)return process.env.NEXT_PUBLIC_API_ORIGIN;if(typeof window!=='undefined'&&['127.0.0.1','localhost'].includes(window.location.hostname)&&process.env.NODE_ENV==='development')return `http://${window.location.hostname}:8787`;return ''};
export class ApiError extends Error {
    constructor(message: string, public status: number) { super(message); }
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> { const res = await fetch(base() + '/api' + path, { ...init, credentials: 'include', headers: { 'Content-Type': 'application/json', ...init?.headers } }).catch(() => { throw new ApiError('Cannot connect to the server. Check your connection and retry.', 0); }); let body: unknown; try {
    body = await res.json();
}
catch {
    throw new ApiError('The server response could not be read. Try again.', res.status);
} if (!res.ok) {
    if(res.status===404&&path==='/preferences')throw new ApiError('The local server needs restarting. Restart the API server and retry.',404);
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : 'Request failed.';
    throw new ApiError(requestErrorText(message), res.status);
} return body as T; }
export const loadWorkspace = () => request<Snapshot>('/workspace');
export const saveWorkspace = (data: Workspace, revision: number, summary: string, sportId?:string) => request<Snapshot>('/workspace', { method: 'PUT', body: JSON.stringify({ data, revision, summary, sportId }) });
export type AuditEntry = {
    id: string;
    summary: string;
    createdAt: string;
    revision: number;
};
export const loadAudit = (sportId?:string) => request<{
    entries: AuditEntry[];
}>('/audit'+(sportId?'?sport='+encodeURIComponent(sportId):''));
export const getAuth = () => request<AuthState>('/auth/session');
export const signIn = (email: string, password: string) => request<AuthState>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
export const setupAccount = (name: string, email: string, password: string) => request<AuthState>('/auth/setup', { method: 'POST', body: JSON.stringify({ name, email, password }) });
export const signOut = () => request<{
    ok: boolean;
}>('/auth/logout', { method: 'POST', body: '{}' });
export const getStaff = () => request<{
    users: PortalUser[];
}>('/staff');
export const addStaff = (data: {
    name: string;
    email: string;
    role: string;
    password?: string;
}) => request<{
    user: PortalUser;
}>('/staff', { method: 'POST', body: JSON.stringify(data) });
export const changePassword = (current: string, password: string) => request<{
    ok: boolean;
}>('/auth/password', { method: 'POST', body: JSON.stringify({ current, password }) });

export const getSportPreference=()=>request<{sportId:string|null}>('/preferences');
export const setSportPreference=(sportId:string)=>request<{sportId:string}>('/preferences',{method:'PUT',body:JSON.stringify({sportId})});
