import {z} from 'zod';
const date=z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(s=>!Number.isNaN(Date.parse(s))&&new Date(s+'T12:00:00Z').toISOString().slice(0,10)===s,'Enter a valid date.');
const optionalDate=z.union([z.literal(''),date]);
export const goalSchema=z.object({id:z.string().min(1),title:z.string().trim().min(1).max(150),theme:z.string().trim().min(1).max(80),description:z.string().max(5000),dueDate:optionalDate,progress:z.number().int().min(0).max(100),status:z.enum(['Active','Completed','Paused']),createdAt:z.string().datetime()}).refine(g=>g.status!=='Completed'||g.progress===100,'Completed goals must have 100% progress.');
export const assessmentSchema=z.object({id:z.string().min(1),date,coach:z.string().trim().min(1).max(150),notes:z.string().max(5000),ratings:z.array(z.object({name:z.string().trim().min(1).max(80),score:z.number().int().min(1).max(5)})).min(1).max(15)}).refine(a=>new Set(a.ratings.map(r=>r.name.toLowerCase())).size===a.ratings.length,'Assessment criteria must be unique.');
export const drillSchema=z.object({id:z.string().min(1),sport:z.string().min(1),title:z.string().trim().min(1).max(150),focus:z.string().trim().min(1).max(80),category:z.string().max(100),duration:z.number().int().min(1).max(240),description:z.string().trim().min(1).max(8000),coachingPoints:z.string().max(5000),equipment:z.string().max(500)});
export type DevelopmentGoal=z.infer<typeof goalSchema>;
export type Assessment=z.infer<typeof assessmentSchema>;
export type Drill=z.infer<typeof drillSchema>;
