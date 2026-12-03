import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
import {AttendanceForm} from '../components/forms';
import CoachAccess from '../components/coach-access';
import {emptyWorkspace} from '../lib/domain';

test('teammates cannot see session save, edit or delete controls',()=>{
 const workspace=emptyWorkspace(),sport=workspace.sports[0];
 const team={id:'team-a',name:'Team A',sport:sport.id,category:sport.categories[0],coach:'Coach',members:[]};
 const session={id:'session-a',team:team.id,title:'Training',date:'2026-12-03',time:'18:00',location:'Court',notes:'',attendance:{}};
 const props={team,session,athletes:[],busy:false,onSave:async()=>true,onEdit:()=>{},onDelete:()=>{}};
 const teammate=renderToStaticMarkup(createElement(AttendanceForm,{...props,canEdit:false}));
 for(const control of ['Save attendance','Edit session','Delete session'])assert.ok(!teammate.includes(control),control);
 assert.ok(teammate.includes('disabled=""'));
 const coach=renderToStaticMarkup(createElement(AttendanceForm,{...props,canEdit:true}));
 assert.ok(coach.includes('Save attendance'));assert.ok(coach.includes('Edit session'));
});
test('a shared teammate is told they can only view and discuss',()=>{
 const markup=renderToStaticMarkup(createElement(CoachAccess,{user:{id:'team-a',name:'Academy',email:'team@example.test',role:'viewer',workspaceMode:'shared'},onChanged:()=>{}}));
 assert.ok(markup.includes('Teammate view'));assert.ok(markup.includes('Only the coach can make changes.'));
 assert.ok(!markup.includes('Coach editing enabled'));
});
