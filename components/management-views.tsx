'use client';

import {useState} from 'react';
import StatisticsView from './statistics-view';
import {Modal} from './forms';
import {findRegisteredAthletes} from '@/lib/player-search';
import { Activity, Award, BarChart3, CalendarDays, ClipboardCheck, CreditCard, MessageCircle, Printer, Target, Users, Building2, Bus, PackageCheck, Wrench, FileBarChart } from 'lucide-react';
import type { Match, Workspace } from '@/lib/domain';
import { localDate } from '@/lib/domain';
import { sportStatistics, type SportStatistic } from '@/lib/sport-statistics';

export function CoachesView({ data, canEdit }: { data: Workspace; canEdit: boolean }) {
    const coaches = data.teams.flatMap(team => [
        team.coach && { name: team.coach, role: 'Head coach', team: team.name, assistant: team.assistantCoach, substitute: team.substituteCoach, trainingGroup: team.trainingGroup, sport: team.sport, category: team.category, capacity: team.capacity, roster: team.members.length },
        team.assistantCoach && { name: team.assistantCoach, role: 'Assistant coach', team: team.name, sport: team.sport, category: team.category, capacity: team.capacity, roster: team.members.length },
        team.substituteCoach && { name: team.substituteCoach, role: 'Substitute coach', team: team.name, sport: team.sport, category: team.category, capacity: team.capacity, roster: team.members.length },
    ].filter(Boolean) as Array<{ name: string; role: string; team: string; sport: string; category: string; capacity?: number; roster: number; trainingGroup?: string }>);
    const unique = coaches.filter((coach, index) => index === coaches.findIndex(c => c.name === coach.name && c.role === coach.role));
    return <div className="management-stack">
        <div className="insight-metrics coaches-metrics">
            <section className="insight-metric"><span className="metric-icon"><Users size={17}/></span><div><h2>Assigned coaches</h2><strong>{new Set(unique.map(c => c.name)).size}</strong><small>Across {data.teams.length} teams</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Award size={17}/></span><div><h2>Assistant roles</h2><strong>{unique.filter(c => c.role === 'Assistant coach').length}</strong><small>Support assignments</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><CalendarDays size={17}/></span><div><h2>Substitute roles</h2><strong>{unique.filter(c => c.role === 'Substitute coach').length}</strong><small>Available cover</small></div></section>
        </div>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Coach assignments</h2><p>Availability, assignments and team workload</p></div>{canEdit && <span className="category-label">Manage in Teams</span>}</div>
            {unique.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Coach</th><th>Role</th><th>Team</th><th>Category</th><th>Workload</th><th>Capacity</th><th>Availability</th></tr></thead><tbody>{unique.map((coach, index) => {
                const sessions = data.sessions.filter(s => s.team === data.teams.find(t => t.name === coach.team)?.id && s.date >= localDate()).length;
                return <tr key={coach.name+'-'+coach.role+'-'+index}><td><span className="athlete-name"><span className="record-avatar">{coach.name.split(' ').map(s => s[0]).slice(0,2).join('')}</span><strong>{coach.name}</strong></span></td><td>{coach.role}</td><td>{coach.team}{coach.trainingGroup && <small>Temporary: {coach.trainingGroup}</small>}</td><td><span className="category-label">{coach.category}</span></td><td><b>{sessions}</b> sessions</td><td>{coach.roster}/{coach.capacity || '—'}</td><td><span className="registration-status active">Available</span></td></tr>;
            })}</tbody></table></div> : <div className="profile-empty"><Users size={24}/><h3>No coach assignments</h3><p>Assign coaches in Team management.</p></div>}
        </section>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Qualifications</h2><p>Certificate tracking</p></div></div><div className="compact-empty"><Award size={20}/><span>Coach certificates can be recorded against team assignments.</span></div></section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Upcoming availability</h2><p>This week</p></div></div><div className="compact-empty"><CalendarDays size={20}/><span>No availability conflicts detected.</span></div></section>
        </div>
    </div>;
}

export function DevelopmentView({ data, onProfile }: { data: Workspace; onProfile: (id: string) => void }) {
    const goals = data.athletes.flatMap(a => (a.goals || []).map(g => ({ athlete: a, goal: g })));
    const assessments = data.athletes.flatMap(a => (a.assessments || []).map(r => ({ athlete: a, review: r })));
    const physical = data.athletes.flatMap(a => (a.physicalTests || []).map(r => ({ athlete: a, test: r })));
    const journals = data.athletes.flatMap(a => (a.journal || []).map(r => ({ athlete: a, entry: r })));
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><Target size={17}/></span><div><h2>Development goals</h2><strong>{goals.length}</strong><small>{goals.filter(g => g.goal.status === 'Active').length} active</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><ClipboardCheck size={17}/></span><div><h2>Assessments</h2><strong>{assessments.length}</strong><small>Recorded reviews</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Award size={17}/></span><div><h2>Physical records</h2><strong>{physical.length}</strong><small>{physical.filter(p => p.test.personalBest).length} personal bests</small></div></section>
        </div>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Development goals</h2><p>Individual plans and review dates</p></div></div>{goals.length ? <div className="profile-goal-preview">{goals.slice(0,6).map(({ athlete, goal }) => <article className="development-goal" key={goal.id}><div className="goal-heading"><span className="goal-theme">{goal.theme}</span><span className="goal-state">{goal.status}</span></div><h3><button className="text-link" onClick={() => onProfile(athlete.id)}>{athlete.name}</button></h3><p>{goal.title}</p><div className="goal-progress-row"><div className="goal-progress"><span style={{ width: goal.progress+'%' }}/></div><b>{goal.progress}%</b></div><div className="goal-footer"><span>Review {goal.dueDate || 'not scheduled'}</span></div></article>)}</div> : <div className="profile-empty"><Target size={24}/><h3>No development goals</h3></div>}</section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Assessment history</h2><p>Sport-specific comparisons</p></div></div>{assessments.length ? <div className="assessment-history">{assessments.slice().sort((a,b) => b.review.date.localeCompare(a.review.date)).slice(0,6).map(({ athlete, review }) => <div className="assessment-entry" key={review.id}><button className="text-link" onClick={() => onProfile(athlete.id)}>{athlete.name}</button><span>{review.date}</span><b>{review.coach}</b></div>)}</div> : <div className="profile-empty"><ClipboardCheck size={24}/><h3>No assessments</h3></div>}</section>
        </div>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Physical testing</h2><p>Personal best and historical results</p></div></div>{physical.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Athlete</th><th>Test</th><th>Result</th><th>Date</th></tr></thead><tbody>{physical.slice(-8).reverse().map(({ athlete, test }) => <tr key={test.id}><td><button className="text-link" onClick={() => onProfile(athlete.id)}>{athlete.name}</button></td><td>{test.test}</td><td><b>{test.value} {test.unit}</b>{test.personalBest && <span className="category-label">PB</span>}</td><td>{test.date}</td></tr>)}</tbody></table></div> : <div className="profile-empty"><Award size={24}/><h3>No physical tests</h3></div>}</section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Player journals</h2><p>Recent reflections</p></div></div>{journals.length ? journals.slice(-5).reverse().map(({ athlete, entry }) => <article className="journal-entry" key={entry.id}><div><button className="text-link" onClick={() => onProfile(athlete.id)}>{athlete.name}</button><span>{entry.date}</span></div><b>{entry.title}</b><p>{entry.entry}</p></article>) : <div className="profile-empty"><ClipboardCheck size={24}/><h3>No journal entries</h3></div>}</section>
        </div>
    </div>;
}

type DashboardMetric = SportStatistic & { keys:string[] };
type PlayerGameLog = { match:Match; stats:Record<string,number> };
function metricValue(metric:DashboardMetric,stats:Record<string,number>){return metric.keys.reduce((sum,key)=>sum+(Number.isFinite(stats[key])?stats[key]:0),0)}
function aggregateMetric(metric:DashboardMetric,values:number[]){
    if(metric.aggregation==='average')return values.reduce((sum,value)=>sum+value,0)/values.length;
    if(metric.aggregation==='best'){
        const lowerIsBetter=/time|place|split/i.test(metric.id);
        return lowerIsBetter?Math.min(...values):Math.max(...values);
    }
    return values.reduce((sum,value)=>sum+value,0);
}
function PlayerStatisticsDashboard({data,onProfile}:{data:Workspace;onProfile:(id:string)=>void}){
    const matches=data.matches||[];
    const metrics:DashboardMetric[]=sportStatistics(data.sports[0]?.id||'').map(metric=>({...metric,keys:[metric.id]}));
    const customMetrics=new Map<string,DashboardMetric>();
    for(const match of matches)for(const custom of match.customStatistics||[]){
        const key=custom.name.normalize('NFKC').trim().toLocaleLowerCase();
        const existing=customMetrics.get(key);
        if(existing)existing.keys.push(custom.id);
        else customMetrics.set(key,{id:'custom:'+key,label:custom.name,keys:[custom.id]});
    }
    metrics.push(...customMetrics.values());
    const summary=new Map(data.athletes.map(athlete=>[athlete.id,{athlete,games:[] as PlayerGameLog[],values:{} as Record<string,number[]>}]));
    for(const match of matches){
        const playerRows=new Map((match.playerStats||[]).map(row=>[row.athleteId,row]));
        const participants=new Set([...(match.squad||[]),...playerRows.keys()]);
        for(const athleteId of participants){
            const row=summary.get(athleteId);
            if(!row)continue;
            const playerRow=playerRows.get(athleteId);
            if(playerRow?.played===false)continue;
            const stats=playerRow?.stats||{};
            row.games.push({match,stats});
            for(const metric of metrics){
                if(!metric.keys.some(key=>Number.isFinite(stats[key])))continue;
                (row.values[metric.id]||= []).push(metricValue(metric,stats));
            }
        }
    }
    const players=[...summary.values()].sort((a,b)=>b.games.length-a.games.length||a.athlete.name.localeCompare(b.athlete.name));
    const appearances=players.reduce((total,player)=>total+player.games.length,0);
    return <section className="portal-panel player-statistics-dashboard">
        <div className="panel-title"><div><h2>Player game statistics</h2><p>{data.sports[0]?.name||'Sport'} · per-game records and all-time totals</p></div><BarChart3 size={20}/></div>
        <div className="insight-metrics"><section className="insight-metric"><span className="metric-icon"><Activity size={17}/></span><div><h2>Games recorded</h2><strong>{appearances}</strong></div></section><section className="insight-metric"><span className="metric-icon"><Users size={17}/></span><div><h2>Players tracked</h2><strong>{players.length}</strong></div></section><section className="insight-metric"><span className="metric-icon"><ClipboardCheck size={17}/></span><div><h2>Statistics</h2><strong>{metrics.length}</strong></div></section></div>
        {data.athletes.length?<div className="table-scroll player-statistics-table"><table className="data-table"><thead><tr><th>Player</th><th>Games played</th>{metrics.map(metric=><th key={metric.id}>{metric.label}{metric.unit&&<small>{metric.unit}</small>}{metric.aggregation==='average'&&<small>average</small>}{metric.aggregation==='best'&&<small>best</small>}</th>)}</tr></thead><tbody>{players.map(player=><tr key={player.athlete.id}><th scope="row"><button className="text-link" onClick={()=>onProfile(player.athlete.id)}>{player.athlete.name}</button>{player.games.length?<details className="player-game-log"><summary>View game log</summary><div className="player-game-log-list">{player.games.slice().sort((a,b)=>(b.match.date+b.match.time).localeCompare(a.match.date+a.match.time)).map(({match,stats})=><article key={match.id}><strong>{match.date} · vs {match.opponent}</strong><div>{metrics.map(metric=>{const values=metric.keys.filter(key=>Number.isFinite(stats[key])).map(key=>stats[key]);return values.length?<span key={metric.id}>{metric.label}: <b>{values.join(' + ')}{metric.unit?' '+metric.unit:''}</b></span>:null})}</div></article>)}</div></details>:<small>No game records</small>}</th><td>{player.games.length}</td>{metrics.map(metric=>{const values=player.values[metric.id]||[];return <td key={metric.id}>{values.length?Number(aggregateMetric(metric,values).toFixed(2)):'—'}</td>})}</tr>)}</tbody></table></div>:<div className="profile-empty"><BarChart3 size={24}/><h3>No players registered</h3><p>Player statistics will appear here after registrations are added.</p></div>}
    </section>;
}

export function ReportsView({ data, onProfile, statistics }: { data: Workspace; onProfile: (id: string) => void; statistics?:{canEdit:boolean;busy:boolean;recorder:{id:string;name:string};onSave:(match:Match)=>Promise<boolean>;onCreateMatch:()=>void} }) {
    const [query,setQuery]=useState(''),[selected,setSelected]=useState('');
    const players=findRegisteredAthletes(data.athletes,query);
    const filtered={...data,athletes:players};
    return <div className="management-stack">
        <section className="portal-panel settings-panel"><h2>Player reports and statistics</h2><label>Search player<input type="search" placeholder="Name, number or player ID" value={query} onChange={e=>setQuery(e.target.value)}/></label>
        <div className="table-scroll"><table className="data-table"><thead><tr><th>Player</th><th>Age group</th><th>Statistics</th></tr></thead><tbody>{players.map(player=><tr key={player.id}><td><button className="text-link" onClick={()=>onProfile(player.id)}>{player.name}</button></td><td>{player.category}</td><td><button className="primary" disabled={statistics?.busy} onClick={()=>setSelected(player.id)}>{statistics?.canEdit?'Add statistics':'View statistics'}</button></td></tr>)}</tbody></table></div>{!players.length&&<p role="status">No matching players.</p>}</section>
        {selected&&<Modal onClose={()=>{if(!statistics?.busy)setSelected('')}}><StatisticsView key={selected} data={data} initialPlayerId={selected} canEdit={statistics?.canEdit??false} busy={statistics?.busy??false} recorder={statistics?.recorder} onSave={statistics?.onSave??(async()=>false)} onCreateMatch={()=>{setSelected('');statistics?.onCreateMatch()}}/></Modal>}
        <PlayerStatisticsDashboard data={filtered} onProfile={onProfile}/>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Progress reports</h2><p>Printable player and development summaries</p></div><button className="secondary" onClick={() => window.print()}><Printer size={15}/>Print report</button></div>
            <div className="table-scroll"><table className="data-table"><thead><tr><th>Player</th><th>Team</th><th>Goals</th><th>Assessments</th><th>Recent attendance</th><th /></tr></thead><tbody>{players.map(athlete => {
                const team = data.teams.find(t => t.members.includes(athlete.id));
                const marks = data.sessions.flatMap(s => s.attendance[athlete.id] ? [s.attendance[athlete.id]] : []);
                const present = marks.filter(m => m === 'Present').length;
                const total = marks.filter(m => m === 'Present' || m === 'Absent').length;
                return <tr key={athlete.id}><td><strong>{athlete.name}</strong></td><td>{team?.name || 'No team'}</td><td>{(athlete.goals || []).length}</td><td>{(athlete.assessments || []).length}</td><td>{total ? Math.round(present/total*100)+'%' : '—'}</td><td><button className="text-link" onClick={() => onProfile(athlete.id)}>Open progress</button></td></tr>;
            })}</tbody></table></div>
        </section>
    </div>;
}

export function MatchesView({ data, canEdit, onCreate, onOpen }: { data: Workspace; canEdit: boolean; onCreate: () => void; onOpen: (id: string) => void }) {
    const matches = [...(data.matches || [])].sort((a,b) => (b.date+b.time).localeCompare(a.date+a.time));
    const today = localDate();
    const wins = matches.filter(m => m.scoreFor !== undefined && m.scoreAgainst !== undefined && m.scoreFor > m.scoreAgainst).length;
    const draws = matches.filter(m => m.scoreFor !== undefined && m.scoreAgainst !== undefined && m.scoreFor === m.scoreAgainst).length;
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><CalendarDays size={17}/></span><div><h2>Upcoming matches</h2><strong>{matches.filter(m => m.date >= today).length}</strong><small>Scheduled</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Award size={17}/></span><div><h2>Wins</h2><strong>{wins}</strong><small>{draws} draws</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Users size={17}/></span><div><h2>Tournament entries</h2><strong>{matches.filter(m => m.registered).length}</strong><small>Registered</small></div></section>
        </div>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Match and competition calendar</h2><p>Fixtures, squads, results and post-match reports</p></div>{canEdit && <button className="primary" onClick={onCreate}>Add match</button>}</div>
            {matches.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Date</th><th>Opponent</th><th>Team</th><th>Competition</th><th>Squad</th><th>Result</th><th>Eligibility</th><th /></tr></thead><tbody>{matches.map(match => {
                const team = data.teams.find(t => t.id === match.team);
                const result = match.scoreFor !== undefined && match.scoreAgainst !== undefined ? `${match.scoreFor} - ${match.scoreAgainst}` : 'Pending';
                return <tr key={match.id}><td>{match.date}<small>{match.time}</small></td><td><strong>{match.opponent}</strong></td><td>{team?.name || 'Unknown team'}</td><td>{match.competition}<small>{match.venue || 'Venue not set'}</small></td><td>{match.squad?.length || 0} selected</td><td><b>{result}</b></td><td><span className={'registration-status '+(match.eligible===false?'inactive':'active')}>{match.eligible===false?'Check':'Eligible'}</span></td><td><button className="text-link" onClick={() => onOpen(match.id)}>Manage</button></td></tr>;
            })}</tbody></table></div> : <div className="profile-empty"><CalendarDays size={24}/><h3>No matches</h3><p>Add fixtures and competition entries.</p></div>}
        </section>
    </div>;
}

export function FeesView({ data, canEdit, onPlan, onInvoice, onPayment }: { data: Workspace; canEdit: boolean; onPlan: () => void; onInvoice: () => void; onPayment: () => void }) {
    const plans = data.feePlans || [];
    const invoices = data.invoices || [];
    const outstanding = invoices.reduce((sum, invoice) => sum + Math.max(0, invoice.amount - (invoice.paid || 0)), 0);
    const overdue = invoices.filter(invoice => invoice.status === 'Overdue' || (invoice.status !== 'Paid' && invoice.status !== 'Refunded' && invoice.dueDate < localDate()));
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><CreditCard size={17}/></span><div><h2>Outstanding</h2><strong>{outstanding.toFixed(2)}</strong><small>{overdue.length} overdue</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Target size={17}/></span><div><h2>Membership plans</h2><strong>{plans.length}</strong><small>Billing options</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><ClipboardCheck size={17}/></span><div><h2>Invoices</h2><strong>{invoices.length}</strong><small>{invoices.filter(i => i.status === 'Paid').length} paid</small></div></section>
        </div>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Membership plans</h2><p>Pricing, billing terms and discounts</p></div>{canEdit && <button className="secondary" onClick={onPlan}>Add plan</button>}</div>
            {plans.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Plan</th><th>Billing</th><th>Price</th><th>Sibling discount</th><th>Waiver</th></tr></thead><tbody>{plans.map(plan => <tr key={plan.id}><td><strong>{plan.name}</strong></td><td>{plan.billing}</td><td>{plan.currency} {plan.amount.toFixed(2)}</td><td>{plan.siblingDiscount ? plan.siblingDiscount+'%' : '—'}</td><td>{plan.waiver ? 'Available' : 'No'}</td></tr>)}</tbody></table></div> : <div className="profile-empty"><CreditCard size={24}/><h3>No membership plans</h3></div>}
        </section>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Invoices and balances</h2><p>Cash, bank transfer and online payment records</p></div>{canEdit && <div><button className="secondary" onClick={onPayment}>Record payment</button><button className="primary" onClick={onInvoice}>Create invoice</button></div>}</div>
            {invoices.length ? <div className="table-scroll"><table className="data-table"><thead><tr><th>Invoice</th><th>Athlete</th><th>Due</th><th>Amount</th><th>Paid</th><th>Balance</th><th>Status</th></tr></thead><tbody>{invoices.slice().sort((a,b) => b.issueDate.localeCompare(a.issueDate)).map(invoice => {
                const athlete = data.athletes.find(a => a.id === invoice.athlete);
                const balance = Math.max(0, invoice.amount-(invoice.paid||0));
                return <tr key={invoice.id}><td><strong>{invoice.number}</strong></td><td>{athlete?.name || 'Unknown athlete'}</td><td>{invoice.dueDate}</td><td>{invoice.currency} {invoice.amount.toFixed(2)}</td><td>{invoice.currency} {(invoice.paid||0).toFixed(2)}</td><td><b>{invoice.currency} {balance.toFixed(2)}</b></td><td><span className={'registration-status '+(balance===0?'active':'inactive')}>{balance===0?'Paid':invoice.status}</span></td></tr>;
            })}</tbody></table></div> : <div className="profile-empty"><ClipboardCheck size={24}/><h3>No invoices</h3></div>}
        </section>
    </div>;
}

export function CommunicationView({ data, canEdit, onCreate }: { data: Workspace; canEdit: boolean; onCreate: () => void }) {
    const messages = [...(data.communications || [])].sort((a,b) => b.createdAt.localeCompare(a.createdAt));
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><MessageCircle size={17}/></span><div><h2>Announcements</h2><strong>{messages.filter(m => m.channel === 'Announcement').length}</strong><small>All audience updates</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><CalendarDays size={17}/></span><div><h2>Scheduled</h2><strong>{messages.filter(m => m.scheduledAt && !m.sent).length}</strong><small>Queued communications</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Target size={17}/></span><div><h2>Payment reminders</h2><strong>{messages.filter(m => m.channel === 'Reminder').length}</strong><small>Sent or scheduled</small></div></section>
        </div>
        <section className="portal-panel">
            <div className="panel-title"><div><h2>Communication hub</h2><p>Announcements, team messages and payment reminders</p></div>{canEdit && <button className="primary" onClick={onCreate}>New message</button>}</div>
            {messages.length ? messages.map(message => <article className="journal-entry" key={message.id}><div><b>{message.subject}</b><span>{message.channel} · {message.scheduledAt || message.createdAt}</span></div><small>Audience: {message.audience} · Channels: {[message.push?'Push':null,message.email?'Email':null,message.sms?'SMS':null].filter(Boolean).join(', ')||'In-app'}{message.readRequired?` · Read: ${(message.readBy||[]).length}`:''}</small>{message.languages?.length&&<small>Translations: {message.languages.join(', ')}</small>}<p>{message.message}</p></article>) : <div className="profile-empty"><MessageCircle size={24}/><h3>No communications</h3></div>}
        </section>
    </div>;
}

export function FacilitiesView({ data, canEdit, onBooking, onEquipment, onLoan, onMaintenance, onKit }: { data: Workspace; canEdit: boolean; onBooking: () => void; onEquipment: () => void; onLoan: () => void; onMaintenance: () => void; onKit: () => void }) {
    const bookings = [...(data.facilityBookings || [])].sort((a,b) => (a.date+a.start).localeCompare(b.date+b.start));
    const inventory = data.equipment || [];
    const loans = data.equipmentLoans || [];
    const maintenance = data.maintenanceRequests || [];
    const kits = data.kitOrders || [];
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><Building2 size={17}/></span><div><h2>Reservations</h2><strong>{bookings.length}</strong><small>{bookings.filter(b => b.date >= localDate()).length} upcoming</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><PackageCheck size={17}/></span><div><h2>Equipment</h2><strong>{inventory.reduce((n,i)=>n+i.quantity,0)}</strong><small>{loans.filter(l=>!l.returned).length} on loan</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Wrench size={17}/></span><div><h2>Maintenance</h2><strong>{maintenance.filter(m=>m.status!=='Completed').length}</strong><small>Open requests</small></div></section>
        </div>
        <section className="portal-panel"><div className="panel-title"><div><h2>Facility reservations</h2><p>Pitch, court, lane and room bookings</p></div>{canEdit&&<button className="primary" onClick={onBooking}>Add reservation</button>}</div>{bookings.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>Facility</th><th>Type</th><th>Date</th><th>Time</th><th>Team</th><th>Notes</th></tr></thead><tbody>{bookings.map(b=><tr key={b.id}><td><strong>{b.name}</strong></td><td><span className="category-label">{b.type}</span></td><td>{b.date}</td><td>{b.start}–{b.end}</td><td>{data.teams.find(t=>t.id===b.team)?.name||'—'}</td><td>{b.notes||'—'}</td></tr>)}</tbody></table></div>:<div className="profile-empty"><Building2 size={24}/><h3>No reservations</h3></div>}</section>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Equipment inventory</h2><p>Quantities and condition</p></div>{canEdit&&<button className="secondary" onClick={onEquipment}>Add equipment</button>}</div>{inventory.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>Item</th><th>Category</th><th>Available</th><th>Condition</th></tr></thead><tbody>{inventory.map(i=><tr key={i.id}><td><strong>{i.name}</strong></td><td>{i.category}</td><td>{i.available}/{i.quantity}</td><td>{i.condition}</td></tr>)}</tbody></table></div>:<div className="profile-empty"><PackageCheck size={24}/><h3>No inventory</h3></div>}<div className="actions"><button className="text-link" onClick={onLoan}>Checkout / return equipment</button></div></section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Maintenance and kit</h2><p>Requests and uniform distribution</p></div>{canEdit&&<div><button className="text-link" onClick={onMaintenance}>Maintenance request</button><button className="secondary" onClick={onKit}>Add kit order</button></div>}</div>{maintenance.length?<div className="assessment-history">{maintenance.map(m=><div className="assessment-entry" key={m.id}><b>{m.item}</b><span>{m.priority}</span><span className="registration-status">{m.status}</span></div>)}</div>:<div className="profile-empty"><Wrench size={24}/><h3>No maintenance requests</h3></div>}<div className="goal-footer"><span>{kits.filter(k=>k.status==='Distributed').length}/{kits.length} kit orders distributed</span></div></section>
        </div>
    </div>;
}

export function TransportView({ data, canEdit, onRoute }: { data: Workspace; canEdit: boolean; onRoute: () => void }) {
    const routes = data.transportRoutes || [];
    const passengerCount = routes.reduce((n,r)=>n+(r.passengers||[]).length,0);
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><Bus size={17}/></span><div><h2>Transport routes</h2><strong>{routes.length}</strong><small>Active routes</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Users size={17}/></span><div><h2>Passenger places</h2><strong>{passengerCount}</strong><small>Across all routes</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Target size={17}/></span><div><h2>Pickup stops</h2><strong>{routes.reduce((n,r)=>n+r.stops.length,0)}</strong><small>Authorized pickup points</small></div></section>
        </div>
        <section className="portal-panel"><div className="panel-title"><div><h2>Routes and passenger lists</h2><p>Pickup points and authorized pickup persons</p></div>{canEdit&&<button className="primary" onClick={onRoute}>Add route</button>}</div>{routes.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>Route</th><th>Vehicle / driver</th><th>Stops</th><th>Passengers</th><th>Authorized pickups</th></tr></thead><tbody>{routes.map(r=><tr key={r.id}><td><strong>{r.name}</strong></td><td>{r.vehicle||'Not set'}<small>{r.driver||'Driver not assigned'}</small></td><td>{r.stops.map(s=><div key={s.name+s.time}>{s.time} · {s.name}</div>)}</td><td>{r.passengers?.length||0} listed</td><td>{r.authorizedPickups?.length||0} people</td></tr>)}</tbody></table></div>:<div className="profile-empty"><Bus size={24}/><h3>No transport routes</h3></div>}</section>
    </div>;
}

export function AdministrationView({ data, audit, canEdit, onSaveFilter, onArchive, onAddBranch, onRestore }: { data: Workspace; audit: Array<{id:string;summary:string;createdAt:string}>; canEdit: boolean; onSaveFilter: (name: string) => void; onArchive: () => void; onAddBranch: () => void; onRestore: (id: string) => void }) {
    const branches = data.branches || [];
    const saved = (data.savedReports || []).filter(report=>!['Revenue','Overdue'].includes(report.type));
    const archived = data.archivedRecords || [];
    const applications = data.athletes.filter(a => a.status === 'Active' || a.status === 'Trial');
    const active = data.athletes.filter(a => a.status === 'Active').length;
    const trial = data.athletes.filter(a => a.status === 'Trial').length;
    return <div className="management-stack">
        <div className="insight-metrics">
            <section className="insight-metric"><span className="metric-icon"><Building2 size={17}/></span><div><h2>Branches</h2><strong>{branches.length||1}</strong><small>{branches.filter(b=>b.active).length||1} active</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><Users size={17}/></span><div><h2>Registration conversion</h2><strong>{applications.length ? Math.round(active/applications.length*100)+'%' : '—'}</strong><small>{trial} trials</small></div></section>
            <section className="insight-metric"><span className="metric-icon"><ClipboardCheck size={17}/></span><div><h2>Active registrations</h2><strong>{active}</strong><small>{trial} trials in progress</small></div></section>
        </div>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Branches</h2><p>Multi-location academy management</p></div>{canEdit&&<button className="secondary" onClick={onAddBranch}>Add branch</button>}</div>{branches.length?<div className="assessment-history">{branches.map(b=><div className="assessment-entry" key={b.id}><b>{b.name}</b><span>{b.code}</span><span className={'registration-status '+(b.active?'active':'inactive')}>{b.active?'Active':'Inactive'}</span></div>)}</div>:<div className="profile-empty"><Building2 size={24}/><h3>Single branch</h3><p>Create a branch location for this academy.</p></div>}</section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Staff activity</h2><p>Change history</p></div></div>{audit.length?<div className="activity-list">{audit.slice(0,8).map(a=><div className="activity-item" key={a.id}><span className="activity-icon"><ClipboardCheck size={13}/></span><div><p>{a.summary}</p><time>{new Date(a.createdAt).toLocaleString()}</time></div></div>)}</div>:<div className="compact-empty"><ClipboardCheck size={20}/><span>No change history.</span></div>}</section>
        </div>
        <div className="dashboard-secondary-grid">
            <section className="portal-panel"><div className="panel-title"><div><h2>Saved report filters</h2><p>Conversion, retention and development</p></div>{canEdit&&<button className="secondary" onClick={()=>onSaveFilter('Saved report')}>Save current report</button>}</div>{saved.length?<div className="assessment-history">{saved.map(r=><div className="assessment-entry" key={r.id}><b>{r.name}</b><span>{r.type}</span><small>{r.createdAt.slice(0,10)}</small></div>)}</div>:<div className="profile-empty"><FileBarChart size={24}/><h3>No saved filters</h3></div>}</section>
            <section className="portal-panel"><div className="panel-title"><div><h2>Archived records</h2><p>Controlled restoration</p></div>{canEdit&&<button className="secondary" onClick={onArchive}>Archive record</button>}</div>{archived.length?<div className="assessment-history">{archived.map(r=><div className="assessment-entry" key={r.id}><b>{r.recordType}</b><span>{r.recordId.slice(0,8)}</span>{canEdit&&!r.restoredAt?<button className="text-link" onClick={()=>onRestore(r.id)}>Restore</button>:<span className={'registration-status '+(r.restoredAt?'active':'inactive')}>{r.restoredAt?'Restored':'Archived'}</span>}</div>)}</div>:<div className="profile-empty"><Wrench size={24}/><h3>No archives</h3></div>}</section>
        </div>
    </div>;
}
