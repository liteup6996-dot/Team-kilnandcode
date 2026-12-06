import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync,mkdtempSync,rmSync} from 'node:fs';
import path from 'node:path';import os from 'node:os';
import {createWorker} from '../src/worker.mjs';
import {environment} from '../scripts/local.mjs';
import {assets} from '../scripts/assets.mjs';
import {sql} from '../src/store.mjs';
test('five-file batch confirms a 6,000 shortage and Slack OAuth is scoped, encrypted and single-use',async()=>{
 const dir=mkdtempSync(path.join(os.tmpdir(),'cf-bundle-slack-'));
 const env=environment(dir,{OPENAI_API_KEY:'',CF_SECRET_KEY:'ab'.repeat(32)}),worker=createWorker(assets());
 const origin='https://carbonflow-test.example',files='tests/fixtures/shortfall/';
 let jar={},remote=0;
 const oldFetch=globalThis.fetch,webhook='https://hooks.slack.com/services/T123/B456/ABCDEF1234567890';
 globalThis.fetch=async (url,opts)=>{
   if(url==='https://slack.com/api/oauth.v2.access'){
     assert.equal(opts.body.get('code'),'mock-code');
     return Response.json({ok:true,team:{name:'QA team'},incoming_webhook:{channel:'#forecast-test',url:webhook}});
   }
   assert.equal(url,webhook);remote++;
   const msg=JSON.parse(opts.body).text;assert.match(msg,/6,000/);assert.match(msg,/\$120,000/);
   return new Response('ok');
 };
 async function req(p,v,status=200,parse=true){
   const form=v instanceof FormData;
   const r=await worker.fetch(new Request(origin+p,{method:v===undefined?'GET':'POST',headers:{origin,cookie:Object.entries(jar).map(x=>x.join('=')).join('; '),...(!form?{'content-type':'application/json'}:{})},body:v===undefined?undefined:form?v:JSON.stringify(v)}),env);
   for(const s of r.headers.getSetCookie()){const pair=s.split(';')[0],i=pair.indexOf('=');jar[pair.slice(0,i)]=pair.slice(i+1);}
   if(!parse){assert.equal(r.status,status);return r;}
   const a=await r.json();assert.equal(r.status,status,JSON.stringify(a));return a;
 }
 try {
   await req('/api/auth/register',{email:'shortfall@example.com',workspace:'Shortfall validation',password:'test-password-only-123'});
   const {id:projectId,batchId}=await req('/api/bundle/start',{name:'Cedar Valley Shortfall Test',country:'Pakistan',category:'Methane recovery',carbon:readFileSync(files+'02_Carbon_Data_6000_Shortfall.csv','utf8'),pricing:readFileSync(files+'04_Revenue_and_Pricing_6000_Shortfall.csv','utf8')});
   async function up(file,type,category){const fd=new FormData();fd.set('file',new Blob([readFileSync(files+file)],{type:'application/pdf'}),file);fd.set('batchId',batchId);fd.set('type',type);fd.set('uploadCategory',category);fd.set('analyze','no');return req('/api/upload',fd,201);}
   const report=await up('01_Project_Reports_6000_Shortfall.pdf','monitoring','reports');
   const cert=await up('03_Certificates_and_Evidence_6000_Shortfall.pdf','calibration','certificates');
   const agr=await up('05_Buyer_Agreements_6000_Shortfall.pdf','agreement','agreements');
   const review={reportId:report.id,certId:cert.id,agreementId:agr.id,reportStart:'2026-11-01',reportEnd:'2026-11-30',reductions:4200,certStart:'2026-10-15',certEnd:'2026-12-31',certExpiry:'2026-12-31',buyer:'Harborline Climate Purchasing',units:10000,price:20,due:'2027-04-15',paymentDays:30,authorized:true};
   await req('/api/bundle/confirm',{...review,authorized:false},403);
   await req('/api/bundle/confirm',{...review,reductions:1},400);
   await req('/api/bundle/confirm',review);
   const f=await req('/api/forecast?project='+projectId);
   assert.equal(f.units,4000);assert.equal(f.ready,4000);assert.equal(f.contracted,10000);assert.equal(f.shortfall,6000);assert.equal(f.contractValueAtRisk,12000000);
   await req('/api/bundle/confirm',review,400); // cannot duplicate buyer commitments
   const r=await req('/api/slack/connect',{clientId:'12345.45678',clientSecret:'abcdefghijklmnopqrstuvwx'});
   const u=new URL(r.url);assert.equal(u.origin,'https://slack.com');assert.equal(u.searchParams.get('scope'),'incoming-webhook');
   const cb='/api/slack/callback?code=mock-code&state='+u.searchParams.get('state');
   const redirect=await req(cb,undefined,303,false);assert.equal(redirect.headers.get('location'),'/app?view=settings&slack=connected');
   const again=await req(cb,undefined,303,false);assert.equal(again.headers.get('location'),'/app?view=settings&slack=failed');
   const s=await req('/api/state');assert.equal(s.integrations.slack.connected,true);assert.equal(s.integrations.slack.channel,'#forecast-test');assert.ok(!JSON.stringify(s).includes(webhook));
   const saved=await sql(env,'SELECT cipher FROM workspace_slack').first();assert.ok(!saved.cipher.includes(webhook));
   await req('/api/slack/send',{requestId:'denied',authorized:false},403);assert.equal(remote,0);
   await req('/api/slack/send',{requestId:'test-message',authorized:true});assert.equal(remote,1);
   await req('/api/slack/send',{requestId:'test-message',authorized:true},409);assert.equal(remote,1);
   await req('/api/slack/disconnect',{});assert.equal((await req('/api/state')).integrations.slack.connected,false);
 }finally{globalThis.fetch=oldFetch;rmSync(dir,{recursive:true,force:true});}
});
