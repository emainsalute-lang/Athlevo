import {emptyWorkspace,workspaceSchema,type Snapshot,type Workspace} from './domain';
import {mergeTeamWorkspace,teamWorkspace} from './team-access';
import {emptyEnrollment,profileFor,type MemberProfile,type FamilyMember} from './enrollment';
import {canAccessSession} from './session-feedback';

export type FirebaseAccount={id:string;name:string;email:string;role:'admin'|'coach'|'viewer'|'parent'|'player';teamIds:string[];athleteIds:string[];workspaceMode?:'shared'};
export const blankFirebaseWorkspace=():Snapshot=>({data:{...emptyWorkspace(),academy:'Athlevo'},revision:0,updatedAt:new Date(0).toISOString()});

export function combineTeamSnapshots(snapshots:Snapshot[],catalog?:{academy:string;sports:Workspace['sports'];language?:Workspace['language']}):Snapshot{
 const blank=blankFirebaseWorkspace(),data=blank.data;
 if(catalog)Object.assign(data,catalog);
 for(const key of ['athletes','teams','sessions','matches','drills'] as const){
  if(key==='drills'&&!snapshots.some(snapshot=>snapshot.data.drills!==undefined))continue;
  const records=new Map<string,{id:string}>();
  for(const snapshot of [...snapshots].sort((a,b)=>a.updatedAt.localeCompare(b.updatedAt)))for(const record of snapshot.data[key]||[])records.set(record.id,record);
  Object.assign(data,{[key]:[...records.values()]});
 }
 return {data,revision:snapshots.reduce((sum,s)=>sum+s.revision,0),updatedAt:snapshots.map(s=>s.updatedAt).sort().at(-1)||blank.updatedAt};
}

export function applyTeamProjection(workspace:Workspace,projection:Snapshot,teamId:string){
 const scoped=teamWorkspace(workspace,[teamId]);
 // Coaches cannot change the academy catalog or the membership of another team.
 const projectedIds=new Set(projection.data.athletes.map(athlete=>athlete.id));
 const incoming={...projection.data,
  // Removing a roster membership must not erase the academy's player record.
  athletes:[...projection.data.athletes,...scoped.athletes.filter(athlete=>!projectedIds.has(athlete.id))],
  sports:scoped.sports,academy:scoped.academy,language:scoped.language,drills:scoped.drills};
 const merged=mergeTeamWorkspace({...workspace,staffTeams:{...workspace.staffTeams,__projection__:[teamId]}},incoming,'__projection__');
 merged.staffTeams=workspace.staffTeams;
 return workspaceSchema.parse(merged);
}

export function firebaseFamilyMember(workspace:Workspace,id:string,details?:MemberProfile):FamilyMember|undefined{
 const athlete=workspace.athletes.find(a=>a.id===id);if(!athlete)return;
 const groups=workspace.teams.filter(t=>t.members.includes(id)),profile=details||profileFor(emptyEnrollment(),id);
 return {
  id:athlete.id,name:athlete.name,sport:athlete.sport,sportName:workspace.sports.find(s=>s.id===athlete.sport)?.name||'',category:athlete.category,
  dob:athlete.dob,nationality:athlete.nationality,email:athlete.email,status:athlete.status,preferredName:athlete.preferredName,phone:athlete.phone,
  school:athlete.school,schoolClass:athlete.schoolClass,homeAddress:athlete.homeAddress,city:athlete.city,parentContacts:athlete.parentContacts,emergencyContacts:athlete.emergencyContacts,contact:athlete.contact,
  profile:{...profile,customValues:{},trial:undefined,report:profile.report?.shared?profile.report:undefined},photoId:athlete.photoId,teams:groups.map(t=>t.name),canEditContacts:false,
  matchSystems:(workspace.matches||[]).filter(match=>groups.some(t=>t.id===match.team)).map(match=>({id:match.id,date:match.date,time:match.time,opponent:match.opponent,competition:match.competition,systems:(match.systems||[]).filter(s=>s.published)})).filter(match=>match.systems.length>0),
  sessions:workspace.sessions.filter(session=>canAccessSession(session,workspace,id)).map(session=>({id:session.id,title:session.title,date:session.date,time:session.time,location:session.location,teamName:groups.find(t=>t.id===session.team)?.name||'',coachName:session.coach,createdByName:session.createdBy?.name,duration:session.duration,attendance:session.attendance[id]})),
  development:profile.report?.shared?{report:profile.report,goals:(athlete.goals||[]).map(g=>({title:g.title,status:g.status,progress:g.progress,dueDate:g.dueDate})),assessments:(athlete.assessments||[]).map(a=>({date:a.date,coach:a.coach,ratings:a.ratings}))}:null,
 };
}
