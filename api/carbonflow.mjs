import {createWorker} from '../src/worker.mjs';
import {assets} from '../scripts/assets.mjs';
import {persistentBindings} from '../vercel/postgres.mjs';
const app=createWorker(assets());
export default {async fetch(req){
 try{
  if(!process.env.CF_LOGIN_EMAIL||!process.env.CF_LOGIN_VERIFIER||!process.env.CF_SECRET_KEY)throw Error('Configure owner login and CF_SECRET_KEY.');
  const url=new URL(req.url), routed=url.searchParams.get('__cf_path');
  if(url.pathname==='/api/carbonflow'&&routed!==null)url.pathname='/'+routed.replace(/^\/+/, '');
  url.searchParams.delete('__cf_path');
  const headers=new Headers(req.headers);headers.delete('oai-authenticated-user-id');headers.delete('oai-authenticated-user-email');
  const forwarded=new Request(url,{method:req.method,headers,body:['GET','HEAD'].includes(req.method)?undefined:req.body,duplex:'half'});
  return app.fetch(forwarded,{...process.env,LOCAL_MODE:'',...(await persistentBindings())});
 }catch{return Response.json({error:'Deployment setup incomplete. Set DATABASE_URL, CF_LOGIN_EMAIL, CF_LOGIN_VERIFIER, and CF_SECRET_KEY; see VERCEL.md.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}};
