export function firebaseForHostname(hostname:string,configured?:string){
 const provider=configured?.trim().toLowerCase();
 if(provider==='firebase')return true;
 if(provider==='api')return false;
 return hostname.toLowerCase().endsWith('.vercel.app');
}

export function usesFirebase(){
 if(typeof window==='undefined')return false;
 return firebaseForHostname(window.location.hostname,process.env.NEXT_PUBLIC_AUTH_PROVIDER);
}
