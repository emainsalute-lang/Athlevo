'use client';
import TeamInviteManager from './team-invite-manager';
import {usesFirebase} from '@/lib/firebase-mode';
import {useEffect,useState} from 'react';
import type {Workspace} from '@/lib/domain';
import {ageOn} from '@/lib/enrollment';
import {loadAccess,createInvitation,reissueInvitation,revokeAccessLink,createRecoveryLink,type AccessLink,type AccessStatus} from '@/lib/account-access';
import {getAuth} from '@/lib/api';

function AccountInvitationsLegacy({workspace,audience='staff',minimumPlayerAge=13,onChanged}:{workspace:Workspace;audience?:'staff'|'family';minimumPlayerAge?:number;onChanged?:()=>Promise<void>}){
 const [status,setStatus]=useState<AccessStatus|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[link,setLink]=useState<AccessLink|null>(null),[role,setRole]=useState(audience==='staff'?'coach':'parent'),[ids,setIds]=useState<string[]>([]),[copied,setCopied]=useState(false);
 async function refresh(){try{setStatus(await loadAccess())}catch(e){setError(e instanceof Error?e.message:'Could not load invitations.')}}
 useEffect(()=>{void refresh()},[]);
 async function run(action:()=>Promise<AccessLink|{ok:boolean}>){setBusy(true);setError('');setLink(null);setCopied(false);try{const result=await action();if('link' in result)setLink(result);await refresh();await onChanged?.();return true}catch(e){setError(e instanceof Error?e.message:'Could not update access.');return false}finally{setBusy(false)}}
 const tokens=status?.tokens.filter(t=>audience==='family'?['parent','player'].includes(t.role):!['parent','player'].includes(t.role))||[];
 return <section className="onboarding-card invitation-manager" aria-label={audience==='staff'?'Staff invitations':'Family invitations'}><h2>{audience==='staff'?'Invite your staff':'Invite parents and players'}</h2><p>Invite people using their email address. {status?.mode==='hosted'?'They accept using their verified sign-in account.':'They choose their own password when they accept.'}</p>
 {status?.mode==='hosted'&&<p className="notice">Invited accounts sign in with the same verified email through ChatGPT. The site owner must also grant site access.</p>}
 {status&&!status.emailConfigured&&<p className="notice">Email delivery is not configured. Create a secure invitation link and share it privately.</p>}
 {error&&<div className="form-error" role="alert">{error}<button type="button" onClick={()=>void refresh()}>Retry</button></div>}
 {link&&<div className="access-link-result" role="status"><strong>{link.delivery==='accepted'?'Email accepted for delivery':link.delivery==='failed'?'Email could not be sent. Share this link privately.':'Secure account link ready to share privately'}</strong><p>Expires {new Date(link.expiresAt).toLocaleString()}. This link works once.</p><label>Secure account link<input readOnly value={link.link} onFocus={e=>e.target.select()}/></label><button type="button" className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(link.link);setCopied(true)}catch{setError('Copy the link from the field above.')}}}>{copied?'Copied':'Copy link'}</button><button type="button" onClick={()=>setLink(null)}>Hide link</button></div>}
 <form onSubmit={async e=>{e.preventDefault();const form=e.currentTarget,f=new FormData(form);if(await run(()=>createInvitation({name:String(f.get('name')),email:String(f.get('email')),role,athleteIds:ids}))){form.reset();setIds([])}}}><fieldset disabled={busy}><div className="formgrid"><label>Full name<input name="name" required minLength={2} maxLength={100} autoComplete="name"/></label><label>Email address<input name="email" type="email" required autoComplete="email"/></label><label>Role<select value={role} onChange={e=>{setRole(e.target.value);setIds([])}}>{audience==='staff'?<><option value="coach">Coach</option><option value="viewer">Viewer</option></>:<><option value="parent">Parent</option><option value="player">Player</option></>}</select></label></div>
 {audience==='family'&&<fieldset className="invitation-players"><legend>Linked registrations</legend><p className="notice">{role==='player'?'Select one player aged '+minimumPlayerAge+' or older.':'Select the children this parent may access.'}</p>{workspace.athletes.filter(a=>role!=='player'||(ageOn(a.dob)??-1)>=minimumPlayerAge).map(a=><label className="check" key={a.id}><input type={role==='player'?'radio':'checkbox'} name="invite-player" checked={ids.includes(a.id)} onChange={e=>setIds(role==='player'?[a.id]:e.target.checked?[...ids,a.id]:ids.filter(id=>id!==a.id))}/>{a.name}</label>)}{!workspace.athletes.length&&<p>Add registrations before inviting families.</p>}</fieldset>}
 <div className="actions"><button className="primary" disabled={busy||(audience==='family'&&!ids.length)}>{busy?'Creating invitation...':'Create invitation'}</button></div></fieldset></form>
 {status?.mode==='local'&&<details className="recovery-admin"><summary>Help someone recover their account</summary><p>Verify the account holder before sharing a recovery link. It expires after 30 minutes.</p><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void run(()=>createRecoveryLink(String(f.get('email'))))}}><fieldset disabled={busy}><label>Account email<input type="email" name="email" required/></label><button className="secondary">Create recovery link</button></fieldset></form></details>}
 <h3>Recent account links</h3>{!status?<p>Loading invitations...</p>:!tokens.length?<p>No invitations yet.</p>:<div className="access-token-list">{tokens.map(t=>{const active=!t.consumedAt&&t.expiresAt>new Date().toISOString();return <div className="access-token-row" key={t.id}><div><strong>{t.name}</strong><small>{t.email} / {t.purpose==='invite'?'Invitation':'Password recovery'}</small><small>{t.consumedAt?'Used or revoked':active?'Expires '+new Date(t.expiresAt).toLocaleString():'Expired'}</small></div><div className="actions">{active&&<button type="button" disabled={busy} onClick={()=>void run(()=>revokeAccessLink(t.id))}>Revoke</button>}{t.purpose==='invite'&&!t.activated&&<button type="button" disabled={busy} onClick={()=>void run(()=>reissueInvitation(t.userId))}>Reissue invitation</button>}</div></div>})}</div>}
 </section>;
}

export default function AccountInvitations(props:Parameters<typeof AccountInvitationsLegacy>[0]){
 if(usesFirebase())return <TeamAccountAccess workspace={props.workspace}/>;
 return <AccountInvitationsLegacy {...props}/>;
}

function TeamAccountAccess({workspace}:{workspace:Workspace}){
 const [shared,setShared]=useState<boolean|null>(null),[email,setEmail]=useState(''),[error,setError]=useState('');
 useEffect(()=>{let active=true;getAuth().then(auth=>{if(active){setShared(auth.user?.workspaceMode==='shared');setEmail(auth.user?.email||'')}}).catch(()=>{if(active)setError('Could not load team access. Please reload.')});return()=>{active=false}},[]);
 if(error)return <p className="form-error" role="alert">{error}</p>;
 if(shared===null)return <p>Loading team access…</p>;
 if(!shared)return <TeamInviteManager workspace={workspace}/>;
 return <section className="onboarding-card"><h2>Share your team login</h2><p>Your teammates use the same team account: <strong>{email}</strong>.</p><p>Share the account email, password and saved team login code with them. They can sign in directly without creating another account or requesting approval.</p><p>Need a login code? Open Settings → My account → Shared team login to create one.</p></section>;
}
