// The password and team code form one Firebase credential. The code is never
// stored in Firestore or checked only in the interface. This is not MFA.
export function normalizeTeamLoginCode(value:string){
 const code=value.replace(/[\s-]/g,'').toLowerCase();
 if(!/^[a-f0-9]{32}$/.test(code))throw Error('Enter your complete team login code.');
 return code;
}
export function generateTeamLoginCode(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('').toUpperCase().match(/.{8}/g)!.join('-');
}
export async function teamLoginPassword(password:string,code?:string){
 if(!code?.trim())return password; // Existing accounts retain their original login.
 const input=JSON.stringify(['athlevo-team-login-v1',password,normalizeTeamLoginCode(code)]);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(input));
 return Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('');
}
