'use client';
import {useState} from 'react';
import {request} from '@/lib/api';
import TeamLoginCode from './team-login-code';

export default function TeamLoginSetup({email}:{email:string}){
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[code,setCode]=useState(''),[error,setError]=useState('');
 if(code)return <TeamLoginCode code={code} email={email} onContinue={()=>{setCode('');setOpen(false)}}/>;
 return <section className="team-login-settings"><h3>Shared team login</h3><p>Use this account’s email and password with one team login code. Teammates can view and comment. Keep your private coach code separate to unlock editing.</p>{!open?<button type="button" className="secondary" onClick={()=>setOpen(true)}>Create or replace team login code</button>:<form onSubmit={async event=>{event.preventDefault();const form=new FormData(event.currentTarget);setBusy(true);setError('');try{const result=await request<{createdLoginCode:string}>('/auth/team-code',{method:'POST',body:JSON.stringify({current:String(form.get('current')),loginCode:String(form.get('loginCode')||'')})});setCode(result.createdLoginCode)}catch(e){setError(e instanceof Error?e.message:'Could not create team code.')}finally{setBusy(false)}}}><fieldset disabled={busy}><label>Current password<input name="current" type="password" required autoComplete="current-password"/></label><label>Current team login code, if you have one<input name="loginCode" autoComplete="off" placeholder="Leave blank for an older account"/></label><p>A new code replaces the old code for future sign-ins. Your password stays the same.</p><div className="actions"><button type="button" onClick={()=>setOpen(false)}>Cancel</button><button className="primary" disabled={busy}>{busy?'Creating code…':'Generate my login code'}</button></div></fieldset></form>}{error&&<p className="form-error" role="alert">{error}</p>}</section>;
}
