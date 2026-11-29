'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Maximize, Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react';
import type { MatchSystem } from '@/lib/domain';
import { reconcileTacticsSteps } from '@/lib/tactics-playbook';

const speeds=[0.25,0.5,0.75,1,1.5];
const actionLabels:Record<string,string>={movement:'Movement',cut:'Cut',pass:'Pass',screen:'Screen',dribble:'Dribble',shot:'Shot',defense:'Defensive rotation'};
type TimelineEntry={step:NonNullable<MatchSystem['steps']>[number];arrow:MatchSystem['arrows'][number];start:number;end:number};
type Point={x:number;y:number};

function timelineFor(system:MatchSystem):TimelineEntry[] {
  let time=0;
  return reconcileTacticsSteps(system).map(step=>{
    const arrow=system.arrows.find(line=>line.id===step.arrowId);
    if(!arrow)return null;
    const entry={step,arrow,start:time,end:time+step.duration};
    time=entry.end;
    return entry;
  }).filter((entry):entry is TimelineEntry=>entry!==null);
}

function stateAt(system:MatchSystem,timeline:TimelineEntry[],time:number) {
  const positions=new Map(system.players.map(player=>[player.id,{x:player.x,y:player.y}]));
  const first=timeline[0],holder=first?.step.playerId;
  let ball:Point=system.players.find(player=>player.id===holder)||system.players[0]||{x:50,y:50};
  let current=timeline[timeline.length-1];
  for(const entry of timeline){
    const {step,arrow,start,end}=entry;
    if(time<start){current=entry;break;}
    current=entry;
    const progress=Math.max(0,Math.min(1,(time-start)/step.duration));
    const playerId=step.playerId;
    const center={x:(arrow.from.x+arrow.to.x)/2,y:(arrow.from.y+arrow.to.y)/2};
    const target=step.kind==='screen'?center:arrow.to;
    if(playerId&&positions.has(playerId)){
      if(step.kind==='movement'||step.kind==='cut'||step.kind==='dribble'||step.kind==='defense'||step.kind==='screen'){
        positions.set(playerId,{x:arrow.from.x+(target.x-arrow.from.x)*progress,y:arrow.from.y+(target.y-arrow.from.y)*progress});
      }else if(time<end)positions.set(playerId,arrow.from);
      if(time>=end&&step.kind==='screen')positions.set(playerId,center);
      if(time>=end&&(step.kind==='movement'||step.kind==='cut'||step.kind==='dribble'||step.kind==='defense'))positions.set(playerId,arrow.to);
    }
    if(step.kind==='pass'||step.kind==='shot'){
      ball={x:arrow.from.x+(arrow.to.x-arrow.from.x)*progress,y:arrow.from.y+(arrow.to.y-arrow.from.y)*progress};
    }else if(step.kind==='dribble'){
      const actor=positions.get(playerId||'')||arrow.from;
      ball={x:actor.x,y:actor.y-2-Math.abs(Math.sin(progress*Math.PI*4))*2.5};
    }else if(playerId){
      ball=positions.get(playerId)||ball;
    }
    if(time<end)break;
  }
  const player=timeline.find(entry=>time>=entry.start&&time<entry.end)?.step.playerId;
  return {positions,ball,current,player};
}

function formatTime(seconds:number) {
  return `${Math.floor(seconds/60)}:${String(Math.floor(seconds%60)).padStart(2,'0')}.${String(Math.floor(seconds*10)%10)}`;
}

export function AnimatedPlaybook({system,athleteId,athleteName,understood=false,onUnderstood,showAcknowledge=false}:{system:MatchSystem;athleteId?:string;athleteName?:string;understood?:boolean;onUnderstood?:()=>void;showAcknowledge?:boolean}) {
  const timeline=useMemo(()=>timelineFor(system),[system]);
  const total=timeline[timeline.length-1]?.end||0;
  const [playhead,setPlayhead]=useState(0),[playing,setPlaying]=useState(false),[speed,setSpeed]=useState(0.5),[stepMode,setStepMode]=useState(true),[roleOnly,setRoleOnly]=useState(!!athleteId),[fullscreenError,setFullscreenError]=useState('');
  const timeRef=useRef(0),containerRef=useRef<HTMLDivElement>(null);
  useEffect(()=>{timeRef.current=playhead},[playhead]);
  useEffect(()=>{
    if(!playing||total<=0)return;
    const timer=window.setInterval(()=>{
      const before=timeRef.current;
      let next=Math.min(total,before+0.05*speed);
      const previousIndex=timeline.findIndex(entry=>before>=entry.start&&before<entry.end);
      const nextIndex=timeline.findIndex(entry=>next>=entry.start&&next<entry.end);
      if(stepMode&&previousIndex>=0&&nextIndex>=0&&nextIndex!==previousIndex){
        next=timeline[previousIndex].end;
        setPlaying(false);
      }
      timeRef.current=next;
      setPlayhead(next);
      if(next>=total)setPlaying(false);
    },50);
    return()=>window.clearInterval(timer);
  },[playing,speed,stepMode,total,timeline]);
  const active=stateAt(system,timeline,playhead);
  const foundIndex=timeline.findIndex(entry=>playhead>=entry.start&&playhead<entry.end);
  const activeIndex=foundIndex>=0?foundIndex:Math.max(0,timeline.length-1);
  const rolePlayer=system.players.find(player=>player.id===athleteId);
  const roleSteps=timeline.filter(entry=>entry.step.playerId===athleteId||entry.step.targetPlayerId===athleteId);
  const visibleSteps=roleOnly&&athleteId?roleSteps:timeline;
  const currentStep=timeline[activeIndex]?.step;
  const currentEntry=timeline[activeIndex];
  const activeRole=currentStep?.playerId===athleteId?'Your action':currentStep?.targetPlayerId===athleteId?'Your receive':'Team action';
  const play=()=>{if(playhead>=total){timeRef.current=0;setPlayhead(0)}setPlaying(true)};
  const seekStep=(index:number)=>{const entry=timeline[Math.max(0,Math.min(index,timeline.length-1))];if(!entry)return;setPlaying(false);timeRef.current=entry.start;setPlayhead(entry.start)};
  async function fullscreen(){
    setFullscreenError('');
    try{if(!document.fullscreenElement)await containerRef.current?.requestFullscreen();else await document.exitFullscreen()}
    catch{setFullscreenError('Fullscreen is unavailable in this browser.')}
  }
  const px=(value:number)=>value*7.6,py=(value:number)=>value*4.3;

  return <section className="animated-playbook" ref={containerRef} aria-label={`Animated play ${system.name}`}>
    {athleteId&&<div className="playbook-role-card"><strong>{athleteName||rolePlayer?.name||'Player'}{rolePlayer?.number?` · #${rolePlayer.number}`:''}</strong><span>{rolePlayer?`Tactical position: ${rolePlayer.x.toFixed(0)}% from the left, ${rolePlayer.y.toFixed(0)}% from the top.`:'No player marker is assigned to this system yet.'}</span></div>}
    <div className="basketball-court-wrap playbook-court-wrap">
      <svg className="basketball-court animated-court" viewBox="0 0 760 430" role="img" aria-label="Animated basketball play">
        <rect x="8" y="8" width="744" height="414" rx="4" className="court-floor"/>
        <g className="court-lines"><line x1="380" y1="8" x2="380" y2="422"/><circle cx="380" cy="215" r="60"/><rect x="8" y="140" width="110" height="150"/><rect x="642" y="140" width="110" height="150"/><path d="M118 140 A75 75 0 0 1 118 290"/><path d="M642 140 A75 75 0 0 0 642 290"/><path d="M8 70 A160 160 0 0 1 8 360"/><path d="M752 70 A160 160 0 0 0 752 360"/><line x1="23" y1="190" x2="23" y2="240"/><line x1="737" y1="190" x2="737" y2="240"/><circle cx="38" cy="215" r="8"/><circle cx="722" cy="215" r="8"/></g>
        {system.arrows.map(arrow=><line key={arrow.id} className={`playbook-route ${arrow.kind}`} x1={px(arrow.from.x)} y1={py(arrow.from.y)} x2={px(arrow.to.x)} y2={py(arrow.to.y)}/>)}
        {system.players.map(player=>{
          const point=active.positions.get(player.id)||{x:player.x,y:player.y};
          const highlighted=!athleteId||!roleOnly||player.id===athleteId||currentStep?.playerId===player.id||currentStep?.targetPlayerId===player.id;
          return <g key={player.id} className={`playbook-player ${highlighted?'highlighted':'dimmed'} ${player.id===athleteId?'my-role':''}`} transform={`translate(${px(point.x)} ${py(point.y)})`}>
            <circle r="18"/><text className="player-number" textAnchor="middle" dominantBaseline="central">{player.number||'?'}</text><text className="player-name" textAnchor="middle" y="30">{player.name}</text>
          </g>;
        })}
        <g className="playbook-ball" transform={`translate(${px(active.ball.x)} ${py(active.ball.y)})`}><circle r="8"/><path d="M-7 0H7M0-7V7M-5-5L5 5M5-5L-5 5"/></g>
      </svg>
    </div>
    <div className="playbook-controls">
      <div className="playbook-control-buttons">
        <button type="button" className="secondary" onClick={()=>setPlaying(false)} disabled={!playing}><Pause size={15}/>Pause</button>
        <button type="button" className="primary" onClick={play} disabled={!timeline.length||playing}><Play size={15}/>Play</button>
        <button type="button" className="secondary" onClick={()=>{setPlaying(false);timeRef.current=0;setPlayhead(0)}}><RotateCcw size={15}/>Replay</button>
        <button type="button" className="secondary" onClick={()=>void fullscreen()}><Maximize size={15}/>Fullscreen</button>
        <button type="button" className="secondary" aria-label="Previous step" onClick={()=>seekStep(activeIndex-1)} disabled={!timeline.length||activeIndex===0}><SkipBack size={15}/></button>
        <button type="button" className="secondary" aria-label="Next step" onClick={()=>seekStep(activeIndex+1)} disabled={!timeline.length||activeIndex>=timeline.length-1}><SkipForward size={15}/></button>
      </div>
      <label className="playbook-speed">Speed<select value={speed} onChange={event=>setSpeed(Number(event.target.value))}>{speeds.map(value=><option key={value} value={value}>{value}×</option>)}</select></label>
      <label className="check"><input type="checkbox" checked={stepMode} onChange={event=>setStepMode(event.target.checked)}/>Pause between steps</label>
      {athleteId&&<div className="playbook-view-toggle" role="group" aria-label="Player view">{[['team','Full Team View'],['role','My Role View']].map(([value,label])=><button type="button" key={value} className={(roleOnly?value==='role':value==='team')?'selected':''} aria-pressed={roleOnly?value==='role':value==='team'} onClick={()=>setRoleOnly(value==='role')}>{label}</button>)}</div>}
      <label className="playbook-timeline"><span>{formatTime(playhead)}</span><input aria-label="Play timeline" type="range" min={0} max={Math.max(total,0.1)} step={0.05} value={Math.min(playhead,total||0.1)} onChange={event=>{const value=Number(event.target.value);timeRef.current=value;setPlayhead(value);setPlaying(false)}}/><span>{formatTime(total)}</span></label>
    </div>
    {fullscreenError&&<p className="form-error" role="alert">{fullscreenError}</p>}
    {currentStep&&<article className="playbook-current-step" aria-live="polite">
      <small>Step {activeIndex+1} of {timeline.length} · {activeRole} · {actionLabels[currentStep.kind]}</small>
      <h4>{currentEntry?.step.playerId?system.players.find(player=>player.id===currentStep.playerId)?.name||'Player':'Team action'}</h4>
      {currentStep.playerId===athleteId&&<><p><strong>With the ball:</strong> {currentStep.withBall}</p><p><strong>Without the ball:</strong> {currentStep.withoutBall}</p></>}
      {currentStep.targetPlayerId===athleteId&&<p>{currentStep.receiverInstruction}</p>}
      {currentStep.playerId!==athleteId&&currentStep.targetPlayerId!==athleteId&&<p>{currentStep.withBall}</p>}
    </article>}
    <div className="playbook-step-list"><h4>{roleOnly&&athleteId?'Your assigned steps':'Play instructions'}</h4>{visibleSteps.length?visibleSteps.map(entry=><button type="button" key={entry.step.id} className={entry.step.id===currentStep?.id?'selected':''} onClick={()=>seekStep(timeline.indexOf(entry))}><span>Step {entry.step.order+1} · {actionLabels[entry.step.kind]}</span><strong>{system.players.find(player=>player.id===entry.step.playerId)?.name||'Unassigned'}</strong></button>):<p>{athleteId?'No actions are assigned to your role yet.':'Draw arrows on the coaching board to generate play steps.'}</p>}</div>
    {showAcknowledge&&<div className="playbook-acknowledge">{understood?<p className="notice" role="status">You marked this play as understood.</p>:<button type="button" className="secondary" onClick={onUnderstood}>Mark play as understood</button>}</div>}
  </section>;
}
