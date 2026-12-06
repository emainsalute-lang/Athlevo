import { z } from 'zod';
import templates from './sport-templates.json';
import {goalSchema,assessmentSchema,drillSchema} from './coaching-schema';
export const sportSchema = z.object({ id: z.string().min(1).max(200), name: z.string().trim().min(1).max(100), icon: z.string().min(1).max(3), categories: z.array(z.string().trim().min(1).max(100)).min(1).max(100), disciplines: z.array(z.string().trim().min(1).max(100)).min(1).max(100) });
export const videoSchema = z.object({ id: z.string().min(1), title: z.string().trim().min(1).max(200), url: z.url().refine(s => ['http:', 'https:'].includes(new URL(s).protocol), 'Use an HTTP or HTTPS URL'), type: z.enum(['Highlight', 'Training', 'Competition', 'Assessment']) });
export const physicalTestSchema = z.object({ id: z.string().min(1), date: z.string(), test: z.string().trim().min(1).max(100), value: z.string().trim().min(1).max(100), unit: z.string().trim().max(30), personalBest: z.boolean().optional(), note: z.string().max(2000).optional() });
export const journalSchema = z.object({ id: z.string().min(1), date: z.string(), title: z.string().trim().min(1).max(150), entry: z.string().trim().min(1).max(5000), feeling: z.enum(['Great', 'Good', 'Okay', 'Tired']).optional() });
export const parentContactSchema=z.object({name:z.string().trim().min(1).max(100),relationship:z.string().trim().min(1).max(80),phone:z.string().trim().min(3).max(60),alternativePhone:z.string().trim().max(60).optional(),email:z.union([z.literal(''),z.email()]).optional()});
export const playerEmergencySchema=z.object({name:z.string().trim().min(1).max(100),relationship:z.string().trim().max(80),phone:z.string().trim().min(3).max(60)});
export const athleteSchema = z.object({ preferredName:z.string().trim().max(100).optional(),phone:z.string().trim().max(60).optional(),school:z.string().trim().max(150).optional(),schoolClass:z.string().trim().max(80).optional(),homeAddress:z.string().trim().max(500).optional(),city:z.string().trim().max(100).optional(),parentContacts:z.array(parentContactSchema).max(4).optional(),emergencyContacts:z.array(playerEmergencySchema).max(5).optional(),photoId:z.string().max(200).optional(),photoData:z.string().max(100000).regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/]+=*$/).optional(), id: z.string().min(1), name: z.string().trim().min(1).max(150), sport: z.string(), category: z.string(), discipline: z.string(), dob: z.string(), nationality: z.string().max(100), gender: z.enum(['Unspecified', 'Male', 'Female', 'Mixed', 'Open']), status: z.enum(['Active', 'Trial', 'Inactive']), level: z.enum(['Foundation', 'Development', 'Competitive', 'Elite', 'Recreational']), number: z.string().max(10), contact: z.string().max(300), email: z.union([z.literal(''), z.email()]), notes: z.string().max(10000), classification: z.string().max(150), joined: z.string(), goals:z.array(goalSchema).max(200).optional(),assessments:z.array(assessmentSchema).max(300).optional(),physicalTests:z.array(physicalTestSchema).max(1000).optional(),journal:z.array(journalSchema).max(1000).optional(),preferredFoot:z.enum(['Unspecified','Right','Left','Both']).optional(), videos: z.array(videoSchema).max(500) });
export const teamSchema = z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(150), sport: z.string(), category: z.string(), coach: z.string().max(150), assistantCoach: z.string().max(150).optional(), substituteCoach: z.string().max(150).optional(), trainingGroup: z.string().max(150).optional(), capacity: z.number().int().min(1).max(2000).optional(), members: z.array(z.string()).max(2000) });
export const sessionSchema = z.object({ id: z.string().min(1), coach:z.string().trim().min(1).max(150).optional(),createdBy:z.object({userId:z.string().min(1),name:z.string().trim().min(1).max(100),createdAt:z.string().datetime()}).optional(), title: z.string().trim().min(1).max(150), team: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), location: z.string().max(300), notes: z.string().max(10000), duration:z.number().int().min(5).max(480).optional(),objective:z.string().max(3000).optional(),drillIds:z.array(z.string().min(1)).max(100).optional(), recurring:z.boolean().optional(), cancelled:z.boolean().optional(), effort:z.number().int().min(1).max(10).optional(), attendance: z.record(z.string(), z.enum(['Present', 'Absent', 'Excused'])) });
const tacticsPointSchema = z.object({ x:z.number().min(0).max(100), y:z.number().min(0).max(100) });
const tacticsPlayerSchema = tacticsPointSchema.extend({ id:z.string().min(1).max(200), name:z.string().trim().min(1).max(150), number:z.string().max(10) });
const tacticsActionSchema = z.enum(['movement','cut','pass','screen','dribble','shot','defense']);
const tacticsArrowSchema = z.object({ id:z.string().min(1).max(200), from:tacticsPointSchema, to:tacticsPointSchema, kind:tacticsActionSchema });
const tacticsStepSchema = z.object({
    id:z.string().min(1).max(200), arrowId:z.string().min(1).max(200), kind:tacticsActionSchema,
    order:z.number().int().min(0).max(49), playerId:z.string().max(200).optional(),
    targetPlayerId:z.string().min(1).max(200).optional(), duration:z.number().min(0.5).max(30),
    withBall:z.string().max(600), withoutBall:z.string().max(600), receiverInstruction:z.string().max(600)
});
const matchPlayerStatisticsSchema = z.object({
    athleteId:z.string().min(1).max(200),
    played:z.boolean().default(true),
    recordedBy:z.object({id:z.string().min(1).max(200),name:z.string().min(1).max(150)}).optional(),
    recordedAt:z.string().datetime({offset:true}).optional(),
    stats:z.record(z.string().trim().min(1).max(100),z.number().min(0).max(1000000))
});
const customMatchStatisticSchema = z.object({ id:z.string().min(1).max(200), name:z.string().trim().min(1).max(80) });
export const matchSystemSchema = z.object({
    id:z.string().min(1).max(200), name:z.string().trim().min(1).max(100),
    notes:z.string().max(3000), published:z.boolean(),
    players:z.array(tacticsPlayerSchema).max(20), arrows:z.array(tacticsArrowSchema).max(50),
    steps:z.array(tacticsStepSchema).max(50).optional()
});
export const matchSchema = z.object({
    id:z.string().min(1), team:z.string(), sport:z.string(), date:z.string(), time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    opponent:z.string().trim().min(1).max(150), competition:z.string().trim().min(1).max(150), venue:z.string().max(300),
    tournament:z.string().max(150).optional(), registered:z.boolean().optional(), eligible:z.boolean().optional(),
    squad:z.array(z.string()).max(200).optional(), starting:z.array(z.string()).max(200).optional(),
    substitutions:z.array(z.object({out:z.string(),in:z.string(),minute:z.number().int().min(0).max(300)})).max(200).optional(),
    minutes:z.record(z.string(), z.number().int().min(0).max(300)).optional(),
    scoreFor:z.number().int().min(0).max(999).optional(), scoreAgainst:z.number().int().min(0).max(999).optional(),
    stats:z.record(z.string(), z.number()).optional(), report:z.string().max(10000).optional(),
    systems:z.array(matchSystemSchema).max(20).optional(),
    playerStats:z.array(matchPlayerStatisticsSchema).max(200).optional(),
    customStatistics:z.array(customMatchStatisticSchema).max(20).optional()
});
export const feePlanSchema = z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),billing:z.enum(['Monthly','Term','Annual','One-time']),amount:z.number().min(0).max(1000000),currency:z.string().trim().min(1).max(10),siblingDiscount:z.number().min(0).max(100).optional(),waiver:z.boolean().optional()});
export const invoiceSchema = z.object({id:z.string().min(1),athlete:z.string(),plan:z.string(),number:z.string().trim().min(1).max(100),issueDate:z.string(),dueDate:z.string(),amount:z.number().min(0).max(1000000),currency:z.string().trim().min(1).max(10),status:z.enum(['Draft','Sent','Paid','Part-paid','Overdue','Refunded','Voided']),method:z.enum(['Online','Cash','Bank transfer','Waiver','Credit']).optional(),paid:z.number().min(0).max(1000000).optional(),note:z.string().max(5000).optional()});
export const communicationSchema = z.object({id:z.string().min(1),channel:z.enum(['Announcement','Team','Direct','Reminder']),audience:z.string().trim().min(1).max(200),subject:z.string().trim().min(1).max(200),message:z.string().trim().min(1).max(10000),createdAt:z.string(),scheduledAt:z.string().optional(),sent:z.boolean().optional(),push:z.boolean().optional(),email:z.boolean().optional(),sms:z.boolean().optional(),template:z.string().max(150).optional(),languages:z.array(z.string().max(30)).max(20).optional(),readRequired:z.boolean().optional(),readBy:z.array(z.string()).max(10000).optional()});
export const facilityBookingSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),type:z.enum(['Pitch','Court','Lane','Room','Other']),date:z.string(),start:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),end:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),team:z.string().optional(),notes:z.string().max(5000).optional()});
export const equipmentSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),category:z.string().trim().min(1).max(100),quantity:z.number().int().min(0).max(100000),available:z.number().int().min(0).max(100000),condition:z.enum(['Good','Fair','Needs maintenance','Out of service']),location:z.string().max(200).optional()});
export const equipmentLoanSchema=z.object({id:z.string().min(1),equipment:z.string(),recipient:z.string().trim().min(1).max(150),checkout:z.string(),due:z.string().optional(),returned:z.boolean().optional(),returnedAt:z.string().optional(),note:z.string().max(5000).optional()});
export const maintenanceSchema=z.object({id:z.string().min(1),item:z.string().trim().min(1).max(200),facility:z.string().max(200).optional(),priority:z.enum(['Low','Normal','High','Urgent']),status:z.enum(['Open','Scheduled','Completed']),description:z.string().trim().min(1).max(5000),createdAt:z.string()});
export const kitOrderSchema=z.object({id:z.string().min(1),athlete:z.string(),item:z.string().trim().min(1).max(150),size:z.string().trim().min(1).max(30),quantity:z.number().int().min(1).max(100),status:z.enum(['Ordered','Ready','Distributed','Returned']),distributedAt:z.string().optional()});
export const transportRouteSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),vehicle:z.string().trim().max(100).optional(),driver:z.string().trim().max(150).optional(),stops:z.array(z.object({name:z.string().trim().min(1).max(150),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/)})).max(100),passengers:z.array(z.string()).max(10000).optional(),authorizedPickups:z.array(z.object({athlete:z.string(),name:z.string().trim().min(1).max(150),phone:z.string().max(50),relation:z.string().max(100)})).max(10000).optional()});
export const branchSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),code:z.string().trim().min(1).max(20),address:z.string().max(500),active:z.boolean()});
export const savedReportSchema=z.object({id:z.string().min(1),name:z.string().trim().min(1).max(150),type:z.enum(['Conversion','Retention','Revenue','Overdue','Development']),filters:z.record(z.string(),z.string()).optional(),createdAt:z.string()});
export const archivedRecordSchema=z.object({id:z.string().min(1),recordType:z.enum(['Athlete','Team','Session','Match','Invoice','Communication','Facility','Equipment']),recordId:z.string().min(1),snapshot:z.unknown(),reason:z.string().max(1000),archivedAt:z.string(),archivedBy:z.string().max(150),restoredAt:z.string().optional()});
export const workspaceSchema = z.object({ version: z.literal(2), academy: z.string().trim().min(1).max(100), onboarding:z.object({step:z.number().int().min(0).max(4),sportId:z.string(),teamId:z.string().optional(),sessionId:z.string().optional(),startedAt:z.string(),completedAt:z.string().optional()}).optional(), language:z.enum(['en','ar']).optional(), branches:z.array(branchSchema).max(200).optional(), activeBranch:z.string().optional(), staffTeams:z.record(z.string(),z.array(z.string()).max(1000)).optional(), staffPermissions:z.record(z.string(),z.object({registrations:z.boolean().optional(),training:z.boolean().optional(),fees:z.boolean().optional(),communication:z.boolean().optional(),reports:z.boolean().optional()})).optional(), savedReports:z.array(savedReportSchema).max(500).optional(), archivedRecords:z.array(archivedRecordSchema).max(10000).optional(), sports: z.array(sportSchema).min(1).max(300), athletes: z.array(athleteSchema).max(10000), teams: z.array(teamSchema).max(1000), drills:z.array(drillSchema).max(5000).optional(), sessions: z.array(sessionSchema).max(10000), matches:z.array(matchSchema).max(10000).optional(), feePlans:z.array(feePlanSchema).max(1000).optional(), invoices:z.array(invoiceSchema).max(10000).optional(), communications:z.array(communicationSchema).max(10000).optional(), messageTemplates:z.array(z.object({id:z.string(),name:z.string().trim().min(1).max(150),subject:z.string().max(200),message:z.string().max(10000)})).max(1000).optional(), facilityBookings:z.array(facilityBookingSchema).max(10000).optional(), equipment:z.array(equipmentSchema).max(10000).optional(), equipmentLoans:z.array(equipmentLoanSchema).max(10000).optional(), maintenanceRequests:z.array(maintenanceSchema).max(10000).optional(), kitOrders:z.array(kitOrderSchema).max(10000).optional(), transportRoutes:z.array(transportRouteSchema).max(1000).optional() }).superRefine((w, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const list of [w.sports, w.athletes, w.teams, w.sessions, ...(w.drills?[w.drills]:[])])
        if (new Set(list.map(x => x.id)).size !== list.length)
            fail('Duplicate record IDs are not allowed.');
    const sports = new Map(w.sports.map(s => [s.id, s])), athletes = new Map(w.athletes.map(a => [a.id, a])), teams = new Map(w.teams.map(t => [t.id, t]));
    for (const a of w.athletes) {
        const s = sports.get(a.sport);
        if (!s?.categories.includes(a.category) || !s.disciplines.includes(a.discipline))
            fail('Athlete category and discipline must belong to their sport.');
        if (a.dob && (!isDate(a.dob) || a.dob > localDate()))
            fail('Date of birth must be a valid date in the past.');
        if (a.joined && !isDate(a.joined))
            fail('Joined date must be valid.');
        if (new Set(a.videos.map(v => v.id)).size !== a.videos.length)
            fail('Duplicate video IDs.');
    }
    for(const a of w.athletes){for(const list of [a.goals||[],a.assessments||[]])if(new Set(list.map(x=>x.id)).size!==list.length)fail('Duplicate coaching record IDs.')}
    const drills=new Map((w.drills||[]).map(d=>[d.id,d]));for(const d of w.drills||[]){const sport=sports.get(d.sport);if(!sport||(d.category&&!sport.categories.includes(d.category)))fail('Drill must belong to a valid sport and category.')}
    for (const t of w.teams) {
        if (!sports.get(t.sport)?.categories.includes(t.category))
            fail('Team category must belong to its sport.');
        if (t.capacity !== undefined && t.members.length > t.capacity)
            fail('Team roster cannot exceed the team capacity.');
        if (new Set(t.members).size !== t.members.length)
            fail('Duplicate roster members.');
        for (const id of t.members) {
            const a = athletes.get(id);
            if (!a || a.sport !== t.sport || a.category !== t.category)
                fail('Roster athletes must match the team sport and category.');
        }
    }
    for (const s of w.sessions) {
        if(s.drillIds){if(new Set(s.drillIds).size!==s.drillIds.length)fail('A session cannot contain the same drill twice.');for(const id of s.drillIds)if(!drills.has(id)||drills.get(id)?.sport!==teams.get(s.team)?.sport)fail('Session drills must belong to the team sport.');}
        if (!teams.has(s.team) || !isDate(s.date))
            fail('Session needs a valid team and date.');
        for (const id of Object.keys(s.attendance))
            if (!athletes.has(id))
                fail('Attendance refers to an unknown athlete.');
    }
    for (const list of [w.matches || [], w.feePlans || [], w.invoices || [], w.communications || []])
        if (new Set(list.map(x => x.id)).size !== list.length)
            fail('Duplicate management record IDs are not allowed.');
    for (const match of w.matches || []) {
        if (!teams.has(match.team) || !isDate(match.date))
            fail('Match needs a valid team and date.');
        for (const id of [...(match.squad || []), ...(match.starting || [])])
            if (!teams.get(match.team)?.members.includes(id))
                fail('Match squad and starting lineup must contain team players.');
        if (new Set((match.playerStats || []).map(row => row.athleteId)).size !== (match.playerStats || []).length)
            fail('A match can only have one statistics row per player.');
        if (new Set((match.customStatistics || []).map(metric => metric.id)).size !== (match.customStatistics || []).length)
            fail('Custom match statistics must have unique IDs.');
        for (const row of match.playerStats || [])
            if (!teams.get(match.team)?.members.includes(row.athleteId) || (match.squad?.length && !match.squad.includes(row.athleteId)))
                fail('Player statistics must belong to a player selected for that team and match squad.');
        for (const system of match.systems || []) {
            if (new Set((system.steps || []).map(step => step.id)).size !== (system.steps || []).length)
                fail('Playbook steps must have unique IDs.');
            if (new Set((system.steps || []).map(step => step.order)).size !== (system.steps || []).length)
                fail('Playbook steps must have unique order values.');
            for (const step of system.steps || [])
                if (!system.arrows.some(arrow => arrow.id === step.arrowId) || (step.playerId && !system.players.some(player => player.id === step.playerId)) || (step.targetPlayerId && !system.players.some(player => player.id === step.targetPlayerId)))
                    fail('Playbook actions must reference a drawn line and assigned players.');
        }
    }
    for (const invoice of w.invoices || []) {
        if (!athletes.has(invoice.athlete))
            fail('Invoice must belong to a registered athlete.');
        if (invoice.paid !== undefined && invoice.paid > invoice.amount)
            fail('Paid amount cannot exceed the invoice amount.');
    }
    for (const booking of w.facilityBookings || []) {
        if (!isDate(booking.date) || booking.end <= booking.start)
            fail('Facility booking needs a valid date and end time.');
        for (const other of w.facilityBookings || []) {
            if (other.id !== booking.id && other.name === booking.name && other.date === booking.date && booking.start < other.end && booking.end > other.start)
                fail('Facility booking conflicts with another reservation.');
        }
    }
    for (const loan of w.equipmentLoans || []) {
        if (!(w.equipment || []).some(item => item.id === loan.equipment))
            fail('Equipment checkout must reference inventory.');
    }
});
export type Sport = z.infer<typeof sportSchema>;
export type Athlete = z.infer<typeof athleteSchema>;
export type Team = z.infer<typeof teamSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Video = z.infer<typeof videoSchema>;
export type Match = z.infer<typeof matchSchema>;
export type MatchPlayerStatistics = z.infer<typeof matchPlayerStatisticsSchema>;
export type CustomMatchStatistic = z.infer<typeof customMatchStatisticSchema>;
export type MatchSystem = z.infer<typeof matchSystemSchema>;
export type FeePlan = z.infer<typeof feePlanSchema>;
export type Invoice = z.infer<typeof invoiceSchema>;
export type Communication = z.infer<typeof communicationSchema>;
export type FacilityBooking = z.infer<typeof facilityBookingSchema>;
export type Equipment = z.infer<typeof equipmentSchema>;
export type EquipmentLoan = z.infer<typeof equipmentLoanSchema>;
export type MaintenanceRequest = z.infer<typeof maintenanceSchema>;
export type KitOrder = z.infer<typeof kitOrderSchema>;
export type TransportRoute = z.infer<typeof transportRouteSchema>;
export type Branch = z.infer<typeof branchSchema>;
export type SavedReport = z.infer<typeof savedReportSchema>;
export type ArchivedRecord = z.infer<typeof archivedRecordSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type Snapshot = {
    data: Workspace;
    revision: number;
    updatedAt: string;
};
export type View = 'statistics' | 'overview' | 'athletes' | 'sports' | 'teams' | 'sessions' | 'matches' | 'communication' | 'facilities' | 'transport' | 'administration' | 'videos' | 'coaches' | 'development' | 'reports' | 'settings' | 'library' | 'registrations';
export const uid = () => crypto.randomUUID();
export function localDate() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function isDate(s: string) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s; }
export function emptyWorkspace(): Workspace { return { version: 2, academy: 'United Sports Academy', sports: structuredClone(templates), athletes: [], teams: [], sessions: [] }; }
export function updateAthlete(w: Workspace, a: Athlete) {
    const i = w.athletes.findIndex(x => x.id === a.id);
    if (i < 0)
        w.athletes.push(a);
    else
        w.athletes[i] = a;
    w.teams.forEach(t => {
        if (t.sport !== a.sport || t.category !== a.category)
            t.members = t.members.filter(id => id !== a.id);
    });
}
export function removeAthlete(w: Workspace, id: string) { w.athletes = w.athletes.filter(a => a.id !== id); w.teams.forEach(t => t.members = t.members.filter(x => x !== id)); w.sessions.forEach(s => delete s.attendance[id]); }
export function initialAthlete(sport: Sport): Athlete { return { id: uid(), name: '', sport: sport.id, category: sport.categories[0], discipline: sport.disciplines[0], dob: '', nationality: '', gender: 'Unspecified', status: 'Active', level: 'Development', number: '', contact: '', email: '', notes: '', classification: '', joined: localDate(), videos: [] }; }
