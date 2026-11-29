import assert from 'node:assert/strict';
import test from 'node:test';
import { emptyWorkspace, initialAthlete, type Athlete } from '../lib/domain';
import { findRegisteredAthletes, getAthleteRosterResults } from '../lib/player-search';

function player(id: string, name: string, details: Partial<Athlete> = {}): Athlete {
  return { ...initialAthlete(emptyWorkspace().sports[0]), id, name, ...details };
}

test('registered names match reordered tokens, accents, preferred names, and small typos', () => {
  const athletes = [
    player('1', 'José María García'),
    player('2', 'Alexandra Morgan', { preferredName: 'Alex' }),
    player('3', 'Unrelated Athlete'),
  ];

  assert.deepEqual(findRegisteredAthletes(athletes, 'garcia jose').map(a => a.id), ['1']);
  assert.deepEqual(findRegisteredAthletes(athletes, 'alex').map(a => a.id), ['2']);
  assert.deepEqual(findRegisteredAthletes(athletes, 'Alexandra Morgna').map(a => a.id), ['2']);
});

test('registered athlete search includes guardian and contact details', () => {
  const athletes = [
    player('1', 'Taylor Smith', {
      contact: 'Morgan Smith',
      parentContacts: [{ name: 'Morgan Smith', relationship: 'Parent', phone: '5550100', email: 'morgan@example.test' }],
    }),
    player('2', 'Other Player'),
  ];

  assert.deepEqual(findRegisteredAthletes(athletes, 'Morgan Smith').map(a => a.id), ['1']);
  assert.deepEqual(findRegisteredAthletes(athletes, 'morgan@example.test').map(a => a.id), ['1']);
});

test('roster searches find registered players across active sport and status filters', () => {
  const workspace = emptyWorkspace();
  const football = workspace.sports[0];
  const basketball = workspace.sports[1];
  const athletes = [
    player('1', 'Jordan Lee', { sport: football.id, status: 'Inactive' }),
    player('2', 'Casey Smith', { sport: basketball.id }),
  ];

  assert.deepEqual(
    getAthleteRosterResults(athletes, 'Jordan Lee', { sport: basketball.id, category: '', status: 'Active' }).map(a => a.id),
    ['1'],
  );
  assert.deepEqual(
    getAthleteRosterResults(athletes, '', { sport: basketball.id, category: '', status: '' }).map(a => a.id),
    ['2'],
  );
});
