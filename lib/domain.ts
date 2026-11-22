import { z } from 'zod';
import templates from './sport-templates.json';
export const sportSchema = z.object({ id: z.string().min(1).max(200), name: z.string().trim().min(1).max(100), icon: z.string().min(1).max(3), categories: z.array(z.string().trim().min(1).max(100)).min(1).max(100), disciplines: z.array(z.string().trim().min(1).max(100)).min(1).max(100) });
export const videoSchema = z.object({ id: z.string().min(1), title: z.string().trim().min(1).max(200), url: z.url().refine(s => ['http:', 'https:'].includes(new URL(s).protocol), 'Use an HTTP or HTTPS URL'), type: z.enum(['Highlight', 'Training', 'Competition', 'Assessment']) });
export const athleteSchema = z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(150), sport: z.string(), category: z.string(), discipline: z.string(), dob: z.string(), nationality: z.string().max(100), gender: z.enum(['Unspecified', 'Male', 'Female', 'Mixed', 'Open']), status: z.enum(['Active', 'Trial', 'Inactive']), level: z.enum(['Foundation', 'Development', 'Competitive', 'Elite', 'Recreational']), number: z.string().max(10), contact: z.string().max(300), email: z.union([z.literal(''), z.email()]), notes: z.string().max(10000), classification: z.string().max(150), joined: z.string(), videos: z.array(videoSchema).max(500) });
export const teamSchema = z.object({ id: z.string().min(1), name: z.string().trim().min(1).max(150), sport: z.string(), category: z.string(), coach: z.string().max(150), members: z.array(z.string()).max(2000) });
export const sessionSchema = z.object({ id: z.string().min(1), title: z.string().trim().min(1).max(150), team: z.string(), date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/), location: z.string().max(300), notes: z.string().max(10000), attendance: z.record(z.string(), z.enum(['Present', 'Absent', 'Excused'])) });
export const workspaceSchema = z.object({ version: z.literal(2), academy: z.string().trim().min(1).max(100), sports: z.array(sportSchema).min(1).max(300), athletes: z.array(athleteSchema).max(10000), teams: z.array(teamSchema).max(1000), sessions: z.array(sessionSchema).max(10000) }).superRefine((w, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: 'custom', message });
    for (const list of [w.sports, w.athletes, w.teams, w.sessions])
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
    for (const t of w.teams) {
        if (!sports.get(t.sport)?.categories.includes(t.category))
            fail('Team category must belong to its sport.');
        if (new Set(t.members).size !== t.members.length)
            fail('Duplicate roster members.');
        for (const id of t.members) {
            const a = athletes.get(id);
            if (!a || a.sport !== t.sport || a.category !== t.category)
                fail('Roster athletes must match the team sport and category.');
        }
    }
    for (const s of w.sessions) {
        if (!teams.has(s.team) || !isDate(s.date))
            fail('Session needs a valid team and date.');
        for (const id of Object.keys(s.attendance))
            if (!athletes.has(id))
                fail('Attendance refers to an unknown athlete.');
    }
});
export type Sport = z.infer<typeof sportSchema>;
export type Athlete = z.infer<typeof athleteSchema>;
export type Team = z.infer<typeof teamSchema>;
export type Session = z.infer<typeof sessionSchema>;
export type Video = z.infer<typeof videoSchema>;
export type Workspace = z.infer<typeof workspaceSchema>;
export type Snapshot = {
    data: Workspace;
    revision: number;
    updatedAt: string;
};
export type View = 'overview' | 'athletes' | 'sports' | 'teams' | 'sessions' | 'videos' | 'settings';
export const uid = () => crypto.randomUUID();
export function localDate() { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
export function isDate(s: string) { return /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s + 'T12:00:00Z').toISOString().slice(0, 10) === s; }
export function emptyWorkspace(): Workspace { return { version: 2, academy: 'United Sports Academy', sports: structuredClone(templates), athletes: [], teams: [], sessions: [] }; }
export function updateAthlete(w: Workspace, a: Athlete) { const i = w.athletes.findIndex(x => x.id === a.id); if (i < 0)
    w.athletes.push(a);
else
    w.athletes[i] = a; w.teams.forEach(t => { if (t.sport !== a.sport || t.category !== a.category)
    t.members = t.members.filter(id => id !== a.id); }); }
export function removeAthlete(w: Workspace, id: string) { w.athletes = w.athletes.filter(a => a.id !== id); w.teams.forEach(t => t.members = t.members.filter(x => x !== id)); w.sessions.forEach(s => delete s.attendance[id]); }
export function initialAthlete(sport: Sport): Athlete { return { id: uid(), name: '', sport: sport.id, category: sport.categories[0], discipline: sport.disciplines[0], dob: '', nationality: '', gender: 'Unspecified', status: 'Active', level: 'Development', number: '', contact: '', email: '', notes: '', classification: '', joined: localDate(), videos: [] }; }
