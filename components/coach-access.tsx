'use client';
import {useEffect,useState} from 'react';
import {LockKeyhole,UnlockKeyhole} from 'lucide-react';
import {request} from '@/lib/api';
import type {PortalUser} from '@/lib/auth-types';

export default function CoachAccess({user,onChanged}:{user:PortalUser;onChanged:()=>void}){
 const [configured,setConfigured]=useState<boolean|null>(null),[open,setOpen]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[created,setCreated]=useState('');
 useEffect(()=>{void request<{configured:boolean}>('/auth/coach').then(result=>setConfigured(result.configured)).catch(()=>setError('Could not load coach access. Please refresh.'))},[user.id]);
 const coach=user.role==='admin';
 async function run(input:unknown){setBusy(true);setError('');try{const result=await request<{createdCoachCode?:string}>('/auth/coach',{method:'POST',body:JSON.stringify(input)});if(result.createdCoachCode){setCreated(result.createdCoachCode);setConfigured(true)}else{setOpen(false);onChanged()}}catch(e){setError(e instanceof Error?e.message:'Could not unlock coach access.')}finally{setBusy(false)}}
 return <section className="coach-access-bar"><div><strong>{coach?<><UnlockKeyhole size={17}/>Coach editing enabled</>:<><LockKeyhole size={17}/>Teammate view</>}</strong><p>{coach?'You can add and edit academy records. Lock editing before leaving this device.':'You can view records, post comments and ask questions. Only the coach can make changes.'}</p></div>{coach?<button type="button" className="secondary" disabled={busy} onClick={async()=>{setBusy(true);try{await request('/auth/coach',{method:'DELETE'});onChanged()}catch{setError('Could not lock editing. Please refresh.')}finally{setBusy(false)}}}>Lock editing</button>:configured===false?<button className="secondary" disabled={busy} onClick={()=>void run({setup:true})}>Set up private coach code</button>:<button className="secondary" disabled={configured===null} onClick={()=>setOpen(value=>!value)}>Coach unlock</button>}
 {created&&<div className="coach-access-form"><h3>Save your private coach code</h3><p>Only the coach should know this code. Do not share it with teammates. You need it to unlock editing after signing in.</p><input aria-label="Private coach code" readOnly value={created} onFocus={event=>event.target.select()}/><p>This code is shown once. Save it before continuing.</p><button className="primary" onClick={()=>{setCreated('');setOpen(true)}}>I saved my private coach code</button></div>}
 {open&&!coach&&!created&&<form className="coach-access-form" onSubmit={event=>{event.preventDefault();void run({code:String(new FormData(event.currentTarget).get('code'))})}}><label>Private coach code<input name="code" required autoComplete="off" spellCheck={false} placeholder="Enter the code kept by the coach"/></label><button className="primary" disabled={busy}>{busy?'Checking…':'Unlock editing'}</button></form>}{error&&<p className="form-error" role="alert">{error}</p>}</section>;
}
