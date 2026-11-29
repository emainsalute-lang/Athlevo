'use client';
import {useEffect,useState} from 'react';
import type {Athlete} from '@/lib/domain';
import type {PortalUser} from '@/lib/auth-types';
import type {SessionComment} from '@/lib/session-feedback';
import type {FamilyMember} from '@/lib/enrollment';
import {loadSessionComments,enrollmentAction} from '@/lib/enrollment-api';
import {sportTerms} from '@/lib/sport-workspace';

function CommentEntries({comments,athletes}:{comments:SessionComment[];athletes:Pick<Athlete,'id'|'name'>[]}) {
  return <div className="session-comment-list">{comments.map(comment=><article className="session-comment" key={comment.id}>
    <strong>{athletes.find(a=>a.id===comment.athleteId)?.name||'Former registration'}</strong>
    <p className="prewrap">{comment.body}</p>
    <small>{comment.authorRole==='coach'||comment.authorRole==='admin'?'Recorded by':'From'} {comment.authorName}{comment.authorRole==='parent'?' (parent)':comment.authorRole==='player'?' (player)':''} · {new Date(comment.updatedAt).toLocaleString()}{comment.createdAt!==comment.updatedAt?' · Edited':''}</small>
  </article>)}{!comments.length&&<p className="notice">No comments yet.</p>}</div>;
}

export function SessionComments({sessionId,athletes,user,sportId}:{sessionId:string;athletes:Pick<Athlete,'id'|'name'>[];user:PortalUser;sportId:string}) {
  const [comments,setComments]=useState<SessionComment[]>([]),[selected,setSelected]=useState(athletes[0]?.id||''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const terms=sportTerms(sportId),canWrite=user.role==='admin'||user.role==='coach';
  async function load(){setError('');try{setComments((await loadSessionComments(sessionId)).comments)}catch(e){setError(e instanceof Error?e.message:'Could not load session comments.')}}
  useEffect(()=>{void load()},[sessionId]);
  const own=comments.find(c=>c.athleteId===selected&&c.userId===user.id);
  return <section className="session-comments-panel"><h3>{terms.participant==='player'?'Player':'Athlete'} comments</h3>
    {error&&<div className="form-error" role="alert">{error}<button type="button" onClick={()=>void load()}>Retry</button></div>}
    {notice&&<p role="status" className="notice">{notice}</p>}
    <CommentEntries comments={comments} athletes={athletes}/>
    {canWrite&&athletes.length>0&&<form key={selected+':'+(own?.updatedAt||'new')} onSubmit={async e=>{e.preventDefault();const f=new FormData(e.currentTarget);setBusy(true);setError('');setNotice('');try{await enrollmentAction('session-comments',{sessionId,athleteId:selected,body:String(f.get('body'))});await load();setNotice('Comment saved.')}catch(e){setError(e instanceof Error?e.message:'Could not save the comment.')}finally{setBusy(false)}}}>
      <fieldset disabled={busy}><label className="coaching-notes-label">{terms.participant==='player'?'Player':'Athlete'}<select value={selected} onChange={e=>{setSelected(e.target.value);setNotice('')}}>{athletes.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select></label>
        <label className="coaching-notes-label">Comment from {terms.participant}<textarea name="body" required minLength={1} maxLength={2000} rows={3} defaultValue={own?.body}/></label>
        <p className="notice">Visible to coaching staff and this {terms.participant}'s linked family accounts. Your name is recorded with the comment.</p>
        <div className="actions"><button className="primary">{busy?'Saving…':own?'Update comment':'Save comment'}</button></div>
      </fieldset>
    </form>}
  </section>;
}

export function FamilySessionComments({member,comments,user,busy,save,initialSessionId}:{member:FamilyMember;comments:SessionComment[];user:PortalUser;busy:boolean;save:(path:string,value:unknown)=>Promise<boolean>;initialSessionId?:string}) {
  const [sessionId,setSessionId]=useState(initialSessionId||member.sessions[0]?.id||'');
  const session=member.sessions.find(s=>s.id===sessionId),visible=comments.filter(c=>c.sessionId===sessionId&&c.athleteId===member.id),own=visible.find(c=>c.userId===user.id);
  return <section className="portal-panel settings-panel"><h2>Session comments</h2>{!member.sessions.length?<p>No sessions are available for this registration.</p>:<>
    <label className="coaching-notes-label">Session<select value={sessionId} onChange={e=>setSessionId(e.target.value)}>{[...member.sessions].reverse().map(s=><option key={s.id} value={s.id}>{s.date} {s.time} · {s.title}</option>)}</select></label>
    {session&&<><div className="session-attribution"><p><strong>Coach:</strong> {session.coachName||'Not recorded'}</p><p><strong>Created by:</strong> {session.createdByName||'Not recorded'}</p></div>
      <CommentEntries comments={visible} athletes={[member]}/>
      <form key={session.id+':'+(own?.updatedAt||'new')} onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void save('session-comments',{sessionId:session.id,athleteId:member.id,body:String(f.get('body'))})}}>
        <fieldset disabled={busy}><label className="coaching-notes-label">Comment to coach<textarea name="body" required maxLength={2000} rows={4} defaultValue={own?.body}/></label>
          <p className="notice">Visible to coaching staff and family accounts linked to {member.name}. Your name is recorded with the comment.</p>
          <div className="actions"><button className="primary">{busy?'Sending…':own?'Update comment':'Send comment'}</button></div>
        </fieldset>
      </form>
    </>}
  </>}</section>;
}
