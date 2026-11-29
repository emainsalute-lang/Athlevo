import { request } from './api';
import type { EnrollmentSnapshot, FamilySnapshot, RegistrationInput, CustomField, DocumentInfo } from './enrollment';
import type { Sport } from './domain';
import type { ImportPreview, ImportValues } from './registration-import';
export const loadEnrollment=()=>request<EnrollmentSnapshot>('/enrollment/staff');
export const loadFamily=async()=>{
  const [family,playbook]=await Promise.all([
    request<FamilySnapshot>('/enrollment/family'),
    request<{acknowledgements:import('./enrollment').PlaybookAcknowledgement[]}>('/enrollment/playbook/acknowledgements')
  ]);
  return {...family,playbookAcknowledgements:playbook.acknowledgements};
};
export const enrollmentAction=<T= {ok:boolean}>(path:string,data:unknown)=>request<T>('/enrollment/'+path,{method:'POST',body:JSON.stringify(data)});
export const registrationForm=()=>request<{academy:string;open:boolean;sports:Sport[];customFields:CustomField[]}>('/enrollment/public');
export const submitRegistration=(data:RegistrationInput&{documents?:FileUpload[]})=>request<{id:string;status:string}>('/enrollment/public',{method:'POST',body:JSON.stringify(data)});
export const previewRegistrations=(sportId:string,rows:ImportValues[])=>enrollmentAction<{rows:ImportPreview[]}>('imports/preview',{sportId,rows});
export type FileUpload={name:string;type:string;kind:DocumentInfo['kind'];data:string};
export async function fileUpload(file:File,kind:FileUpload['kind']):Promise<FileUpload>{if(file.size>512*1024)throw Error('Each file must be 512 KB or smaller.');const types=kind==='photo'?['image/jpeg','image/png','image/webp']:['image/jpeg','image/png','image/webp','application/pdf'];if(!types.includes(file.type))throw Error('Choose a JPEG, PNG, WebP'+(kind==='identification'?' or PDF':'')+' file.');const bytes=new Uint8Array(await file.arrayBuffer());let binary='';for(const b of bytes)binary+=String.fromCharCode(b);return{name:file.name,type:file.type,kind,data:btoa(binary)}}
export function documentUrl(id:string){const origin=process.env.NEXT_PUBLIC_API_ORIGIN||(typeof window!=='undefined'&&['127.0.0.1','localhost'].includes(window.location.hostname)&&process.env.NODE_ENV==='development'?'http://'+window.location.hostname+':8787':'');return origin+'/api/enrollment/documents/'+encodeURIComponent(id)}

export const loadSessionComments=(sessionId:string)=>request<{comments:import('./session-feedback').SessionComment[]}>('/enrollment/session-comments?sessionId='+encodeURIComponent(sessionId));

export type PlayerSaveOptions={photo?:FileUpload;removePhoto?:boolean;allowDuplicate?:boolean};
export const savePlayerProfile=(athlete:import('./domain').Athlete,revision:number,options:PlayerSaveOptions={})=>enrollmentAction<import('./domain').Snapshot>('players',{athlete,revision,...options});

/** Phone-camera images are resized locally before entering private document storage. */
export async function prepareProfilePhoto(file:File):Promise<FileUpload>{
  if(!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error('Choose a JPEG, PNG or WebP photo.');
  if(file.size>10*1024*1024)throw Error('Choose a photo smaller than 10 MB.');
  if(file.size<=512*1024)return fileUpload(file,'photo');
  let image:ImageBitmap;
  try{image=await createImageBitmap(file)}catch{throw Error('This photo could not be opened. Choose another image.');}
  try{
    const scale=Math.min(1,1024/Math.max(image.width,image.height));
    const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
    const context=canvas.getContext('2d');if(!context)throw Error('Photo resizing is not available in this browser. Choose an image smaller than 512 KB.');
    context.fillStyle='#ffffff';context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(image,0,0,canvas.width,canvas.height);
    for(const quality of [0.9,0.75,0.6,0.45]){const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality));if(blob&&blob.size<=512*1024)return fileUpload(new File([blob],file.name.replace(/\.[^.]+$/,'')+'.jpg',{type:'image/jpeg'}),'photo');}
    throw Error('This photo is too large. Choose a smaller image.');
  }finally{image.close();}
}
