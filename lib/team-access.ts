import type {Workspace} from './domain';

function mergeRecords<T extends {id:string}>(current:T[],incoming:T[],owned:(record:T)=>boolean):T[]{
 const replacements=new Map(incoming.map(record=>[record.id,record]));
 const existing=new Set(current.map(record=>record.id));
 return [...current.flatMap(record=>owned(record)?replacements.has(record.id)?[replacements.get(record.id)!]:[]:[record]),...incoming.filter(record=>!existing.has(record.id))];
}

export function assignedTeamIds(workspace:Workspace,userId:string):string[]{
 return (workspace.staffTeams?.[userId]||[]).filter(id=>workspace.teams.some(team=>team.id===id));
}

/** Construct a fresh response; never spread private academy-wide collections. */
export function teamWorkspace(workspace:Workspace,teamIds:string[]):Workspace{
 const teams=workspace.teams.filter(team=>teamIds.includes(team.id));
 const members=new Set(teams.flatMap(team=>team.members));
 const drillIds=new Set(workspace.sessions.filter(session=>teamIds.includes(session.team)).flatMap(session=>session.drillIds||[]));
 return {
  version:workspace.version,academy:workspace.academy,language:workspace.language,
  sports:workspace.sports,teams,athletes:workspace.athletes.filter(athlete=>members.has(athlete.id)),
  ...(workspace.drills?{drills:workspace.drills.filter(drill=>drillIds.has(drill.id))}:{}),
  sessions:workspace.sessions.filter(session=>teamIds.includes(session.team)).map(session=>({...session,attendance:Object.fromEntries(Object.entries(session.attendance).filter(([id])=>members.has(id)))})),
  matches:(workspace.matches||[]).filter(match=>teamIds.includes(match.team)),
 };
}

/** Merge only owned collections into the latest full workspace. */
export function mergeTeamWorkspace(current:Workspace,incoming:Workspace,userId:string):Workspace{
 const teamIds=assignedTeamIds(current,userId),visible=teamWorkspace(current,teamIds);
 const allowed=new Set(['athletes','teams','sessions','matches']);
 for(const key of new Set([...Object.keys(incoming),...Object.keys(visible)])){
  if(!allowed.has(key)&&JSON.stringify(incoming[key as keyof Workspace])!==JSON.stringify(visible[key as keyof Workspace]))throw Error('Only administrators can change academy settings and access.');
 }
 const members=new Set(visible.athletes.map(athlete=>athlete.id));
 const reject=()=>{throw Error('You can only update records belonging to your assigned teams.');};
 if(incoming.teams.some(team=>!teamIds.includes(team.id))||incoming.teams.length!==visible.teams.length)reject();
 if(incoming.athletes.some(athlete=>!members.has(athlete.id)))reject();
 if(incoming.teams.some(team=>team.members.some(id=>!members.has(id))))reject();
 if(incoming.sessions.some(session=>!teamIds.includes(session.team)||Object.keys(session.attendance).some(id=>!members.has(id))))reject();
 if((incoming.matches||[]).some(match=>!teamIds.includes(match.team)))reject();
 const outsideIds=new Set([...current.sessions.filter(s=>!teamIds.includes(s.team)).map(s=>s.id),...(current.matches||[]).filter(m=>!teamIds.includes(m.team)).map(m=>m.id)]);
 if([...incoming.sessions,...(incoming.matches||[])].some(record=>outsideIds.has(record.id)))reject();
 const retained=new Set(incoming.athletes.map(a=>a.id));
 if(current.teams.some(team=>!teamIds.includes(team.id)&&team.members.some(id=>members.has(id)&&!retained.has(id))))reject();
 const merged={...current,
  athletes:mergeRecords(current.athletes,incoming.athletes,a=>members.has(a.id)),
  teams:current.teams.map(team=>incoming.teams.find(t=>t.id===team.id)||team),
  sessions:mergeRecords(current.sessions,incoming.sessions.map(session=>({...session,attendance:{...Object.fromEntries(Object.entries(current.sessions.find(s=>s.id===session.id)?.attendance||{}).filter(([id])=>!members.has(id))),...session.attendance}})),s=>teamIds.includes(s.team)),
  matches:mergeRecords(current.matches||[],incoming.matches||[],m=>teamIds.includes(m.team)),
 };
 return merged;
}
