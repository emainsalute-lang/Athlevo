'use client';
import {useEffect,useState} from 'react';
import {Copy,Plus} from 'lucide-react';
import {request} from '@/lib/api';
import type {Workspace} from '@/lib/domain';

type Invite={code:string;role:'coach'|'viewer';teamIds:string[];enabled:boolean;expiresAt:string};
export default function TeamInviteManager({workspace}:{workspace:Workspace}){
 const [invites,setInvites]=useState<Invite[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){setInvites((await request<{invites:Invite[]}>('/access/team-invites')).invites)}
 useEffect(()=>{void load().catch(e=>setError(e.message))},[]);
 return <section className="onboarding-card invitation-manager"><h2>Join instantly with an invite code</h2><p>Choose the team and access level once. Share the code privately; staff enter it after signing in and join immediately. Codes expire after 7 days.</p>
 {error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <form onSubmit={async e=>{e.preventDefault();const form=new FormData(e.currentTarget);setBusy(true);setError('');setNotice('');try{await request('/access/team-invites',{method:'POST',body:JSON.stringify({role:form.get('role'),teamIds:[form.get('team')]})});await load();setNotice('Code created. Share it with the staff joining this team.')}catch(e){setError(e instanceof Error?e.message:'Could not create code.')}finally{setBusy(false)}}}><fieldset disabled={busy||!workspace.teams.length}><div className="formgrid"><label>Team<select name="team" required>{workspace.teams.map(team=><option key={team.id} value={team.id}>{team.name}</option>)}</select></label><label>Access level<select name="role"><option value="viewer">Viewer — read only</option><option value="coach">Coach — can edit team records</option></select></label></div><div className="actions"><button className="primary" disabled={busy||!workspace.teams.length}><Plus size={15}/>{busy?'Creating…':'Create team code'}</button></div></fieldset></form>
 {!workspace.teams.length&&<p>Create and save a team before making an invite code.</p>}
 <div className="access-token-list">{invites.map(invite=>{const active=invite.enabled&&invite.expiresAt>new Date().toISOString();return <div className="access-token-row" key={invite.code}><div><strong>{invite.teamIds.map(id=>workspace.teams.find(team=>team.id===id)?.name||'Removed team').join(', ')} · {invite.role}</strong><small>{active?'Expires '+new Date(invite.expiresAt).toLocaleString():invite.enabled?'Expired':'Revoked'}</small><code style={{overflowWrap:'anywhere',userSelect:'all'}}>{invite.code}</code></div>{active&&<div className="actions"><button type="button" className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(invite.code);setNotice('Invite code copied.')}catch{setError('Select and copy the code shown above.')}}}><Copy size={14}/>Copy</button><button type="button" disabled={busy} onClick={async()=>{setBusy(true);setError('');try{await request('/access/team-invites',{method:'DELETE',body:JSON.stringify({code:invite.code})});await load();setNotice('Code revoked. Existing members keep their access; remove their teams in Staff access if needed.')}catch(e){setError(e instanceof Error?e.message:'Could not revoke code.')}finally{setBusy(false)}}}>Revoke</button></div>}</div>})}</div>
 </section>;
}
