import assert from 'node:assert/strict';
import test from 'node:test';
import templates from '../lib/sport-templates.json';
import { sportStatistics } from '../lib/sport-statistics';

test('every built-in sport has its own game statistic fields', () => {
  const general = sportStatistics('custom-sport');
  for (const sport of templates) {
    const fields = sportStatistics(sport.id);
    assert.notDeepEqual(fields, general, `${sport.name} should have sport-specific statistics`);
    assert.ok(fields.length >= 4, `${sport.name} should have several useful statistics`);
    assert.equal(new Set(fields.map(field => field.id)).size, fields.length, `${sport.name} statistic IDs should be unique`);
  }
});
