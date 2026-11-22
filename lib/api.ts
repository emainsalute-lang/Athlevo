import type { Snapshot, Workspace } from './domain';
const base = () => typeof window !== 'undefined' && ['127.0.0.1', 'localhost'].includes(window.location.hostname) && ['3000', '3001'].includes(window.location.port) ? 'http://127.0.0.1:8787' : '';
export class ApiError extends Error {
    constructor(message: string, public status: number) { super(message); }
}
async function request<T>(path: string, init?: RequestInit): Promise<T> { const res = await fetch(base() + '/api' + path, { ...init, headers: { 'Content-Type': 'application/json', ...init?.headers } }); let body: unknown; try {
    body = await res.json();
}
catch {
    throw new ApiError('Server returned an unexpected response.', res.status);
} if (!res.ok) {
    const message = body && typeof body === 'object' && 'error' in body && typeof body.error === 'string' ? body.error : 'Request failed.';
    throw new ApiError(message, res.status);
} return body as T; }
export const loadWorkspace = () => request<Snapshot>('/workspace');
export const saveWorkspace = (data: Workspace, revision: number, summary: string) => request<Snapshot>('/workspace', { method: 'PUT', body: JSON.stringify({ data, revision, summary }) });
export const loadAudit = () => request<{
    entries: {
        id: string;
        summary: string;
        createdAt: string;
        revision: number;
    }[];
}>('/audit');
