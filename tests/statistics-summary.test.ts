import assert from 'node:assert/strict';
import test from 'node:test';
import type {Match} from '../lib/domain';
import {statisticSummary} from '../lib/statistics-summary';

const matches:Match[]=[{id:'match',team:'team',sport:'basketball',date:'2026-12-05',time:'18:00',opponent:'Visitors',competition:'League',venue:'Home',playerStats:[{athleteId:'a',played:true,stats:{points:0,time_seconds:72,total_kg:120}},{athleteId:'b',played:true,stats:{points:12,time_seconds:65,total_kg:140}},{athleteId:'c',played:false,stats:{points:100,time_seconds:1,total_kg:500}}]}];
test('statistics count recorded zeroes and exclude players who did not play',()=>{
  assert.equal(statisticSummary(matches,{id:'points',label:'Points'}),12);
  assert.equal(statisticSummary(matches,{id:'points',label:'Points',aggregation:'average'}),6);
  assert.equal(statisticSummary(matches,{id:'assists',label:'Assists'}),null);
});
test('best statistics choose the fastest time and heaviest lift',()=>{
  assert.equal(statisticSummary(matches,{id:'time_seconds',label:'Time',unit:'sec',aggregation:'best'}),65);
  assert.equal(statisticSummary(matches,{id:'total_kg',label:'Total',unit:'kg',aggregation:'best'}),140);
});
