import assert from 'node:assert/strict';
import test from 'node:test';
import { matchSystemSchema } from '../lib/domain';
import { generateTacticsSteps, reconcileTacticsSteps } from '../lib/tactics-playbook';

const system = {
  id: 'system-1',
  name: '2-1-2 press break',
  notes: 'Move the ball quickly.',
  published: false,
  players: [{ id: 'athlete-1', name: 'Player One', number: '4', x: 50, y: 20 }],
  arrows: [{ id: 'arrow-1', from: { x: 50, y: 20 }, to: { x: 70, y: 40 }, kind: 'movement' as const }],
};

test('basketball systems accept editable board positions and movement arrows', () => {
  assert.deepEqual(matchSystemSchema.parse(system), system);
});

test('basketball systems accept every documented line type', () => {
  const kinds = ['movement', 'cut', 'pass', 'screen', 'dribble', 'shot', 'defense'] as const;
  const arrows = kinds.map((kind, index) => ({
    id: `arrow-${index}`,
    from: { x: 10, y: 20 },
    to: { x: 80, y: 70 },
    kind,
  }));
  assert.equal(matchSystemSchema.parse({ ...system, arrows }).arrows.length, kinds.length);
});

test('playbook actions are assigned from drawn lines and retain coach timeline order', () => {
  const play = {
    ...system,
    players: [
      { id: 'one', name: 'Player One', number: '4', x: 10, y: 20 },
      { id: 'two', name: 'Player Two', number: '8', x: 80, y: 70 },
    ],
    arrows: [
      { id: 'pass', from: { x: 10, y: 20 }, to: { x: 80, y: 70 }, kind: 'pass' as const },
      { id: 'cut', from: { x: 80, y: 70 }, to: { x: 55, y: 40 }, kind: 'cut' as const },
    ],
  };
  const generated = generateTacticsSteps(play);
  assert.equal(generated[0].playerId, 'one');
  assert.equal(generated[0].targetPlayerId, 'two');
  assert.equal(generated[1].playerId, 'two');
  assert.ok(generated[1].withoutBall.includes('cut'));
  const reordered = generated.map((step,index)=>({...step,order:1-index}));
  const saved = matchSystemSchema.parse({...play,steps:reordered});
  assert.deepEqual(reconcileTacticsSteps(saved).map(step=>step.arrowId),['cut','pass']);
});

test('basketball systems reject board coordinates outside the court', () => {
  assert.throws(() => matchSystemSchema.parse({
    ...system,
    players: [{ ...system.players[0], x: 101 }],
  }));
});
