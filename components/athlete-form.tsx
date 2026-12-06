'use client';
import {useEffect,useRef,useState,type FormEvent} from 'react';
import {Plus,Trash2,LoaderCircle,Camera} from 'lucide-react';
import {type Athlete,type Sport,initialAthlete,localDate} from '@/lib/domain';
import {duplicates} from '@/lib/enrollment';
import {sportTerms} from '@/lib/sport-workspace';
import {prepareProfilePhoto,type PlayerSaveOptions} from '@/lib/enrollment-api';
import PlayerAvatar from './player-avatar';

type Parent=NonNullable<Athlete['parentContacts']>[number];
type Emergency=NonNullable<Athlete['emergencyContacts']>[number];
const blankParent=():Parent=>({name:'',relationship:'Parent/guardian',phone:'',alternativePhone:'',email:''});
const blankEmergency=():Emergency=>({name:'',relationship:'',phone:''});
const parentHasData=(p:Parent)=>!!(p.name.trim()||p.phone.trim()||p.alternativePhone?.trim()||p.email?.trim());
const emergencyHasData=(p:Emergency)=>!!(p.name.trim()||p.phone.trim()||p.relationship.trim());

export default function AthleteForm({athlete,sports,busy,onSave,existing=[]}:{athlete?:Athlete;sports:Sport[];busy:boolean;existing?:Athlete[];onSave:(athlete:Athlete,options?:PlayerSaveOptions)=>Promise<boolean>}) {
  const [initial]=useState(()=>athlete||initialAthlete(sports[0]));
  const [sportId,setSport]=useState(initial.sport),[category,setCategory]=useState(initial.category),[discipline,setDiscipline]=useState(initial.discipline);
  const [identity,setIdentity]=useState({name:initial.name,dob:initial.dob,email:initial.email});
  const [parents,setParents]=useState<Parent[]>(initial.parentContacts?.length?initial.parentContacts:[blankParent()]);
  const [emergency,setEmergency]=useState<Emergency[]>(initial.emergencyContacts?.length?initial.emergencyContacts:[blankEmergency()]);
  const [photo,setPhoto]=useState<File|null>(null),[preview,setPreview]=useState(''),[removePhoto,setRemovePhoto]=useState(false),[error,setError]=useState(''),[preparing,setPreparing]=useState(false);
  const fileRef=useRef<HTMLInputElement>(null);
  useEffect(()=>{if(!photo){setPreview('');return}const url=URL.createObjectURL(photo);setPreview(url);return()=>URL.revokeObjectURL(url)},[photo]);
  const sport=sports.find(s=>s.id===sportId)!,terms=sportTerms(sportId),disabled=busy||preparing;
  const matches=duplicates({version:2,academy:'',sports,athletes:existing,teams:[],sessions:[]},{...identity,sportId},initial.id);
  function parentPatch(index:number,value:Partial<Parent>){setParents(rows=>rows.map((row,i)=>i===index?{...row,...value}:row))}
  function emergencyPatch(index:number,value:Partial<Emergency>){setEmergency(rows=>rows.map((row,i)=>i===index?{...row,...value}:row))}
  async function submit(e:FormEvent<HTMLFormElement>){e.preventDefault();const f=new FormData(e.currentTarget);setError('');setPreparing(true);try{
    const parentContacts=parents.filter(parentHasData),emergencyContacts=emergency.filter(emergencyHasData);
    if(parentContacts.some(p=>!p.name.trim()||p.phone.trim().length<3))throw Error('Enter a name and main phone number for each parent or guardian.');
    if(emergencyContacts.some(p=>!p.name.trim()||p.phone.trim().length<3))throw Error('Enter a name and phone number for each emergency contact.');
    const preparedPhoto=photo?await prepareProfilePhoto(photo):undefined;
    const value=(name:string)=>String(f.get(name)||'').trim();
    const firstEmergency=emergencyContacts[0];
    const record:Athlete={...initial,name:value('name'),preferredName:value('preferredName'),dob:value('dob'),sport:sportId,category,discipline,nationality:value('nationality'),phone:value('phone'),email:value('email'),school:value('school'),schoolClass:value('schoolClass'),homeAddress:value('homeAddress'),city:value('city'),parentContacts,emergencyContacts,contact:firstEmergency?[firstEmergency.name,firstEmergency.relationship,firstEmergency.phone].filter(Boolean).join(' · '):(initial.emergencyContacts?.length?'':initial.contact),gender:value('gender') as Athlete['gender'],status:value('status') as Athlete['status'],level:value('level') as Athlete['level'],number:value('number'),joined:value('joined'),notes:value('notes'),classification:terms.football?initial.classification:value('classification'),...(terms.football?{preferredFoot:value('preferredFoot') as Athlete['preferredFoot']}:{})};
    await onSave(record,{photo:preparedPhoto,removePhoto:removePhoto&&!photo,allowDuplicate:f.get('allowDuplicate')==='on'});
  }catch(e){setError(e instanceof Error?e.message:'Could not save this profile.')}finally{setPreparing(false)}}
  return <><p className="eyebrow">{terms.participant==='player'?'Player record':'Athlete record'}</p><h2>{athlete?'Edit '+terms.participant:'Add '+terms.participant}</h2>
    <p className="record-form-description">Keep every detail in one place. Complete the fields below; * marks a required field.</p>
    <nav className="record-form-sections" aria-label="Registration sections"><a href="#player-personal">01 Personal details</a><a href="#player-guardians">02 Guardians</a><a href="#player-emergency">03 Emergency</a><a href="#player-registration">04 Registration</a></nav>
    {error&&<div className="form-error" role="alert">{error}</div>}
    <form className="player-registration-form" onSubmit={submit} onChange={e=>{if(e.target instanceof HTMLInputElement&&e.target.name==='allowDuplicate')return;const f=new FormData(e.currentTarget);setIdentity({name:String(f.get('name')||''),dob:String(f.get('dob')||''),email:String(f.get('email')||'')})}}><fieldset disabled={disabled}>
      <div className="player-photo-picker">{preview?<span className="record-avatar player-avatar player-avatar-large"><img src={preview} alt="Selected profile photo"/></span>:<PlayerAvatar athlete={{name:identity.name,photoId:removePhoto?'':initial.photoId,photoData:removePhoto?undefined:initial.photoData}} large/>}
        <div><label className="coaching-notes-label"><span><Camera size={17}/> Profile photo</span><input ref={fileRef} type="file" name="profilePhoto" accept="image/jpeg,image/png,image/webp" onChange={e=>{const file=e.target.files?.[0];if(file&&!['image/jpeg','image/png','image/webp'].includes(file.type)){setError('Choose a JPEG, PNG or WebP photo.');e.target.value='';return}setPhoto(file||null);if(file)setRemovePhoto(false);setError('')}}/></label><p className="notice">Use a clear photo of the {terms.participant}. Photos up to 10 MB are resized automatically.</p>
          {(photo||(!removePhoto&&(initial.photoId||initial.photoData)))&&<button type="button" className="text-link" onClick={()=>{setPhoto(null);setRemovePhoto(true);if(fileRef.current)fileRef.current.value=''}}>Use initials instead</button>}
          {removePhoto&&(initial.photoId||initial.photoData)&&<button type="button" className="text-link" onClick={()=>setRemovePhoto(false)}>Keep current photo</button>}
        </div>
      </div>
      <h3 id="player-personal" tabIndex={-1}>Personal details</h3><div className="formgrid">
        <label>Full name *<input name="name" required maxLength={150} autoComplete="name" defaultValue={initial.name}/></label>
        <label>Preferred name<input name="preferredName" maxLength={100} defaultValue={initial.preferredName}/></label>
        <label>Date of birth<input name="dob" type="date" max={localDate()} defaultValue={initial.dob}/></label>
        <label>Nationality<input name="nationality" maxLength={100} defaultValue={initial.nationality}/></label>
        <label>Division<select name="gender" defaultValue={initial.gender}>{['Unspecified','Male','Female','Mixed','Open'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>{terms.participant==='player'?'Player':'Athlete'} phone<input name="phone" type="tel" maxLength={60} defaultValue={initial.phone}/></label>
        <label>{terms.participant==='player'?'Player':'Athlete'} email<input name="email" type="email" maxLength={254} defaultValue={initial.email}/></label>
        <label>School<input name="school" maxLength={150} defaultValue={initial.school}/></label>
        <label>School year / class<input name="schoolClass" maxLength={80} defaultValue={initial.schoolClass}/></label>
        <label>City / area<input name="city" maxLength={100} defaultValue={initial.city}/></label>
        <label className="wide">Home address<textarea name="homeAddress" rows={2} maxLength={500} autoComplete="street-address" defaultValue={initial.homeAddress}/></label>
      </div>
      <h3 id="player-guardians" tabIndex={-1}>Parents and guardians</h3><p className="notice">Add a separate contact for each parent or guardian.</p>
      {parents.map((parent,i)=><section className="player-contact-editor" key={i}><div className="sectiontitle"><h4>Parent / guardian {i+1}</h4>{parents.length>1&&<button type="button" className="text-link danger" onClick={()=>setParents(rows=>rows.filter((_,n)=>n!==i))}><Trash2 size={15}/>Remove contact</button>}</div><div className="formgrid">
        <label>Full name{parentHasData(parent)?' *':''}<input name={'parent-'+i+'-name'} value={parent.name} required={parentHasData(parent)} maxLength={100} onChange={e=>parentPatch(i,{name:e.target.value})}/></label>
        <label>Relationship<select name={'parent-'+i+'-relationship'} value={parent.relationship} onChange={e=>parentPatch(i,{relationship:e.target.value})}>{['Parent/guardian','Mother','Father','Guardian','Other'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Main phone{parentHasData(parent)?' *':''}<input name={'parent-'+i+'-phone'} type="tel" value={parent.phone} required={parentHasData(parent)} minLength={parentHasData(parent)?3:undefined} maxLength={60} onChange={e=>parentPatch(i,{phone:e.target.value})}/></label>
        <label>Alternative phone<input name={'parent-'+i+'-alternativePhone'} type="tel" value={parent.alternativePhone||''} maxLength={60} onChange={e=>parentPatch(i,{alternativePhone:e.target.value})}/></label>
        <label>Email address<input name={'parent-'+i+'-email'} type="email" value={parent.email||''} maxLength={254} onChange={e=>parentPatch(i,{email:e.target.value})}/></label>
      </div></section>)}
      {parents.length<4&&<button type="button" className="secondary" onClick={()=>setParents(rows=>[...rows,blankParent()])}><Plus size={16}/>Add parent or guardian</button>}
      <h3 id="player-emergency" tabIndex={-1}>Emergency contacts</h3>
      {initial.contact&&!initial.emergencyContacts?.length&&<p className="notice">Previously recorded: {initial.contact}</p>}
      {emergency.map((contact,i)=><section className="player-contact-editor" key={i}><div className="sectiontitle"><h4>Emergency contact {i+1}</h4>{emergency.length>1&&<button type="button" className="text-link danger" onClick={()=>setEmergency(rows=>rows.filter((_,n)=>n!==i))}>Remove contact</button>}</div><div className="formgrid"><label>Full name{emergencyHasData(contact)?' *':''}<input name={'emergency-'+i+'-name'} value={contact.name} required={emergencyHasData(contact)} maxLength={100} onChange={e=>emergencyPatch(i,{name:e.target.value})}/></label><label>Relationship<input name={'emergency-'+i+'-relationship'} value={contact.relationship} maxLength={80} onChange={e=>emergencyPatch(i,{relationship:e.target.value})}/></label><label>Phone{emergencyHasData(contact)?' *':''}<input name={'emergency-'+i+'-phone'} type="tel" value={contact.phone} required={emergencyHasData(contact)} minLength={emergencyHasData(contact)?3:undefined} maxLength={60} onChange={e=>emergencyPatch(i,{phone:e.target.value})}/></label></div></section>)}
      {emergency.length<5&&<button type="button" onClick={()=>setEmergency(rows=>[...rows,blankEmergency()])}><Plus size={16}/>Add emergency contact</button>}
      <h3 id="player-registration" tabIndex={-1}>Academy registration</h3><div className="formgrid">
        <label>Sport *<select value={sportId} onChange={e=>{const next=sports.find(s=>s.id===e.target.value)!;setSport(next.id);setCategory(next.categories[0]);setDiscipline(next.disciplines[0])}}>{sports.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}</select></label>
        <label>Age group *<select value={category} onChange={e=>setCategory(e.target.value)}>{sport.categories.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>{terms.role} *<select value={discipline} onChange={e=>setDiscipline(e.target.value)}>{sport.disciplines.map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Competition level<select name="level" defaultValue={initial.level}>{['Foundation','Development','Competitive','Elite','Recreational'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Status<select name="status" defaultValue={initial.status}>{['Active','Trial','Inactive'].map(v=><option key={v}>{v}</option>)}</select></label>
        <label>Squad number<input name="number" maxLength={10} defaultValue={initial.number}/></label>
        {terms.football?<label>Preferred foot<select name="preferredFoot" defaultValue={initial.preferredFoot||'Unspecified'}>{['Unspecified','Right','Left','Both'].map(v=><option key={v}>{v}</option>)}</select></label>:<label>Classification<input name="classification" maxLength={150} defaultValue={initial.classification}/></label>}
        <label>Registration date<input name="joined" type="date" defaultValue={initial.joined}/></label>
        <label className="wide">Coach notes<textarea name="notes" rows={3} maxLength={10000} defaultValue={initial.notes}/></label>
      </div>
      {matches.length>0&&<div className="portal-alert"><div><strong>Possible duplicate registration</strong><p>{matches.map(a=>a.name+(a.dob?' · '+a.dob:'')).join(', ')}</p><label className="check"><input key={matches.map(a=>a.id).join(',')+identity.name+identity.dob} name="allowDuplicate" type="checkbox" required/>I reviewed the matching records and want to add a separate registration.</label></div></div>}
      <div className="actions"><button className="primary" disabled={disabled}>{disabled?<><LoaderCircle size={16} className="spin"/>Saving…</>:'Save '+terms.participant}</button></div>
    </fieldset></form>
  </>;
}
