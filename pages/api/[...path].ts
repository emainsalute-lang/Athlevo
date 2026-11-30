import type {NextApiRequest,NextApiResponse} from 'next';
import {vercelRequest} from '../../server/vercel';

export const config={api:{bodyParser:false,responseLimit:'4mb'},maxDuration:60};

export default async function handler(req:NextApiRequest,res:NextApiResponse){
 res.setHeader('Cache-Control','no-store');
 try{
  const chunks:Buffer[]=[];let size=0;
  for await(const chunk of req){const value=Buffer.from(chunk);size+=value.length;if(size>2*1024*1024){res.status(413).json({error:'Request exceeds the 2 MB limit.'});return}chunks.push(value)}
  const headers=new Headers();
  for(const [key,value] of Object.entries(req.headers))if(value)headers.set(key,Array.isArray(value)?value.join(','):value);
  const host=req.headers.host||'localhost',protocol=process.env.VERCEL==='1'?'https':'http';
  const request=new Request(protocol+'://'+host+(req.url||'/api/'),{method:req.method,headers,body:['GET','HEAD'].includes(req.method||'GET')?undefined:Buffer.concat(chunks)});
  const response=await vercelRequest(request);
  res.status(response.status);
  response.headers.forEach((value,key)=>{if(key!=='set-cookie')res.setHeader(key,value)});
  const cookies=response.headers.getSetCookie();if(cookies.length)res.setHeader('Set-Cookie',cookies);
  res.end(Buffer.from(await response.arrayBuffer()));
 }catch{res.status(500).json({error:'The API request could not be completed. Please retry.'})}
}
