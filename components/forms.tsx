'use client';
import { useEffect, useRef, useState } from 'react';
import { X, LoaderCircle } from 'lucide-react';
import {duplicates} from '@/lib/enrollment';
import {sportTerms} from '@/lib/sport-workspace';
import { type Athlete, type Sport, type Team, type Session, type Video, type Workspace, initialAthlete, localDate, uid } from '@/lib/domain';
import type { Drill } from '@/lib/coaching-schema';
import { SessionComments } from './session-comments';
import type {PortalUser} from '@/lib/auth-types';
import { SessionPlanSummary } from './session-planner';
export function Modal({ children, onClose }: {
    children: React.ReactNode;
    onClose: () => void;
}) { const ref = useRef<HTMLDialogElement>(null); useEffect(() => { ref.current?.showModal(); }, []); return <dialog ref={ref} onCancel={e => { e.preventDefault(); onClose(); }}><button className="modal-x" onClick={onClose} aria-label="Close dialog"><X size={20}/></button>{children}</dialog>; }
function Field({ label, name, value = '', type = 'text', required = false }: {
    label: string;
    name: string;
    value?: string;
    type?: string;
    required?: boolean;
}) { return <label>{label}<input name={name} type={type} defaultValue={value} required={required} max={type === 'date' ? undefined : type === 'number' ? 999 : undefined} maxLength={type === 'number' ? undefined : 300}/></label>; }
function Select({ label, name, items, value }: {
    label: string;
    name: string;
    items: string[];
    value?: string;
}) { return <label>{label}<select name={name} defaultValue={value}>{items.map(v => <option key={v}>{v}</option>)}</select></label>; }
function Submit({ busy, label = 'Save changes' }: {
    busy: boolean;
    label?: string;
}) { return <div className="actions"><button className="primary" disabled={busy}>{busy ? <><LoaderCircle size={16} className="spin"/>Saving…</> : label}</button></div>; }
function Note({ children }: {
    children: React.ReactNode;
}) { return <p className="notice">{children}</p>; }
export {default as AthleteForm} from './athlete-form';
export function SportForm({ sport, busy, onSave }: {
    sport?: Sport;
    busy: boolean;
    onSave: (s: Sport) => Promise<boolean>;
}) { return <><p className="eyebrow">Sport settings</p><h2>{sport ? 'Edit ' + sport.name : 'Add sport'}</h2><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const list = (k: string) => [...new Set(String(f.get(k)).split('\n').map(s => s.trim()).filter(Boolean))]; void onSave({ id: sport?.id || uid(), name: String(f.get('name')).trim(), icon: String(f.get('icon')).trim().toUpperCase().slice(0, 3), categories: list('categories'), disciplines: list('disciplines') }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Sport name *" name="name" value={sport?.name} required/><Field label="Sport code (1–3 letters) *" name="icon" value={sport?.icon} required/><label className="wide">Categories (one per line) *<textarea name="categories" rows={6} required defaultValue={sport?.categories.join('\n') || 'Youth\nJunior\nSenior'}/></label><label className="wide">Positions or disciplines (one per line) *<textarea name="disciplines" rows={5} required defaultValue={sport?.disciplines.join('\n') || 'Individual\nTeam'}/></label></div><Note>Keep categories and positions that are already in use.</Note><Submit busy={busy} label="Save sport"/></fieldset></form></>; }
export function TeamForm({ team, data, busy, onSave, onDelete }: {
    team?: Team;
    data: Workspace;
    busy: boolean;
    onSave: (t: Team) => Promise<boolean>;
    onDelete?: () => void;
}) { const [sportId, setSport] = useState(team?.sport || data.sports[0].id), [category, setCategory] = useState(team?.category || data.sports[0].categories[0]), [members, setMembers] = useState(team?.members || []); const sport = data.sports.find(s => s.id === sportId)!,terms=sportTerms(sportId); const available = data.athletes.filter(a => a.sport === sportId && a.category === category); return <><p className="eyebrow">Teams</p><h2>{team ? 'Manage roster' : 'Add team'}</h2><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave({ id: team?.id || uid(), name: String(f.get('name')).trim(), coach: String(f.get('coach')).trim(), assistantCoach: String(f.get('assistantCoach')).trim(), substituteCoach: String(f.get('substituteCoach')).trim(), trainingGroup: String(f.get('trainingGroup')).trim(), capacity: Number(f.get('capacity')) || undefined, sport: sportId, category, members: members.filter(id => available.some(a => a.id === id)) }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Team name *" name="name" value={team?.name} required/><Field label="Head coach" name="coach" value={team?.coach}/><Field label="Assistant coach" name="assistantCoach" value={team?.assistantCoach}/><Field label="Substitute coach" name="substituteCoach" value={team?.substituteCoach}/><Field label="Temporary training group" name="trainingGroup" value={team?.trainingGroup}/><Field label="Team capacity" name="capacity" type="number" value={team?.capacity ? String(team.capacity) : ''}/><label>Sport *<select value={sportId} onChange={e => { const s = data.sports.find(s => s.id === e.target.value)!; setSport(s.id); setCategory(s.categories[0]); setMembers([]); }}>{data.sports.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Category *<select value={category} onChange={e => { setCategory(e.target.value); setMembers([]); }}>{sport.categories.map(c => <option key={c}>{c}</option>)}</select></label></div><h3>Team roster</h3><Note>Select {terms.participants.toLowerCase()} in this sport and age group.</Note>{available.map(a => <label key={a.id} className="check"><input type="checkbox" checked={members.includes(a.id)} onChange={e => setMembers(e.target.checked ? [...members, a.id] : members.filter(id => id !== a.id))}/>{a.name}<small>{a.discipline}</small></label>)}{!available.length && <p className="muted">No {terms.participants.toLowerCase()} in this age group.</p>}<div className="actions">{onDelete && <button type="button" className="danger" onClick={onDelete}>Delete team</button>}</div><Submit busy={busy} label="Save team"/></fieldset></form></>; }
export function SessionForm({ session, teams, busy, onSave }: {
    session?: Session;
    teams: Team[];
    busy: boolean;
    onSave: (s: Session) => Promise<boolean>;
}) { return <><p className="eyebrow">Training</p><h2>{session ? 'Edit session' : 'Plan session'}</h2>{!teams.length ? <p>Create a team before planning training sessions.</p> : <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave({ id: session?.id || uid(), title: String(f.get('title')).trim(), team: session && Object.keys(session.attendance).length ? session.team : String(f.get('team')), date: String(f.get('date')), time: String(f.get('time')), location: String(f.get('location')), notes: String(f.get('notes')), attendance: session?.attendance || {} }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Session name *" name="title" value={session?.title} required/><label>Team *<select name="team" defaultValue={session?.team} disabled={!!session && Object.keys(session.attendance).length > 0}>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><Field label="Date *" name="date" type="date" value={session?.date || localDate()} required/><Field label="Start time *" name="time" type="time" value={session?.time || '17:00'} required/><Field label="Location" name="location" value={session?.location}/><label className="wide">Session plan<textarea name="notes" rows={4} defaultValue={session?.notes}/></label></div><Submit busy={busy} label="Save session"/></fieldset></form>}</>; }
export function VideoForm({ athletes, athleteId, busy, onSave, sportId = '' }: {
    athletes: Athlete[];
    athleteId?: string;
    busy: boolean;
    onSave: (id: string, v: Video) => Promise<boolean>;
    sportId?: string;
}) { const terms=sportTerms(sportId||athletes[0]?.sport||''); return <><p className="eyebrow">Videos</p><h2>Add video</h2>{!athletes.length ? <p>Add a {terms.participant} before adding videos.</p> : <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave(String(f.get('athlete')), { id: uid(), title: String(f.get('title')).trim(), url: String(f.get('url')), type: String(f.get('type')) as Video['type'] }); }}><fieldset disabled={busy}><div className="formgrid"><label>{terms.participant==='player'?'Player':'Athlete'} *<select name="athlete" defaultValue={athleteId}>{athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><Select label="Video type" name="type" items={['Highlight', 'Training', 'Competition', 'Assessment']}/><Field label="Video title *" name="title" required/><Field label="Video URL *" name="url" type="url" required/></div><Note>Video links keep the access settings of the original provider.</Note><Submit busy={busy} label="Save video"/></fieldset></form>}</>; }
export function AttendanceForm({ session, team, athletes, drills = [], busy, onSave, onEdit, onDelete, user, canEdit=true }: {
    session: Session;
    team: Team;
    athletes: Athlete[];
    drills?: Drill[];
    busy: boolean;
    onSave: (s: Session) => Promise<boolean>;
    onEdit: () => void;
    onDelete: () => void;
    user?: PortalUser;
    canEdit?: boolean;
}) { const [attendance,setAttendance]=useState<Session['attendance']>({...session.attendance}); const [search,setSearch]=useState(''); const ids = [...new Set([...team.members, ...Object.keys(session.attendance)])]; return <><p className="eyebrow">Attendance</p><h2>{session.title}</h2><p className="muted">{team.name} · {session.date} · {session.time}</p><p>{session.location || 'No location'}</p>{session.objective && <div className="attendance-objective"><small>Session objective</small><p>{session.objective}</p></div>}<SessionPlanSummary session={session} drills={drills} coachName={team.coach}/>{session.notes && <><h3>Coach notes</h3><p className="prewrap">{session.notes}</p></>}<h3>{canEdit?'Record attendance':'Attendance'}</h3><form onSubmit={e => { e.preventDefault(); void onSave({ ...session, attendance }); }}><fieldset disabled={busy||!canEdit}><div className="attendance-tools"><label>Find a player<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search roster"/></label><button type="button" className="secondary" onClick={()=>setAttendance(current=>({...current,...Object.fromEntries(team.members.filter(id=>!current[id]).map(id=>[id,'Present' as const]))}))}>Mark unrecorded present</button></div><p role="status">{ids.filter(id=>attendance[id]).length} of {ids.length} recorded / {ids.filter(id=>attendance[id]==='Present').length} present</p>{ids.filter(id=>(athletes.find(a=>a.id===id)?.name||'Former roster member').toLowerCase().includes(search.toLowerCase())).map(id => <div key={id} className="attendance attendance-quick"><span>{athletes.find(a => a.id === id)?.name || 'Former roster member'}{!team.members.includes(id) && <small>No longer on this roster</small>}</span><div className="attendance-options" role="group" aria-label={'Attendance for '+(athletes.find(a=>a.id===id)?.name||'former roster member')}>{(['Present','Absent','Excused'] as const).map(value=><button type="button" key={value} aria-pressed={attendance[id]===value} onClick={()=>setAttendance(current=>{const next={...current};if(next[id]===value)delete next[id];else next[id]=value;return next})}>{value}</button>)}</div></div>)}{!!ids.length&&!ids.some(id=>(athletes.find(a=>a.id===id)?.name||'Former roster member').toLowerCase().includes(search.toLowerCase()))&&<p className="muted">No players match your search.</p>}{!ids.length && <p className="muted">Add {sportTerms(team.sport).participants.toLowerCase()} to the roster first.</p>}{canEdit&&<><div className="actions"><button type="button" className="danger" onClick={onDelete}>Delete session</button><button type="button" onClick={onEdit}>Edit session</button></div><div className="attendance-save"><Submit busy={busy} label="Save attendance"/></div></>}</fieldset></form>{user&&<SessionComments sessionId={session.id} athletes={athletes.filter(a=>ids.includes(a.id))} user={user} sportId={team.sport}/>}</>; }
