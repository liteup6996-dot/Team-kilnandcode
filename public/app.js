import {$,h,q,n,button,link,submit,note,empty,hidden,field,check,ic,inputCategories,inputCards} from './ui.js?v=10';
import {landing,login,screen,shell,labels} from './views.js?v=10';
import {formProject,formBatch,formCsv,csvReview,formUpload,formDocument,formTaskCreate,findingDetail,taskDetail,formContract,formAssign,formPricing,formBundle,formBundleReview} from './forms.js?v=10';
const root=$('#root'),dialog=$('#dialog'),toasts=$('#toast');
const S={mode:'',register:false,view:'dashboard',project:'',period:'',detail:'',tab:'overview',delay:45,price:'',search:'',evidenceFilter:'',findingFilter:'Open',data:null,f:null,tabUrl:null,csv:null,uploadType:'other',uploadCategory:'certificates'};
let toastTimer;let currentModal=null;let requestVersion=0;let lastForecastScope=null;
try{document.documentElement.dataset.theme=localStorage.getItem('carbonflow-theme')||'light';}catch{}
function toast(message,error=false){
  clearTimeout(toastTimer);toasts.textContent=message;toasts.className='show'+(error?' error':'');
  toastTimer=setTimeout(()=>{toasts.className='';},error?9000:6200);
}
async function fetchApi(path,{method='GET',body,blob=false}={}){
  const f=body instanceof FormData;
  const x=await fetch(path,{method,headers:!f&&body!==undefined?{'content-type':'application/json'}:{},body:body===undefined?undefined:f?body:JSON.stringify(body),credentials:'same-origin'});
  if(!x.ok){
    let msg='Request failed ('+x.status+').';try{const a=await x.json();if(a.error)msg=a.error;}catch{}
    const e=new Error(msg);e.status=x.status;throw e;
  }
  return blob?x.blob():x.json();
}
const post=(p,b)=>fetchApi(p,{method:'POST',body:b??{}});
function getRoute(){
  const url=new URL(location.href), p=url.searchParams;
  S.view=Object.hasOwn(labels,p.get('view'))?p.get('view'):'dashboard';S.detail=S.view==='projects'?p.get('detail')||'':'';
  S.project=S.view==='inputs'?p.get('project')||'':'';S.tab=p.get('tab')||'overview';S.tabUrl=p.get('task')||'';
}
async function refresh(){
  const version=++requestVersion;
  const params=new URLSearchParams();
  if(!['dashboard','forecast','inputs'].includes(S.view)&&(S.detail||S.project))params.set('project',S.detail||S.project);
  if(!S.detail&&['monitoring','forecast'].includes(S.view)&&S.period)params.set('period',S.period);
  
  const [data,f]=await Promise.all([fetchApi('/api/state'),fetchApi('/api/forecast?'+params)]);
  if(version!==requestVersion)return;
  const scope=S.view+":"+params.toString();
  S.exposureChanged=lastForecastScope===scope&&S.f&&S.f.exposure!==f.exposure;lastForecastScope=scope;
  S.data=data;S.f=f;if(S.view==='inputs'&&!data.workspace.projects.some(p=>p.id===S.project))S.project=data.workspace.projects[0]?.id||'';render();
}
function render(){
  if(location.pathname==='/app'&&S.data&&S.f)root.innerHTML=shell(S,screen(S));
  else if(location.pathname==='/login')root.innerHTML=login(S.mode,S.register);
  else root.innerHTML=landing(S.landing);
}
function route(path){
  if(location.pathname!=='/app'){location.href=path;return;}
  history.pushState({},'',path);S.search='';S.period='';getRoute();
  if(dialog.open)dialog.close();window.scrollTo({top:0,behavior:'instant'});
  refresh().then(()=>{if(S.tabUrl&&record('tasks',S.tabUrl))open('task',S.tabUrl);}).catch(failed);
}
function failed(e){
  if(e.status===401&&location.pathname==='/app')location.href='/login';else toast(e.message||'Something went wrong.',true);
}
function modal(title,body){
  dialog.dataset.kind=currentModal?.which||'default';
  dialog.innerHTML='<div class="dialog-head"><h2 id="dialog-title">'+h(title)+'</h2>'+button('Close','close',{icon:'close',variant:'quiet mini'})+'</div><div class="dialog-body">'+body+'<div id="dialog-error" role="alert" hidden></div></div>';
  dialog.setAttribute('aria-labelledby','dialog-title');
  if(!dialog.open)dialog.showModal();else dialog.scrollTop=0;
}
function modalError(e){
  const target=$('#dialog-error');
  if(target&&dialog.open){target.innerHTML=note(e.message||'Something went wrong.','danger');target.hidden=false;}
  failed(e);
}
function record(name,id){return S.data?.workspace[name].find(x=>x.id===id);}
function open(which,id=''){
  currentModal={which,id};
  if(which==='bundle-start')modal('Upload all five files',formBundle(S));
  if(which==='bundle-review')modal('Review and confirm',formBundleReview(S,id));
  if(which==='project')modal(id?'Edit project':'Create carbon project',formProject(S,id));
  if(which==='batch')modal(id?'Edit monitoring batch':'Add monitoring batch',formBatch(S,id));
  if(which==='csv')modal('02. Carbon Data',formCsv(S));
  if(which==='upload')modal(inputCategories.find(c=>c[0]===S.uploadCategory)?.[1]||'Upload file',formUpload(S,id));
  if(which==='pricing')modal('04. Revenue & Pricing',formPricing(S));
  if(which==='document'){const d=record('documents',id);if(d)modal(d.name,formDocument(S,d));}
  if(which==='finding'){const f=record('findings',id);if(f)modal(f.title,findingDetail(S,f));}
  if(which==='task-create'){const f=record('findings',id);if(f)modal('Create corrective action',formTaskCreate(S,f));}
  if(which==='assign-task'){const t=record('tasks',id);if(t)modal('Assign corrective action',formAssign(S,t));}
  if(which==='task'){const t=record('tasks',id);if(t)modal(t.title,taskDetail(S,t));}
  if(which==='contract')modal(id?'Edit buyer commitment':'Add buyer commitment',formContract(S,id));
  if(which==='reject')modal('Reject document','<form class="form" data-form="document-review">'+hidden('id',id)+hidden('review','Rejected')+field('note','Reason for rejecting','',{required:true})+check('authorized','I authorize rejecting this document.')+submit('Reject document','warning')+'</form>');
  if(which==='dispatch')modal('Authorize external notification','<p>An external email will be sent to '+h(record('tasks',id)?.email)+'. Make.com receives the assigned task and commercial amount, not the uploaded files.</p><form class="form" data-form="dispatch">'+hidden('id',id)+check('authorized','I authorize sending this notification to the named recipient.')+submit('Dispatch notification','integrations')+'</form>');
  if(which==='retry')modal('Authorize controlled retry','<p>Check Make’s execution history first. Authorize this retry only if the previous notification was not sent.</p><form class="form" data-form="retry">'+hidden('id',id)+check('inspected','I checked the Make.com history and confirmed no notification was sent.')+submit('Mark safe to retry','check')+'</form>');
  if(which==='seed-private')modal('Load fictional EcoHarvest sample?',note('Adds one fictional project and two fictional buyer commitments to this empty private workspace.')+'<form class="form" data-form="seed-private">'+check('confirmed','I want to add the fictional data.')+submit('Load sample','check')+'</form>');
  if(which==='reset')modal('Start a fresh demo?',note('This signs you out of the current demo copy and creates a new one. Changes to the old demo will no longer be accessible.')+'<form class="form" data-form="reset">'+check('confirmed','I want to start fresh.')+submit('Create fresh demo','activity')+'</form>');
}
function close(){if(dialog.open)dialog.close();currentModal=null;}
function download(blob,name){
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1200);
}
async function report(id){
  const file=await fetchApi('/api/report',{method:'POST',body:{projectId:id},blob:true});
  download(file,'CarbonFlow_Readiness_Report.pdf');toast('Draft readiness report downloaded.');await refresh();
}
function working(el,label){
  if(!el||el.disabled)return ()=>{};
  const original=el.innerHTML;el.disabled=true;el.textContent=label;el.setAttribute('aria-busy','true');
  return ()=>{if(el.isConnected){el.innerHTML=original;el.disabled=false;el.removeAttribute('aria-busy');}};
}
document.addEventListener('click',async e=>{
  const a=e.target.closest('a[href]');
  if(a&&location.pathname==='/app'&&!a.download&&a.origin===location.origin&&a.pathname==='/app'&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();route(a.pathname+a.search);return;}
  const el=e.target.closest('[data-action]');if(!el)return;
  const {action,id}=el.dataset;
  let end=()=>{};
  try{
    if(action==='theme'){
      const v=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=v;try{localStorage.setItem('carbonflow-theme',v);}catch{}return;
    }
    if(action==='menu'){const expanded=root.querySelector('.app')?.classList.toggle('nav-open');$('.topbar .menu')?.setAttribute('aria-expanded',String(Boolean(expanded)));if(expanded)$('#workspace-nav .main-nav a')?.focus();else $('.topbar .menu')?.focus();return;}
    if(action==='close'){close();return;}
    if(action==='slack-connect'){
      if(S.data.integrations.slack?.oauthReady){end=working(el,'Connecting…');const r=await post('/api/slack/connect');location.href=r.url;return;}
      modal('Connect Slack','<p>Set up a Slack app once, then sign in and choose a channel.</p><ol class="slack-steps"><li>Open <a href="https://api.slack.com/apps" target="_blank" rel="noopener">Slack app settings</a> and create an app from scratch.</li><li>In OAuth &amp; Permissions, add the <b>incoming-webhook</b> scope and this redirect URL:<code>'+h(location.origin+'/api/slack/callback')+'</code></li><li>Copy Client ID and Client Secret from Basic Information.</li></ol><form class="form" data-form="slack-connect">'+field('clientId','Slack Client ID','',{required:true})+field('clientSecret','Slack Client Secret','',{type:'password',required:true,extra:'autocomplete="off"'})+submit('Continue to Slack')+'</form>');return;
    }
    if(action==='slack-disconnect'){modal('Disconnect Slack?','<p>CarbonFlow will forget this connection. You can reconnect later.</p><form class="form" data-form="slack-disconnect">'+submit('Disconnect')+'</form>');return;}
    if(action==='slack-send'){modal('Share forecast in Slack','<p>This sends the four combined forecast figures to '+h(S.data.integrations.slack?.channel||'the connected Slack channel')+'. No uploaded documents are sent.</p><form class="form" data-form="slack-send">'+hidden('requestId',crypto.randomUUID())+check('authorized','I authorize sending this forecast to the connected channel.')+submit('Send forecast')+'</form>');return;}
    if(action==='remove-openai'){modal('Remove OpenAI connection?', '<p>New uploads will not run AI analysis until another key is saved.</p><form class="form" data-form="remove-openai">'+submit('Remove key')+'</form>');return;}
    if(action==='simple-checklist'){for(const box of dialog.querySelectorAll('input[type=checkbox][name^=req-]'))box.checked=['req-calibration','req-monitoring'].includes(box.name);toast('Basic checklist selected. Save the project to apply.');return;}
    if(action==='toggle-registration'){S.register=!S.register;render();return;}
    if(action==='demo'){end=working(el,'Opening…');await post('/api/auth/demo');location.href='/app';return;}
    if(action==='logout'){
      if(S.data.kind==='site'){location.href='/auth/signout';return;}
      end=working(el,'Signing out…');await post('/api/auth/logout');location.href='/';return;
    }
    if(action==='project-details'){route('/app?view=inputs&project='+q(id));return;}
    if(action==='scenario-reset'){S.delay=45;S.price='';await refresh();return;}
    if(action==='report'){end=working(el,'Generating…');await report(id);return;}
    if(action==='csv-commit'){
      if(!S.csv)return;end=working(el,'Importing…');const r=await post('/api/csv/import',S.csv);S.csv=null;close();toast(r.message);await refresh();return;
    }
    if(action==='extract'||action==='explain'){
      end=working(el,action==='extract'?'Extracting source fields…':'Generating brief…');
      const r=await post(action==='extract'?'/api/extract':'/api/finding/explain',{id});await refresh();
      open(action==='extract'?'document':'finding',id);toast(r.message);return;
    }
    if(action==='upload-finding'){
      const f=record('findings',id);S.uploadType=['monitoring','gas','calibration','operations','worksheet'].includes(f.rule)?f.rule:'monitoring';
      S.uploadCategory=S.uploadType==='monitoring'?'reports':'certificates';open('upload',f.batchId);return;
    }
    if(action==='upload-category'){
      if(id==='carbon'){open('csv');return;}
      if(id==='revenue'){open('pricing');return;}
      S.uploadCategory=id;S.uploadType=id==='reports'?'monitoring':id==='agreements'?'agreement':'other';open('upload');return;
    }
    if(action==='upload'){modal('Choose an upload category',inputCards());return;}
    open(action,id);
  }catch(error){modalError(error);}finally{end();}
});
async function csvFileText(file){
  if(!file?.size)throw new Error('Choose a CSV or XLSX file.');
  if(/\.xlsx$/i.test(file.name)){const fd=new FormData();fd.set('file',file);return (await post('/api/table/convert',fd)).csv;}
  if(!/\.csv$/i.test(file.name)||file.size>128000)throw new Error('Choose a CSV under 128 KB or XLSX under 3 MB.');
  return file.text();
}
document.addEventListener('submit',async e=>{
  const form=e.target.closest('[data-form]');if(!form)return;e.preventDefault();
  const action=form.dataset.form, d=new FormData(form), v=Object.fromEntries(d.entries());
  const end=working(form.querySelector('button[type=submit]'),({upload:'Uploading privately…',csv:'Validating…',report:'Generating…',dispatch:'Sending to Make…'})[action]||'Saving…');
  try{
    if(action==='login'||action==='register'){await post('/api/auth/'+action,v);location.href='/app';return;}
    if(action==='report'){await report(v.projectId);return;}
    if(action==='openai-key'||action==='remove-openai'){const r=await post('/api/settings/openai',action==='remove-openai'?{remove:true}:{apiKey:v.apiKey});close();await refresh();toast(r.message);return;}
    if(action==='slack-connect'){const r=await post('/api/slack/connect',v);location.href=r.url;return;}
    if(action==='slack-webhook'||action==='slack-disconnect'||action==='slack-send'){
      if(action==='slack-send'&&!v.authorized)throw new Error('Confirm the Slack notification first.');
      if(action==='slack-send')v.authorized=true;
      const r=await post('/api/slack/'+action.slice(6),v);close();await refresh();toast(r.message);return;
    }
    if(action==='bundle-start'){
      const files=[['reports','monitoring'],['certificates','calibration'],['agreements','agreement']];
      for(const [k] of files){
        const file=v[k];if(!file?.size||file.size>3*1024*1024)throw new Error('Choose each document under 3 MB.');
        if(!(k==='certificates'?/\.(pdf|png|jpe?g)$/i:/\.(pdf|docx)$/i).test(file.name))throw new Error('Invalid file format for '+k+'.');
      }
      const btn=form.querySelector('button[type=submit]');if(btn)btn.textContent='Validating spreadsheets…';
      const carbon=await csvFileText(v.carbon),pricing=await csvFileText(v.revenue);
      const start=await post('/api/bundle/start',{name:v.name,country:v.country,category:v.category,carbon,pricing});
      try{
        for(let j=0;j<files.length;j++){
          const [category,type]=files[j],fd=new FormData();fd.set('file',v[category]);fd.set('type',type);fd.set('uploadCategory',category);fd.set('batchId',start.batchId);fd.set('analyze',S.data.integrations.ai?'yes':'no');
          if(btn)btn.textContent=(S.data.integrations.ai?'Uploading & analyzing ':'Uploading ')+(j+3)+' of 5…';
          await post('/api/upload',fd);
        }
        history.pushState({},'','/app?view=inputs&project='+q(start.id));getRoute();await refresh();open('bundle-review',start.batchId);toast('All five inputs saved. Review the document details.');return;
      }catch(error){
        close();route('/app?view=inputs&project='+q(start.id));toast('Project and spreadsheets saved. Continue any unfinished documents individually. '+error.message,true);return;
      }
    }
    if(action==='bundle-confirm'){
      if(!v.authorized)throw new Error('Review the documents and confirm before accepting.');
      v.authorized=true;const r=await post('/api/bundle/confirm',v);close();route('/app?view=dashboard');toast(r.message);return;
    }
    if(action==='scenario'){S.delay=v.delay;S.price=v.price;await refresh();toast('Scenario updated. Source records were not changed.');return;}
    if(action==='seed-private'){
      if(!v.confirmed)throw new Error('Confirm that you want to load the sample.');
      const result=await post('/api/seed-private',{confirmed:true});close();route('/app');toast(result.message);return;
    }
    if(action==='reset'){
      if(!v.confirmed)throw new Error('Confirm that you want a fresh demo.');
      await post('/api/reset');location.href='/app';return;
    }
    if(action==='csv'||action==='pricing-file'){
      if(!v.file?.size)throw new Error('Choose a CSV or XLSX file.');
      let csv;
      if(/\.xlsx$/i.test(v.file.name)){const fd=new FormData();fd.set('file',v.file);csv=(await post('/api/table/convert',fd)).csv;}
      else {if(!/\.csv$/i.test(v.file.name)||v.file.size>128000)throw new Error('Choose a CSV under 128 KB or an XLSX under 3 MB.');csv=await v.file.text();}
      if(action==='pricing-file'){const r=await post('/api/pricing/preview',{csv});modal('Review Revenue & Pricing',formPricing(S,{...r,batchId:v.batchId}));return;}
      S.csv={csv,projectId:v.projectId};
      const r=await post('/api/csv/preview',S.csv);modal('Review Carbon Data',csvReview(r.rows));return;
    }
    if(action==='upload'){
      if(!v.file?.size)throw new Error('Choose an evidence file.');
      const r=await new Promise((resolve,reject)=>{
        const xhr=new XMLHttpRequest();xhr.open('POST','/api/upload');xhr.responseType='json';
        xhr.upload.onprogress=(x)=>{if(x.lengthComputable){const el=form.querySelector('button[type=submit]');if(el)el.textContent=(x.loaded>=x.total&&v.analyze==='yes')?'Analyzing document…':'Uploading '+Math.min(100,Math.round(x.loaded/x.total*100))+'%';}};
        xhr.onload=()=>xhr.status>=200&&xhr.status<300?resolve(xhr.response):reject(new Error(xhr.response?.error||'Upload failed ('+xhr.status+').'));
        xhr.onerror=()=>reject(new Error('Upload failed. Check your connection and try again.'));
        xhr.timeout=90000;xhr.ontimeout=()=>reject(new Error('Upload timed out. Check the evidence vault before retrying.'));xhr.send(d);
      });
      await refresh();open('document',r.id);toast(r.message);return;
    }
    if(action==='project')v.requirements=Object.keys(v).filter(k=>k.startsWith('req-')).map(k=>k.slice(4));
    if(action==='batch')v.confirmed=Boolean(v.confirmed);
    if(action==='document-confirm')v.updateBatch=Boolean(v.updateBatch);
    if(['document-review','quick-review','agreement-confirm','dispatch','retry'].includes(action)){
      const key=action==='retry'?'inspected':'authorized';if(!v[key])throw new Error('Please explicitly authorize this action.');v[key]=true;
    }
    const paths={'pricing-save':'pricing/apply','agreement-confirm':'agreements/confirm',project:'projects',batch:'batches',contract:'contracts',task:'tasks','assign-task':'tasks/assign','document-confirm':'evidence/confirm','document-review':'evidence/review','quick-review':'evidence/quick-review',settings:'settings',dispatch:'automation/dispatch',retry:'automation/retry-authorization'};
    if(!paths[action])return;
    const r=await post('/api/'+paths[action],v);await refresh();
    if(action==='project'){close();route('/app?view=inputs&project='+q(r.id));}else if(action==='quick-review'){close();}else if(action==='document-confirm'||action==='document-review'||action==='agreement-confirm')open('document',r.id);
    else if(action==='task'||action==='assign-task')open('task',r.id);
    else if(action==='dispatch')open('task',v.id);
    else close();
    toast(r.message||'Saved.');
  }catch(error){modalError(error);}finally{end();}
});
document.addEventListener('change', e=>{
  const input=e.target;if(!(input instanceof HTMLSelectElement))return;
  if(input.name==='input-project'){route('/app?view=inputs&project='+q(input.value));return;}
  if(input.name==='filter-project'){S.project=input.value;S.period='';refresh().catch(failed);}
  if(input.name==='filter-period'){S.period=input.value;refresh().catch(failed);}
  if(input.name==='filter-evidence'){S.evidenceFilter=input.value;render();}
  if(input.name==='filter-finding'){S.findingFilter=input.value;render();}
});
document.addEventListener('input', e=>{
  const input=e.target;
  if(input.name==='project-search'){
    S.search=input.value;const pos=input.selectionStart;render();
    const target=$('[name="project-search"]');if(target){target.focus();target.setSelectionRange(pos,pos);}
  }
});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('.app.nav-open')&&!dialog.open){$('.app.nav-open').classList.remove('nav-open');$('.topbar .menu')?.setAttribute('aria-expanded','false');$('.topbar .menu')?.focus();}});
addEventListener('popstate',()=>{if(location.pathname==='/app'){getRoute();S.period='';refresh().catch(failed);}});
async function init(){
  if(location.pathname==='/app'){getRoute();await refresh();const slack=new URL(location.href).searchParams.get('slack');if(slack)toast(slack==='connected'?'Slack successfully connected.':'Slack authorization failed or was cancelled. Check app settings and retry.',slack!=='connected');if(S.tabUrl&&record('tasks',S.tabUrl))open('task',S.tabUrl);return;}
  if(location.pathname==='/login'){render();S.mode=(await fetchApi('/api/auth/mode')).mode;render();return;}
  render();
}
init().catch(e=>{failed(e);if(location.pathname==='/app'&&e.status!==401)root.innerHTML='<main class="login-wrap"><div class="card login"><h1>Workspace not available</h1>'+note(e.message,'danger')+link('Return to sign-in','/login','quiet')+'</div></main>';});
