import type {Athlete} from './domain';

/** Compare names without case, accents, decorative marks or punctuation. */
export function normalizeSearch(value:string):string {
  return value.normalize('NFKD').toLocaleLowerCase().replace(/\p{M}/gu,'').replace(/\u0640/g,'')
    .replace(/[\u0622\u0623\u0625\u0671]/g,'\u0627').replace(/[\u0649\u06cc]/g,'\u064a').replace(/\u06a9/g,'\u0643').replace(/\u0629/g,'\u0647')
    .replace(/[\u0660-\u0669]/g,c=>String(c.charCodeAt(0)-0x0660)).replace(/[\u06f0-\u06f9]/g,c=>String(c.charCodeAt(0)-0x06f0))
    .replace(/[^\p{L}\p{N}]+/gu,' ').trim().replace(/\s+/g,' ');
}
function distance(a:string,b:string,limit:number):number {
  if(Math.abs(a.length-b.length)>limit)return limit+1;
  let previous=Array.from({length:b.length+1},(_,i)=>i),beforePrevious:number[]|undefined;
  for(let i=1;i<=a.length;i++){
    const row=[i];let minimum=i;
    for(let j=1;j<=b.length;j++){
      let n=Math.min(previous[j]+1,row[j-1]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));
      if(beforePrevious&&i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])n=Math.min(n,beforePrevious[j-2]+1);
      row[j]=n;minimum=Math.min(minimum,n);
    }
    if(minimum>limit)return limit+1;
    beforePrevious=previous;previous=row;
  }
  return previous[b.length];
}
function score(athlete:Athlete,query:string,tokens:string[]):number|null {
  const name=normalizeSearch(athlete.name),alias=normalizeSearch(athlete.preferredName||''),names=[name,alias].filter(Boolean);
  const compact=query.replaceAll(' ','');
  if(names.includes(query))return 0;
  if(names.some(n=>n.replaceAll(' ','')===compact))return 1;
  if(names.some(n=>n.startsWith(query)))return 2;
  if(names.some(n=>n.includes(query)))return 3;
  const nameWords=names.join(' ').split(' ');
  if(tokens.every(t=>nameWords.some(w=>w.includes(t))))return 5;
  if(names.some(n=>n.replaceAll(' ','').includes(compact)))return 6;
  const parents=athlete.parentContacts||[],emergency=athlete.emergencyContacts||[];
  const fields=[athlete.id,athlete.name,athlete.preferredName,athlete.phone,athlete.contact,athlete.email,athlete.nationality,athlete.category,athlete.discipline,athlete.number,athlete.school,...parents.flatMap(p=>[p.name,p.phone,p.alternativePhone,p.email]),...emergency.flatMap(p=>[p.name,p.phone])].filter((v):v is string=>typeof v==='string'&&!!v);
  const words=normalizeSearch(fields.join(' ')).split(' ');
  if(tokens.every(t=>words.some(w=>w.includes(t))))return 15;
  if(fields.some(f=>normalizeSearch(f).replaceAll(' ','').includes(compact)))return 16;
  let typoCost=0;
  for(const token of tokens){
    if(nameWords.some(w=>w.includes(token)))continue;
    if(token.length<4)return null;
    const limit=token.length>=7?2:1;
    const best=Math.min(...nameWords.map(w=>distance(token,w,limit)));
    if(best>limit)return null;
    typoCost+=best;
  }
  return 30+typoCost;
}
export function findRegisteredAthletes(athletes:Athlete[],input:string):Athlete[] {
  const query=normalizeSearch(input.slice(0,200));
  if(!query)return [...athletes];
  const tokens=query.split(' '),collator=new Intl.Collator(undefined,{sensitivity:'base',numeric:true});
  return athletes.map((athlete,index)=>({athlete,index,score:score(athlete,query,tokens)}))
    .filter((match):match is typeof match&{score:number}=>match.score!==null)
    .sort((a,b)=>a.score-b.score||collator.compare(a.athlete.name,b.athlete.name)||a.index-b.index).map(m=>m.athlete);
}

export function getAthleteRosterResults(athletes:Athlete[],input:string,filters:{sport:string;category:string;status:string}):Athlete[] {
  const searching=!!input.trim();
  const results=searching?findRegisteredAthletes(athletes,input):[...athletes].reverse();
  return results.filter(athlete=>searching||(!filters.sport||athlete.sport===filters.sport)&&(!filters.category||athlete.category===filters.category)&&(!filters.status||athlete.status===filters.status));
}
