import test from 'node:test';
import assert from 'node:assert/strict';
import {screen} from '../public/views.js';
test('main dashboard displays only four result metrics, each project, and all five upload categories',()=>{
 const projects=[{id:'p1',name:'Shortfall test',category:'Methane recovery'},{id:'p2',name:'Other project',category:'Biochar'}];
 const f={units:7000,contracted:15000,shortfall:7000,contractValueAtRisk:15500000,projectSummaries:[
 {projectId:'p1',units:4000,contracted:10000,shortfall:6000,contractValueAtRisk:12000000},
 {projectId:'p2',units:3000,contracted:5000,shortfall:1000,contractValueAtRisk:3500000}]};
 const html=screen({view:'dashboard',f,data:{workspace:{projects,findings:[],batches:[],documents:[]},integrations:{ai:true}}});
 assert.equal((html.match(/class="summary-kpi(?: |")/g)||[]).length,4);
 for(const t of ['Forecast credits','Buyer commitment','Delivery shortfall','Associated contract value at risk'])assert.equal(html.split(t).length-1,3);
 for(const t of ['Shortfall test','Other project','$120,000','$155,000','6,000'])assert.ok(html.includes(t),t);
 const inputs=screen({view:'inputs',project:'p1',f,data:{workspace:{projects,batches:[],documents:[],findings:[]},integrations:{ai:true}}});
 for(const t of ['01. Project Reports','02. Carbon Data','03. Certificates &amp; Evidence','04. Revenue &amp; Pricing','05. Buyer Agreements','Upload all five'])assert.ok(inputs.includes(t),t);
 for(const t of ['Projected gross sales','Evidence-complete','Revenue recovery','Monthly receipts forecast','Needs attention','Open findings','Next issuance'])assert.ok(!html.includes(t),t);
});
