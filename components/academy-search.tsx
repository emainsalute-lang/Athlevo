'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import {Search,X,ArrowUpRight,RefreshCw,LoaderCircle} from 'lucide-react';
import type {Workspace,View} from '@/lib/domain';
import {findRegisteredAthletes,normalizeSearch} from '@/lib/player-search';
import PlayerAvatar from './player-avatar';

type Props={workspace:Workspace;pages:{id:View;label:string}[];onOpen:(id:string)=>Promise<void>;onNavigate:(view:View)=>void;onRefresh:()=>void;refreshing:boolean};
export default function AcademySearch(props:Props){const [open,setOpen]=useState(false);return <><button className="academy-search-trigger" aria-label="Search academy" onClick={()=>setOpen(true)}><Search size={18}/><span>Search registered players</span></button>{open&&<SearchDialog {...props} onClose={()=>setOpen(false)}/>}</>}
function SearchDialog({workspace,pages,onOpen,onNavigate,onRefresh,refreshing,onClose}:Props&{onClose:()=>void}){
 const dialog=useRef<HTMLDialogElement>(null),input=useRef<HTMLInputElement>(null),refresh=useRef(onRefresh);
 const [query,setQuery]=useState(''),[limit,setLimit]=useState(20),[active,setActive]=useState(0),[opening,setOpening]=useState(false),[error,setError]=useState('');
 useEffect(()=>{dialog.current?.showModal();input.current?.focus();refresh.current();const element=dialog.current;return()=>element?.close()},[]);
 const normalized=normalizeSearch(query),matches=useMemo(()=>normalized?findRegisteredAthletes(workspace.athletes,query):[],[workspace.athletes,query,normalized]);
 const shown=matches.slice(0,limit),pageMatches=normalized?pages.filter(p=>normalizeSearch(p.label).includes(normalized)):[];
 const options=[...shown.map(a=>({kind:'athlete' as const,id:a.id})),...pageMatches.map(p=>({kind:'page' as const,id:p.id}))];
 useEffect(()=>{document.getElementById('academy-result-'+active)?.scrollIntoView({block:'nearest'})},[active]);
 async function choose(index:number){const item=options[index];if(!item||opening)return;setError('');if(item.kind==='page'){onNavigate(item.id);onClose();return}setOpening(true);try{await onOpen(item.id);onClose()}catch(e){setError(e instanceof Error?e.message:'Could not open this profile.')}finally{setOpening(false)}}
 return <dialog ref={dialog} className="academy-search-dialog" onCancel={e=>{e.preventDefault();onClose()}} aria-labelledby="academy-search-title"><button className="modal-x" onClick={onClose} aria-label="Close search"><X size={20}/></button><h2 id="academy-search-title">Search academy</h2><div className="academy-query"><Search size={19}/><input ref={input} value={query} maxLength={200} aria-label="Search all registered players" placeholder="Name, parent name, phone or registration ID" autoComplete="off" role="combobox" aria-autocomplete="list" aria-expanded={!!normalized} aria-controls="academy-search-results" aria-activedescendant={options.length?'academy-result-'+Math.min(active,options.length-1):undefined} onChange={e=>{setQuery(e.target.value);setActive(0);setLimit(20);setError('')}} onKeyDown={e=>{if(e.key==='ArrowDown'){e.preventDefault();setActive(i=>Math.min(i+1,options.length-1))}else if(e.key==='ArrowUp'){e.preventDefault();setActive(i=>Math.max(0,i-1))}else if(e.key==='Enter'){e.preventDefault();void choose(Math.max(0,Math.min(active,options.length-1)))}}}/></div>
 <div className="academy-search-meta"><span>{normalized?matches.length+' matching registrations across all sports':'Search all sports, age groups and registration statuses.'}</span><button className="text-link" disabled={refreshing} onClick={onRefresh}><RefreshCw size={15} className={refreshing?'spin':''}/>{refreshing?'Refreshing…':'Refresh records'}</button></div>
 {error&&<div className="form-error" role="alert">{error}</div>}{opening&&<p role="status"><LoaderCircle size={16} className="spin"/>Opening profile…</p>}
 <div id="academy-search-results" className="academy-search-options" role="listbox" aria-label="Search results">
 {shown.map((a,i)=><button id={'academy-result-'+i} role="option" aria-selected={active===i} className={'academy-search-result '+(active===i?'selected':'')} key={a.id} disabled={opening} onMouseEnter={()=>setActive(i)} onClick={()=>void choose(i)}><PlayerAvatar athlete={a}/><span><strong>{a.name}</strong><small>{workspace.sports.find(s=>s.id===a.sport)?.name} · {a.category} · {a.status}{a.preferredName?' · '+a.preferredName:''}</small></span><ArrowUpRight size={17}/></button>)}
 {pageMatches.length>0&&<p className="academy-search-group">Pages</p>}{pageMatches.map((p,i)=><button id={'academy-result-'+(shown.length+i)} role="option" aria-selected={active===shown.length+i} className="academy-search-result" key={p.id} disabled={opening} onClick={()=>void choose(shown.length+i)}><span>{p.label}</span><ArrowUpRight size={17}/></button>)}
 </div>{matches.length>limit&&<button className="secondary academy-search-more" onClick={()=>setLimit(n=>n+20)}>Show more results ({matches.length-limit} remaining)</button>}{normalized&&!matches.length&&!pageMatches.length&&!refreshing&&<p className="academy-search-empty">No matching registrations. Try part of the name, a parent’s name or a phone number.</p>}
 </dialog>;
}
