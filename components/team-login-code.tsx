'use client';
import {useState} from 'react';
import {Check,Copy,KeyRound} from 'lucide-react';

export default function TeamLoginCode({code,email,onContinue}:{code:string;email:string;onContinue:()=>void}){
 const [saved,setSaved]=useState(false),[message,setMessage]=useState('');
 return <section className="team-login-code" aria-labelledby="team-code-title"><div className="team-login-icon"><KeyRound size={24}/></div><h2 id="team-code-title">Save your team login code</h2><p>Your team account: <strong>{email}</strong></p><p>Teammates sign in using this account’s email, password and the code below.</p><label>Team login code<input readOnly value={code} onFocus={event=>event.target.select()} autoComplete="off" spellCheck={false}/></label><button type="button" className="secondary" onClick={async()=>{try{await navigator.clipboard.writeText(code);setMessage('Code copied. Save it somewhere safe.')}catch{setMessage('Select and copy the code from the field above.')}}}><Copy size={15}/>Copy code</button><p className="team-login-reminder"><strong>Keep this code safe.</strong> You’ll need it with your password every time you sign in. This code is shown once. Share it only with teammates who should use this account.</p>{message&&<p role="status">{message}</p>}<label className="check"><input type="checkbox" checked={saved} onChange={event=>setSaved(event.target.checked)}/>I have saved my team login code.</label><button type="button" className="primary auth-submit" disabled={!saved} onClick={onContinue}><Check size={16}/>Continue to team account</button></section>;
}
