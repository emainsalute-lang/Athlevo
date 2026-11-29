'use client';
import AccountInvitations from './account-invitations';
import { useEffect, useState } from 'react';
import { Plus, Download, Upload, ShieldCheck, LockKeyhole, Users, Building2, Database, LoaderCircle } from 'lucide-react';
import {sportTerms} from '@/lib/sport-workspace';
import type { Workspace } from '@/lib/domain';
import type { AuthState, PortalUser } from '@/lib/auth-types';
import { getStaff, addStaff, changePassword } from '@/lib/api';
export default function PortalSettings({ data, auth, busy, onRename, onBackup, onImport, onCSV, onLegacy, legacyAvailable, onNotice, sportName, onLanguage, onBranch, onPermission, onSetup }: {
    onSetup?:()=>void;
    data: Workspace;
    auth: AuthState;
    busy: boolean;
    onRename: (name: string) => Promise<boolean>;
    onBackup: () => void;
    onImport: () => void;
    onCSV: () => void;
    onLegacy: () => void;
    legacyAvailable: boolean;
    onNotice: (s: string) => void;
    sportName?:string;
    onLanguage?: (language:'en'|'ar')=>void;
    onBranch?: (branch:string)=>void;
    onPermission?: (userId:string,key:'registrations'|'training'|'fees'|'communication'|'reports',value:boolean)=>void;
}) { const terms=sportTerms(data.sports[0]?.id||''); const [tab, setTab] = useState('academy'), [users, setUsers] = useState<PortalUser[]>([]), [showAdd, setShowAdd] = useState(false), [saving, setSaving] = useState(false), [error, setError] = useState(''), [name, setName] = useState(data.academy); const admin = auth.user?.role === 'admin'; useEffect(() => { if (admin && tab === 'staff')
    getStaff().then(r => setUsers(r.users)).catch(e => setError(e.message)); }, [admin, tab]); return <div className="settings-layout"><nav className="settings-nav" aria-label="Settings sections">{[['academy', 'Academy details', Building2], ...(admin ? [['staff', 'Staff access', Users] as const] : []), ['data', 'Data & backups', Database], ['account', 'My account', LockKeyhole]].map(([id, label, Icon]) => { const I = Icon as typeof Users; return <button key={String(id)} className={tab === id ? 'selected' : ''} onClick={() => { setTab(String(id)); setError(''); }}><I size={17}/>{String(label)}</button>; })}</nav><section className="portal-panel settings-panel">{error && <div className="form-error" role="alert">{error}</div>}{tab === 'academy' && <><div className="settings-section-heading"><h2>Academy details</h2>{admin&&<button type="button" className="secondary" onClick={onSetup}>Open setup guide</button>}<p>The academy name shown in the sidebar.</p></div><form onSubmit={async (e) => { e.preventDefault(); await onRename(name);     }}><label>Academy name<input value={name} onChange={e => setName(e.target.value)} required maxLength={100} disabled={!admin || busy}/></label><div className="settings-static"><span>Workspace type</span><b>Multi-sport academy</b></div><div className="formgrid"><label>Interface language<select value={data.language||'en'} disabled={!admin||busy} onChange={e=>onLanguage?.(e.target.value as 'en'|'ar')}><option value="en">English</option><option value="ar">العربية (Arabic)</option></select></label><label>Active branch<select value={data.activeBranch||''} disabled={!admin||busy} onChange={e=>onBranch?.(e.target.value)}><option value="">All branches</option>{(data.branches||[]).map(b=><option value={b.id} key={b.id}>{b.name}</option>)}</select></label></div>{admin ? <div className="actions"><button className="primary" disabled={busy}>Save changes</button></div> : <p className="notice">Only administrators can change academy details.</p>}</form></>}{tab === 'staff' && admin && <><AccountInvitations workspace={data}/><div className="settings-section-heading staff-heading"><div><h2>Staff access</h2><p>Manage staff accounts and roles.</p></div><button className="secondary" onClick={() => setShowAdd(!showAdd)}><Plus size={15}/>Create account directly</button></div><div className="permission-guide"><ShieldCheck size={18}/><p><b>Administrator</b> manages the workspace and staff. <b>Coach</b> edits registrations and training records. <b>Viewer</b> has read-only access.</p></div>{showAdd && <form className="staff-create" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); setSaving(true); setError(''); try {
    await addStaff({ name: String(f.get('name')), email: String(f.get('email')), role: String(f.get('role')), ...(auth.mode === 'local' ? { password: String(f.get('password')) } : {}) });
    setUsers((await getStaff()).users);
    setShowAdd(false);
    onNotice('Staff account created.');
}
catch (e) {
    setError(e instanceof Error ? e.message : 'Could not create the account. Try again.');
}
finally {
    setSaving(false);
} }}><fieldset disabled={saving}><div className="formgrid"><label>Full name<input name="name" required minLength={2} maxLength={100}/></label><label>Email address<input name="email" type="email" required/></label><label>Role<select name="role"><option value="coach">Coach</option><option value="viewer">Viewer (read-only)</option></select></label>{auth.mode === 'local' && <label>Initial password<input name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password"/></label>}</div><p className="notice">{auth.mode === 'local' ? 'Share this password privately. Staff can change it in My account.' : 'Staff need to use this email with ChatGPT and have access to this site. No invitation email is sent.'}</p><div className="actions"><button type="button" onClick={() => setShowAdd(false)}>Cancel</button><button className="primary" disabled={saving}>{saving ? 'Creating account…' : 'Create account'}</button></div></fieldset></form>}<div className="table-scroll"><table className="data-table"><thead><tr><th>Staff member</th><th>Role</th><th>Granular permissions</th></tr></thead><tbody>{users.map(u => {const permissions=data.staffPermissions?.[u.id]||{};return <tr key={u.id}><td><strong>{u.name}{u.id === auth.user?.id ? ' (you)' : ''}</strong><small>{u.email}</small></td><td><span className="role-label">{u.role === 'admin' ? 'Administrator' : u.role === 'coach' ? 'Coach' : 'Viewer'}</span></td><td>{u.role==='admin'?<small>Full access</small>:<div className="permission-checks">{(['registrations','training','communication','reports'] as const).map(key=><label key={key}><input type="checkbox" checked={permissions[key]||false} disabled={!admin||busy} onChange={e=>onPermission?.(u.id,key,e.target.checked)}/>{key}</label>)}</div>}</td></tr>})}</tbody></table></div></>}{tab === 'data' && <><div className="settings-section-heading"><h2>Data & backups</h2><p>Export records or restore a backup.</p></div><div className="settings-data-row"><div><b>{sportName?sportName+' backup':'Academy backup'}</b><p>{sportName?'Records, teams, sessions, attendance and videos for '+sportName+'.':'Sports, athletes, teams, sessions, attendance, and video links.'}</p></div><button className="secondary" onClick={onBackup}><Download size={15}/>Export JSON</button></div><div className="settings-data-row"><div><b>{terms.participants}</b><p>Download a spreadsheet of registrations.</p></div><button className="secondary" onClick={onCSV}><Download size={15}/>Export CSV</button></div>{admin && <div className="settings-data-row"><div><b>{sportName?'Restore '+sportName+' records':'Restore academy backup'}</b><p>{sportName?'Replaces records for this sport. Other sports and staff accounts are kept.':'Replaces current workspace records. Staff accounts are kept separately.'}</p></div><button className="secondary" disabled={busy} onClick={onImport}><Upload size={15}/>Import backup</button></div>}{admin && legacyAvailable && <div className="settings-data-row"><div><b>Previous browser records</b><p>A workspace from the earlier version is available on this device.</p></div><button className="secondary" disabled={busy} onClick={onLegacy}>Import records</button></div>}<p className="notice">These exports contain sports, rosters, sessions and video links. Applications, documents, family accounts and signed forms remain in the database.</p></>}{tab === 'account' && <><div className="settings-section-heading"><h2>My account</h2></div><div className="account-details"><div><span>Full name</span><b>{auth.user?.name}</b></div><div><span>Email address</span><b>{auth.user?.email}</b></div><div><span>Role</span><b className="capitalize">{auth.user?.role === 'admin' ? 'Administrator' : auth.user?.role}</b></div><div><span>Sign-in method</span><b>{auth.mode === 'local' ? 'Email and password' : 'ChatGPT'}</b></div></div>{auth.mode === 'local' ? <><h3 className="password-heading">Change password</h3><form onSubmit={async (e) => { e.preventDefault(); const form = e.currentTarget, f = new FormData(form), password = String(f.get('password')); if (password !== f.get('confirm')) {
    setError('The new passwords do not match.');
    return;
} setSaving(true); setError(''); try {
    await changePassword(String(f.get('current')), password);
    form.reset();
    onNotice('Password changed. You have been signed out on other devices.');
}
catch (e) {
    setError(e instanceof Error ? e.message : 'Could not change the password. Try again.');
}
finally {
    setSaving(false);
} }}><fieldset disabled={saving}><div className="formgrid"><label className="wide">Current password<input name="current" type="password" required autoComplete="current-password"/></label><label>New password<input name="password" type="password" required minLength={12} maxLength={200} autoComplete="new-password"/></label><label>Confirm new password<input name="confirm" type="password" required minLength={12} maxLength={200} autoComplete="new-password"/></label></div><div className="actions"><button className="primary" disabled={saving}>{saving ? 'Updating password…' : 'Update password'}</button></div></fieldset></form></> : <div className="portal-note"><LockKeyhole size={17}/><span>Manage your password through ChatGPT.</span></div>}</>}</section></div>; }
