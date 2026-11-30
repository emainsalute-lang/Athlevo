import {sportTactics} from '@/lib/sport-tactics';

/** Shared SVG playing surface for the editor and player playback. */
export function TacticsSurface({sportId='basketball'}:{sportId?:string}){
 const sport=sportTactics(sportId)||sportTactics('basketball');
 return <g className="sport-tactics-surface">
  <rect x="8" y="8" width="744" height="414" rx="4" fill={sport.color}/>
  <g fill="none" stroke="#fff8e9" strokeWidth="2">
   <rect x="8" y="8" width="744" height="414"/>
   {sport.surface==='basketball'?<>
    <path d="M380 8V422"/><circle cx="380" cy="215" r="60"/>
    <path d="M8 140H118V290H8M752 140H642V290H752M118 140A75 75 0 0 1 118 290M642 140A75 75 0 0 0 642 290M8 70A160 160 0 0 1 8 360M752 70A160 160 0 0 0 752 360M23 190V240M737 190V240"/>
    <circle cx="38" cy="215" r="8"/><circle cx="722" cy="215" r="8"/>
   </>:sport.surface==='pitch'?<>
    <path d="M380 8V422"/><circle cx="380" cy="215" r="55"/>
    {sportId==='handball'?<path d="M8 90A125 125 0 0 1 8 340M752 90A125 125 0 0 0 752 340"/>:sportId==='hockey'?<path d="M8 105A110 110 0 0 1 8 325M752 105A110 110 0 0 0 752 325"/>:sportId==='water-polo'?<path strokeDasharray="8 6" d="M95 8V422M665 8V422"/>:<path d="M8 100H120V330H8M752 100H640V330H752M8 165H50V265H8M752 165H710V265H752"/>}
    <path strokeWidth="5" d="M8 185V245M752 185V245"/>
   </>:sport.surface==='net'?<>
    <path strokeDasharray="6 4" strokeWidth="4" d="M380 8V422"/>
    {sportId==='volleyball'?<path d="M255 8V422M505 8V422"/>:<path d="M8 55H752M8 375H752M230 55V375M530 55V375M230 215H530"/>}
   </>:sport.surface==='rugby'||sport.surface==='gridiron'?<>
    {Array.from({length:9},(_,i)=><path key={i} d={`M${82+i*74.5} 8V422`} strokeDasharray={sport.surface==='rugby'&&i%2?'8 6':undefined}/>)}
    <path strokeWidth="4" d="M40 175V255M720 175V255"/>
   </>:sport.surface==='diamond'?<>
    <path fill="#b58a60" d="M380 365L230 215L380 65L530 215Z"/>
    <path d="M380 365L35 20M380 365L725 20M200 185Q380 -30 560 185"/>
    {[{x:380,y:365},{x:230,y:215},{x:380,y:65},{x:530,y:215}].map((p,i)=><rect key={i} x={p.x-5} y={p.y-5} width="10" height="10" fill="white"/>)}
   </>:sport.surface==='cricket'?<>
    <ellipse cx="380" cy="215" rx="350" ry="195"/><rect x="310" y="190" width="140" height="50" fill="#bca57c"/><path d="M325 180V250M435 180V250"/>
   </>:<path d="M8 135H752M380 135V422M8 285H380"/>}
  </g>
 </g>;
}
