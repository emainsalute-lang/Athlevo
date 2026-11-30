import {z} from 'zod';

export const firebaseSignupSchema=z.object({
 name:z.string().trim().min(2).max(100),
 email:z.string().trim().pipe(z.email()).transform(value=>value.toLowerCase()),
 password:z.string().min(12).max(200),
 requestedTeam:z.string().trim().max(100).default(''),
 requestedRole:z.enum(['coach','parent','player']).default('coach'),
}).strict();

export function signupAccountRecord(input:z.infer<typeof firebaseSignupSchema>){
 return {name:input.name,email:input.email,role:'viewer' as const,teamIds:[],athleteIds:[],requestedTeam:input.requestedTeam,requestedRole:input.requestedRole};
}
