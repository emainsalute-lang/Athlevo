import test from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {ReportsView} from '../components/management-views';
import StatisticsView from '../components/statistics-view';
import {emptyWorkspace,initialAthlete,workspaceSchema} from '../lib/domain';

const recorder={id:'coach-1',name:'Coach Sam'};
function fixture(){const data=emptyWorkspace();data.athletes=[{...initialAthlete(data.sports[0]),name:'Searchable Player'}];return data}
test('Reports shows player search and a statistics action for each player',()=>{
 const data=fixture();
 const html=renderToStaticMarkup(createElement(ReportsView,{data,onProfile:()=>{},statistics:{canEdit:true,busy:false,recorder,onSave:async()=>true,onCreateMatch:()=>{}}}));
 assert.match(html,/Search player/);assert.match(html,/Searchable Player/);assert.match(html,/Add statistics/);
});
test('selected player statistics form identifies the recorder and automatic save time',()=>{
 const data=fixture();
 const html=renderToStaticMarkup(createElement(StatisticsView,{data,initialPlayerId:data.athletes[0].id,recorder,canEdit:true,busy:false,onSave:async()=>true,onCreateMatch:()=>{}}));
 assert.match(html,/Searchable Player.*statistics/);assert.match(html,/Coach Sam/);assert.match(html,/save date and time/);
});
test('statistics author and save timestamp survive workspace serialization',()=>{
 const data=fixture(),athlete=data.athletes[0];
 data.teams=[{id:'team',name:'Team',sport:athlete.sport,category:athlete.category,coach:'Coach Sam',members:[athlete.id]}];
 const row={athleteId:athlete.id,played:true,stats:{points:12},recordedBy:recorder,recordedAt:'2026-12-06T12:00:00.000Z'};
 data.matches=[{id:'match',team:'team',sport:athlete.sport,date:'2026-12-06',time:'12:00',opponent:'Visitors',competition:'League',venue:'Home',playerStats:[row]}];
 assert.deepEqual(workspaceSchema.parse(JSON.parse(JSON.stringify(data))).matches![0].playerStats![0],row);
 const html=renderToStaticMarkup(createElement(StatisticsView,{data,initialPlayerId:athlete.id,recorder,canEdit:true,busy:false,onSave:async()=>true,onCreateMatch:()=>{}}));
 assert.match(html,/Last saved by/);assert.match(html,/Coach Sam/);assert.match(html,/Save statistics/);
});
