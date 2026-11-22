'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LayoutDashboard, Users, Trophy, Layers3, CalendarDays, Play, Plus, Settings, Download, Upload, Search, ChevronRight, Trash2, RefreshCw, LoaderCircle, Database, ShieldCheck, Video as VideoIcon, Activity, ExternalLink, AlertCircle } from 'lucide-react';
import { ApiError, loadWorkspace, saveWorkspace, loadAudit } from '@/lib/api';
import { type Snapshot, type View, type Workspace, type Athlete, type Sport, type Team, type Session, workspaceSchema, updateAthlete, removeAthlete, localDate } from '@/lib/domain';
import { Modal, AthleteForm, SportForm, TeamForm, SessionForm, VideoForm, AttendanceForm } from './forms';
type Dialog = {
    type: 'athlete' | 'profile' | 'sport' | 'team' | 'session' | 'attendance' | 'video';
    id?: string;
} | null;
const navigation = [['overview', 'Overview', LayoutDashboard], ['athletes', 'Athletes', Users], ['sports', 'Sports & categories', Trophy], ['teams', 'Teams & squads', Layers3], ['sessions', 'Training & attendance', CalendarDays], ['videos', 'Video library', Play]] as const;
const titles: Record<View, [
    string,
    string
]> = { overview: ['Academy overview', 'One workspace for every sport, squad, and athlete.'], athletes: ['Athlete directory', 'Every athlete, every stage of development.'], sports: ['Sports & categories', 'Your sports. Your disciplines. Your development pathways.'], teams: ['Teams & squads', 'Connect athletes with the right squad and coach.'], sessions: ['Training & attendance', 'Plan sessions. Record participation. Track commitment.'], videos: ['Video library', 'Keep highlights, training clips, and progress connected.'], settings: ['Workspace settings', 'Academy identity, backups, and recent changes.'] };
function download(value: string, name: string, type: string) { const url = URL.createObjectURL(new Blob([value], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
function initials(name: string) { return name.split(' ').map(w => w[0]).slice(0, 2).join(''); }
export default function AcademyApp() {
    const [snapshot, setSnapshot] = useState<Snapshot | null>(null), [view, setView] = useState<View>('overview'), [dialog, setDialog] = useState<Dialog>(null), [loading, setLoading] = useState(true), [busy, setBusy] = useState(false), [error, setError] = useState(''), [conflict, setConflict] = useState(false), [notice, setNotice] = useState(''), [query, setQuery] = useState(''), [sportFilter, setSportFilter] = useState(''), [categoryFilter, setCategoryFilter] = useState(''), [statusFilter, setStatusFilter] = useState(''), [audit, setAudit] = useState<{
        id: string;
        summary: string;
        createdAt: string;
        revision: number;
    }[]>([]), [legacyAvailable, setLegacyAvailable] = useState(false);
    const importRef = useRef<HTMLInputElement>(null), saving = useRef(false);
    async function reload() { setLoading(true); setError(''); try {
        const result = await loadWorkspace();
        setSnapshot(result);
        setConflict(false);
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Unable to connect to the database.');
    }
    finally {
        setLoading(false);
    } }
    useEffect(() => { void reload(); try {
        setLegacyAvailable(!!localStorage.getItem('academy-hub-v2'));
    }
    catch { } }, []);
    useEffect(() => { if (view === 'settings')
        loadAudit().then(r => setAudit(r.entries)).catch(() => setAudit([])); }, [view, snapshot?.revision]);
    useEffect(() => { if (notice) {
        const timer = setTimeout(() => setNotice(''), 5000);
        return () => clearTimeout(timer);
    } }, [notice]);
    function navigate(v: View) { setView(v); setQuery(''); setSportFilter(''); setCategoryFilter(''); setStatusFilter(''); }
    async function mutate(recipe: (w: Workspace) => void, summary: string) { if (!snapshot || saving.current || conflict)
        return false; const next = structuredClone(snapshot.data); recipe(next); const parsed = workspaceSchema.safeParse(next); if (!parsed.success) {
        setNotice(parsed.error.issues[0]?.message || 'Check the form values.');
        return false;
    } saving.current = true; setBusy(true); try {
        const result = await saveWorkspace(parsed.data, snapshot.revision, summary);
        setSnapshot(result);
        setNotice('Changes saved to database');
        return true;
    }
    catch (e) {
        if (e instanceof ApiError && e.status === 409)
            setConflict(true);
        setNotice(e instanceof Error ? e.message : 'Unable to save.');
        return false;
    }
    finally {
        saving.current = false;
        setBusy(false);
    } }
    async function commit(recipe: (w: Workspace) => void, summary: string) { const ok = await mutate(recipe, summary); if (ok)
        setDialog(null); return ok; }
    function backup() { if (snapshot)
        download(JSON.stringify(snapshot.data, null, 2), `athlevo-backup-${localDate()}.json`, 'application/json'); }
    async function restore(value: unknown) { const parsed = workspaceSchema.safeParse(value); if (!parsed.success) {
        setNotice('Invalid backup: ' + parsed.error.issues[0]?.message);
        return;
    } if (!confirm(`Replace current records with this backup? It contains ${parsed.data.athletes.length} athletes and ${parsed.data.teams.length} teams. Export current records first if needed.`))
        return; await mutate(w => Object.assign(w, parsed.data), 'Restored workspace backup'); }
    function exportCSV() { if (!snapshot)
        return; const cell = (v: string) => '"' + v.replace(/^[=+@\-\t\r]/, "'$&").replace(/"/g, '""') + '"'; const rows = [['Name', 'Sport', 'Category', 'Discipline', 'Date of birth', 'Nationality', 'Status', 'Level', 'Contact', 'Email'], ...snapshot.data.athletes.map(a => [a.name, snapshot.data.sports.find(s => s.id === a.sport)?.name || '', a.category, a.discipline, a.dob, a.nationality, a.status, a.level, a.contact, a.email])]; download('\uFEFF' + rows.map(r => r.map(cell).join(',')).join('\r\n'), `athletes-${localDate()}.csv`, 'text/csv;charset=utf-8'); }
    if (loading && !snapshot)
        return <div className="loading-screen"><span className="brandmark">A</span><h1>Athlevo</h1><LoaderCircle className="spin"/><p>Connecting to your academy...</p></div>;
    if (!snapshot)
        return <div className="loading-screen"><AlertCircle size={40}/><h1>Unable to load your academy</h1><p>{error}</p><button className="primary" onClick={() => void reload()}><RefreshCw size={16}/>Retry connection</button><p className="notice">Local development: start both the Next.js app and the API server, and apply the database migration.</p></div>;
    const data = snapshot.data, sport = (id: string) => data.sports.find(s => s.id === id)!, team = (id: string) => data.teams.find(t => t.id === id)!, athlete = (id: string) => data.athletes.find(a => a.id === id)!;
    const filtered = data.athletes.filter(a => (a.name + ' ' + a.discipline + ' ' + a.nationality).toLowerCase().includes(query.toLowerCase()) && (!sportFilter || a.sport === sportFilter) && (!categoryFilter || a.category === categoryFilter) && (!statusFilter || a.status === statusFilter));
    const videos = data.athletes.flatMap(a => a.videos.map(v => ({ a, v })));
    const categories = sportFilter ? sport(sportFilter).categories : [...new Set(data.sports.flatMap(s => s.categories))];
    const ranked = data.sports.map(s => ({ ...s, count: data.athletes.filter(a => a.sport === s.id).length })).filter(s => s.count).sort((a, b) => b.count - a.count);
    function sportAthletes(id: string) { navigate('athletes'); setSportFilter(id); }
    const actions: Record<View, [
        string,
        () => void
    ]> = { overview: ['Add athlete', () => setDialog({ type: 'athlete' })], athletes: ['Add athlete', () => setDialog({ type: 'athlete' })], sports: ['Add sport', () => setDialog({ type: 'sport' })], teams: ['Create team', () => setDialog({ type: 'team' })], sessions: ['Plan session', () => setDialog({ type: 'session' })], videos: ['Add video', () => setDialog({ type: 'video' })], settings: ['Export backup', backup] };
    function table(list: Athlete[]) { return list.length ? <div className="tablewrap"><table><thead><tr><th>Athlete</th><th>Sport / discipline</th><th>Category</th><th>Level</th><th>Status</th><th>Videos</th><th /></tr></thead><tbody>{list.map((a, i) => <tr key={a.id}><td><button className="person" onClick={() => setDialog({ type: 'profile', id: a.id })}><span className={`initials color${i % 5}`}>{initials(a.name)}</span><span><b>{a.name}</b><small>{a.nationality || 'Nationality not set'}</small></span></button></td><td><b className="normal">{sport(a.sport).name}</b><small>{a.discipline}</small></td><td><span className="pill">{a.category}</span></td><td>{a.level}</td><td><span className={`status ${a.status === 'Active' ? 'active' : ''}`}>{a.status}</span></td><td>{a.videos.length} clips</td><td><button className="textbutton" onClick={() => setDialog({ type: 'profile', id: a.id })}>View profile</button></td></tr>)}</tbody></table></div> : <Empty title={query || sportFilter || categoryFilter || statusFilter ? 'No athletes match your filters' : 'Your next generation starts here'} text="Register athletes and organize their sporting journey." onClick={() => setDialog({ type: 'athlete' })} label="Add athlete"/>; }
    function filters() { return <div className="toolbar"><div className="searchfield"><Search size={17}/><input aria-label="Search athletes" value={query} onChange={e => setQuery(e.target.value)} placeholder="Search athletes, disciplines, nationalities..."/></div><select aria-label="Filter sport" value={sportFilter} onChange={e => { setSportFilter(e.target.value); setCategoryFilter(''); }}><option value="">All sports</option>{data.sports.map(s => <option value={s.id} key={s.id}>{s.name}</option>)}</select><select aria-label="Filter category" value={categoryFilter} onChange={e => setCategoryFilter(e.target.value)}><option value="">All categories</option>{categories.map(c => <option key={c}>{c}</option>)}</select><select aria-label="Filter status" value={statusFilter} onChange={e => setStatusFilter(e.target.value)}><option value="">All statuses</option>{['Active', 'Trial', 'Inactive'].map(s => <option key={s}>{s}</option>)}</select></div>; }
    function sessionCard(s: Session) { return <button key={s.id} className="sessioncard" onClick={() => setDialog({ type: 'attendance', id: s.id })}><span className="dateblock">{s.date.slice(8)}<small>{new Date(s.date + 'T12:00:00').toLocaleDateString('en', { month: 'short' })}</small></span><span className="sessioninfo"><b>{s.title}</b><small>{team(s.team).name} · {s.date} · {s.time}</small><small>{s.location || 'Location to be set'} · {Object.keys(s.attendance).length ? `${Object.values(s.attendance).filter(v => v === 'Present').length} present / ${Object.keys(s.attendance).length} recorded` : 'Attendance not recorded'}</small></span></button>; }
    let content: ReactNode;
    if (view === 'overview') {
        const next = data.sessions.filter(s => s.date >= localDate()).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)).slice(0, 3);
        content = <><div className="hero"><div><span className="eyebrow">ONE ACADEMY. EVERY POSSIBILITY.</span><h2>Great athletes start<br />with a strong foundation.</h2><p>Connect your sports, people, and progress.</p><button onClick={() => navigate('sports')}>Explore sports</button></div><div className="heroart" aria-hidden="true"><div className="orbit one"/><div className="orbit two"/><div className="orb"/><span className="artlabel">DEVELOP / GROW / ACHIEVE</span></div></div><div className="overviewgrid"><section className="panel"><div className="sectiontitle"><h2>Your sports</h2><button className="textbutton" onClick={() => navigate('sports')}>Manage sports</button></div><p className="muted panelintro">Athletes by sporting discipline</p>{ranked.length ? ranked.map(s => <button className="sportbar" key={s.id} onClick={() => sportAthletes(s.id)}><span className="sporticon">{s.icon}</span><span className="barcontent"><span>{s.name}<b>{s.count}</b></span><span className="bartrack"><span style={{ width: `${s.count / data.athletes.length * 100}%` }}/></span></span></button>) : <div className="scheduleempty"><Trophy size={35}/><h3>A home for every sport</h3><p className="muted">{data.sports.length} configurable sport templates.<br />Start by registering your first athlete.</p><button onClick={() => setDialog({ type: 'athlete' })}>Register athlete</button></div>}</section><section className="panel"><div className="sectiontitle"><h2>Next on the schedule</h2><button className="textbutton" onClick={() => navigate('sessions')}>View all</button></div>{next.length ? next.map(sessionCard) : <div className="scheduleempty"><CalendarDays size={35}/><h3>Make room for progress</h3><p className="muted">Plan your next training session and<br />keep your squad on the same page.</p><button onClick={() => setDialog({ type: 'session' })}>Plan a session</button></div>}<div className="quicklinks"><button onClick={() => setDialog({ type: 'team' })}>Create a team</button><button onClick={() => setDialog({ type: 'video' })}>Add a video</button></div></section></div><div className="sectiontitle"><h2>Recent athletes <span>{data.athletes.length}</span></h2><button className="textbutton" onClick={() => navigate('athletes')}>View all athletes</button></div>{table(data.athletes.slice(-5).reverse())}</>;
    }
    else if (view === 'athletes')
        content = <>{filters()}<div className="sectiontitle"><h2>All athletes <span>{filtered.length}</span></h2><button onClick={exportCSV}><Download size={15}/>Export CSV</button></div>{table(filtered)}</>;
    else if (view === 'sports')
        content = <><div className="info"><ShieldCheck size={19}/><span>Editable academy templates. Confirm age eligibility, weight classes, and competition rules with your federation.</span></div><div className="toolbar"><div className="searchfield"><Search size={17}/><input aria-label="Find a sport" value={query} onChange={e => setQuery(e.target.value)} placeholder="Find a sport..."/></div><span className="muted">{data.sports.length} sports · Add any other sport</span></div><div className="cards">{data.sports.filter(s => s.name.toLowerCase().includes(query.toLowerCase())).map((s, i) => <article className="sportcard" key={s.id}><div className="sportcardhead"><span className={`sporticon color${i % 5}`}>{s.icon}</span><button className="textbutton" onClick={() => setDialog({ type: 'sport', id: s.id })}>Configure</button></div><h2>{s.name}</h2><p className="muted">{data.athletes.filter(a => a.sport === s.id).length} athletes · {data.teams.filter(t => t.sport === s.id).length} teams</p><div className="pills">{s.categories.map(c => <span className="pill" key={c}>{c}</span>)}</div><p className="disciplines">{s.disciplines.join(' · ')}</p><button className="cardbottom" onClick={() => sportAthletes(s.id)}>View athletes</button></article>)}</div></>;
    else if (view === 'teams')
        content = data.teams.length ? <div className="cards">{data.teams.map(t => <article className="teamcard" key={t.id}><div className="sportcardhead"><span className="sporticon">{sport(t.sport).icon}</span><span className="pill">{t.category}</span></div><h2>{t.name}</h2><p className="muted">{sport(t.sport).name} · {t.coach || 'Coach not assigned'}</p><div className="teamcount">{t.members.length}<small>athletes on roster</small></div><button onClick={() => setDialog({ type: 'team', id: t.id })}>Manage roster</button></article>)}</div> : <Empty title="Build your first squad" text="Organize athletes by sport and category, then assign their coach." label="Create team" onClick={() => setDialog({ type: 'team' })}/>;
    else if (view === 'sessions')
        content = data.sessions.length ? <div className="sessionlist">{[...data.sessions].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).map(sessionCard)}</div> : <Empty title="No training sessions planned yet" text="Create a team, plan training, and start recording attendance." label="Plan session" onClick={() => setDialog({ type: 'session' })}/>;
    else if (view === 'videos') {
        const list = filtered.flatMap(a => a.videos.map(v => ({ a, v })));
        content = <>{filters()}{list.length ? <div className="cards">{list.map(({ a, v }) => <article className="videocard" key={v.id}><a className="videoart" href={v.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${v.title}`}><span className="play"><Play size={28}/></span><span className="videotype">{v.type}</span></a><div className="videobody"><h3>{v.title}</h3><p className="muted">{a.name} · {sport(a.sport).name}</p><button className="textbutton" onClick={() => setDialog({ type: 'profile', id: a.id })}>Open athlete profile</button></div></article>)}</div> : <Empty title="Your next great moment belongs here" text="Keep training footage and competition highlights on the athlete’s record." label="Add video link" onClick={() => setDialog({ type: 'video' })}/>}</>;
    }
    else
        content = <div className="panel settings"><h2>Academy identity</h2><form onSubmit={e => { e.preventDefault(); const name = String(new FormData(e.currentTarget).get('academy')).trim(); void mutate(w => w.academy = name, 'Updated academy name'); }}><label>Academy name<input name="academy" defaultValue={data.academy} required maxLength={100}/></label><button className="primary" disabled={busy}>Save name</button></form><hr /><h2>Backup & restore</h2><p className="muted">Export sports, athletes, teams, attendance, and video links in one portable backup.</p><div className="buttonrow"><button onClick={backup}><Download size={16}/>Export backup</button><button disabled={busy} onClick={() => importRef.current?.click()}><Upload size={16}/>Import backup</button><button onClick={exportCSV}>Export athletes CSV</button></div>{legacyAvailable && <div className="info legacy"><span>A previous browser workspace was found.</span><button disabled={busy} onClick={() => { try {
            void restore(JSON.parse(localStorage.getItem('academy-hub-v2') || 'null'));
        }
        catch {
            setNotice('Previous browser data could not be read.');
        } }}>Import browser records</button></div>}<hr /><h2>Database & access</h2><p className="muted">Records are saved through the API to a persistent database, with revision checks to prevent silent overwrites. This hosted workspace uses the site’s private access controls. Individual staff roles and a member invitation system are not configured.</p><p className="muted">Videos remain at your provider. The app saves their links.</p><hr /><h2>Recent changes</h2>{audit.length ? audit.map(e => <div className="auditrow" key={e.id}><span>{e.summary}<small>{new Date(e.createdAt).toLocaleString()}</small></span><span className="pill">v{e.revision}</span></div>) : <p className="muted">Changes will appear here after your first save.</p>}</div>;
    function modalContent() {
        if (!dialog)
            return null;
        const id = dialog.id;
        if (dialog.type === 'athlete')
            return <AthleteForm athlete={id ? athlete(id) : undefined} sports={data.sports} busy={busy} onSave={a => commit(w => updateAthlete(w, a), id ? 'Updated athlete profile' : 'Registered athlete')}/>;
        if (dialog.type === 'sport')
            return <SportForm sport={id ? sport(id) : undefined} busy={busy} onSave={s => { if (data.sports.some(x => x.id !== s.id && x.name.toLowerCase() === s.name.toLowerCase())) {
                setNotice('A sport with this name already exists.');
                return Promise.resolve(false);
            } return commit(w => { const i = w.sports.findIndex(x => x.id === s.id); if (i < 0)
                w.sports.push(s);
            else
                w.sports[i] = s; }, id ? 'Updated sport categories' : 'Added sport'); }}/>;
        if (dialog.type === 'team')
            return <TeamForm team={id ? team(id) : undefined} data={data} busy={busy} onSave={t => commit(w => { const i = w.teams.findIndex(x => x.id === t.id); if (i < 0)
                w.teams.push(t);
            else
                w.teams[i] = t; }, id ? 'Updated team roster' : 'Created team')} onDelete={id ? () => { if (confirm('Delete this team and all its training sessions?'))
                void commit(w => { w.teams = w.teams.filter(t => t.id !== id); w.sessions = w.sessions.filter(s => s.team !== id); }, 'Deleted team'); } : undefined}/>;
        if (dialog.type === 'session')
            return <SessionForm session={data.sessions.find(s => s.id === id)} teams={data.teams} busy={busy} onSave={s => commit(w => { const i = w.sessions.findIndex(x => x.id === s.id); if (i < 0)
                w.sessions.push(s);
            else
                w.sessions[i] = s; }, id ? 'Updated training session' : 'Planned training session')}/>;
        if (dialog.type === 'attendance') {
            const s = data.sessions.find(x => x.id === id)!;
            return <AttendanceForm session={s} team={team(s.team)} athletes={data.athletes} busy={busy} onSave={s => commit(w => w.sessions[w.sessions.findIndex(x => x.id === s.id)] = s, 'Recorded attendance')} onEdit={() => setDialog({ type: 'session', id })} onDelete={() => { if (confirm('Delete this session and its attendance records?'))
                void commit(w => w.sessions = w.sessions.filter(s => s.id !== id), 'Deleted training session'); }}/>;
        }
        if (dialog.type === 'video')
            return <VideoForm athletes={data.athletes} athleteId={id} busy={busy} onSave={(id, v) => commit(w => w.athletes.find(a => a.id === id)!.videos.push(v), 'Added athlete video')}/>;
        const a = athlete(id!);
        if (!a)
            return null;
        return <><p className="eyebrow">{sport(a.sport).name} / {a.category}</p><h2>{a.name}</h2><p className="muted">{a.discipline} · {a.level} <span className="pill">{a.status}</span></p><div className="details">{[['Date of birth', a.dob], ['Nationality', a.nationality], ['Division', a.gender], ['Classification', a.classification], ['Squad number', a.number], ['Joined', a.joined], ['Guardian / emergency contact', a.contact], ['Email', a.email], ['Teams', data.teams.filter(t => t.members.includes(a.id)).map(t => t.name).join(', ')]].map(([k, v]) => <div key={k}><small>{k}</small><b>{v || 'Not set'}</b></div>)}</div><h3>Coach notes</h3><p className="prewrap">{a.notes || 'No notes yet.'}</p><div className="sectiontitle"><h3>Video collection</h3><button onClick={() => setDialog({ type: 'video', id: a.id })}><Plus size={14}/>Add link</button></div>{a.videos.length ? a.videos.map(v => <div key={v.id} className="videorow"><a href={v.url} target="_blank" rel="noopener noreferrer">{v.title}<small>{v.type}</small></a><button disabled={busy} aria-label={`Remove ${v.title}`} onClick={() => { if (confirm('Remove this video link?'))
            void mutate(w => { const x = w.athletes.find(x => x.id === a.id)!; x.videos = x.videos.filter(x => x.id !== v.id); }, 'Removed video link'); }}><Trash2 size={16}/></button></div>) : <p className="muted">No clips yet. Add a training video or a highlight.</p>}<div className="actions"><button className="danger" disabled={busy} onClick={() => { if (confirm(`Delete ${a.name}, team memberships, and attendance records?`))
            void commit(w => removeAthlete(w, a.id), 'Deleted athlete'); }}>Delete athlete</button><button className="primary" onClick={() => setDialog({ type: 'athlete', id: a.id })}>Edit profile</button></div></>;
    }
    return <><aside><button className="brand" aria-label="Athlevo home" onClick={() => navigate('overview')}><span className="brandmark">A</span>athl<span>evo</span></button><div className="workspace"><span className="workspace-icon">AC</span><div><b>{data.academy}</b><small>Multi-sport management</small></div></div><p className="navlabel">MANAGE YOUR ACADEMY</p><nav>{navigation.map(([v, label, Icon]) => <button key={v} aria-label={label} title={label} className={view === v ? 'selected' : ''} aria-current={view === v ? 'page' : undefined} onClick={() => navigate(v)}><Icon size={19}/><span>{label}</span></button>)}</nav><div className="sidebottom"><span className="localbadge"><Database size={12}/>Database connected</span><p>Your academy, organized.<br />Every sport. Every athlete.</p><button onClick={() => navigate('settings')}><Settings size={15}/>Workspace settings</button></div></aside><main><header><div><span className="muted">Workspace</span><span className="separator">/</span><span>{titles[view][0]}</span></div><div className="header-right"><span className="localbadge"><ShieldCheck size={13}/>Private workspace</span><span className="avatar">AC</span></div></header><section className="content">{(conflict || error) && <div className="info error"><AlertCircle size={19}/><span>{conflict ? 'Another session saved newer records. Reload before making more changes.' : error}</span><button onClick={() => { setDialog(null); void reload(); }} disabled={loading}>Reload latest</button></div>}<div className="heading"><div><p className="eyebrow">THE HOME OF YOUR NEXT GENERATION</p><h1>{titles[view][0]}</h1><p className="muted">{titles[view][1]}</p></div><button className="primary" disabled={busy || conflict} onClick={actions[view][1]}>{view === 'settings' ? <Download size={17}/> : <Plus size={17}/>} {actions[view][0]}</button></div><div className="stats">{[['Total athletes', data.athletes.length, 'Across your academy', Users], ['Active sports', ranked.length, `${data.sports.length} templates available`, Trophy], ['Teams & squads', data.teams.length, 'Organized for development', Layers3], ['Video collection', videos.length, 'Every moment of progress', VideoIcon]].map(([label, count, sub, Icon]) => { const I = Icon as typeof Activity; return <div className="stat" key={String(label)}><div><label>{String(label)}</label><I className="stat-icon" size={20}/></div><strong>{String(count)}</strong><small>{String(sub)}</small></div>; })}</div>{content}<footer><span><Database size={12}/> Database saved · Revision {snapshot.revision} · Next.js / React / TypeScript</span><button onClick={backup}>Export backup</button></footer></section></main>{dialog && <Modal key={dialog.type + dialog.id} onClose={() => { if (!busy)
        setDialog(null); }}>{notice && <div className="info error" role="alert"><span>{notice}</span>{conflict && <button onClick={() => { setDialog(null); void reload(); }}>Reload latest</button>}</div>}{modalContent()}</Modal>}<input ref={importRef} type="file" accept="application/json,.json" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (!file)
        return; try {
        if (file.size > 2 * 1024 * 1024)
            throw Error('Backup must be smaller than 2 MB.');
        await restore(JSON.parse(await file.text()));
    }
    catch (err) {
        setNotice(err instanceof Error ? err.message : 'Unable to import backup');
    }
    finally {
        if (importRef.current)
            importRef.current.value = '';
    } }}/>{notice && <div id="toast" className="show" role="status">{notice}</div>}</>;
}
function Empty({ title, text, label, onClick }: {
    title: string;
    text: string;
    label: string;
    onClick: () => void;
}) { return <div className="empty"><Users size={36}/><h3>{title}</h3><p className="muted">{text}</p><button className="primary" onClick={onClick}><Plus size={16}/>{label}</button></div>; }
