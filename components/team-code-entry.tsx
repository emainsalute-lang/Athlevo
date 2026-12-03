'use client';
import {useState} from 'react';
import {ArrowRight,LoaderCircle} from 'lucide-react';
import {joinTeamWithCode} from '@/lib/api';

export default function TeamCodeEntry({onJoined}:{onJoined:()=>void}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 return <form className="team-code-entry" onSubmit={async event=>{event.preventDefault();const code=String(new FormData(event.currentTarget).get('code')||'');setBusy(true);setError('');try{await joinTeamWithCode(code);onJoined()}catch(e){setError(e instanceof Error?e.message:'Could not join this team.');setBusy(false)}}}><fieldset disabled={busy}><label>Academy invite code<input name="code" required minLength={32} maxLength={32} autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Paste the code shared by your academy"/></label><button className="primary" disabled={busy}>{busy?<LoaderCircle size={16} className="spin"/>:<ArrowRight size={16}/>} {busy?'Joining your team…':'Join team now'}</button></fieldset>{error&&<p className="form-error" role="alert">{error}</p>}</form>;
}
