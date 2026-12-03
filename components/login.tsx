'use client';

import { useState, type FormEvent } from 'react';
import {
  Activity,
  CalendarDays,
  Eye,
  EyeOff,
  Layers3,
  LoaderCircle,
  LockKeyhole,
  KeyRound,
  Mail,
  ShieldCheck,
  UserRound,
  Users,
} from 'lucide-react';
import type { AuthState } from '@/lib/auth-types';
import {requestRecovery} from '@/lib/account-access';
import { setupAccount, signIn, createUserAccount } from '@/lib/api';
import TeamLoginCode from './team-login-code';

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <span className={`wordmark ${compact ? 'compact' : ''}`}>
      <span className="wordmark-symbol">
        <Activity size={22} strokeWidth={2.5} />
      </span>
      <span>
        athlevo<span className="wordmark-period">.</span>
      </span>
    </span>
  );
}

export default function Login({
  auth,
  onSignedIn,
  onRetry,
  error: connectionError,
  initialMode='sign-in',
}: {
  auth: AuthState | null;
  onSignedIn: (auth: AuthState) => void;
  onRetry: () => void;
  error?: string;
  initialMode?:'sign-in'|'create-account';
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [visible, setVisible] = useState(false);
  const [legacyLogin,setLegacyLogin]=useState(false);
  const [created,setCreated]=useState<{auth:AuthState;code:string;coachCode?:string}|null>(null);
  const [signupEmail,setSignupEmail]=useState('');
  const [portalType, setPortalType] = useState<'staff' | 'family'>('staff');
  const [recovering,setRecovering]=useState(false),[recoveryNotice,setRecoveryNotice]=useState('');
  const [registering,setRegistering]=useState(initialMode==='create-account'&&auth?.provider==='firebase');
  const setup = auth?.setupRequired;
  const creating=!!setup||registering;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');

    const form = new FormData(event.currentTarget);
    const password = String(form.get('password'));
    if (creating && password !== form.get('confirm')) {
      setError('The passwords do not match.');
      return;
    }

    setBusy(true);
    try {
      const result = registering
        ? await createUserAccount(String(form.get('name')),String(form.get('email')),password,String(form.get('requestedTeam')||''),portalType==='family'?'parent':'coach')
        : setup
          ? await setupAccount(String(form.get('name')), String(form.get('email')), password)
          : await signIn(String(form.get('email')), password,legacyLogin?undefined:String(form.get('loginCode')||''));
      if('createdLoginCode' in result&&typeof result.createdLoginCode==='string'){
        const {createdLoginCode,...state}=result;
        const {createdCoachCode,...cleanState}=state as AuthState&{createdCoachCode?:string};
        setCreated({auth:cleanState,code:createdLoginCode,coachCode:createdCoachCode});return;
      }
      onSignedIn(result);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if(created)return <div className="auth-page"><div className="auth-brand"><Wordmark/><span className="auth-brand-label">Team account</span></div><main className="team-login-created"><TeamLoginCode code={created.code} coachCode={created.coachCode} email={created.auth.user?.email||''} continueLabel="Continue to login" onContinue={()=>{setSignupEmail(created.auth.user?.email||'');setCreated(null);setRegistering(false);setLegacyLogin(false);setError('');setVisible(false)}}/></main></div>;

  return (
    <div className="auth-page">
      <div className="auth-brand">
        <Wordmark />
        <span className="auth-brand-label">Academy portal</span>
      </div>

      <main className="auth-main">
        <section className="auth-form-panel" aria-labelledby="sign-in-title">
          {!setup && (
            <div className="auth-portals" role="tablist" aria-label="Choose portal">
              <button type="button" role="tab" aria-selected={portalType === 'staff'} className={portalType === 'staff' ? 'selected' : ''} onClick={() => setPortalType('staff')}>
                <ShieldCheck size={16}/> Staff portal
              </button>
              <button type="button" role="tab" aria-selected={portalType === 'family'} className={portalType === 'family' ? 'selected' : ''} onClick={() => setPortalType('family')}>
                <Users size={16}/> Parent / player
              </button>
            </div>
          )}
          <h1 id="sign-in-title">{registering ? "Create your team account" : setup ? "Create administrator account" : portalType === 'family' ? "Family and player sign in" : "Team sign in"}</h1>
          {signupEmail&&!registering&&<p className="notice" role="status">Your team account is ready. Sign in with your password and the login code you saved.</p>}
          <p className="auth-intro">
            {registering ? 'Create your account and save the team login code we generate. Share the account email, password and code with your teammates.' : setup
              ? 'Create the first administrator account for this academy.'
              : portalType === 'family'
                ? 'View schedules, development reports, attendance and academy updates.'
                : 'Use your team account email, password and saved team login code.'}
          </p>

          {(error || connectionError) && (
            <div className="form-error" role="alert">{error || connectionError}</div>
          )}

          {!auth ? (
            <button className="primary auth-submit" onClick={onRetry}>Retry connection</button>
          ) : auth.mode === 'hosted' ? (
            <>
              <div className="provider-info">
                <ShieldCheck size={20} />
                <span>Sign in with your approved account.</span>
              </div>
              {auth.denied && (
                <div className="form-error" role="alert">
                  Your account does not have access. Contact the academy administrator.
                </div>
              )}
              <a className="primary auth-submit" href="/signin-with-chatgpt?return_to=%2F" target="_top">
                Continue with ChatGPT
              </a>
              <p className="auth-help">Contact your administrator if you need access.</p>
            </>
          ) : (
            <>{recovering?<form onSubmit={async event=>{event.preventDefault();setBusy(true);setError('');setRecoveryNotice('');try{const form=new FormData(event.currentTarget);setRecoveryNotice((await requestRecovery(String(form.get('email')))).message)}catch(e){setError(e instanceof Error?e.message:'Could not request recovery.')}finally{setBusy(false)}}}><h2>Recover your account</h2><p>{auth.recoveryEmailAvailable?'Enter your sign-in email to request a secure reset link.':'Email recovery is not configured. Ask your administrator for a secure recovery link.'}</p>{auth.provider==='firebase'&&<p className="notice">Resetting your password also resets the team login code. After resetting, choose the no-code sign-in option and create a new code in Settings.</p>}{recoveryNotice&&<p role="status">{recoveryNotice}</p>}<fieldset disabled={busy}><label>Email address<input type="email" name="email" required autoComplete="email"/></label><button className="primary" disabled={busy||!auth.recoveryEmailAvailable}>Request reset link</button><button type="button" onClick={()=>{setRecovering(false);setError('');setRecoveryNotice('')}}>Back to sign in</button></fieldset></form>:<form onSubmit={submit}>
              <fieldset disabled={busy}>
                {creating && (
                  <label className="auth-label">
                    {registering?'Team / academy name':'Full name'}
                    <div className="auth-input">
                      <UserRound size={17} />
                      <input name="name" autoComplete={registering?'organization':'name'} placeholder={registering?'Your team or academy name':'Full name'} required minLength={2} maxLength={100} />
                    </div>
                  </label>
                )}
                <label className="auth-label">
                  Email address
                  <div className="auth-input">
                    <Mail size={17} />
                    <input name="email" type="email" autoComplete="username" placeholder="you@academy.com" defaultValue={signupEmail} required />
                  </div>
                </label>
                <label className="auth-label">
                  Password
                  <div className="auth-input">
                    <LockKeyhole size={17} />
                    <input
                      name="password"
                      type={visible ? 'text' : 'password'}
                      autoComplete={creating ? 'new-password' : 'current-password'}
                      placeholder={creating ? 'At least 12 characters' : 'Enter your password'}
                      required
                      minLength={creating?12:auth.provider==='firebase'?6:12}
                      maxLength={200}
                    />
                    <button
                      type="button"
                      className="password-toggle"
                      aria-label={visible ? 'Hide password' : 'Show password'}
                      onClick={() => setVisible(!visible)}
                    >
                      {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </label>
                {auth.provider==='firebase'&&!creating&&<><label className="check team-login-legacy"><input type="checkbox" checked={legacyLogin} onChange={event=>setLegacyLogin(event.target.checked)}/>My account does not have a login code yet</label>{!legacyLogin&&<label className="auth-label">Team login code<div className="auth-input"><KeyRound size={17}/><input name="loginCode" required autoComplete="off" autoCapitalize="none" spellCheck={false} placeholder="Enter your saved team login code"/></div><small>Keep this code safe. You need it with your password every time you sign in.</small></label>}</>}
                {creating && (
                  <label className="auth-label">
                    Confirm password
                    <div className="auth-input">
                      <LockKeyhole size={17} />
                      <input
                        name="confirm"
                        type="password"
                        autoComplete="new-password"
                        placeholder="Confirm password"
                        required
                        minLength={12}
                        maxLength={200}
                      />
                    </div>
                  </label>
                )}
                {registering&&<p className="notice">Your login code will appear after account creation. Everyone sharing this login uses the same account access.</p>}
                <div className="auth-session-note">
                  <ShieldCheck size={14} />
                  <span>{auth.provider==='firebase'?'Your team login is protected.':'Sessions expire after 8 hours.'}</span>
                </div>
                <button className="primary auth-submit" disabled={busy}>
                  {busy && <LoaderCircle size={18} className="spin" />}
                  {busy ? (creating ? 'Creating account…' : 'Signing in…') : creating ? 'Create account' : 'Sign in'}
                </button>
              </fieldset>
            </form>}{!creating&&!recovering&&<button type="button" className="text-link" onClick={()=>{setRecovering(true);setError('')}}>Forgot password?</button>}</>
          )}

          {auth?.provider==='firebase'&&!recovering&&<p><button type="button" className="secondary" disabled={busy} onClick={()=>{setRegistering(value=>!value);setError('');setRecoveryNotice('')}}>{registering?'Already have an account? Sign in':'New user? Create account'}</button></p>}
          <p><a className="secondary" href="/demo/">Explore the demo academy</a></p><div className="auth-contact"><p>{portalType === 'family' && <a href="/register/">Apply for registration</a>}</p>
            {setup
              ? 'Already have an account? Refresh to sign in.'
              : 'Contact your administrator for sign-in help.'}
          </div>
        </section>

        <aside className="auth-context" aria-label="About the portal">
          <h2>Academy portal</h2>
          <p>Manage registrations, teams and training.</p>
          <div className="academy-court" aria-hidden="true"><div className="court-half"/><div className="court-circle"/><div className="court-box left"/><div className="court-box right"/><span className="court-player p1"/><span className="court-player p2"/><span className="court-player p3"/><span className="court-player p4"/><span className="court-player p5"/></div>
          <div className="context-lines"><div><span><Users size={20}/></span><b>Registrations</b><small>Profiles, contact details and rosters.</small></div><div><span><CalendarDays size={20}/></span><b>Training</b><small>Session plans and attendance.</small></div></div>
        </aside>
      </main>

      <footer className="auth-footer">
        <span>Athlevo</span>
        <span>Staff and families</span>
      </footer>
    </div>
  );
}
