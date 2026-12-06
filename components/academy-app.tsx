'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, Download, LoaderCircle, AlertCircle, RefreshCw, Trash2, ExternalLink, ShieldCheck } from 'lucide-react';
import { ApiError, setFirebaseStaffTeams, loadWorkspace, saveWorkspace, loadAudit, getAuth, signOut, type AuditEntry } from '@/lib/api';
import { type Snapshot, type View, type Workspace, type Athlete, workspaceSchema, updateAthlete, removeAthlete, localDate } from '@/lib/domain';
import { participantText } from '@/lib/ui-copy';
import type { AuthState } from '@/lib/auth-types';
import {workspaceUpdateDecision,type LiveStatus} from '@/lib/live-workspace';
import StatisticsView from './statistics-view';
import SportChooser from './sport-chooser';
import {sportWorkspace,mergeSportBackup,mergeSportSession,sportTerms} from '@/lib/sport-workspace';
import {getSportPreference,setSportPreference} from '@/lib/api';
import Login, { Wordmark } from './login';
import PortalShell from './portal-shell';
import CoachAccess from './coach-access';
import TeamDiscussion from './team-discussion';
import PlayerAvatar,{PlayerContactDetails} from './player-avatar';
import {savePlayerProfile,type PlayerSaveOptions} from '@/lib/enrollment-api';
import CommunicationCenter from './communication-center';
import WorkspaceCommunication from './workspace-communication';
import AcademySetup from './academy-setup';
import FamilyPortal from './family-portal';
import RegistrationCenter from './registration-center';
import PortalSettings from './portal-settings';
import { Overview, AthletesView, SportsView, TeamsView, SessionsView, VideosView } from './portal-views';
import { Modal, AthleteForm, SportForm, TeamForm, VideoForm, AttendanceForm } from './forms';
import { SessionPlanner } from './session-planner';
import { CoachesView, DevelopmentView, ReportsView } from './management-views';
import { MatchesView, CommunicationView } from './management-views';
import { FacilitiesView, TransportView, AdministrationView } from './management-views';
import { MatchForm, CommunicationForm } from './competition-finance-forms';
import { FacilityBookingForm, EquipmentForm, EquipmentLoanForm, MaintenanceForm, KitOrderForm, TransportRouteForm } from './operations-forms';
type Dialog = {
    type: 'athlete' | 'profile' | 'sport' | 'team' | 'session' | 'attendance' | 'video' | 'match' | 'communication' | 'facilityBooking' | 'equipment' | 'equipmentLoan' | 'maintenance' | 'kitOrder' | 'transportRoute';
    id?: string;
} | null;
const titles: Record<View, [
    string,
    string
]> = {
    statistics: ['Statistics', ''],
    registrations: ['Registrations', ''],
    overview: ['Overview', ''],
    athletes: ['Athletes', ''],
    teams: ['Teams', ''],
    sports: ['Categories', ''],
    sessions: ['Training', ''],
    videos: ['Videos', ''],
    settings: ['Settings', ''],
    library: ['Training library', ''],
    reports: ['Reports', ''],
    coaches: ['Coaches', ''],
    development: ['Development', ''],
    matches: ['Matches', ''],
    communication: ['Communication', ''],
    facilities: ['Facilities', ''],
    transport: ['Transport', ''],
    administration: ['Administration', '']
};
const views = Object.keys(titles) as View[];
const teamViews:View[]=['statistics','overview','athletes','registrations','teams','coaches','sessions','matches','communication','development','reports','videos','sports','settings'];
function download(value: string, name: string, type: string) { const url = URL.createObjectURL(new Blob([value], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); }
export default function AcademyApp() {
    const [auth, setAuth] = useState<AuthState | null>(null), [booting, setBooting] = useState(true), [snapshot, setSnapshot] = useState<Snapshot | null>(null), [view, setView] = useState<View>('overview'), [dialog, setDialog] = useState<Dialog>(null), [loading, setLoading] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState(''), [conflict, setConflict] = useState(false), [notice, setNotice] = useState(''), [audit, setAudit] = useState<AuditEntry[]>([]), [legacyAvailable, setLegacyAvailable] = useState(false), [initialSport, setInitialSport] = useState('');
    const [showSetup,setShowSetup]=useState(false),[setupDismissed,setSetupDismissed]=useState(false);
    const [activeSportId,setActiveSportId]=useState(''),[choosingSport,setChoosingSport]=useState(true),[sportBusy,setSportBusy]=useState(false),[sportError,setSportError]=useState('');
    const [registrationMemberId,setRegistrationMemberId]=useState('');
    const [liveStatus,setLiveStatus]=useState<LiveStatus>('connecting'),[remoteSnapshot,setRemoteSnapshot]=useState<Snapshot|null>(null);
    const importRef = useRef<HTMLInputElement>(null), saving = useRef(false);
    const admin = auth?.user?.role === 'admin', canEdit = auth?.user?.role === 'admin' || auth?.user?.role === 'coach';
    async function reload() { setLoading(true); setError(''); try {
        const s = await loadWorkspace();
        setSnapshot(s);
        setConflict(false);

    }
    catch (e) {
        if (e instanceof ApiError && e.status === 401) {
            setAuth(a => a ? { ...a, user: null } : a);
            setSnapshot(null);
            setDialog(null);
        }
        setError(e instanceof Error ? e.message : 'Could not load academy records. Try again.');
    }
    finally {
        setLoading(false);
    } }
    async function initialize() { setBooting(true); setError(''); try {
        const a = await getAuth();
        setAuth(a);
        if(a.user&&['admin','coach','viewer'].includes(a.user.role)){
            const preference=await getSportPreference();
            if(a.user.workspaceMode==='shared'){
                const current=await loadWorkspace();setSnapshot(current);setConflict(false);
                const preferred=current.data.sports.find(sport=>sport.id===preference.sportId)||current.data.sports.find(sport=>a.user!.name.toLowerCase().includes(sport.name.toLowerCase()))||current.data.sports[0];
                setActiveSportId(preferred?.id||'');setChoosingSport(!preferred);
            }else{setActiveSportId(preference.sportId||'');setChoosingSport(!preference.sportId);await reload();}
        }
    }
    catch (e) {
        setError(e instanceof Error ? e.message : 'Could not connect to the server. Try again.');
    }
    finally {
        setBooting(false);
    } }
    useEffect(() => { void initialize(); const sync = () => { const v = window.location.hash.slice(1) as View; if (views.includes(v))
        setView(v); }; sync(); window.addEventListener('popstate', sync); try {
        setLegacyAvailable(!!localStorage.getItem('academy-hub-v2'));
    }
    catch { } return () => window.removeEventListener('popstate', sync); }, []);
    useEffect(()=>{
        if(auth?.provider!=='firebase'||auth.user?.workspaceMode!=='shared')return;
        const uid=auth.user.id;let stopped=false,unsubscribe:(()=>void)|undefined;
        setRemoteSnapshot(null);setLiveStatus(navigator.onLine?'connecting':'offline');
        const offline=()=>setLiveStatus('offline');
        const online=()=>setLiveStatus('connecting');
        window.addEventListener('offline',offline);window.addEventListener('online',online);
        void import('@/lib/firebase-live').then(({watchPrivateWorkspace})=>{
            if(stopped)return;
            unsubscribe=watchPrivateWorkspace(uid,incoming=>setRemoteSnapshot(current=>!current||incoming.revision>current.revision?incoming:current),status=>{if(!stopped)setLiveStatus(navigator.onLine?status:'offline')});
        }).catch(()=>{if(!stopped)setLiveStatus('error')});
        return()=>{stopped=true;unsubscribe?.();window.removeEventListener('offline',offline);window.removeEventListener('online',online)};
    },[auth?.provider,auth?.user?.id,auth?.user?.workspaceMode]);
    useEffect(()=>{
        if(!remoteSnapshot)return;
        const editing=canEdit&&((!!dialog&&dialog.type!=='profile')||showSetup||['statistics','settings','registrations','coaches','communication','administration'].includes(view));
        const decision=workspaceUpdateDecision(snapshot,remoteSnapshot,editing,busy||saving.current);
        if(decision==='defer'){if(!busy&&!saving.current)setConflict(true);return}
        if(decision==='apply'){setSnapshot(remoteSnapshot);setConflict(false)}
        setRemoteSnapshot(current=>current===remoteSnapshot?null:current);
    },[remoteSnapshot,snapshot,canEdit,dialog,busy,showSetup,view]);
    useEffect(() => { if (notice) {
        const timer = setTimeout(() => setNotice(''), 6500);
        return () => clearTimeout(timer);
    } }, [notice]);
    useEffect(() => {
        const arabic = snapshot?.data.language === 'ar';
        document.documentElement.lang = arabic ? 'ar' : 'en';
        document.documentElement.dir = arabic ? 'rtl' : 'ltr';
        document.body.classList.toggle('rtl-layout', arabic);
    }, [snapshot?.data.language]);
    useEffect(() => {
        const sync = () => {
            if (!navigator.onLine || !snapshot) return;
            let queue: Workspace['sessions'] = [];
            try { queue = JSON.parse(localStorage.getItem('athlevo-offline-attendance') || '[]'); } catch { queue = []; }
            if (!queue.length) return;
            void mutate(w => {
                for (const pending of queue) {
                    const index = w.sessions.findIndex(s => s.id === pending.id);
                    if (index >= 0) w.sessions[index] = mergeSportSession(w, pending, activeSportId);
                }
            }, 'Synchronized offline attendance').then(ok => {
                if (ok) {
                    localStorage.removeItem('athlevo-offline-attendance');
                    setNotice('Offline attendance synchronized.');
                }
            });
        };
        window.addEventListener('online', sync);
        sync();
        return () => window.removeEventListener('online', sync);
    }, [snapshot?.revision, activeSportId]);
    useEffect(()=>{let ignore=false;if(auth?.user&&activeSportId&&!choosingSport)loadAudit(activeSportId).then(r=>{if(!ignore)setAudit(r.entries)}).catch(()=>{if(!ignore)setAudit([])});else setAudit([]);return()=>{ignore=true}},[auth?.user?.id,activeSportId,choosingSport,snapshot?.revision]);
    function navigate(v: View) { if(v!=='registrations')setRegistrationMemberId(''); setView(v); setInitialSport(''); setError(''); window.history.pushState(null, '', '#' + v); }
    async function logout() { if (auth?.mode === 'hosted') {
        window.top!.location.href = '/signout-with-chatgpt?return_to=%2F';
        return;
    } try {
        await signOut();
        setAuth(a => a ? { ...a, user: null } : a);
        setSnapshot(null);
        setDialog(null);
        setNotice('');
        window.history.replaceState(null, '', window.location.pathname);
        setView('overview');setActiveSportId('');setChoosingSport(true);setShowSetup(false);setSetupDismissed(false);
    }
    catch (e) {
        setNotice(e instanceof Error ? e.message : 'Could not sign out. Try again.');
    } }
    async function mutate(recipe: (w: Workspace) => void, summary: string) { if (!snapshot || saving.current || conflict || !canEdit)
        return false; const next = structuredClone(snapshot.data); recipe(next); const parsed = workspaceSchema.safeParse(next); if (!parsed.success) {
        setNotice(parsed.error.issues[0]?.message || 'Check the highlighted fields and try again.');
        return false;
    } saving.current = true; setBusy(true); try {
        const result = await saveWorkspace(parsed.data, snapshot.revision, summary, !choosingSport?activeSportId||undefined:undefined);
        setSnapshot(result);
        setNotice('Changes saved.');

        return true;
    }
    catch (e) {
        if (e instanceof ApiError && e.status === 409)
            setConflict(true);
        if (e instanceof ApiError && e.status === 401) {
            setAuth(a => a ? { ...a, user: null } : a);
            setSnapshot(null);
            setDialog(null);
        }
        setNotice(e instanceof Error ? e.message : 'Could not save changes. Try again.');
        return false;
    }
    finally {
        saving.current = false;
        setBusy(false);
    } }
    async function saveAthleteProfile(athlete:Athlete,options?:PlayerSaveOptions){
        if(!snapshot||saving.current||conflict||!canEdit)return false;
        saving.current=true;setBusy(true);setNotice('');
        try{const result=await savePlayerProfile(athlete,snapshot.revision,options);setSnapshot(result);setDialog(null);setNotice('Profile saved.');return true}
        catch(e){if(e instanceof ApiError&&e.status===409)setConflict(true);if(e instanceof ApiError&&e.status===401){setAuth(a=>a?{...a,user:null}:a);setDialog(null);setSnapshot(null)}setNotice(e instanceof Error?e.message:'Could not save the profile.');return false}
        finally{saving.current=false;setBusy(false)}
    }
    async function commit(recipe: (w: Workspace) => void, summary: string) { const ok = await mutate(recipe, summary); if (ok)
        setDialog(null); return ok; }
    async function openRegisteredProfile(id:string){
        if(busy||saving.current)throw Error('Wait for the current save to finish.');
        const person=snapshot?.data.athletes.find(a=>a.id===id);
        if(!person)throw Error('This registration is no longer available. Refresh the records.');
        if(person.sport!==activeSportId)await setSportPreference(person.sport);
        setActiveSportId(person.sport);setChoosingSport(false);setInitialSport(person.sport);setNotice('');setError('');setView('athletes');setDialog({type:'profile',id});window.history.pushState(null,'','#athletes');
    }
    async function chooseSport(id:string){if(saving.current||busy||sportBusy)return;setSportBusy(true);setSportError('');try{await setSportPreference(id);setActiveSportId(id);setChoosingSport(false);setDialog(null);setView('overview');setInitialSport(id);setNotice('');setError('');window.history.replaceState(null,'','#overview');setAudit([])}catch(e){setSportError(e instanceof Error?e.message:'Could not open this sport. Try again.')}finally{setSportBusy(false)}}
    function backup(){if(!snapshot||!activeSportId)return;download(JSON.stringify(sportWorkspace(snapshot.data,activeSportId),null,2),'athlevo-'+activeSportId+'-backup-'+localDate()+'.json','application/json')}
    function exportCSV(){if(!snapshot||!activeSportId)return;const scoped=sportWorkspace(snapshot.data,activeSportId);const cell=(s:string)=>'"'+s.replace(/^[=+@\-\t\r]/,"'$&").replace(/"/g,'""')+'"';const rows=[['Name','Sport','Category',sportTerms(activeSportId).role,'Date of birth','Nationality','Status','Level','Contact','Email'],...scoped.athletes.map(a=>[a.name,scoped.sports[0].name,a.category,a.discipline,a.dob,a.nationality,a.status,a.level,a.contact,a.email])];download('\uFEFF'+rows.map(r=>r.map(cell).join(',')).join('\r\n'),'athlevo-'+activeSportId+'-'+sportTerms(activeSportId).participants.toLowerCase()+'-'+localDate()+'.csv','text/csv;charset=utf-8')}
    async function restore(value:unknown){if(!admin||!snapshot)return;const parsed=workspaceSchema.safeParse(value);if(!parsed.success){setNotice('Invalid backup: '+parsed.error.issues[0]?.message);return}const selected=snapshot.data.sports.find(s=>s.id===activeSportId);if(!parsed.data.sports.some(s=>s.id===activeSportId)){setNotice('Choose a backup containing '+selected?.name+' records.');return}if(confirm('Replace '+selected?.name+' records from this backup? Other sports and staff accounts will be kept.'))await mutate(w=>Object.assign(w,mergeSportBackup(w,parsed.data,activeSportId)),'Restored sport backup')}
    if (booting)
        return <div className="portal-loading"><div className="portal-loading-card"><Wordmark /><LoaderCircle size={22} className="spin"/><h1>Opening your portal</h1><p>Checking your secure session and academy access…</p></div></div>;
    if (!auth?.user)
        return <Login auth={auth} error={error} onRetry={() => void initialize()} onSignedIn={a => { setAuth(a); setError('');setActiveSportId('');setChoosingSport(true);setAudit([]); if(a.user?.workspaceMode==='shared')void initialize();else if(a.user&&['admin','coach','viewer'].includes(a.user.role))void reload(); }}/>;
    if(auth.user.role==='parent'||auth.user.role==='player')return <FamilyPortal auth={auth} onLogout={()=>void logout()}/>;
    if (!snapshot)
        return <div className="portal-loading"><Wordmark /><AlertCircle size={24}/><h1>{loading ? 'Loading records' : 'Could not load records'}</h1>{error && <p>{error}</p>}<button className="primary" onClick={() => void reload()} disabled={loading}>Retry</button><button className="text-link" onClick={() => void logout()}>Sign out</button></div>;
    const fullData=snapshot.data,selectedSport=fullData.sports.find(s=>s.id===activeSportId),terms=sportTerms(activeSportId);
    if(admin&&(showSetup||(auth.user.workspaceMode!=='shared'&&!setupDismissed&&!fullData.onboarding?.completedAt&&(!!fullData.onboarding||(!fullData.athletes.length&&!fullData.teams.length)))))return <AcademySetup data={fullData} busy={busy} onSave={mutate} onReload={reload} onClose={()=>{setShowSetup(false);setSetupDismissed(true)}} onFinish={async id=>{setShowSetup(false);setSetupDismissed(true);await chooseSport(id)}}/>;
    if(choosingSport||!selectedSport)return <><SportChooser data={fullData} user={auth.user} currentSportId={activeSportId} busy={sportBusy||busy} error={sportError} onChoose={id=>void chooseSport(id)} onAdd={admin?()=>setDialog({type:'sport'}):undefined} onBack={selectedSport?()=>{setChoosingSport(false);setSportError('')}:undefined} onLogout={()=>void logout()} signOutHref={auth.mode==='hosted'?'/signout-with-chatgpt?return_to=%2F':undefined}/>{dialog?.type==='sport'&&<Modal onClose={()=>{if(!busy)setDialog(null)}}>{notice&&<div className="form-error" role="alert">{participantText(notice,activeSportId)}</div>}<SportForm busy={busy} onSave={s=>{if(fullData.sports.some(existing=>existing.name.toLowerCase()===s.name.toLowerCase())){setNotice('This sport already exists.');return Promise.resolve(false)}return commit(w=>w.sports.push(s),'Added sport')}}/></Modal>}</>;
    const pageTitles={...titles,overview:['Overview',''],athletes:[terms.participants,''],teams:[terms.groups,''],sports:['Categories','']} as Record<View,[string,string]>;
    const data = sportWorkspace(fullData,activeSportId), sport = (id: string) => data.sports.find(s => s.id === id)!, team = (id: string) => data.teams.find(t => t.id === id)!, athlete = (id: string) => data.athletes.find(a => a.id === id)!;
    const create = () => setDialog({ type: view === 'sports' ? 'sport' : view === 'teams' ? 'team' : view === 'sessions' ? 'session' : view === 'videos' ? 'video' : 'athlete' });
    const labels: Partial<Record<View, string>> = { overview: terms.participant==='player'?'Add player':'Add athlete', athletes: terms.participant==='player'?'Add player':'Add athlete', teams: 'Add team', sessions: 'Plan session', videos: 'Add video' };
    const content = auth.user.workspaceMode==='shared'&&!canEdit&&['settings','registrations'].includes(view)?<section className="portal-panel settings-panel"><p>Only the coach can manage settings and registrations.</p></section>:!admin&&!teamViews.includes(view)?<section className="portal-panel settings-panel"><h2>Administrator access required</h2><p>Your account is limited to your assigned teams.</p><button className="secondary" onClick={()=>navigate('overview')}>Open my teams</button></section>:view === 'statistics' ? <StatisticsView recorder={{id:auth.user.id,name:auth.user.name}} key={activeSportId} data={data} canEdit={canEdit} busy={busy||conflict} onCreateMatch={()=>setDialog({type:'match'})} onSave={match=>mutate(w=>{const index=(w.matches||[]).findIndex(m=>m.id===match.id);if(index>=0)w.matches![index]=match},'Updated player statistics')}/> : view === 'registrations' ? <RegistrationCenter workspace={fullData} sportId={activeSportId} auth={auth} onChanged={reload} initialMemberId={registrationMemberId}/> : view === 'overview' ? <Overview coach={auth.user.role==='coach'} data={data} audit={audit} onNavigate={navigate} onProfile={id => {setNotice('');setDialog({ type: 'profile', id })}} onSession={id => setDialog({ type: 'attendance', id })} onCreate={() => setDialog({ type: 'athlete' })} canEdit={canEdit}/> : view === 'athletes' ? <AthletesView key={activeSportId} data={data} searchWorkspace={fullData} initialSport={initialSport} onProfile={id => {void openRegisteredProfile(id).catch(e=>setNotice(e instanceof Error?e.message:'Could not open the profile.'))}} onCreate={create} canEdit={canEdit}/> : view === 'sports' ? <SportsView data={data} admin={admin} onConfigure={id => setDialog({ type: 'sport', id })} onAthletes={id => { navigate('athletes'); setInitialSport(id); }}/> : view === 'teams' ? <TeamsView data={data} onOpen={id => setDialog({ type: 'team', id })} onCreate={create} canEdit={canEdit}/> : view === 'coaches' ? <CoachesView data={data} canEdit={canEdit}/> : view === 'sessions' ? <SessionsView data={data} onOpen={id => setDialog({ type: 'attendance', id })} onCreate={create} canEdit={canEdit}/> : view === 'matches' ? <MatchesView data={data} canEdit={canEdit} onCreate={() => setDialog({type:'match'})} onOpen={id => setDialog({type:'match',id})}/> : view === 'communication' ? (auth.provider==='firebase'?<WorkspaceCommunication data={data} canEdit={canEdit&&(admin||auth.user.workspaceMode==='shared')} busy={busy||conflict} onSave={message=>mutate(w=>{w.communications=w.communications||[];w.communications.push(message)},'Saved communication')}/>:<CommunicationCenter key={activeSportId} data={data} role={auth.user.role}/>) : view === 'facilities' ? <FacilitiesView data={data} canEdit={canEdit} onBooking={()=>setDialog({type:'facilityBooking'})} onEquipment={()=>setDialog({type:'equipment'})} onLoan={()=>setDialog({type:'equipmentLoan'})} onMaintenance={()=>setDialog({type:'maintenance'})} onKit={()=>setDialog({type:'kitOrder'})}/> : view === 'transport' ? <TransportView data={data} canEdit={canEdit} onRoute={()=>setDialog({type:'transportRoute'})}/> : view === 'administration' ? <AdministrationView data={data} audit={audit} canEdit={canEdit} onSaveFilter={name=>void mutate(w=>{w.savedReports=w.savedReports||[];w.savedReports.push({id:crypto.randomUUID(),name,type:'Conversion',filters:{branch:w.activeBranch||'',sport:activeSportId},createdAt:new Date().toISOString()})},'Saved report filter')} onArchive={()=>{const athlete=data.athletes[0];if(!athlete){setNotice('No record available to archive.');return}if(confirm(`Archive ${athlete.name}?`))void mutate(w=>{w.archivedRecords=w.archivedRecords||[];w.archivedRecords.push({id:crypto.randomUUID(),recordType:'Athlete',recordId:athlete.id,snapshot:athlete,reason:'Archived from administration',archivedAt:new Date().toISOString(),archivedBy:auth.user?.name||'Staff'})    }    ,'Archived athlete record')}} onAddBranch={()=>{const name=prompt('Branch name');if(!name)return;const code=prompt('Branch code',name.slice(0,3).toUpperCase())||name.slice(0,3).toUpperCase();void mutate(w=>{w.branches=w.branches||[];w.branches.push({id:crypto.randomUUID(),name:name.trim(),code:code.trim().toUpperCase(),address:'',active:true})}    ,'Added academy branch')}} onRestore={archiveId=>void mutate(w=>{const archive=w.archivedRecords?.find(r=>r.id===archiveId);if(!archive||archive.restoredAt)return;if(archive.recordType==='Athlete'){const athlete=archive.snapshot as Athlete;if(!w.athletes.some(a=>a.id===athlete.id))w.athletes.push(athlete)}archive.restoredAt=new Date().toISOString()}    ,'Restored archived athlete')}/> : view === 'development' ? <DevelopmentView data={data} onProfile={id => {setNotice('');setDialog({ type: 'profile', id })}}/> : view === 'reports' ? <ReportsView statistics={{canEdit,busy:busy||conflict,recorder:{id:auth.user.id,name:auth.user.name},onCreateMatch:()=>setDialog({type:'match'}),onSave:match=>mutate(w=>{const index=(w.matches||[]).findIndex(m=>m.id===match.id);if(index>=0)w.matches![index]=match},'Updated player statistics')}} data={data} onProfile={id => {setNotice('');setDialog({ type: 'profile', id })}}/> : view === 'videos' ? <VideosView data={data} onProfile={id => {setNotice('');setDialog({ type: 'profile', id })}} onCreate={create} canEdit={canEdit}/> : <PortalSettings onTeamAccess={(userId,teamIds)=>{if(auth.provider==='firebase'){void (async()=>{setBusy(true);try{await setFirebaseStaffTeams(userId,teamIds);await reload();setNotice('Updated team access')}catch(e){setError(e instanceof Error?e.message:'Could not update team access.')}finally{setBusy(false)}})()}else void mutate(w=>{w.staffTeams={...w.staffTeams,[userId]:teamIds}},'Updated team access')}} onSetup={()=>setShowSetup(true)} data={{...data,teams:fullData.teams,staffTeams:fullData.staffTeams}} auth={auth} sportName={selectedSport.name} busy={busy} onRename={name => mutate(w => w.academy = name, 'Updated academy name')} onBackup={backup} onImport={() => importRef.current?.click()} onCSV={exportCSV} legacyAvailable={legacyAvailable} onLegacy={() => { try {
        void restore(JSON.parse(localStorage.getItem('academy-hub-v2') || 'null'));
    }
    catch {
        setNotice('Could not read the records saved in this browser.');
    } }} onNotice={setNotice} onLanguage={language=>{void mutate(w=>{w.language=language},language==='ar'?'Enabled Arabic interface':'Enabled English interface')}} onBranch={branch=>{void mutate(w=>{w.activeBranch=branch||undefined},branch?'Changed active branch':'Cleared active branch')}} onPermission={(userId,key,value)=>{void mutate(w=>{w.staffPermissions=w.staffPermissions||{};w.staffPermissions[userId]={...(w.staffPermissions[userId]||{}),[key]:value}},'Updated staff permissions')}} />;
    function modalContent() {
        if (!dialog)
            return null;
        if(!canEdit&&!['profile','attendance','match','team'].includes(dialog.type))return <p>Only the coach can make changes.</p>;
        if(!canEdit&&dialog.type==='team'){const selected=data.teams.find(item=>item.id===dialog.id);return selected?<><h2>{selected.name}</h2><p>{selected.category} - Coach: {selected.coach||'Not assigned'}</p><ul>{selected.members.map(id=><li key={id}>{data.athletes.find(item=>item.id===id)?.name||'Player'}</li>)}</ul></>:null}
        if(!canEdit&&dialog.type==='match'){const selected=data.matches?.find(item=>item.id===dialog.id);return selected?<><h2>{selected.opponent}</h2><p>{selected.date} {selected.time}</p><p>{selected.competition}</p><p>Coach editing is required to change this match.</p></>:null}
        const id = dialog.id;
        if (dialog.type === 'athlete')
            return <AthleteForm existing={data.athletes} athlete={id ? athlete(id) : undefined} sports={data.sports} busy={busy} onSave={saveAthleteProfile}/>;
        if (dialog.type === 'sport')
            return <SportForm sport={id ? sport(id) : undefined} busy={busy} onSave={s => {
                    if (data.sports.some(x => x.id !== s.id && x.name.toLowerCase() === s.name.toLowerCase())) {
                        setNotice('A sport with this name already exists.');
                        return Promise.resolve(false);
                    }
                    return commit(w => {
                        const i = w.sports.findIndex(x => x.id === s.id);
                        if (i < 0)
                            w.sports.push(s);
                        else
                            w.sports[i] = s;
                    }, id ? 'Updated sport categories' : 'Added sport');
                }}/>;
        if (dialog.type === 'team')
            return <TeamForm team={id ? team(id) : undefined} data={data} busy={busy} onSave={t => commit(w => {
                    const i = w.teams.findIndex(x => x.id === t.id);
                    if (i < 0)
                        w.teams.push(t);
                    else
                        w.teams[i] = t;
                }, id ? 'Updated team roster' : 'Created team')} onDelete={id ? () => {
                    if (confirm('Delete this team and all its training sessions?'))
                        void commit(w => { w.teams = w.teams.filter(t => t.id !== id); w.sessions = w.sessions.filter(s => s.team !== id); }, 'Deleted team');
                } : undefined}/>;
        if (dialog.type === 'session')
            return <SessionPlanner currentUserName={auth?.user?.name} session={data.sessions.find(s => s.id === id)} teams={data.teams} drills={data.drills||[]} busy={busy} onSave={s => {
                    const conflictSession = data.sessions.find(x => x.id !== s.id && x.team === s.team && x.date === s.date && x.time === s.time && !x.cancelled);
                    if (conflictSession) {
                        setNotice(`Session conflict: "${conflictSession.title}" is already planned at ${s.time}.`);
                        return Promise.resolve(false);
                    }
                    return commit(w => {
                    const i = w.sessions.findIndex(x => x.id === s.id);
                    if (i < 0)
                        w.sessions.push(mergeSportSession(w,s,activeSportId));
                    else
                        w.sessions[i] = mergeSportSession(w,s,activeSportId);
                }, id ? 'Updated training session' : 'Planned training session');
                }}/>;
        if (dialog.type === 'attendance') {
            const s = data.sessions.find(x => x.id === id)!;
            return <AttendanceForm key={s.id} canEdit={canEdit} user={auth?.user||undefined} session={s} team={team(s.team)} athletes={data.athletes} drills={data.drills||[]} busy={busy} onSave={s => {
                    if (!navigator.onLine) {
                        const queue = JSON.parse(localStorage.getItem('athlevo-offline-attendance') || '[]') as typeof s[];
                        localStorage.setItem('athlevo-offline-attendance', JSON.stringify([...queue.filter(q => q.id !== s.id), s]));
                        setNotice('Offline: attendance saved on this device and queued for synchronization.');
                        return Promise.resolve(true);
                    }
                    return commit(w => w.sessions[w.sessions.findIndex(x => x.id === s.id)] = mergeSportSession(w,s,activeSportId), 'Recorded attendance');
                }} onEdit={() => setDialog({ type: 'session', id })} onDelete={() => {
                    if (confirm('Delete this session and its attendance records?'))
                        void commit(w => w.sessions = w.sessions.filter(s => s.id !== id), 'Deleted training session');
                }}/>;
        }
        if (dialog.type === 'video')
            return <VideoForm sportId={activeSportId} athletes={data.athletes} athleteId={id} busy={busy} onSave={(id, v) => commit(w => w.athletes.find(a => a.id === id)!.videos.push(v), 'Added video link')}/>;
        if (dialog.type === 'match')
            return <MatchForm key={id||'new-match'} match={id ? data.matches?.find(m => m.id === id) : undefined} teams={data.teams} athletes={data.athletes} busy={busy} canEditStatistics={canEdit} onSave={match => commit(w => {
                w.matches = w.matches || [];
                const index = w.matches.findIndex(m => m.id === match.id);
                if (index < 0) w.matches.push(match); else w.matches[index] = match;
            }, id ? 'Updated match record' : 'Added match')}/>;
        if (dialog.type === 'communication')
            return <CommunicationForm busy={busy} onSave={message => commit(w => {
                w.communications = w.communications || [];
                w.communications.push(message);
            }, 'Sent or scheduled communication')}/>;
        if (dialog.type === 'facilityBooking')
            return <FacilityBookingForm teams={data.teams} busy={busy} onSave={booking => {
                const conflict=(data.facilityBookings||[]).find(b=>b.id!==booking.id&&b.name.toLowerCase()===booking.name.toLowerCase()&&b.date===booking.date&&booking.start<b.end&&booking.end>b.start);
                if(conflict){setNotice(`Facility conflict: ${conflict.name} is reserved ${conflict.start}–${conflict.end}.`);return Promise.resolve(false)}
                return commit(w=>{w.facilityBookings=w.facilityBookings||[];w.facilityBookings.push(booking)},'Created facility reservation');
            }}/>;
        if (dialog.type === 'equipment')
            return <EquipmentForm busy={busy} onSave={item=>commit(w=>{w.equipment=w.equipment||[];w.equipment.push(item)},'Added equipment inventory')}/>;
        if (dialog.type === 'equipmentLoan')
            return <EquipmentLoanForm equipment={data.equipment||[]} busy={busy} onSave={loan=>commit(w=>{
                w.equipmentLoans=w.equipmentLoans||[];w.equipmentLoans.push(loan);
                const item=(w.equipment||[]).find(i=>i.id===loan.equipment);if(item)item.available=Math.max(0,item.available-1);
            },'Recorded equipment checkout')}/>;
        if (dialog.type === 'maintenance')
            return <MaintenanceForm busy={busy} onSave={request=>commit(w=>{w.maintenanceRequests=w.maintenanceRequests||[];w.maintenanceRequests.push(request)},'Submitted maintenance request')}/>;
        if (dialog.type === 'kitOrder')
            return <KitOrderForm athletes={data.athletes} busy={busy} onSave={order=>commit(w=>{w.kitOrders=w.kitOrders||[];w.kitOrders.push(order)},'Created kit order')}/>;
        if (dialog.type === 'transportRoute')
            return <TransportRouteForm athletes={data.athletes} busy={busy} onSave={route=>commit(w=>{w.transportRoutes=w.transportRoutes||[];w.transportRoutes.push(route)},'Created transport route')}/>;
        const a = athlete(id!);
        if (!a)
            return null;
        return <><div className="player-profile-heading"><PlayerAvatar athlete={a} large/><div><p className="eyebrow">{sport(a.sport).name} / {a.category}</p><h2>{a.name}</h2><p className="muted">{a.discipline} · {a.level} <span className="pill">{a.status}</span></p></div></div><div className="details">{[['Preferred name',a.preferredName],['School',a.school],['School year / class',a.schoolClass],['Home address',a.homeAddress],['City / area',a.city],[terms.participant==='player'?'Player phone':'Athlete phone',a.phone],['Date of birth', a.dob], ['Nationality', a.nationality], ['Division', a.gender], [terms.football?'Preferred foot':'Classification',terms.football?a.preferredFoot||'Not set':a.classification], ['Squad number', a.number], ['Joined', a.joined], [terms.participant==='player'?'Player email':'Athlete email', a.email], ['Teams', data.teams.filter(t => t.members.includes(a.id)).map(t => t.name).join(', ')]].map(([k, v]) => <div key={k}><small>{k}</small><b>{v || 'Not set'}</b></div>)}</div><PlayerContactDetails athlete={a}/><h3>Coach notes</h3><p className="prewrap">{a.notes || 'No coach notes.'}</p><div className="sectiontitle"><h3>Videos</h3>{canEdit&&<button onClick={() => setDialog({ type: 'video', id: a.id })}><Plus size={14}/>Add video</button>}</div>{a.videos.length ? a.videos.map(v => <div key={v.id} className="videorow"><a href={v.url} target="_blank" rel="noopener noreferrer">{v.title}<small>{v.type}</small></a>{canEdit&&<button disabled={busy} aria-label={`Remove ${v.title}`} onClick={() => {
                    if (confirm('Remove this video link?'))
                        void mutate(w => { const x = w.athletes.find(x => x.id === a.id)!; x.videos = x.videos.filter(x => x.id !== v.id); }, 'Removed video link');
                }}><Trash2 size={16}/></button>}</div>) : <p className="muted">No videos.</p>}{canEdit&&<div className="actions"><button onClick={()=>{setDialog(null);navigate('registrations');setRegistrationMemberId(a.id)}}>Registration details</button><button className="danger" disabled={busy} onClick={() => {
                if (confirm(`Delete ${a.name}, team memberships, and attendance records?`))
                    void commit(w => removeAthlete(w, a.id), 'Deleted '+terms.participant);
            }}>Delete {terms.participant}</button><button className="primary" onClick={() => setDialog({ type: 'athlete', id: a.id })}>Edit profile</button></div>}</>;
    }
    return <><PortalShell availableViews={admin?undefined:auth.user.workspaceMode==='shared'?teamViews.filter(item=>!['settings','registrations'].includes(item)):teamViews} searchWorkspace={fullData} onOpenSearchProfile={openRegisteredProfile} view={view} user={auth.user} academy={data.academy} sportName={selectedSport.name} sportId={activeSportId} onSwitchSport={()=>{if(busy)return;setChoosingSport(true);setDialog(null);setSportError('');setNotice('')}} athleteCount={data.athletes.length} onNavigate={navigate} onLogout={() => void logout()} signOutHref={auth.mode==='hosted'?'/signout-with-chatgpt?return_to=%2F':undefined} onRefresh={() => void reload()} refreshing={loading}><div className="page-heading"><div><div className="page-section-label">{view === 'settings' ? 'Settings' : selectedSport.name}</div><h1>{pageTitles[view][0]}</h1>{pageTitles[view][1] && <p>{pageTitles[view][1]}</p>}</div><div className="page-heading-actions">{view === 'overview' && <span className="heading-date">{new Date().toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'long', year: 'numeric' })}</span>}{view === 'athletes' && canEdit && <button className="secondary" onClick={exportCSV}><Download size={15}/>Export CSV</button>}{labels[view] && canEdit && (view !== 'sports' || admin) && <button className="primary" disabled={busy || conflict} onClick={create}><Plus size={16}/>{labels[view]}</button>}</div></div>{conflict && <div className="portal-alert" role="alert"><AlertCircle size={18}/><span>These records changed in another session. Reload before saving.</span><button className="secondary" onClick={() => { setDialog(null); void reload(); }}>Reload</button></div>}{error && <div className="portal-alert" role="alert">{participantText(error,activeSportId)}</div>}{admin&&view==='overview'&&!fullData.onboarding?.completedAt&&<section className="setup-resume portal-panel"><div><strong>Finish setting up your academy</strong><p>Import your players, invite staff and plan your first session.</p></div><button className="secondary" onClick={()=>setShowSetup(true)}>Resume setup</button></section>}{auth.user.workspaceMode==='shared'&&<CoachAccess user={auth.user} onChanged={()=>{setDialog(null);void initialize()}}/>}{content}{auth.user.workspaceMode==='shared'&&<TeamDiscussion accountId={auth.user.id}/>}<div className="record-sync"><ShieldCheck size={13}/><span>{auth.user.workspaceMode==='shared'&&(liveStatus==='live'?'Live updates on':liveStatus==='offline'?'Offline - updates resume when connected':liveStatus==='error'?'Live updates unavailable - use Refresh':'Connecting live updates')}{auth.user.workspaceMode==='shared'?' | ':''}Last saved {new Date(snapshot.updatedAt).toLocaleString()}</span></div></PortalShell>{dialog && <Modal key={dialog.type + dialog.id + (!canEdit ? ':'+snapshot.revision : '')} onClose={() => { if (!busy)
        setDialog(null); }}>{notice && <div className="form-error" role="alert">{participantText(notice,activeSportId)}</div>}{conflict && <button className="secondary" onClick={() => { setDialog(null); void reload(); }}>Reload latest records</button>}<fieldset disabled={busy || !canEdit}>{modalContent()}</fieldset></Modal>}<input ref={importRef} type="file" accept="application/json,.json" hidden onChange={async (e) => { const file = e.target.files?.[0]; if (!file)
        return; try {
        if (file.size > 2 * 1024 * 1024)
            throw Error('Choose a backup smaller than 2 MB.');
        await restore(JSON.parse(await file.text()));
    }
    catch (err) {
        setNotice(err instanceof SyntaxError ? 'This file is not a valid backup. Choose a JSON backup exported from Athlevo.' : err instanceof Error ? err.message : 'Could not import this backup. Check the file and try again.');
    }
    finally {
        if (importRef.current)
            importRef.current.value = '';
    } }}/>{notice && !dialog && <div className="portal-toast" role="status"><ShieldCheck size={16} />{participantText(notice,activeSportId)}</div>}</>;
}
