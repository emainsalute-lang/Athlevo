'use client';

import type { Athlete, CustomMatchStatistic, FeePlan, Invoice, Match, MatchPlayerStatistics, MatchSystem, Communication, Team } from '@/lib/domain';
import { uid, localDate } from '@/lib/domain';
import { LoaderCircle, Plus } from 'lucide-react';
import { useState } from 'react';
import { BasketballTacticsBoard } from './basketball-tactics-board';
import {sportTactics} from '@/lib/sport-tactics';
import { sportStatistics } from '@/lib/sport-statistics';

function Submit({busy,label}:{busy:boolean;label:string}) { return <div className="actions"><button className="primary" disabled={busy}>{busy && <LoaderCircle size={15} className="spin"/>}{busy?'Saving…':label}</button></div>; }

export function MatchForm({match,teams,athletes,busy,canEditStatistics,onSave}:{match?:Match;teams:Team[];athletes:Athlete[];busy:boolean;canEditStatistics:boolean;onSave:(m:Match)=>Promise<boolean>}) {
    const [teamId,setTeamId]=useState(match?.team || teams[0]?.id || '');
    const [systems,setSystems]=useState<MatchSystem[]>(match?.systems||[]);
    const [expandedSystem,setExpandedSystem]=useState(match?.systems?.[0]?.id||'');
    const initialSquad=match?.squad?.length?match.squad:match?.playerStats?.map(row=>row.athleteId)||[];
    const [squad,setSquad]=useState<string[]>(initialSquad);
    const [playerStats,setPlayerStats]=useState<MatchPlayerStatistics[]>(()=>initialSquad.map(athleteId=>match?.playerStats?.find(row=>row.athleteId===athleteId)||{athleteId,played:true,stats:{}}));
    const [customStatistics,setCustomStatistics]=useState<CustomMatchStatistic[]>(match?.customStatistics||[]);
    const [newStatisticName,setNewStatisticName]=useState('');
    const team=teams.find(t=>t.id===teamId);
    const tactics=sportTactics(team?.sport||'');
    const starting=match?.starting || [];
    const teamRoster=(team?.members||[]).map(id=>athletes.find(a=>a.id===id)).filter((a):a is Athlete=>!!a);
    const selectedAthletes=teamRoster.filter(athlete=>squad.includes(athlete.id));
    const statisticFields=sportStatistics(team?.sport||'');
    function selectSquad(ids:string[]){
        setSquad(ids);
        setPlayerStats(current=>{
            const rows=[...current];
            for(const athleteId of ids)if(!rows.some(row=>row.athleteId===athleteId))rows.push({athleteId,played:true,stats:{}});
            return rows;
        });
    }
    function updatePlayerStatistic(athleteId:string,statisticId:string,value:string){
        setPlayerStats(current=>current.map(row=>{
            if(row.athleteId!==athleteId)return row;
            const stats={...row.stats};
            if(value==='')delete stats[statisticId];else stats[statisticId]=Number(value);
            return {...row,stats};
        }));
    }
    function addCustomStatistic(){
        const name=newStatisticName.trim();
        if(!name||customStatistics.length>=20)return;
        setCustomStatistics(current=>[...current,{id:'custom-'+uid(),name}]);
        setNewStatisticName('');
    }
    function removeCustomStatistic(id:string){
        setCustomStatistics(current=>current.filter(metric=>metric.id!==id));
        setPlayerStats(current=>current.map(row=>{const stats={...row.stats};delete stats[id];return {...row,stats}}));
    }
    function addSystem(){
        if(!tactics)return;
        const positions=Object.values(tactics.formations)[0];
        const id=uid();
        const players=teamRoster.slice(0,positions.length).map((athlete,index)=>({id:athlete.id,name:athlete.name,number:athlete.number||String(index+1),...positions[index]}));
        if(!players.length)players.push(...positions.map((position,index)=>({id:uid(),name:`Player ${index+1}`,number:String(index+1),...position})));
        setExpandedSystem(id);
        setSystems(current=>[...current,{id,name:`System ${current.length+1}`,notes:'',published:false,players,arrows:[]}]);
    }
    function updateSystem(id:string,value:MatchSystem){setSystems(current=>current.map(system=>system.id===id?value:system))}
    return <><p className="eyebrow">Matches and competitions</p><h2>{match?'Manage match':'Add match'}</h2>{!teams.length?<p>Create a team before adding a match.</p>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const startingSelected=(f.getAll('starting') as string[]).filter(Boolean);void onSave({id:match?.id||uid(),team:teamId,sport:team?.sport||'',date:String(f.get('date')),time:String(f.get('time')),opponent:String(f.get('opponent')).trim(),competition:String(f.get('competition')).trim(),venue:String(f.get('venue')).trim(),tournament:String(f.get('tournament')).trim(),registered:f.get('registered')==='on',eligible:f.get('eligible')==='on',squad,starting:startingSelected,scoreFor:f.get('scoreFor')!==''&&f.get('scoreFor')!==null?Number(f.get('scoreFor')):undefined,scoreAgainst:f.get('scoreAgainst')!==''&&f.get('scoreAgainst')!==null?Number(f.get('scoreAgainst')):undefined,report:String(f.get('report')),systems:tactics?systems:undefined,playerStats:squad.map(athleteId=>playerStats.find(row=>row.athleteId===athleteId)||{athleteId,played:true,stats:{}}),customStatistics})}}><fieldset disabled={busy}><div className="formgrid">
        <label>Team *<select value={teamId} onChange={e=>{const nextTeam=teams.find(item=>item.id===e.target.value);setTeamId(e.target.value);setSystems([]);setExpandedSystem('');selectSquad(squad.filter(id=>nextTeam?.members.includes(id)));}}>{teams.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
        <label>Opponent *<input name="opponent" required maxLength={150} defaultValue={match?.opponent}/></label>
        <label>Competition *<input name="competition" required maxLength={150} defaultValue={match?.competition}/></label>
        <label>Match date *<input name="date" type="date" required defaultValue={match?.date||localDate()}/></label>
        <label>Kick-off / start time *<input name="time" type="time" required defaultValue={match?.time||'18:00'}/></label>
        <label>Venue<input name="venue" maxLength={300} defaultValue={match?.venue}/></label>
        <label>Tournament<input name="tournament" maxLength={150} defaultValue={match?.tournament}/></label>
        <label className="check"><input name="registered" type="checkbox" defaultChecked={match?.registered}/>Tournament registered</label>
        <label className="check"><input name="eligible" type="checkbox" defaultChecked={match?.eligible!==false}/>Competition eligible</label>
        <label>Score — team<input name="scoreFor" type="number" min={0} defaultValue={match?.scoreFor}/></label>
        <label>Score — opponent<input name="scoreAgainst" type="number" min={0} defaultValue={match?.scoreAgainst}/></label>
        <div className="match-squad-picker wide"><strong>Match squad</strong><div>{teamRoster.map(athlete=><label className="check" key={athlete.id}><input type="checkbox" disabled={!canEditStatistics} checked={squad.includes(athlete.id)} onChange={event=>selectSquad(event.target.checked?[...squad,athlete.id]:squad.filter(id=>id!==athlete.id))}/>{athlete.name}</label>)}</div></div>
        <label className="wide">Starting lineup<select name="starting" multiple defaultValue={starting}>{team?.members.map(id=>athletes.find(a=>a.id===id)).filter((a):a is Athlete=>!!a).map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
        {team&&<section className="match-statistics-editor wide">
            <div><h3>Player game statistics</h3><p>Record played status, court time, and {team.sport}-specific performance for each selected player.</p></div>
            {selectedAthletes.length?<>
                <div className="match-statistics-table"><table className="data-table"><thead><tr><th>Player</th>{canEditStatistics&&<th>Short address</th>}<th>Played</th>{statisticFields.map(metric=><th key={metric.id}>{metric.label}{metric.unit&&<small>{metric.unit}</small>}</th>)}{customStatistics.map(metric=><th key={metric.id}>{metric.name}{canEditStatistics&&<button type="button" className="icon-button remove-statistic" aria-label={'Remove '+metric.name} onClick={()=>removeCustomStatistic(metric.id)}>×</button>}</th>)}</tr></thead><tbody>{selectedAthletes.map(athlete=>{const playerRow=playerStats.find(row=>row.athleteId===athlete.id),values=playerRow?.stats||{},address=[athlete.homeAddress,athlete.city].filter(Boolean).join(', '),shortAddress=address.length>48?address.slice(0,45)+'…':address;return <tr key={athlete.id}><th scope="row">{athlete.name}</th>{canEditStatistics&&<td><span className="short-player-address" aria-label={'Short address for '+athlete.name}>{shortAddress||'—'}</span></td>}<td>{canEditStatistics?<input aria-label={athlete.name+' played in match'} type="checkbox" checked={playerRow?.played??true} onChange={event=>setPlayerStats(current=>current.map(row=>row.athleteId===athlete.id?{...row,played:event.target.checked}:row))}/>:playerRow?.played?'Yes':'No'}</td>{statisticFields.map(metric=><td key={metric.id}>{canEditStatistics?<input aria-label={athlete.name+' '+metric.label} type="number" min={0} step="0.1" value={values[metric.id]??''} onChange={event=>updatePlayerStatistic(athlete.id,metric.id,event.target.value)}/>:values[metric.id]??'—'}</td>)}{customStatistics.map(metric=><td key={metric.id}>{canEditStatistics?<input aria-label={athlete.name+' '+metric.name} type="number" min={0} step="0.1" value={values[metric.id]??''} onChange={event=>updatePlayerStatistic(athlete.id,metric.id,event.target.value)}/>:values[metric.id]??'—'}</td>)}</tr>})}</tbody></table></div>
                {canEditStatistics&&<div className="custom-statistic-add"><label htmlFor="custom-statistic-name">Add a custom statistic</label><input id="custom-statistic-name" maxLength={80} value={newStatisticName} placeholder="e.g. successful crosses" onChange={event=>setNewStatisticName(event.target.value)}/><button type="button" className="secondary" disabled={!newStatisticName.trim()||customStatistics.length>=20} onClick={addCustomStatistic}><Plus size={15}/>Add metric</button></div>}
            </>:<p className="muted">{canEditStatistics?'Select match squad players above to enter their statistics.':'No players are selected for this match.'}</p>}
        </section>}
        {tactics&&<section className="match-systems-editor wide"><div className="panel-title"><div><h3>{tactics.name} systems</h3><p>Draw match plans, add coaching notes, and share selected systems with players.</p></div><button type="button" className="secondary" disabled={systems.length>=20} onClick={addSystem}><Plus size={16}/>Add system</button></div>{systems.length?systems.map((system,index)=><details className="match-system-editor" key={system.id} open={expandedSystem===system.id} onToggle={event=>setExpandedSystem(event.currentTarget.open?system.id:current=>current===system.id?'':current)}><summary>{system.name||`System ${index+1}`} {system.published&&<span className="registration-status active">Shared with players</span>}</summary><div className="match-system-fields"><label>System name<input maxLength={100} value={system.name} onChange={event=>updateSystem(system.id,{...system,name:event.target.value})}/></label><label className="check"><input type="checkbox" checked={system.published} onChange={event=>updateSystem(system.id,{...system,published:event.target.checked})}/>Share with players</label><label className="wide">Coaching notes<textarea rows={3} maxLength={3000} placeholder="Explain the goal, timing, player roles, and what to do if the defense reacts." value={system.notes} onChange={event=>updateSystem(system.id,{...system,notes:event.target.value})}/></label></div><BasketballTacticsBoard sportId={team?.sport} system={system} onChange={value=>updateSystem(system.id,value)} roster={teamRoster}/><button type="button" className="text-link remove-match-system" onClick={()=>setSystems(current=>current.filter(item=>item.id!==system.id))}>Remove this system</button></details>):<p className="muted">No systems yet. Add a system to draw player positions and movement.</p>}</section>}
        <label className="wide">Post-match coach report<textarea name="report" rows={5} maxLength={10000} defaultValue={match?.report}/></label>
    </div><Submit busy={busy} label={match?'Save match':'Add match'}/></fieldset></form>}</>;
}

export function FeePlanForm({busy,onSave}:{busy:boolean;onSave:(p:FeePlan)=>Promise<boolean>}) {
    return <><p className="eyebrow">Fees and payments</p><h2>Add membership plan</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void onSave({id:uid(),name:String(f.get('name')).trim(),billing:String(f.get('billing')) as FeePlan['billing'],amount:Number(f.get('amount')),currency:String(f.get('currency')).trim().toUpperCase(),siblingDiscount:Number(f.get('discount'))||undefined,waiver:f.get('waiver')==='on'})}}><fieldset disabled={busy}><div className="formgrid">
        <label className="wide">Plan name *<input name="name" required maxLength={150}/></label>
        <label>Billing period<select name="billing"><option>Monthly</option><option>Term</option><option>Annual</option><option>One-time</option></select></label>
        <label>Currency<input name="currency" required maxLength={10} defaultValue="EUR"/></label>
        <label>Price *<input name="amount" type="number" min={0} step="0.01" required/></label>
        <label>Sibling discount (%)<input name="discount" type="number" min={0} max={100}/></label>
        <label className="check"><input name="waiver" type="checkbox"/>Scholarship or waiver available</label>
    </div><Submit busy={busy} label="Save plan"/></fieldset></form></>;
}

export function InvoiceForm({athletes,plans,busy,onSave}:{athletes:Athlete[];plans:FeePlan[];busy:boolean;onSave:(i:Invoice)=>Promise<boolean>}) {
    return <><p className="eyebrow">Fees and payments</p><h2>Create invoice</h2>{!athletes.length?<p>Add a player or athlete before creating an invoice.</p>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const plan=plans.find(p=>p.id===String(f.get('plan')));void onSave({id:uid(),athlete:String(f.get('athlete')),plan:String(f.get('plan')),number:String(f.get('number')).trim(),issueDate:String(f.get('issueDate')),dueDate:String(f.get('dueDate')),amount:Number(f.get('amount')),currency:plan?.currency||String(f.get('currency')).toUpperCase(),status:String(f.get('status')) as Invoice['status'],paid:0,note:String(f.get('note'))})}}><fieldset disabled={busy}><div className="formgrid">
        <label>Athlete *<select name="athlete" required>{athletes.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
        <label>Membership plan<select name="plan"><option value="">Custom invoice</option>{plans.map(p=><option value={p.id} key={p.id}>{p.name}</option>)}</select></label>
        <label>Invoice number *<input name="number" required maxLength={100} defaultValue={`INV-${Date.now().toString().slice(-6)}`}/></label>
        <label>Issue date *<input name="issueDate" type="date" required defaultValue={localDate()}/></label>
        <label>Due date *<input name="dueDate" type="date" required defaultValue={localDate()}/></label>
        <label>Amount *<input name="amount" type="number" min={0} step="0.01" required/></label>
        <label>Currency<input name="currency" maxLength={10} defaultValue="EUR"/></label>
        <label>Status<select name="status"><option>Draft</option><option>Sent</option><option>Overdue</option></select></label>
        <label className="wide">Note<textarea name="note" rows={3} maxLength={5000}/></label>
    </div><Submit busy={busy} label="Generate invoice"/></fieldset></form>}</>;
}

export function PaymentForm({invoices,athletes,busy,onSave}:{invoices:Invoice[];athletes:Athlete[];busy:boolean;onSave:(i:Invoice)=>Promise<boolean>}) {
    return <><p className="eyebrow">Fees and payments</p><h2>Record payment</h2>{!invoices.length?<p>Create an invoice before recording a payment.</p>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const id=String(f.get('invoice'));const invoice=invoices.find(i=>i.id===id)!;const payment=Number(f.get('amount'));void onSave({...invoice,paid:Math.min(invoice.amount,(invoice.paid||0)+payment),status:(invoice.paid||0)+payment>=invoice.amount?'Paid':'Part-paid',method:String(f.get('method')) as Invoice['method'],note:[invoice.note,String(f.get('note')).trim()].filter(Boolean).join('\n')})}}><fieldset disabled={busy}><div className="formgrid">
        <label className="wide">Invoice *<select name="invoice">{invoices.filter(i=>i.status!=='Paid'&&i.status!=='Refunded').map(i=>{const a=athletes.find(a=>a.id===i.athlete);return <option value={i.id} key={i.id}>{i.number} — {a?.name||'Unknown'} — {i.currency} {Math.max(0,i.amount-(i.paid||0)).toFixed(2)} balance</option>})}</select></label>
        <label>Payment amount *<input name="amount" type="number" min={0.01} step="0.01" required/></label>
        <label>Payment method<select name="method"><option>Online</option><option>Cash</option><option>Bank transfer</option><option>Credit</option><option>Waiver</option></select></label>
        <label className="wide">Reference or note<textarea name="note" rows={3} maxLength={5000}/></label>
    </div><Submit busy={busy} label="Record payment"/></fieldset></form>}</>;
}

export function CommunicationForm({busy,onSave}:{busy:boolean;onSave:(m:Communication)=>Promise<boolean>}) {
    return <><p className="eyebrow">Communication</p><h2>New message</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const languages=String(f.get('languages')).split(',').map(v=>v.trim()).filter(Boolean);void onSave({id:uid(),channel:String(f.get('channel')) as Communication['channel'],audience:String(f.get('audience')).trim(),subject:String(f.get('subject')).trim(),message:String(f.get('message')).trim(),createdAt:new Date().toISOString(),scheduledAt:String(f.get('scheduledAt'))||undefined,sent:f.get('sent')==='on',push:f.get('push')==='on',email:f.get('email')==='on',sms:f.get('sms')==='on',template:String(f.get('template')).trim()||undefined,languages,readRequired:f.get('readRequired')==='on',readBy:[]})}}><fieldset disabled={busy}><div className="formgrid">
        <label>Channel<select name="channel"><option>Announcement</option><option>Team</option><option>Direct</option><option>Reminder</option></select></label>
        <label>Audience<input name="audience" required maxLength={200} defaultValue="All families"/></label>
        <label className="wide">Subject *<input name="subject" required maxLength={200}/></label>
        <label className="wide">Message *<textarea name="message" required rows={5} maxLength={10000}/></label>
        <label>Schedule date/time<input name="scheduledAt" type="datetime-local"/></label>
        <label>Reusable template name<input name="template" maxLength={150} placeholder="Optional template"/></label>
        <label>Translations (comma separated)<input name="languages" maxLength={300} placeholder="English, French, Arabic"/></label>
        <label className="check"><input name="push" type="checkbox"/>Push notification</label>
        <label className="check"><input name="email" type="checkbox"/>Email notification</label>
        <label className="check"><input name="sms" type="checkbox"/>SMS reminder</label>
        <label className="check"><input name="readRequired" type="checkbox"/>Require read receipt</label>
        <label className="check"><input name="sent" type="checkbox"/>Mark as sent</label>
    </div><Submit busy={busy} label="Save communication"/></fieldset></form></>;
}
