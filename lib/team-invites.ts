import {z} from 'zod';

export const teamInviteSchema=z.object({
 role:z.enum(['coach','viewer']),
 teamIds:z.array(z.string().min(1)).min(1).max(20),
}).strict();
export const inviteCodeSchema=z.string().trim().toLowerCase().regex(/^[a-f0-9]{32}$/, 'Enter the complete invite code shared by your academy.');

export function inviteAccountPatch(invite:{role:unknown;teamIds:unknown;enabled:boolean;expiresAt:number},code:string,time=Date.now()){
 const accessCode=inviteCodeSchema.parse(code);
 if(!invite.enabled||!Number.isFinite(invite.expiresAt)||invite.expiresAt<=time)throw Error('This invite has expired or was revoked. Ask your academy for a new code.');
 return {...teamInviteSchema.parse({role:invite.role,teamIds:invite.teamIds}),accessCode};
}
