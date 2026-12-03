import {usesFirebase} from './firebase-mode';
import { requestErrorText } from './ui-copy';
import type { Snapshot, Workspace } from './domain';
import type { AuthState, PortalUser } from './auth-types';
const origins=()=>{
    if(process.env.NEXT_PUBLIC_API_ORIGIN)return [process.env.NEXT_PUBLIC_API_ORIGIN];
    if(typeof window!=='undefined'&&['127.0.0.1','localhost'].includes(window.location.hostname))
        return [`http://${window.location.hostname}:8787`,''];
    return [''];
};
export class ApiError extends Error {
    constructor(message: string, public status: number) { super(message); }
}
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
    let res: Response | undefined;
    let networkError = false;
    let unreadableStatus = 0;
    if(usesFirebase()){const {firebaseRequest}=await import('./firebase-portal');res=await firebaseRequest(path,init);}
    else for(const origin of origins()){
        try{
            const candidate=await fetch(origin+'/api'+path,{...init,credentials:'include',headers:{'Content-Type':'application/json',...init?.headers}});
            const contentType=candidate.headers.get('content-type')||'';
            if(!contentType.includes('application/json')&&candidate.status!==204){
                unreadableStatus=candidate.status;
                continue;
            }
            res=candidate;
            break;
        }catch(error){
            networkError=true;
        }
    }
    if(!res){
        throw new ApiError(networkError?'Cannot connect to the server. Start the API server and retry.':'The server returned an unreadable response. Start or restart the API server and retry.',unreadableStatus);
    }
    let body: unknown;
    try {
        body=await res.json();
    }catch{
        throw new ApiError(res.status>=500?'The API server is unavailable. Restart it and try again.':'The server returned an unreadable response. Restart the API server and retry.',res.status);
    }
    if(!res.ok) {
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
export const joinTeamWithCode=(code:string)=>request<AuthState>('/access/join',{method:'POST',body:JSON.stringify({code})});
export const setFirebaseStaffTeams=(userId:string,teamIds:string[])=>request<{ok:boolean}>('/staff/teams',{method:'POST',body:JSON.stringify({userId,teamIds})});
export const signIn = (email: string, password: string, loginCode?:string) => request<AuthState>('/auth/login', { method: 'POST', body: JSON.stringify({ email, password, ...(loginCode?{loginCode}:{}) }) });
export type TeamSignupResult=AuthState & {createdLoginCode?:string;createdCoachCode?:string};
export const createUserAccount=(name:string,email:string,password:string,requestedTeam:string,requestedRole:'coach'|'parent'|'player')=>request<TeamSignupResult>('/auth/signup',{method:'POST',body:JSON.stringify({name,email,password,requestedTeam,requestedRole})});
export const updateStaffRole=(userId:string,role:'coach'|'viewer'|'parent'|'player')=>request<{ok:boolean}>('/staff/role',{method:'POST',body:JSON.stringify({userId,role})});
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
export const changePassword = (current: string, password: string, loginCode?:string) => request<{
    ok: boolean;
}>('/auth/password', { method: 'POST', body: JSON.stringify({ current, password, ...(loginCode?{loginCode}:{}) }) });

export const getSportPreference=()=>request<{sportId:string|null}>('/preferences');
export const setSportPreference=(sportId:string)=>request<{sportId:string}>('/preferences',{method:'PUT',body:JSON.stringify({sportId})});
