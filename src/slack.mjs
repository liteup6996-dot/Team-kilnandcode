import {demand,Fault,str} from './records.mjs';
import {money} from './engine.mjs';
import {hash,random,sql} from './store.mjs';
import {readSlackSettings,saveSlackSettings,keyStorageAvailable} from './secrets.mjs';
export function slackWebhook(value){
  const s=typeof value==='string'?value.trim():'';
  demand(/^https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9]+\/[A-Za-z0-9]+\/[A-Za-z0-9_-]{12,240}$/.test(s),'Enter a valid Slack incoming-webhook URL.');
  return s;
}
function slackOAuthCredentials(e,c){
  const clientId=c.clientId||e.SLACK_CLIENT_ID||'',clientSecret=c.clientSecret||e.SLACK_CLIENT_SECRET||'';
  return {clientId,clientSecret,ready:/^[0-9]+\.[0-9]+$/.test(clientId)&&/^[A-Za-z0-9]{16,200}$/.test(clientSecret)};
}
export async function slackStatus(e,wid){
  let c={};try{c=await readSlackSettings(e,wid);}catch{return {connected:false,oauthReady:false,error:'Reconnect Slack.'};}
  const k=slackOAuthCredentials(e,c);
  return {connected:Boolean(c.webhook),oauthReady:k.ready,channel:c.channel||'',team:c.team||'',storage:keyStorageAvailable(e)};
}
export async function slackConnect(e,wid,origin,v){
  demand(keyStorageAvailable(e),'Secure connection storage is not configured.',503);
  const c=await readSlackSettings(e,wid);
  if(v.clientId||v.clientSecret){
    demand(/^[0-9]+\.[0-9]+$/.test(v.clientId||'')&&/^[A-Za-z0-9]{16,200}$/.test(v.clientSecret||''),'Enter the Slack app Client ID and Client Secret.');
    c.clientId=v.clientId;c.clientSecret=v.clientSecret;await saveSlackSettings(e,wid,c);
  }
  const k=slackOAuthCredentials(e,c);demand(k.ready,'Register a Slack app and enter its Client ID and Client Secret first.',409);
  const state=random(),digest=await hash(state);
  await sql(e,'DELETE FROM slack_oauth_states WHERE expires<? OR workspace_id=?',Date.now(),wid).run();
  await sql(e,'INSERT INTO slack_oauth_states (state_hash,workspace_id,expires) VALUES (?,?,?)',digest,wid,Date.now()+600000).run();
  const url=new URL('https://slack.com/oauth/v2/authorize');
  url.search=new URLSearchParams({client_id:k.clientId,scope:'incoming-webhook',state,redirect_uri:origin+'/api/slack/callback'}).toString();
  return url.href;
}
export async function slackCallback(e,wid,url){
  const state=url.searchParams.get('state')||'',code=url.searchParams.get('code')||'';
  demand(/^[a-f0-9]{64}$/.test(state),'Invalid Slack authorization state.',403);
  const key=await hash(state);
  const r=await sql(e,'DELETE FROM slack_oauth_states WHERE state_hash=? AND workspace_id=? AND expires>?',key,wid,Date.now()).run();
  demand(r.meta.changes===1,'Slack sign-in expired or was already used. Start again.',403);
  if(url.searchParams.has('error'))throw new Fault('Slack authorization was cancelled or declined.',400);
  demand(code.length>0&&code.length<=1000,'Slack did not return an authorization code.');
  const c=await readSlackSettings(e,wid),k=slackOAuthCredentials(e,c);demand(k.ready,'Slack app is not configured.');
  const body=new URLSearchParams({client_id:k.clientId,client_secret:k.clientSecret,code,redirect_uri:url.origin+'/api/slack/callback'});
  let parsed;
  try{const res=await fetch('https://slack.com/api/oauth.v2.access',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body,redirect:'error',signal:AbortSignal.timeout(12000)});parsed=await res.json();demand(res.ok&&parsed.ok===true,'Slack could not authorize the app. Verify the app settings and redirect URL.',502);}
  catch(e){if(e instanceof Fault)throw e;throw new Fault('Could not complete Slack authorization. Try connecting again.',502);}
  const webhook=slackWebhook(parsed.incoming_webhook?.url);
  await saveSlackSettings(e,wid,{...c,webhook,channel:str(parsed.incoming_webhook?.channel,100),team:str(parsed.team?.name,100)});
}
export async function slackManual(e,wid,v){
  demand(keyStorageAvailable(e),'Secure connection storage is not configured.',503);
  const c=await readSlackSettings(e,wid);
  await saveSlackSettings(e,wid,{...c,webhook:slackWebhook(v.webhook),channel:str(v.channel,100)||'Chosen Slack channel',team:''});
}
export async function slackSend(e,wid,f){
  const c=await readSlackSettings(e,wid);demand(c.webhook,'Connect Slack in Settings first.',409);
  const message='CarbonFlow forecast (modeled, not confirmed losses)\nForecast credits: '+f.units.toLocaleString('en-US')+'\nBuyer commitment: '+f.contracted.toLocaleString('en-US')+'\nDelivery shortfall: '+f.shortfall.toLocaleString('en-US')+'\nAssociated contract value at risk: '+money(f.contractValueAtRisk);
  let r;
  try{r=await fetch(slackWebhook(c.webhook),{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({text:message}),redirect:'error',signal:AbortSignal.timeout(10000)});}
  catch{throw new Fault('Slack delivery could not be confirmed. Check the channel before retrying.',502);}
  demand(r.ok&&(await r.text()).trim()==='ok','Slack rejected the notification. Check your channel connection.',502);
}
