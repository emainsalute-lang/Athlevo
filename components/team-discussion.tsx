'use client';
import {useEffect,useState} from 'react';
import {MessageCircle,RefreshCw} from 'lucide-react';
import {request} from '@/lib/api';
type Comment={id:string;author:string;body:string;kind:'comment'|'question';createdAt:string};
export default function TeamDiscussion({accountId}:{accountId:string}){
 const [comments,setComments]=useState<Comment[]>([]),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
 async function load(){setComments((await request<{comments:Comment[]}>('/team/comments')).comments)}
 useEffect(()=>{
  let stopped=false,unsubscribe:(()=>void)|undefined;
  void import('@/lib/firebase-live').then(({watchTeamComments})=>{if(stopped)return;unsubscribe=watchTeamComments(accountId,messages=>{setComments(messages);setError('')},()=>setError('Live comments are unavailable. Use Refresh to try again.'))}).catch(()=>{if(!stopped)setError('Comments are not available yet. Please try again later.')});
  return()=>{stopped=true;unsubscribe?.()};
 },[accountId]);
 return <section className="portal-panel team-discussion"><div className="panel-title"><div><h2><MessageCircle size={18}/>Comments and questions</h2><p>Ask the coach a question or leave a message for the team.</p></div><button className="secondary" aria-label="Refresh comments" disabled={busy} onClick={()=>{void load().catch(()=>setError('Could not refresh comments.'))}}><RefreshCw size={15}/></button></div>{error&&<p className="form-error" role="alert">{error}</p>}{notice&&<p role="status">{notice}</p>}
 <div className="team-discussion-list">{comments.length?comments.map(comment=><article key={comment.id}><div><strong>{comment.author}</strong><span>{comment.kind==='question'?'Question':'Comment'}</span>{comment.createdAt&&<time>{new Date(comment.createdAt).toLocaleString()}</time>}</div><p>{comment.body}</p></article>):<p>No messages yet. Start the conversation below.</p>}</div>
 <form onSubmit={async event=>{event.preventDefault();const form=event.currentTarget,data=new FormData(form);setBusy(true);setError('');setNotice('');try{await request('/team/comments',{method:'POST',body:JSON.stringify({author:String(data.get('author')),kind:String(data.get('kind')),body:String(data.get('body'))})});(form.elements.namedItem('body') as HTMLTextAreaElement).value='';await load();setNotice('Your message was posted.')}catch(e){setError(e instanceof Error?e.message:'Could not post your message.')}finally{setBusy(false)}}}><fieldset disabled={busy}><div className="formgrid"><label>Your name<input name="author" required minLength={1} maxLength={100} autoComplete="name"/></label><label>Message type<select name="kind"><option value="comment">Comment</option><option value="question">Question for the coach</option></select></label><label className="wide">Message<textarea name="body" required minLength={1} maxLength={2000} rows={3}/></label></div><p className="notice">Messages are visible to everyone using this team account. Names are entered by the sender.</p><div className="actions"><button className="primary" disabled={busy}>{busy?'Posting…':'Post message'}</button></div></fieldset></form></section>;
}
