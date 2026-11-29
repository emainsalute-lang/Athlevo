'use client';

import { useEffect, useId, useRef, useState, type PointerEvent } from 'react';
import { Activity, ArrowDownLeft, ArrowUpRight, ChevronDown, ChevronUp, Move, Minus, Play, Plus, Shield, Target, Trash2 } from 'lucide-react';
import type { Athlete, MatchSystem } from '@/lib/domain';
import { uid } from '@/lib/domain';
import { reconcileTacticsSteps } from '@/lib/tactics-playbook';
import { AnimatedPlaybook } from './animated-playbook';

type Tool = 'move' | MatchSystem['arrows'][number]['kind'];
const formations: Record<string, Array<{x:number;y:number}>> = {
  '2-1-2': [{x:50,y:18},{x:25,y:42},{x:75,y:42},{x:35,y:70},{x:65,y:70}],
  '1-3-1': [{x:50,y:16},{x:20,y:43},{x:50,y:42},{x:80,y:43},{x:50,y:74}],
  '3-out 2-in': [{x:18,y:27},{x:50,y:16},{x:82,y:27},{x:35,y:70},{x:65,y:70}],
  '5-out': [{x:50,y:15},{x:18,y:38},{x:82,y:38},{x:30,y:72},{x:70,y:72}],
};
const lineMeanings:Record<Exclude<Tool,'move'>,{label:string;meaning:string}> = {
  movement:{label:'Red · Movement',meaning:'Player cut or run; arrow shows the route.'},
  cut:{label:'Teal · Cut',meaning:'A timed cut through space; the arrow shows the route.'},
  pass:{label:'Green · Pass',meaning:'Ball pass; arrow points to the receiver.'},
  screen:{label:'Blue · Screen',meaning:'Stationary screen; end bars mark the screener.'},
  dribble:{label:'Orange · Dribble',meaning:'Player dribbling; dotted arrow shows the path.'},
  shot:{label:'Purple · Shot',meaning:'Shot attempt; dash-dot line shows the ball path.'},
  defense:{label:'Gray · Defense',meaning:'Defensive slide, rotation, or coverage.'},
};

export function BasketballTacticsBoard({system,onChange,roster,readOnly=false}:{system:MatchSystem;onChange?:(value:MatchSystem)=>void;roster:Athlete[];readOnly?:boolean}) {
  const [tool,setTool]=useState<Tool>('move');
  const [drawStart,setDrawStart]=useState<{x:number;y:number}|null>(null);
  const [moving,setMoving]=useState('');
  const [newPlayer,setNewPlayer]=useState('');
  const [preview,setPreview]=useState(false);
  const svgRef=useRef<SVGSVGElement>(null);
  const markerId=useId().replace(/:/g,'');
  const update=(patch:Partial<MatchSystem>)=>{
    let next={...system,...patch};
    if(patch.arrows||patch.players)next={...next,steps:reconcileTacticsSteps(next)};
    onChange?.(next);
  };
  useEffect(()=>{
    if(!readOnly&&system.arrows.length&&system.steps===undefined)onChange?.({...system,steps:reconcileTacticsSteps(system)});
  },[system.id]);
  const steps=system.steps||reconcileTacticsSteps(system);
  function updateStep(id:string,patch:Partial<NonNullable<MatchSystem['steps']>[number]>){
    update({steps:steps.map(step=>step.id===id?{...step,...patch}:step)});
  }
  function moveStep(index:number,offset:-1|1){
    const target=index+offset;
    if(target<0||target>=steps.length)return;
    const ordered=[...steps];
    [ordered[index],ordered[target]]=[ordered[target],ordered[index]];
    update({steps:ordered.map((step,order)=>({...step,order}))});
  }
  function updateActionKind(stepId:string,kind:NonNullable<MatchSystem['steps']>[number]['kind']){
    const step=steps.find(item=>item.id===stepId);
    if(!step)return;
    update({arrows:system.arrows.map(arrow=>arrow.id===step.arrowId?{...arrow,kind}:arrow),steps:steps.map(item=>item.id===stepId?{...item,kind}:item)});
  }
  const pointFromEvent=(event:PointerEvent<SVGSVGElement>)=>{
    const bounds=event.currentTarget.getBoundingClientRect();
    return {x:Math.max(0,Math.min(100,Math.round((event.clientX-bounds.left)/bounds.width*1000)/10)),y:Math.max(0,Math.min(100,Math.round((event.clientY-bounds.top)/bounds.height*1000)/10))};
  };
  function pointerDown(event:PointerEvent<SVGSVGElement>){
    if(readOnly||tool==='move'||(event.target as Element).closest('[data-player], .tactics-arrow'))return;
    const point=pointFromEvent(event);
    if(!drawStart){setDrawStart(point);return;}
    if(system.arrows.length>=50){setDrawStart(null);return;}
    update({arrows:[...system.arrows,{id:uid(),from:drawStart,to:point,kind:tool}]});
    setDrawStart(null);
  }
  function pointerMove(event:PointerEvent<SVGSVGElement>){
    if(readOnly||!moving)return;
    const point=pointFromEvent(event);
    update({players:system.players.map(player=>player.id===moving?{...player,...point}:player)});
  }
  function addPlayer(){
    const athlete=roster.find(a=>a.id===newPlayer);
    if(!athlete)return;
    const point=formations['2-1-2'][system.players.length%5];
    update({players:[...system.players,{id:athlete.id,name:athlete.name,number:athlete.number||String(system.players.length+1),...point}]});
    setNewPlayer('');
  }
  function applyFormation(name:string){
    const positions=formations[name];
    if(positions)update({players:system.players.map((player,index)=>({...player,...positions[index%positions.length]}))});
  }
  const available=roster.filter(a=>!system.players.some(p=>p.id===a.id));
  const px=(value:number)=>value*7.6, py=(value:number)=>value*4.3;

  return <section className={'basketball-board '+(readOnly?'read-only':'')} aria-label="Basketball tactics board">
    {!readOnly&&<div className="basketball-board-tools">
      <label>Starting shape<select aria-label="Starting shape" defaultValue="2-1-2" onChange={event=>applyFormation(event.target.value)}>{Object.keys(formations).map(name=><option key={name}>{name}</option>)}</select></label>
      <div className="basketball-board-toolset" role="group" aria-label="Board tools">
        <button type="button" className={tool==='move'?'selected':''} aria-pressed={tool==='move'} onClick={()=>{setTool('move');setDrawStart(null)}}><Move size={15}/>Move players</button>
        <button type="button" className={tool==='movement'?'selected':''} aria-pressed={tool==='movement'} onClick={()=>{setTool('movement');setDrawStart(null)}}><span className="tactics-line-swatch movement"/><ArrowUpRight size={15}/>Movement</button>
        <button type="button" className={tool==='cut'?'selected':''} aria-pressed={tool==='cut'} onClick={()=>{setTool('cut');setDrawStart(null)}}><span className="tactics-line-swatch cut"/><ArrowUpRight size={15}/>Cut</button>
        <button type="button" className={tool==='pass'?'selected':''} aria-pressed={tool==='pass'} onClick={()=>{setTool('pass');setDrawStart(null)}}><span className="tactics-line-swatch pass"/><ArrowDownLeft size={15}/>Pass</button>
        <button type="button" className={tool==='screen'?'selected':''} aria-pressed={tool==='screen'} onClick={()=>{setTool('screen');setDrawStart(null)}}><span className="tactics-line-swatch screen"/><Minus size={15}/>Screen</button>
        <button type="button" className={tool==='dribble'?'selected':''} aria-pressed={tool==='dribble'} onClick={()=>{setTool('dribble');setDrawStart(null)}}><span className="tactics-line-swatch dribble"/><Activity size={15}/>Dribble</button>
        <button type="button" className={tool==='shot'?'selected':''} aria-pressed={tool==='shot'} onClick={()=>{setTool('shot');setDrawStart(null)}}><span className="tactics-line-swatch shot"/><Target size={15}/>Shot</button>
        <button type="button" className={tool==='defense'?'selected':''} aria-pressed={tool==='defense'} onClick={()=>{setTool('defense');setDrawStart(null)}}><span className="tactics-line-swatch defense"/><Shield size={15}/>Defense</button>
        <button type="button" className="icon-button" aria-label="Undo last arrow" disabled={!system.arrows.length} onClick={()=>update({arrows:system.arrows.slice(0,-1)})}><Trash2 size={15}/>Clear last arrow</button>
      </div>
      <p className="basketball-board-hint">{tool==='move'?'Drag players to set their positions.':drawStart?`Choose the end point for this ${lineMeanings[tool].label.split(' · ')[1].toLowerCase()} line.`:`Choose a line type, then click its start and end points on the court.`}</p>
    </div>}
    <div className="basketball-court-wrap">
      <svg ref={svgRef} className="basketball-court" viewBox="0 0 760 430" role="img" aria-label={readOnly?'Basketball tactics board':'Editable basketball tactics board'} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={()=>setMoving('')} onPointerLeave={()=>setMoving('')}>
        <defs>
          <marker id={markerId} markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L0,6 L7,3 z" fill="context-stroke"/></marker>
        </defs>
        <rect x="8" y="8" width="744" height="414" rx="4" className="court-floor"/>
        <g className="court-lines">
          <line x1="380" y1="8" x2="380" y2="422"/>
          <circle cx="380" cy="215" r="60"/>
          <rect x="8" y="140" width="110" height="150"/><rect x="642" y="140" width="110" height="150"/>
          <path d="M118 140 A75 75 0 0 1 118 290"/><path d="M642 140 A75 75 0 0 0 642 290"/>
          <path d="M8 70 A160 160 0 0 1 8 360"/><path d="M752 70 A160 160 0 0 0 752 360"/>
          <line x1="23" y1="190" x2="23" y2="240"/><line x1="737" y1="190" x2="737" y2="240"/>
          <circle cx="38" cy="215" r="8"/><circle cx="722" cy="215" r="8"/>
        </g>
        {system.arrows.map(arrow=>{
          const x1=px(arrow.from.x),y1=py(arrow.from.y),x2=px(arrow.to.x),y2=py(arrow.to.y);
          const length=Math.hypot(x2-x1,y2-y1)||1,capX=(y2-y1)/length*9,capY=-(x2-x1)/length*9;
          const meaning=lineMeanings[arrow.kind];
          return <g key={arrow.id} className={'tactics-arrow '+arrow.kind} onClick={event=>{if(readOnly)return;event.stopPropagation();update({arrows:system.arrows.filter(a=>a.id!==arrow.id)})}}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} markerEnd={arrow.kind==='screen'?undefined:`url(#${markerId})`}/>
            {arrow.kind==='screen'&&<g className="screen-caps"><line x1={x1-capX} y1={y1-capY} x2={x1+capX} y2={y1+capY}/><line x1={x2-capX} y1={y2-capY} x2={x2+capX} y2={y2+capY}/></g>}
            <title>{meaning.label}: {meaning.meaning}{readOnly?'':' Select line to remove.'}</title>
          </g>;
        })}
        {drawStart&&!readOnly&&<circle className="tactics-draw-start" cx={px(drawStart.x)} cy={py(drawStart.y)} r="7"/>}
        {system.players.map(player=><g key={player.id} data-player={player.id} className={'tactics-player '+(moving===player.id?'dragging':'')} transform={`translate(${px(player.x)} ${py(player.y)})`} onPointerDown={event=>{if(readOnly||tool!=='move')return;event.stopPropagation();setMoving(player.id);svgRef.current?.setPointerCapture(event.pointerId)}}>
          <circle r="18"/><text className="player-number" textAnchor="middle" dominantBaseline="central">{player.number||player.name.slice(0,2).toUpperCase()}</text>
          <text className="player-name" textAnchor="middle" y="30">{player.name}</text>
        </g>)}
      </svg>
    </div>
    <div className="basketball-line-legend" aria-label="Line color meanings">
      {Object.entries(lineMeanings).map(([kind,meaning])=><div key={kind}><span className={'tactics-line-swatch '+kind}/><span><strong>{meaning.label}</strong><small>{meaning.meaning}</small></span></div>)}
    </div>
    {!readOnly&&<div className="basketball-board-players">
      <div className="basketball-roster-add"><label htmlFor={'add-player-'+system.id}>Add roster player</label><select id={'add-player-'+system.id} value={newPlayer} onChange={event=>setNewPlayer(event.target.value)}><option value="">Choose a player</option>{available.map(a=><option key={a.id} value={a.id}>{a.name}</option>)}</select><button type="button" className="secondary" disabled={!newPlayer||system.players.length>=20} onClick={addPlayer}><Plus size={15}/>Add player</button></div>
      <div className="basketball-player-list">{system.players.map(player=><div className="basketball-player-edit" key={player.id}>
        <label>Player name<input aria-label="Player name" maxLength={150} value={player.name} onChange={event=>update({players:system.players.map(p=>p.id===player.id?{...p,name:event.target.value}:p)})}/></label>
        <label>Number<input aria-label={'Number for '+player.name} maxLength={10} value={player.number} onChange={event=>update({players:system.players.map(p=>p.id===player.id?{...p,number:event.target.value}:p)})}/></label>
        <button type="button" className="icon-button" aria-label={'Remove '+player.name} onClick={()=>update({players:system.players.filter(p=>p.id!==player.id)})}><Trash2 size={15}/></button>
      </div>)}</div>
      {drawStart&&<button type="button" className="text-link" onClick={()=>setDrawStart(null)}>Cancel arrow</button>}
    </div>}
    {!readOnly&&<section className="tactics-timeline-editor">
      <div className="panel-title"><div><h3>Automatic play timeline</h3><p>Actions are assigned to the nearest player on the drawing. Review the order, role, timing, and instructions.</p></div><button type="button" className="secondary" disabled={!steps.length} onClick={()=>setPreview(value=>!value)}><Play size={15}/>{preview?'Close preview':'Preview play'}</button></div>
      {steps.length?steps.map((step,index)=>{
        const actor=system.players.find(player=>player.id===step.playerId);
        const arrow=system.arrows.find(line=>line.id===step.arrowId);
        return <article className="tactics-step-editor" key={step.id}>
          <div className="tactics-step-heading"><strong>Step {index+1} · {lineMeanings[step.kind].label.split(' · ')[1]}</strong><span>{actor?.name||'Player unassigned'}</span><div><button type="button" className="icon-button" aria-label="Move step up" disabled={index===0} onClick={()=>moveStep(index,-1)}><ChevronUp size={16}/></button><button type="button" className="icon-button" aria-label="Move step down" disabled={index===steps.length-1} onClick={()=>moveStep(index,1)}><ChevronDown size={16}/></button></div></div>
          <div className="tactics-step-fields">
            <label>Action<select value={step.kind} onChange={event=>updateActionKind(step.id,event.target.value as typeof step.kind)}>{Object.entries(lineMeanings).map(([kind,value])=><option key={kind} value={kind}>{value.label.split(' · ')[1]}</option>)}</select></label>
            <label>Player<select value={step.playerId||''} onChange={event=>updateStep(step.id,{playerId:event.target.value})}><option value="">Unassigned</option>{system.players.map(player=><option key={player.id} value={player.id}>{player.name} · #{player.number}</option>)}</select></label>
            {step.kind==='pass'&&<label>Receiver<select value={step.targetPlayerId||''} onChange={event=>updateStep(step.id,{targetPlayerId:event.target.value||undefined})}><option value="">Choose receiver</option>{system.players.filter(player=>player.id!==step.playerId).map(player=><option key={player.id} value={player.id}>{player.name} · #{player.number}</option>)}</select></label>}
            <label>Duration (seconds)<input type="number" min={0.5} max={30} step={0.5} value={step.duration} onChange={event=>updateStep(step.id,{duration:Number(event.target.value)||0.5})}/></label>
            <label className="wide">With the ball<textarea rows={2} maxLength={600} value={step.withBall} onChange={event=>updateStep(step.id,{withBall:event.target.value})}/></label>
            <label className="wide">Without the ball<textarea rows={2} maxLength={600} value={step.withoutBall} onChange={event=>updateStep(step.id,{withoutBall:event.target.value})}/></label>
            {step.kind==='pass'&&<label className="wide">Receiver instruction<textarea rows={2} maxLength={600} value={step.receiverInstruction} onChange={event=>updateStep(step.id,{receiverInstruction:event.target.value})}/></label>}
          </div>
          {!arrow&&<p className="form-error">This action no longer has a matching drawn line.</p>}
        </article>;
      }):<p className="muted">Draw an action on the court to create the first timeline step.</p>}
      {preview&&<AnimatedPlaybook system={system} />}
    </section>}
  </section>;
}
