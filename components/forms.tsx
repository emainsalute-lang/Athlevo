'use client';
import { useEffect, useRef, useState } from 'react';
import { X, LoaderCircle } from 'lucide-react';
import { type Athlete, type Sport, type Team, type Session, type Video, type Workspace, initialAthlete, localDate, uid } from '@/lib/domain';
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
}) { return <div className="actions"><button className="primary" disabled={busy}>{busy ? <><LoaderCircle size={16} className="spin"/>Saving...</> : label}</button></div>; }
function Note({ children }: {
    children: React.ReactNode;
}) { return <p className="notice">{children}</p>; }
export function AthleteForm({ athlete, sports, busy, onSave }: {
    athlete?: Athlete;
    sports: Sport[];
    busy: boolean;
    onSave: (a: Athlete) => Promise<boolean>;
}) { const initial = athlete || initialAthlete(sports[0]); const [sportId, setSport] = useState(initial.sport), [category, setCategory] = useState(initial.category), [discipline, setDiscipline] = useState(initial.discipline); const sport = sports.find(s => s.id === sportId)!; return <><p className="eyebrow">ATHLETE RECORD</p><h2>{athlete ? 'Edit athlete' : 'Register an athlete'}</h2><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave({ ...initial, ...Object.fromEntries(f), sport: sportId, category, discipline } as Athlete); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Full name *" name="name" value={initial.name} required/><Field label="Date of birth" name="dob" value={initial.dob} type="date"/><label>Sport *<select value={sportId} onChange={e => { const s = sports.find(s => s.id === e.target.value)!; setSport(s.id); setCategory(s.categories[0]); setDiscipline(s.disciplines[0]); }}>{sports.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Age group / category *<select value={category} onChange={e => setCategory(e.target.value)}>{sport.categories.map(c => <option key={c}>{c}</option>)}</select></label><label>Position / discipline *<select value={discipline} onChange={e => setDiscipline(e.target.value)}>{sport.disciplines.map(c => <option key={c}>{c}</option>)}</select></label><Select label="Competition level" name="level" items={['Foundation', 'Development', 'Competitive', 'Elite', 'Recreational']} value={initial.level}/><Select label="Gender / division" name="gender" items={['Unspecified', 'Male', 'Female', 'Mixed', 'Open']} value={initial.gender}/><Select label="Registration status" name="status" items={['Active', 'Trial', 'Inactive']} value={initial.status}/><Field label="Nationality" name="nationality" value={initial.nationality}/><Field label="Squad number" name="number" type="number" value={initial.number}/><Field label="Weight class / belt / classification" name="classification" value={initial.classification}/><Field label="Joined academy" name="joined" type="date" value={initial.joined}/><Field label="Guardian / emergency contact" name="contact" value={initial.contact}/><Field label="Contact email" name="email" type="email" value={initial.email}/><label className="wide">Coach notes<textarea name="notes" rows={3} defaultValue={initial.notes}/></label></div><Note>Age groups are assigned manually. Use your federation’s eligibility rules.</Note><Submit busy={busy} label="Save athlete"/></fieldset></form></>; }
export function SportForm({ sport, busy, onSave }: {
    sport?: Sport;
    busy: boolean;
    onSave: (s: Sport) => Promise<boolean>;
}) { return <><p className="eyebrow">SPORT CONFIGURATION</p><h2>{sport ? 'Configure ' + sport.name : 'Add any sport'}</h2><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); const list = (k: string) => [...new Set(String(f.get(k)).split('\n').map(s => s.trim()).filter(Boolean))]; void onSave({ id: sport?.id || uid(), name: String(f.get('name')).trim(), icon: String(f.get('icon')).trim().toUpperCase().slice(0, 3), categories: list('categories'), disciplines: list('disciplines') }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Sport name *" name="name" value={sport?.name} required/><Field label="Short code (up to 3 letters) *" name="icon" value={sport?.icon} required/><label className="wide">Categories * — one per line<textarea name="categories" rows={6} required defaultValue={sport?.categories.join('\n') || 'Youth\nJunior\nSenior'}/></label><label className="wide">Positions / disciplines * — one per line<textarea name="disciplines" rows={5} required defaultValue={sport?.disciplines.join('\n') || 'Individual\nTeam'}/></label></div><Note>Keep categories and disciplines that are already assigned to athletes or teams.</Note><Submit busy={busy} label="Save sport"/></fieldset></form></>; }
export function TeamForm({ team, data, busy, onSave, onDelete }: {
    team?: Team;
    data: Workspace;
    busy: boolean;
    onSave: (t: Team) => Promise<boolean>;
    onDelete?: () => void;
}) { const [sportId, setSport] = useState(team?.sport || data.sports[0].id), [category, setCategory] = useState(team?.category || data.sports[0].categories[0]), [members, setMembers] = useState(team?.members || []); const sport = data.sports.find(s => s.id === sportId)!; const available = data.athletes.filter(a => a.sport === sportId && a.category === category); return <><p className="eyebrow">TEAM MANAGEMENT</p><h2>{team ? 'Manage roster' : 'Create a team'}</h2><form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave({ id: team?.id || uid(), name: String(f.get('name')).trim(), coach: String(f.get('coach')).trim(), sport: sportId, category, members: members.filter(id => available.some(a => a.id === id)) }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Team name *" name="name" value={team?.name} required/><Field label="Coach" name="coach" value={team?.coach}/><label>Sport *<select value={sportId} onChange={e => { const s = data.sports.find(s => s.id === e.target.value)!; setSport(s.id); setCategory(s.categories[0]); setMembers([]); }}>{data.sports.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}</select></label><label>Category *<select value={category} onChange={e => { setCategory(e.target.value); setMembers([]); }}>{sport.categories.map(c => <option key={c}>{c}</option>)}</select></label></div><h3>Team roster</h3><Note>Only athletes in the same sport and category can join this squad.</Note>{available.map(a => <label key={a.id} className="check"><input type="checkbox" checked={members.includes(a.id)} onChange={e => setMembers(e.target.checked ? [...members, a.id] : members.filter(id => id !== a.id))}/>{a.name}<small>{a.discipline}</small></label>)}{!available.length && <p className="muted">No matching athletes. Register an athlete in this category first.</p>}<div className="actions">{onDelete && <button type="button" className="danger" onClick={onDelete}>Delete team</button>}</div><Submit busy={busy} label="Save team"/></fieldset></form></>; }
export function SessionForm({ session, teams, busy, onSave }: {
    session?: Session;
    teams: Team[];
    busy: boolean;
    onSave: (s: Session) => Promise<boolean>;
}) { return <><p className="eyebrow">TRAINING CALENDAR</p><h2>{session ? 'Edit session' : 'Plan a session'}</h2>{!teams.length ? <p>Create a team before planning training sessions.</p> : <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave({ id: session?.id || uid(), title: String(f.get('title')).trim(), team: session && Object.keys(session.attendance).length ? session.team : String(f.get('team')), date: String(f.get('date')), time: String(f.get('time')), location: String(f.get('location')), notes: String(f.get('notes')), attendance: session?.attendance || {} }); }}><fieldset disabled={busy}><div className="formgrid"><Field label="Session title *" name="title" value={session?.title} required/><label>Team *<select name="team" defaultValue={session?.team} disabled={!!session && Object.keys(session.attendance).length > 0}>{teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></label><Field label="Date *" name="date" type="date" value={session?.date || localDate()} required/><Field label="Time *" name="time" type="time" value={session?.time || '17:00'} required/><Field label="Location" name="location" value={session?.location}/><label className="wide">Session plan<textarea name="notes" rows={4} defaultValue={session?.notes}/></label></div><Submit busy={busy} label="Save session"/></fieldset></form>}</>; }
export function VideoForm({ athletes, athleteId, busy, onSave }: {
    athletes: Athlete[];
    athleteId?: string;
    busy: boolean;
    onSave: (id: string, v: Video) => Promise<boolean>;
}) { return <><p className="eyebrow">VIDEO COLLECTION</p><h2>Add a video link</h2>{!athletes.length ? <p>Register an athlete before adding videos.</p> : <form onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); void onSave(String(f.get('athlete')), { id: uid(), title: String(f.get('title')).trim(), url: String(f.get('url')), type: String(f.get('type')) as Video['type'] }); }}><fieldset disabled={busy}><div className="formgrid"><label>Athlete *<select name="athlete" defaultValue={athleteId}>{athletes.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}</select></label><Select label="Clip type" name="type" items={['Highlight', 'Training', 'Competition', 'Assessment']}/><Field label="Video title *" name="title" required/><Field label="Video URL *" name="url" type="url" required/></div><Note>Links open at your video provider. File hosting and access permissions stay with that provider.</Note><Submit busy={busy} label="Save video"/></fieldset></form>}</>; }
export function AttendanceForm({ session, team, athletes, busy, onSave, onEdit, onDelete }: {
    session: Session;
    team: Team;
    athletes: Athlete[];
    busy: boolean;
    onSave: (s: Session) => Promise<boolean>;
    onEdit: () => void;
    onDelete: () => void;
}) { const ids = [...new Set([...team.members, ...Object.keys(session.attendance)])]; return <><p className="eyebrow">TRAINING & ATTENDANCE</p><h2>{session.title}</h2><p className="muted">{team.name} · {session.date} · {session.time}</p><p>{session.location || 'Location not set'}</p><p className="prewrap">{session.notes}</p><h3>Record attendance</h3><form onSubmit={e => { e.preventDefault(); const attendance = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v)) as Session['attendance']; void onSave({ ...session, attendance }); }}><fieldset disabled={busy}>{ids.map(id => <label key={id} className="attendance"><span>{athletes.find(a => a.id === id)?.name}{!team.members.includes(id) && <small>Former roster member</small>}</span><select name={id} defaultValue={session.attendance[id] || ''}>{['', 'Present', 'Absent', 'Excused'].map(v => <option key={v} value={v}>{v || 'Not recorded'}</option>)}</select></label>)}{!ids.length && <p className="muted">Add athletes to this team’s roster first.</p>}<div className="actions"><button type="button" className="danger" onClick={onDelete}>Delete session</button><button type="button" onClick={onEdit}>Edit session</button></div><Submit busy={busy} label="Save attendance"/></fieldset></form></>; }
