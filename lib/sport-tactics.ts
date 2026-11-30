type Point = {x:number;y:number};
export type TacticsSport = {name:string;surface:'basketball'|'pitch'|'net'|'rugby'|'gridiron'|'diamond'|'cricket'|'squash';color:string;formations:Record<string,Point[]>};
function rows(counts:number[]):Point[]{return counts.flatMap((count,row)=>Array.from({length:count},(_,i)=>({x:12+row*76/Math.max(1,counts.length-1),y:(i+1)*100/(count+1)})))}
const config=(name:string,surface:TacticsSport['surface'],color:string,shapes:Record<string,number[]>):TacticsSport=>({name,surface,color,formations:Object.fromEntries(Object.entries(shapes).map(([label,counts])=>[label,rows(counts)]))});
const sports:Record<string,TacticsSport>={
 basketball:config('Basketball','basketball','#c99c6b',{'2-1-2':[2,1,2],'1-3-1':[1,3,1],'3-out 2-in':[3,2],'5-out':[5]}),
 football:config('Football','pitch','#287449',{'4-3-3':[1,4,3,3],'4-4-2':[1,4,4,2],'3-5-2':[1,3,5,2]}),
 futsal:config('Futsal','pitch','#287f95',{'Diamond':[1,1,2,1],'2-2':[1,2,2]}),
 handball:config('Handball','pitch','#287f95',{'3-3':[1,3,3],'2-4':[1,2,4]}),
 hockey:config('Hockey','pitch','#378064',{'4-3-3':[1,4,3,3],'3-3-4':[1,3,3,4]}),
 'water-polo':config('Water polo','pitch','#247eae',{'3-3':[1,3,3],'4-2':[1,4,2]}),
 volleyball:config('Volleyball','net','#bc8150',{'Serve receive':[3,3]}),
 tennis:config('Tennis','net','#487b66',{'Singles':[1,1],'Doubles':[2,2]}),
 badminton:config('Badminton','net','#378064',{'Singles':[1,1],'Doubles':[2,2]}),
 'table-tennis':config('Table tennis','net','#285a92',{'Singles':[1,1],'Doubles':[2,2]}),
 padel:config('Padel','net','#287f95',{'Doubles':[2,2]}),
 squash:config('Squash','squash','#bb986b',{'Singles':[2]}),
 rugby:config('Rugby','rugby','#287449',{'Union (15)':[8,7],'Sevens':[3,4]}),
 'american-football':config('American football','gridiron','#287449',{'Offense':[5,4,2],'Defense':[4,3,4]}),
 cricket:config('Cricket','cricket','#52814b',{'Fielding':[1,3,4,3]}),
 baseball:config('Baseball','diamond','#52814b',{'Fielding':[2,4,3]}),
 softball:config('Softball','diamond','#52814b',{'Fielding':[2,4,3]}),
};
// Keep the established basketball starting shapes for existing playbooks.
sports.basketball.formations={
 '2-1-2':[{x:50,y:18},{x:25,y:42},{x:75,y:42},{x:35,y:70},{x:65,y:70}],
 '1-3-1':[{x:50,y:16},{x:20,y:43},{x:50,y:42},{x:80,y:43},{x:50,y:74}],
 '3-out 2-in':[{x:18,y:27},{x:50,y:16},{x:82,y:27},{x:35,y:70},{x:65,y:70}],
 '5-out':[{x:50,y:15},{x:18,y:38},{x:82,y:38},{x:30,y:72},{x:70,y:72}],
};
sports.volleyball.formations={'Serve receive':[{x:17,y:22},{x:17,y:50},{x:17,y:78},{x:38,y:22},{x:38,y:50},{x:38,y:78}]};
const diamond=[{x:50,y:85},{x:50,y:55},{x:68,y:50},{x:58,y:35},{x:32,y:50},{x:42,y:35},{x:20,y:18},{x:50,y:16},{x:80,y:18}];
sports.baseball.formations={Fielding:diamond};
sports.softball.formations={Fielding:diamond};
export function sportTactics(id:string){return sports[id]}
