export function usesFirebase(){
 if(typeof window==='undefined')return false;
 if(process.env.NEXT_PUBLIC_AUTH_PROVIDER)return process.env.NEXT_PUBLIC_AUTH_PROVIDER==='firebase';
 return window.location.hostname.endsWith('.vercel.app');
}
