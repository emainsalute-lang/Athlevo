'use client';
import PlayerAvatar from './player-avatar';
import {Users,Plus,ChevronRight} from 'lucide-react';
import type {Athlete,Workspace,Session} from '@/lib/domain';
import {localDate} from '@/lib/domain';
import {sportTerms} from '@/lib/sport-workspace';
export function EmptyState({ title, text, action, label }: {
    title: string;
    text?: string;
    action?: () => void;
    label?: string;
}) { return <div className="empty-state"><div className="empty-state-icon"><Users size={23}/></div><h3>{title}</h3>{text && <p>{text}</p>}{action && <button className="secondary" onClick={action}><Plus size={15}/>{label}</button>}</div>; }
export function PanelTitle({ title, subtitle, children }: {
    title: string;
    subtitle?: string;
    children?: React.ReactNode;
}) { return <div className="panel-title"><div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>{children}</div>; }
export function SessionItem({ s, data, onOpen }: {
    s: Session;
    data: Workspace;
    onOpen: (id: string) => void;
}) { const marks = Object.values(s.attendance); return <button className="schedule-item" onClick={() => onOpen(s.id)}><span className="schedule-date"><b>{s.date.slice(8)}</b><small>{new Date(s.date + 'T12:00:00').toLocaleDateString('en', { month: 'short' })}</small></span><span className="schedule-description"><strong>{s.title}</strong><span>{data.teams.find(t => t.id === s.team)?.name}</span><small>Coach: {s.coach||data.teams.find(t=>t.id===s.team)?.coach||'Not assigned'}</small><small>{s.time} · {s.location || 'No location'}</small></span><span className={`session-label ${s.date < localDate() ? 'completed' : ''}`}>{marks.length ? `${marks.filter(v => v === 'Present').length} present` : s.date < localDate() ? 'Record attendance' : 'Scheduled'}</span><ChevronRight size={15}/></button>; }
export function AthleteTable({ athletes, data, onOpen, compact = false }: {
    athletes: Athlete[];
    data: Workspace;
    onOpen: (id: string) => void;
    compact?: boolean;
}) { return <div className="table-scroll"><table className="data-table"><thead><tr><th>{sportTerms(data.sports[0]?.id||'').participant==='player'?'Player':'Athlete'}</th><th>Sport / {data.sports.length===1?sportTerms(data.sports[0].id).role.toLowerCase():'discipline'}</th><th>Category</th>{!compact && <><th>Registration</th><th>Competition level</th></>}<th /></tr></thead><tbody>{athletes.map(a => <tr key={a.id}><td><button className="athlete-name" onClick={() => onOpen(a.id)}><PlayerAvatar athlete={a}/><span><strong>{a.name}</strong><small>{compact ? a.nationality || 'Nationality not set' : `ID ${a.id.slice(0, 8).toUpperCase()}`}</small></span></button></td><td><strong className="table-normal">{data.sports.find(s => s.id === a.sport)?.name}</strong><small>{a.discipline}</small></td><td><span className="category-label">{a.category}</span></td>{!compact && <><td><span className={`registration-status ${a.status.toLowerCase()}`}>{a.status}</span></td><td>{a.level}</td></>}<td><button className="row-open" onClick={() => onOpen(a.id)} aria-label={`View ${a.name}`}><ChevronRight size={16}/></button></td></tr>)}</tbody></table></div>; }
