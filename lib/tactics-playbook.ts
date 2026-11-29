import type { MatchSystem } from './domain';

export type TacticsStep = NonNullable<MatchSystem['steps']>[number];

const distance = (a:{x:number;y:number},b:{x:number;y:number}) => Math.hypot(a.x-b.x,a.y-b.y);

function nearestPlayer(system:MatchSystem,point:{x:number;y:number},excludeId='') {
  return system.players
    .filter(player=>player.id!==excludeId)
    .sort((a,b)=>distance(a,point)-distance(b,point))[0];
}

function suggestedInstructions(kind:TacticsStep['kind'],playerName:string,targetName?:string) {
  const action={
    movement:'Move along the drawn route and arrive balanced.',
    cut:'Time your cut through the drawn lane and show your hands.',
    pass:`Pass to ${targetName||'the receiver'} at the marked destination.`,
    screen:'Set a solid screen at the marked point, stay still, then roll or pop.',
    dribble:'Dribble along the drawn route with your eyes up.',
    shot:'Set your feet and shoot from the marked spot.',
    defense:'Rotate or slide along the drawn route and communicate.'
  }[kind];
  const withBall=kind==='pass'||kind==='dribble'||kind==='shot'
    ?action
    :`${playerName}: ${action}`;
  const withoutBall={
    movement:'Keep spacing, read the defender, and be ready to receive.',
    cut:'Make the cut on the cue, clear the lane if the pass is unavailable, then relocate.',
    pass:'After passing, relocate to open space and prepare for the return pass.',
    screen:'Arrive on time, hold the screen, then roll to the basket or pop to space.',
    dribble:'Maintain spacing, present a passing lane, and prepare for the next action.',
    shot:'Be ready to rebound or retreat into defensive transition.',
    defense:'Help the teammate in need, recover to your assignment, and call the switch.'
  }[kind];
  return {withBall,withoutBall,receiverInstruction:`${targetName||'Receiver'}: Show a target, catch the pass in stride, and continue the play.`};
}

export function generateTacticsSteps(system:MatchSystem):TacticsStep[] {
  return system.arrows.map((arrow,order)=>{
    const assignmentPoint=arrow.kind==='screen'
      ?{x:(arrow.from.x+arrow.to.x)/2,y:(arrow.from.y+arrow.to.y)/2}
      :arrow.from;
    const player=nearestPlayer(system,assignmentPoint);
    const target=arrow.kind==='pass'?nearestPlayer(system,arrow.to,player?.id):undefined;
    const instructions=suggestedInstructions(arrow.kind,player?.name||'Player',target?.name);
    return {
      id:arrow.id,arrowId:arrow.id,kind:arrow.kind,order,
      playerId:player?.id||'',targetPlayerId:target?.id,
      duration:3, ...instructions
    };
  });
}

export function reconcileTacticsSteps(system:MatchSystem):TacticsStep[] {
  const generated=generateTacticsSteps(system);
  const byArrow=new Map((system.steps||[]).map(step=>[step.arrowId,step]));
  const playerIds=new Set(system.players.map(player=>player.id));
  const generatedByArrow=new Map(generated.map(step=>[step.arrowId,step]));
  const orderedExisting=(system.steps||[])
    .filter(step=>generatedByArrow.has(step.arrowId))
    .sort((a,b)=>a.order-b.order);
  const existingIds=new Set(orderedExisting.map(step=>step.arrowId));
  const ordered=[...orderedExisting,...generated.filter(step=>!existingIds.has(step.arrowId))];
  return ordered.map((existing,index)=>{
    const defaultStep=generatedByArrow.get(existing.arrowId)!;
    return {
      ...defaultStep,...existing,kind:defaultStep.kind,order:index,
      playerId:existing.playerId&&playerIds.has(existing.playerId)?existing.playerId:defaultStep.playerId,
      targetPlayerId:existing.targetPlayerId&&playerIds.has(existing.targetPlayerId)?existing.targetPlayerId:defaultStep.targetPlayerId
    };
  });
}
