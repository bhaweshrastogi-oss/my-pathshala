'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {createHandler:enrollment}=require('../api/enrollment-lead');
const {createHandler:quiz}=require('../api/quiz-lead');
const ENV={ENROLLMENT_WEB3FORMS_ACCESS_KEY:'mock-enrollment',QUIZ_WEB3FORMS_ACCESS_KEY:'mock-quiz'};
const lead={event:'lead',name:'Example Learner',email:'test@example.com',phone:'+91 9876543210',experience:'3 – 5 years',course_key:'ai',order_ref:'PM-TEST-01',consent:true,website:''};
const quizLead={event:'started',name:lead.name,email:lead.email,phone:lead.phone,experience:'2-5 years',website:''};
async function run(factory=enrollment,{body=lead,method='POST',origin='https://www.pmpathshala.com',type='application/json',env=ENV,response=()=>new Response('{"success":true}',{status:200}),orderStatus=async()=>({state:'COMPLETED',amount:4000000,merchantOrderId:lead.order_ref})}={}){
 const calls=[];let lookups=0;
 const fetchImpl=async (url,opts)=>{calls.push({url,payload:JSON.parse(opts.body)});return response();};
 const res={code:0,data:null,headers:{},setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(d){this.data=d;return this;},end(){return this;}};
 await factory({env,fetchImpl,orderStatus:async(id)=>{lookups++;return orderStatus(id);},now:()=>Date.parse('2026-12-25T07:00:00Z')})({method,headers:{origin,'content-type':type},body},res);
 return {res,calls,lookups,p:calls[0]?.payload};
}
test('enrollment uses a server key and authoritative course price, ignoring injected fields',async()=>{
 const {res,p,lookups}=await run(enrollment,{body:{...lead,amount:'₹1',subject:'Fake',status:'PAYMENT_CONFIRMED',access_key:'spoof',from_name:'Spoof'}});
 assert.equal(res.code,200);assert.equal(p.access_key,'mock-enrollment');assert.equal(p.amount,'₹40,000');assert.equal(p.status,'LEAD_CAPTURED — Awaiting Payment');assert.equal(lookups,0);assert.ok(!JSON.stringify(res.data).includes('mock-enrollment'));
});
test('enrollment rejects invalid fields, missing consent and invalid offer',async()=>{
 for(const changes of [{consent:false},{email:'x@not-email'},{website:'bot'},{name:'<b>bad</b>'},{course_key:'invalid'},{order_ref:'../bad'},{experience:'wrong'},{offer_token:'fake'}]){
  const {res,calls}=await run(enrollment,{body:{...lead,...changes}});assert.equal(res.code,400);assert.equal(calls.length,0);
 }
});
test('untrusted origin and malformed inputs never call a provider',async()=>{
 for(const [opts,code] of [[{origin:'https://www.pmpathshala.com.evil.com'},403],[{origin:null},403],[{method:'GET'},405],[{type:'text/plain'},415],[{body:{...lead,large:'x'.repeat(5000)}},400]]){
  const {res,calls}=await run(enrollment,opts);assert.equal(res.code,code);assert.equal(calls.length,0);
 }
});
test('preview allows only its exact URL and production remains gated',async()=>{
 const env={...ENV,VERCEL_ENV:'preview',VERCEL_URL:'example-preview.vercel.app'};
 assert.equal((await run(enrollment,{env,origin:'https://example-preview.vercel.app'})).res.code,200);
 assert.equal((await run(enrollment,{env,origin:'https://attacker.vercel.app'})).res.code,403);
 assert.equal((await run(enrollment,{env:{...ENV,VERCEL_ENV:'production'}})).res.code,503);
 assert.equal((await run(enrollment,{env:{...ENV,VERCEL_ENV:'production',FORMS_PRODUCTION_ENABLED:'1'}})).res.code,200);
 assert.equal((await run(enrollment,{method:'OPTIONS'})).calls.length,0);
});
test('missing key and provider rejection or timeout fail safely',async()=>{
 const missing=await run(enrollment,{env:{}});assert.equal(missing.res.code,503);assert.equal(missing.calls.length,0);
 for(const response of [()=>new Response('{"success":false}',{status:400}),()=>new Response('{"success":false}',{status:200}),()=>{throw Error('timeout');}]){
   const {res,calls}=await run(enrollment,{response});assert.equal(res.code,502);assert.equal(calls.length,1);assert.equal(res.data.ok,false);
 }
});
test('payment review cannot be issued for pending, fake, or amount-mismatched orders',async()=>{
 for(const state of [{state:'PENDING',amount:4000000},{state:'COMPLETED',amount:100},{state:'COMPLETED',amount:4000000,merchantOrderId:'other'},{state:'COMPLETED'},null]){
  const {res,calls,lookups}=await run(enrollment,{body:{...lead,event:'payment_review'},orderStatus:async()=>state});assert.equal(res.code,409);assert.equal(calls.length,0);assert.equal(lookups,1);
 }
});
test('completed payment uses review status, not fulfilment trigger or browser identity',async()=>{
 const {res,p,lookups}=await run(enrollment,{body:{...lead,event:'payment_review'}});
 assert.equal(res.code,200);assert.equal(lookups,1);assert.equal(p.payment_state,'COMPLETED');assert.match(p.status,/^PAYMENT_REVIEW_REQUIRED/);assert.equal(p.name,undefined);assert.equal(p.email,undefined);assert.equal(p.phone,undefined);
});
test('payment initiation requires a real checkout',async()=>{
 const result=await run(enrollment,{body:{...lead,event:'payment_initiated'},orderStatus:async()=>({state:'PENDING',amount:4000000})});assert.equal(result.res.code,200);assert.match(result.p.status,/^PAYMENT_INITIATED/);
 const fail=await run(enrollment,{body:{...lead,event:'payment_initiated'},orderStatus:async()=>({state:'FAILED',amount:4000000})});assert.equal(fail.res.code,409);assert.equal(fail.calls.length,0);
});
test('quiz signup uses a separate key and completion score is labelled browser-reported',async()=>{
 const start=await run(quiz,{body:quizLead});assert.equal(start.res.code,200);assert.equal(start.p.access_key,'mock-quiz');assert.equal(start.p.status,'QUIZ_STARTED');
 const finish=await run(quiz,{body:{...quizLead,event:'completed',score:12,band:'fake'}});assert.equal(finish.res.code,200);assert.equal(finish.p.band,'AI PM READY');assert.match(finish.p.score_source,/not certified/);
});
test('invalid quiz scores and experience rejected',async()=>{
 for(const changes of [{event:'completed',score:16},{event:'completed',score:-1},{event:'completed',score:'10'},{event:'started',experience:'foo'},{phone:'123'}]){
 const {res,calls}=await run(quiz,{body:{...quizLead,...changes}});assert.equal(res.code,400);assert.equal(calls.length,0);
 }
});
test('legacy quiz supports optional phone and is routed to secure quiz form',async()=>{
 const {res,p}=await run(quiz,{body:{event:'legacy_started',name:lead.name,email:lead.email,phone:'',website:''}});assert.equal(res.code,200);assert.equal(p.access_key,'mock-quiz');
});
