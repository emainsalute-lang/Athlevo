'use client';

import { LoaderCircle } from 'lucide-react';
import type { Athlete, Team, Equipment, FacilityBooking, EquipmentLoan, MaintenanceRequest, KitOrder, TransportRoute } from '@/lib/domain';
import { uid, localDate } from '@/lib/domain';

function Submit({busy,label}:{busy:boolean;label:string}){return <div className="actions"><button className="primary" disabled={busy}>{busy&&<LoaderCircle size={15} className="spin"/>}{busy?'Saving…':label}</button></div>}

export function FacilityBookingForm({teams,busy,onSave}:{teams:Team[];busy:boolean;onSave:(b:FacilityBooking)=>Promise<boolean>}){
 return <><p className="eyebrow">Facilities</p><h2>Add reservation</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void onSave({id:uid(),name:String(f.get('name')).trim(),type:String(f.get('type')) as FacilityBooking['type'],date:String(f.get('date')),start:String(f.get('start')),end:String(f.get('end')),team:String(f.get('team'))||undefined,notes:String(f.get('notes')).trim()})}}><fieldset disabled={busy}><div className="formgrid">
 <label className="wide">Facility name *<input name="name" required maxLength={150} placeholder="Main pitch, Court 2, Lane 1"/></label>
 <label>Facility type<select name="type"><option>Pitch</option><option>Court</option><option>Lane</option><option>Room</option><option>Other</option></select></label>
 <label>Team<select name="team"><option value="">No team</option>{teams.map(t=><option value={t.id} key={t.id}>{t.name}</option>)}</select></label>
 <label>Date *<input name="date" type="date" required defaultValue={localDate()}/></label>
 <label>Start time *<input name="start" type="time" required defaultValue="17:00"/></label>
 <label>End time *<input name="end" type="time" required defaultValue="18:00"/></label>
 <label className="wide">Notes<textarea name="notes" rows={3} maxLength={5000}/></label>
 </div><Submit busy={busy} label="Save reservation"/></fieldset></form></>;
}

export function EquipmentForm({busy,onSave}:{busy:boolean;onSave:(e:Equipment)=>Promise<boolean>}){
 return <><p className="eyebrow">Equipment</p><h2>Add inventory item</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const quantity=Number(f.get('quantity'));void onSave({id:uid(),name:String(f.get('name')).trim(),category:String(f.get('category')).trim(),quantity,available:quantity,condition:String(f.get('condition')) as Equipment['condition'],location:String(f.get('location')).trim()})}}><fieldset disabled={busy}><div className="formgrid">
 <label className="wide">Equipment name *<input name="name" required maxLength={150}/></label><label>Category *<input name="category" required maxLength={100}/></label>
 <label>Quantity *<input name="quantity" type="number" min={0} max={100000} required/></label>
 <label>Condition<select name="condition"><option>Good</option><option>Fair</option><option>Needs maintenance</option><option>Out of service</option></select></label>
 <label className="wide">Storage location<input name="location" maxLength={200}/></label>
 </div><Submit busy={busy} label="Add inventory"/></fieldset></form></>;
}

export function EquipmentLoanForm({equipment,busy,onSave}:{equipment:Equipment[];busy:boolean;onSave:(l:EquipmentLoan)=>Promise<boolean>}){
 return <><p className="eyebrow">Equipment checkout</p><h2>Checkout equipment</h2>{!equipment.length?<p>Add inventory before recording a checkout.</p>:<form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void onSave({id:uid(),equipment:String(f.get('equipment')),recipient:String(f.get('recipient')).trim(),checkout:String(f.get('checkout')),due:String(f.get('due'))||undefined,returned:false,note:String(f.get('note')).trim()})}}><fieldset disabled={busy}><div className="formgrid">
 <label>Equipment *<select name="equipment">{equipment.filter(e=>e.available>0).map(e=><option value={e.id} key={e.id}>{e.name} ({e.available} available)</option>)}</select></label>
 <label>Recipient *<input name="recipient" required maxLength={150}/></label><label>Checkout date *<input name="checkout" type="date" required defaultValue={localDate()}/></label><label>Due date<input name="due" type="date"/></label>
 <label className="wide">Note<textarea name="note" rows={3} maxLength={5000}/></label>
 </div><Submit busy={busy} label="Record checkout"/></fieldset></form>}</>;
}

export function MaintenanceForm({busy,onSave}:{busy:boolean;onSave:(m:MaintenanceRequest)=>Promise<boolean>}){
 return <><p className="eyebrow">Maintenance</p><h2>New maintenance request</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void onSave({id:uid(),item:String(f.get('item')).trim(),facility:String(f.get('facility')).trim(),priority:String(f.get('priority')) as MaintenanceRequest['priority'],status:'Open',description:String(f.get('description')).trim(),createdAt:new Date().toISOString()})}}><fieldset disabled={busy}><div className="formgrid">
 <label>Item / asset *<input name="item" required maxLength={200}/></label><label>Facility<input name="facility" maxLength={200}/></label>
 <label>Priority<select name="priority"><option>Low</option><option>Normal</option><option>High</option><option>Urgent</option></select></label>
 <label className="wide">Issue description *<textarea name="description" required rows={4} maxLength={5000}/></label>
 </div><Submit busy={busy} label="Submit request"/></fieldset></form></>;
}

export function KitOrderForm({athletes,busy,onSave}:{athletes:Athlete[];busy:boolean;onSave:(k:KitOrder)=>Promise<boolean>}){
 return <><p className="eyebrow">Uniforms</p><h2>Record kit order</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);void onSave({id:uid(),athlete:String(f.get('athlete')),item:String(f.get('item')).trim(),size:String(f.get('size')).trim(),quantity:Number(f.get('quantity')),status:String(f.get('status')) as KitOrder['status'],distributedAt:f.get('status')==='Distributed'?localDate():undefined})}}><fieldset disabled={busy}><div className="formgrid">
 <label>Athlete *<select name="athlete">{athletes.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label><label>Item *<input name="item" required maxLength={150}/></label><label>Size *<input name="size" required maxLength={30}/></label><label>Quantity *<input name="quantity" type="number" min={1} max={100} required defaultValue={1}/></label>
 <label>Status<select name="status"><option>Ordered</option><option>Ready</option><option>Distributed</option><option>Returned</option></select></label>
 </div><Submit busy={busy} label="Save kit order"/></fieldset></form></>;
}

export function TransportRouteForm({athletes,busy,onSave}:{athletes:Athlete[];busy:boolean;onSave:(r:TransportRoute)=>Promise<boolean>}){
 return <><p className="eyebrow">Transport</p><h2>Add route</h2><form onSubmit={e=>{e.preventDefault();const f=new FormData(e.currentTarget);const passengerIds=(f.getAll('passengers') as string[]);const stops=String(f.get('stops')).split('\n').map(line=>line.trim()).filter(Boolean).map(line=>{const [time,...name]=line.split('|');return{name:name.join('|').trim(),time:(time||'18:00').trim()}}).filter(s=>s.name);const authorized=String(f.get('authorized')).split('\n').map(line=>line.trim()).filter(Boolean).map((line,index)=>{const [athlete,name,phone,relation]=line.split('|');return{athlete:athlete||athletes[index]?.id||'',name:name||'Authorized person',phone:phone||'',relation:relation||''}});void onSave({id:uid(),name:String(f.get('name')).trim(),vehicle:String(f.get('vehicle')).trim(),driver:String(f.get('driver')).trim(),stops,passengers:passengerIds,authorizedPickups:authorized})}}><fieldset disabled={busy}><div className="formgrid">
 <label>Route name *<input name="name" required maxLength={150}/></label><label>Vehicle<input name="vehicle" maxLength={100}/></label><label>Driver<input name="driver" maxLength={150}/></label>
 <label className="wide">Pickup stops (time|stop name, one per line)<textarea name="stops" rows={5} placeholder="17:30|North Gate&#10;18:00|Academy"/></label>
 <label className="wide">Passengers<select name="passengers" multiple>{athletes.map(a=><option value={a.id} key={a.id}>{a.name}</option>)}</select></label>
 <label className="wide">Authorized pickups (athlete ID|name|phone|relation, one per line)<textarea name="authorized" rows={5} maxLength={10000}/></label>
 </div><Submit busy={busy} label="Save route"/></fieldset></form></>;
}
