'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {createHandler} = require('../api/webinar-register');
const {sendAcknowledgement} = require('../lib/webinarEmail');
const VALID = {name:'Test Learner',email:'learner@example.com',mobile:'+919876543210',experience:'2–5 years',aiKnowledge:'Basic awareness',careerGoal:'Build AI products',otherGoal:'',consent:true,website:''};
const ENV = {WEBINAR_WEB3FORMS_ACCESS_KEY:'mock-web3',RESEND_API_KEY:'mock-resend',RESEND_FROM:'PMpathshala <support@pmpathshala.com>'};
const BEFORE = Date.parse('2027-01-08T23:59:59+05:30');
const web3 = () => new Response(JSON.stringify({success:true}),{status:200});
const resend = () => new Response(JSON.stringify({id:'mock-email-id'}),{status:200});
async function run({body=VALID,method='POST',origin='https://www.pmpathshala.com',type='application/json',env=ENV,now=BEFORE,responses=[web3,resend]}={}) {
  const calls=[];
  const fetchImpl=async(url,options)=>{
    calls.push({url,options});
    const next=responses[calls.length-1];
    if(!next) throw Error('Unexpected network call');
    return next();
  };
  const response={headers:{},code:0,data:null,setHeader(k,v){this.headers[k]=v;},status(s){this.code=s;return this;},json(v){this.data=v;return this;},end(){return this;}};
  await createHandler({env,now:()=>now,fetchImpl})({method,headers:{origin,'content-type':type},body},response);
  return {response,calls};
}
test('accepts six fields and consent; Web3Forms precedes Resend',async()=>{
  const {response,calls}=await run();
  assert.equal(response.code,200);
  assert.deepEqual(response.data,{registered:true,acknowledgement:'accepted'});
  assert.equal(calls[0].url,'https://api.web3forms.com/submit');
  const p=JSON.parse(calls[0].options.body);
  assert.equal(p.access_key,'mock-web3');
  assert.equal(p.ai_knowledge,VALID.aiKnowledge);
  assert.equal(p.career_goal,VALID.careerGoal);
  assert.equal(p.mobile,VALID.mobile);
  assert.equal(calls[1].url,'https://api.resend.com/emails');
  const e=JSON.parse(calls[1].options.body);
  assert.deepEqual(e.to,[VALID.email]);
  assert.match(e.text,/Time: To be announced/);
  assert.equal(e.text.includes(VALID.mobile),false);
  assert.equal(response.headers['Access-Control-Allow-Origin'],'https://www.pmpathshala.com');
});
test('Other goal requires details and forwards them',async()=>{
  let r=await run({body:{...VALID,careerGoal:'Other'}});
  assert.equal(r.response.code,400);assert.equal(r.calls.length,0);
  r=await run({body:{...VALID,careerGoal:'Other',otherGoal:'Build a startup'}});
  assert.equal(JSON.parse(r.calls[0].options.body).other_career_goal,'Build a startup');
});
test('invalid fields, no consent, bot honeypot, invalid mobile, injection',async()=>{
  for(const partial of [{name:''},{email:'x@x'},{mobile:'9876543210'},{experience:'bogus'},{careerGoal:'bad'},{aiKnowledge:'bad'},{consent:false},{website:'bot'},{name:'<script>'},{email:'a@example.com\r\nBcc:bad@example.com'}]){
    const {response,calls}=await run({body:{...VALID,...partial}});assert.equal(response.code,400);assert.equal(calls.length,0);
  }
});
test('CORS denies untrusted or missing origins; preflight is side-effect free',async()=>{
  for(const origin of ['https://evil.example','null','https://pmpathshala.com.evil.example',null]){
    const {response,calls}=await run({origin});assert.equal(response.code,403);assert.equal(calls.length,0);
  }
  const {response,calls}=await run({method:'OPTIONS'});assert.equal(response.code,204);assert.equal(calls.length,0);
});
test('deadline and manual closure are enforced server-side',async()=>{
  for(const input of [{now:BEFORE+1000},{env:{...ENV,WEBINAR_REGISTRATION_CLOSED:'1'}}]){
    const {response,calls}=await run(input);assert.equal(response.code,410);assert.equal(calls.length,0);
  }
});
test('missing provider credentials fail before submitting',async()=>{
  const {response,calls}=await run({env:{...ENV,RESEND_FROM:''}});
  assert.equal(response.code,503);assert.equal(calls.length,0);
});
test('Web3Forms explicit rejection blocks email',async()=>{
  const {response,calls}=await run({responses:[()=>new Response(JSON.stringify({success:false}),{status:400})]});
  assert.equal(response.code,502);assert.equal(response.data.registered,false);assert.equal(calls.length,1);
});
test('Web3Forms timeout or uncertain result never sends email or retries submission',async()=>{
  for(const first of [()=>{throw Error('timeout');},()=>new Response('html error',{status:500}),()=>new Response(JSON.stringify({success:false}),{status:200})]){
    const {response,calls}=await run({responses:[first]});assert.equal(response.data.code,'SUBMISSION_UNKNOWN');assert.equal(calls.length,1);
  }
});
test('Resend rejection preserves confirmed registration without pretending email sent',async()=>{
  const {response,calls}=await run({responses:[web3,()=>new Response(JSON.stringify({message:'bad sender'}),{status:401})]});
  assert.equal(response.code,200);assert.deepEqual(response.data,{registered:true,acknowledgement:'unconfirmed'});assert.equal(calls.length,2);
});
test('Resend retry uses same idempotency key and payload',async()=>{
  const {response,calls}=await run({responses:[web3,()=>{throw Error('network');},resend]});
  assert.equal(response.data.acknowledgement,'accepted');
  assert.equal(calls[1].options.headers['Idempotency-Key'],calls[2].options.headers['Idempotency-Key']);
  assert.equal(calls[1].options.body,calls[2].options.body);
});
test('wrong content type, method and oversized payload are rejected',async()=>{
  for(const [overrides,code] of [[{type:'text/plain'},415],[{method:'GET'},405],[{body:{...VALID,x:'x'.repeat(5000)}},400]]){
    const {response,calls}=await run(overrides);assert.equal(response.code,code);assert.equal(calls.length,0);
  }
});
test('same email produces stable idempotency key and not the raw address',async()=>{
  const opts=[];
  const fetchImpl=async(_,o)=>{opts.push(o);return resend();};
  await sendAcknowledgement({email:VALID.email,apiKey:'test',from:ENV.RESEND_FROM,fetchImpl});
  await sendAcknowledgement({email:VALID.email,apiKey:'test',from:ENV.RESEND_FROM,fetchImpl});
  assert.equal(opts[0].headers['Idempotency-Key'],opts[1].headers['Idempotency-Key']);
  assert.ok(!opts[0].headers['Idempotency-Key'].includes(VALID.email));
});

test('all production forms are held behind the explicit release switch',async()=>{
 const blocked=await run({env:{...ENV,VERCEL_ENV:'production'}});
 assert.equal(blocked.response.code,503);assert.equal(blocked.calls.length,0);
 const released=await run({env:{...ENV,VERCEL_ENV:'production',FORMS_PRODUCTION_ENABLED:'1'}});
 assert.equal(released.response.code,200);
});
