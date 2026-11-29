'use client';
import {useEffect,useState} from 'react';
import type {Workspace,View} from '@/lib/domain';
import {localDate} from '@/lib/domain';
import {emptyEnrollment} from '@/lib/enrollment';
import {loadEnrollment} from '@/lib/enrollment-api';
import type {EnrollmentSnapshot} from '@/lib/enrollment';

export default function DailyWorkspace({data,coach,onNavigate,onSession,demo=false}:{data:Workspace;coach:boolean;demo?:boolean;onNavigate:(view:View)=>void;onSession:(id:string)=>void}) {
 const [enrollment,setEnrollment]=useState<EnrollmentSnapshot|null>(null),[error,setError]=useState(''),[retry,setRetry]=useState(0);
 useEffect(()=>{if(demo){setEnrollment({data:emptyEnrollment(),revision:0,accounts:[],documents:[],transfers:[]});return}let active=true;setError('');setEnrollment(null);loadEnrollment().then(value=>{if(active)setEnrollment(value)}).catch(()=>{if(active)setError('Registration actions could not be loaded.')});return()=>{active=false}},[data,retry,demo]);
 const today=localDate(),sessions=data.sessions.filter(s=>s.date===today).sort((a,b)=>a.time.localeCompare(b.time));
 const pending=enrollment?.data.applications.filter(a=>a.sportId===data.sports[0]?.id&&a.status==='Pending').length;
 const missing=sessions.filter(s=>data.teams.find(t=>t.id===s.team)?.members.some(id=>!s.attendance[id]));
 const absences=enrollment?.data.absences.filter(a=>a.status==='Pending'&&data.athletes.some(p=>p.id===a.athleteId)).length;
 return <section className="portal-panel daily-workspace" aria-labelledby="daily-heading"><div className="panel-title"><div><p className="eyebrow">{coach?'Coach workspace':'Academy workspace'}</p><h2 id="daily-heading">Your day at a glance</h2><p>{new Date(today+'T12:00:00').toLocaleDateString(undefined,{weekday:'long',month:'long',day:'numeric'})}</p></div><button className="secondary" onClick={()=>onNavigate('sessions')}>Open training</button></div>
 <div className="daily-actions"><button onClick={()=>onNavigate('sessions')}><strong>{sessions.length}</strong><span>Sessions today</span></button><button onClick={()=>onNavigate('registrations')}><strong>{pending??'—'}</strong><span>Applications to review</span></button><button onClick={()=>onNavigate('sessions')}><strong>{missing.length}</strong><span>Sessions needing attendance</span></button><button onClick={()=>onNavigate('registrations')}><strong>{absences??'—'}</strong><span>Absence requests</span></button></div>
 {error&&<p role="alert">{error} <button className="text-link" onClick={()=>setRetry(v=>v+1)}>Retry</button></p>}
 <div className="daily-session-list">{sessions.length?sessions.map(s=><div className="daily-session" key={s.id}><time>{s.time}</time><div><strong>{s.title}</strong><small>{data.teams.find(t=>t.id===s.team)?.name} · {s.location||'Location not set'}</small></div><button className="secondary" onClick={()=>onSession(s.id)}>{coach?'Take attendance':'Open session'}</button></div>):<p className="muted">No training today. Open training to see the next scheduled session.</p>}</div></section>;
}
