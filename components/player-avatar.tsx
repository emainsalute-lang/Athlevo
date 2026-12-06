'use client';
import {useState} from 'react';
import type {Athlete} from '@/lib/domain';
import {documentUrl} from '@/lib/enrollment-api';

export default function PlayerAvatar({athlete,large=false}:{athlete:Pick<Athlete,'name'|'photoId'|'photoData'>;large?:boolean}) {
  const [failed,setFailed]=useState<string>();
  const initials=athlete.name.trim().split(/\s+/).filter(Boolean).map(n=>n[0]).slice(0,2).join('')||'?';
  const source=athlete.photoData||(athlete.photoId?documentUrl(athlete.photoId):'');
  return <span className={'record-avatar player-avatar'+(large?' player-avatar-large':'')}>
    {source&&failed!==source?<img src={source} alt="" onError={()=>setFailed(source)}/>:initials}
  </span>;
}

export function PlayerContactDetails({athlete}:{athlete:Pick<Athlete,'parentContacts'|'emergencyContacts'|'contact'>}) {
  return <div className="player-contact-details"><section><h3>Parents and guardians</h3>
    {athlete.parentContacts?.length?<div className="parent-contact-cards">{athlete.parentContacts.map((parent,i)=><article className="parent-contact-card" key={i}>
      <strong>{parent.name}</strong><small>{parent.relationship}</small>
      <p><span>Main phone</span><a href={'tel:'+parent.phone}>{parent.phone}</a></p>
      {parent.alternativePhone&&<p><span>Alternative phone</span><a href={'tel:'+parent.alternativePhone}>{parent.alternativePhone}</a></p>}
      {parent.email&&<p><span>Email</span><a href={'mailto:'+parent.email}>{parent.email}</a></p>}
    </article>)}</div>:<p className="muted">No parent contact details recorded.</p>}
  </section><section><h3>Emergency contacts</h3>
    {athlete.emergencyContacts?.length?athlete.emergencyContacts.map((contact,i)=><div className="emergency-profile-contact" key={i}><strong>{contact.name}</strong>{contact.relationship&&<small>{contact.relationship}</small>}<a href={'tel:'+contact.phone}>{contact.phone}</a></div>):<p>{athlete.contact||'No emergency contact recorded.'}</p>}
  </section></div>;
}
