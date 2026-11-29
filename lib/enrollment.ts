import type {SessionComment} from './session-feedback';
import { z } from 'zod';
import { type Athlete, type MatchSystem, type Workspace, initialAthlete, isDate, localDate } from './domain';

export const contactSchema = z.object({ name: z.string().trim().min(1).max(100), relationship: z.string().trim().max(80), phone: z.string().trim().min(3).max(60) });
export const customFieldSchema = z.object({ id: z.string().min(1).max(100), sportId: z.string().min(1), label: z.string().trim().min(1).max(100), type: z.enum(['text','number','date','select']), required: z.boolean(), options: z.array(z.string().trim().min(1).max(100)).max(50) });
export const consentTemplateSchema = z.object({ id:z.string().min(1), title:z.string().trim().min(1).max(150), text:z.string().trim().min(10).max(15000), version:z.number().int().min(1), active:z.boolean() });
export type CustomField = z.infer<typeof customFieldSchema>;
export type ConsentTemplate = z.infer<typeof consentTemplateSchema>;
export type EmergencyContact = z.infer<typeof contactSchema>;
export const registrationInputSchema = z.object({
  sportId:z.string().min(1), category:z.string().trim().min(1).max(100), discipline:z.string().trim().min(1).max(100),
  name:z.string().trim().min(2).max(150), dob:z.string().refine(d=>isDate(d)&&d<=localDate(),'Enter a valid date of birth.'),
  nationality:z.string().trim().max(100).default(''), email:z.union([z.literal(''),z.email()]).default(''),
  guardianName:z.string().trim().min(2).max(100), guardianEmail:z.email().transform(s=>s.toLowerCase()), phone:z.string().trim().min(3).max(60),
  kind:z.enum(['standard','trial','renewal']).default('standard'), athleteId:z.string().optional(),
  emergencyContacts:z.array(contactSchema).min(1).max(5), customValues:z.record(z.string(),z.string().max(1000)).default({}),
  website:z.string().max(0).optional(), privacyAccepted:z.literal(true),
});
export type RegistrationInput = z.infer<typeof registrationInputSchema>;
export type Application = RegistrationInput & {id:string;status:'Pending'|'Waitlisted'|'Approved'|'Rejected';createdAt:string;reviewedAt?:string;reviewedBy?:string;decisionReason?:string;trialDate?:string;athleteId?:string};
export type TrialEvaluation = {date:string;coach:string;notes:string;outcome:'Continue trial'|'Offer place'|'Do not offer place'};
export type MemberProfile = {athleteId:string;emergencyContacts:EmergencyContact[];renewalDue:string;customValues:Record<string,string>;contactEmail:string;phone:string;address:string;trial?:TrialEvaluation;report?:{text:string;shared:boolean;updatedAt:string;author:string}};
export type Availability = {id:string;athleteId:string;date:string;status:'Available'|'Unavailable'|'Unsure';note:string;submittedBy:string;updatedAt:string};
export type Absence = {id:string;athleteId:string;sessionId:string;reason:string;status:'Pending'|'Approved'|'Rejected';submittedBy:string;createdAt:string;decisionReason?:string;reviewedBy?:string};
export type ConsentReceipt = {id:string;templateId:string;version:number;athleteId:string;title:string;text:string;signerName:string;userId:string;signedAt:string};
export type PlaybookAcknowledgement = {athleteId:string;matchId:string;systemId:string;understoodAt:string};
export type EnrollmentState = {
 config:{registrationOpen:boolean;minimumPlayerAge:13|16|18;renewalNoticeDays:number;capacities:Record<string,number>;customFields:CustomField[];consents:ConsentTemplate[]};
 applications:Application[];profiles:MemberProfile[];availability:Availability[];absences:Absence[];receipts:ConsentReceipt[];
 playbookAcknowledgements?:PlaybookAcknowledgement[];
};
export type FamilyAccount = {userId:string;name:string;email:string;role:'parent'|'player';athleteIds:string[]};
export type DocumentInfo = {id:string;athleteId:string|null;applicationId:string|null;name:string;kind:'photo'|'identification';type:string;size:number;createdAt:string};
export type Transfer = {athleteId:string;from:string[];to:string[];date:string;actor:string};
export type EnrollmentSnapshot = {data:EnrollmentState;revision:number;accounts:FamilyAccount[];documents:DocumentInfo[];transfers:Transfer[]};
export type FamilyMember = Pick<Athlete,'id'|'name'|'sport'|'category'|'dob'|'nationality'|'email'|'status'|'preferredName'|'phone'|'school'|'schoolClass'|'homeAddress'|'city'|'parentContacts'|'emergencyContacts'|'contact'> & {sportName:string;profile:MemberProfile;photoId?:string;teams:string[];matchSystems:{id:string;date:string;time:string;opponent:string;competition:string;systems:(MatchSystem&{understoodAt?:string})[]}[];sessions:{id:string;title:string;date:string;time:string;location:string;teamName:string;coachName?:string;createdByName?:string;duration?:number;attendance?:string}[];development:{report?:MemberProfile['report'];goals:{title:string;status:string;progress:number;dueDate:string}[];assessments:{date:string;coach:string;ratings:{name:string;score:number}[]}[]}|null;canEditContacts:boolean};
export type FamilySnapshot = {sessionComments:SessionComment[];academy:string;members:FamilyMember[];availability:Availability[];absences:Absence[];receipts:ConsentReceipt[];consents:ConsentTemplate[];applications:Pick<Application,'id'|'athleteId'|'status'|'kind'|'createdAt'|'decisionReason'>[];renewalNoticeDays:number;playbookAcknowledgements?:PlaybookAcknowledgement[]};
export function emptyEnrollment():EnrollmentState{return{config:{registrationOpen:false,minimumPlayerAge:13,renewalNoticeDays:30,capacities:{},customFields:[],consents:[]},applications:[],profiles:[],availability:[],absences:[],receipts:[],playbookAcknowledgements:[]}}
export function profileFor(state:EnrollmentState,id:string):MemberProfile{return state.profiles.find(p=>p.athleteId===id)||{athleteId:id,emergencyContacts:[],renewalDue:'',customValues:{},contactEmail:'',phone:'',address:''}}
export const capacityKey=(sportId:string,category:string)=>JSON.stringify([sportId,category]);
export function ageOn(dob:string,today=localDate()){if(!isDate(dob))return null;return Number(today.slice(0,4))-Number(dob.slice(0,4))-(today.slice(5)<dob.slice(5)?1:0)}
export function duplicates(workspace:Workspace,person:{name:string;dob:string;email?:string;sportId?:string;sport?:string},ignoreId?:string){const normalize=(v:string)=>v.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase();return workspace.athletes.filter(a=>a.id!==ignoreId&&a.sport===(person.sportId||person.sport)&&normalize(a.name)===normalize(person.name)&&((!!person.dob&&a.dob===person.dob)|| (!!person.email&&normalize(a.email)===normalize(person.email))||!person.dob||!a.dob))}
export function validateCustomValues(fields:CustomField[],sportId:string,values:Record<string,string>){const relevant=fields.filter(f=>f.sportId===sportId);for(const f of relevant){const value=values[f.id]||'';if(f.required&&!value.trim())throw Error(f.label+' is required.');if(!value)continue;if(f.type==='number'&&!Number.isFinite(Number(value)))throw Error(f.label+' must be a number.');if(f.type==='date'&&!isDate(value))throw Error(f.label+' must be a valid date.');if(f.type==='select'&&!f.options.includes(value))throw Error('Choose a valid '+f.label.toLowerCase()+'.');}return Object.fromEntries(relevant.filter(f=>values[f.id]!==undefined).map(f=>[f.id,values[f.id]]))}
export function applicationAthlete(w:Workspace,input:RegistrationInput):Athlete{const sport=w.sports.find(s=>s.id===input.sportId);if(!sport||!sport.categories.includes(input.category)||!sport.disciplines.includes(input.discipline))throw Error('Choose a valid sport, age group and position or discipline.');return{...initialAthlete(sport),name:input.name,dob:input.dob,category:input.category,discipline:input.discipline,nationality:input.nationality,email:input.email,contact:input.phone,status:input.kind==='trial'?'Trial':'Active'}}
export function renewalDate(){const d=new Date();d.setFullYear(d.getFullYear()+1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`}
export function transferChanges(previous:Workspace,next:Workspace,actor:string,date=new Date().toISOString()):Transfer[]{return next.athletes.filter(a=>previous.athletes.some(p=>p.id===a.id)).flatMap(a=>{const oldTeams=previous.teams.filter(t=>t.members.includes(a.id)),newTeams=next.teams.filter(t=>t.members.includes(a.id));if(JSON.stringify(oldTeams.map(t=>t.id).sort())===JSON.stringify(newTeams.map(t=>t.id).sort()))return[];return[{athleteId:a.id,from:oldTeams.map(t=>t.name),to:newTeams.map(t=>t.name),actor,date}]})}
