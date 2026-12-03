'use client';

import {useState} from 'react';
import {ArrowLeft, ArrowRight, Building2, Check, Copy, ExternalLink, LoaderCircle, Users} from 'lucide-react';
import type {PortalUser} from '@/lib/auth-types';
import {firebaseConfig} from '@/lib/firebase';
import {Wordmark} from './login';
import TeamCodeEntry from './team-code-entry';

export default function AccessSetup({user,busy,error,onRefresh,onLogout}:{user:PortalUser;busy:boolean;error?:string;onRefresh:()=>void;onLogout:()=>void}) {
  const [path,setPath]=useState<'owner'|'staff'|null>(null);
  const [copied,setCopied]=useState(''),[copyError,setCopyError]=useState('');
  const consoleUrl=`https://console.firebase.google.com/project/${encodeURIComponent(firebaseConfig.projectId!)}/firestore/databases/-default-/data/~2Faccounts~2F${encodeURIComponent(user.id)}`;
  async function copy(value:string,label:string){try{await navigator.clipboard.writeText(value);setCopied(label);setCopyError('')}catch{setCopyError('Copy is unavailable in this browser. Select and copy the text below.')}}
  return <div className="access-setup-page"><header className="access-setup-header"><Wordmark/><button className="secondary" onClick={onLogout}>Sign out</button></header>
    <main className="access-setup-main">
      <div className="access-account"><span className="access-account-dot"/>Signed in as {user.email}</div>
      <p className="eyebrow">LET’S GET YOU STARTED</p><h1>{path==='owner'?'Connect your owner account':path==='staff'?'Join your academy team':'How will you use Athlevo?'}</h1>
      <p className="access-intro">{path==='owner'?'Your login is ready. Complete this one-time setup to manage your academy.':path==='staff'?'Enter your academy invite code to join your team immediately.':'Choose your next step to open the right workspace.'}</p>
      {path&&<button className="text-link access-back" onClick={()=>setPath(null)}><ArrowLeft size={15}/>Choose a different option</button>}
      {!path?<div className="access-options"><button className="access-option" onClick={()=>setPath('owner')}><span className="access-option-icon"><Building2 size={25}/></span><strong>I own or manage this academy</strong><span>Activate administrator access and start setting up your academy.</span><b>Set up owner access <ArrowRight size={16}/></b></button><button className="access-option" onClick={()=>setPath('staff')}><span className="access-option-icon"><Users size={25}/></span><strong>I’m joining an existing team</strong><span>Use your academy invite code. Your team and access level are set automatically.</span><b>Connect to my team <ArrowRight size={16}/></b></button></div>:path==='owner'?<section className="access-guide" aria-label="Owner activation">
        <ol><li><h2>Open your account in Firebase</h2><p>Use the Google account that owns the Firebase project. Open the accounts collection and select the document with your account ID. Create it with this ID if it does not exist.</p><div className="access-copy-row"><code>{user.id}</code><button className="secondary" onClick={()=>void copy(user.id,'Account ID')}><Copy size={14}/>Copy ID</button></div><a className="primary access-console" href={consoleUrl} target="_blank" rel="noreferrer">Open Firebase account <ExternalLink size={15}/></a></li>
        <li><h2>Set your administrator role</h2><p>In that document, set these fields. Keep any existing team and player assignments.</p><div className="table-scroll"><table className="access-fields"><thead><tr><th>Field</th><th>Type</th><th>Value</th></tr></thead><tbody><tr><td>role</td><td>string</td><td><code>admin</code></td></tr><tr><td>name</td><td>string</td><td>{user.name}</td></tr><tr><td>email</td><td>string</td><td>{user.email}</td></tr><tr><td>teamIds</td><td>array</td><td>Empty, if creating a document</td></tr><tr><td>athleteIds</td><td>array</td><td>Empty, if creating a document</td></tr></tbody></table></div><p>Save the document in Firebase, then return here.</p></li>
        <li><h2>Open your academy</h2><p>We’ll check the saved role and load your academy workspace.</p><button className="primary" disabled={busy} onClick={onRefresh}>{busy?<LoaderCircle size={16} className="spin"/>:<ArrowRight size={16}/>} {busy?'Checking access…':'Check access and continue'}</button></li></ol>
      </section>:<section className="access-guide"><h2>Enter your team’s invite code</h2><p>Your academy shares a code for your team and role. Enter it below to open the team workspace immediately.</p><TeamCodeEntry onJoined={onRefresh}/><div className="access-guide-footer"><p>No code yet? Ask your academy for a team invite code. You won’t need individual approval.</p><p>If your access was already configured, check it here.</p><button className="secondary" disabled={busy} onClick={onRefresh}>{busy?'Checking access…':'Check my access'}</button></div></section>}
      {copied&&<p className="access-feedback" role="status"><Check size={15}/>{copied} copied.</p>}{(error||copyError)&&<p className="form-error" role="alert">{error||copyError}</p>}
      <p className="access-demo">Want to look around first? <a href="/demo/">Explore the demo academy <ArrowRight size={13}/></a></p>
    </main></div>;
}
