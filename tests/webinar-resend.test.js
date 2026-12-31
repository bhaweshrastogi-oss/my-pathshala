'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { handler } = require('../api/send-webinar-confirmation');
const LIVE='https://www.pmpathshala.com';
const PREVIEW='https://test-branch-team.vercel.app';
const clock=()=>Date.parse('2026-12-25T00:00:00+05:30');
const env={VERCEL_ENV:'production',WEBINAR_RESEND_MODE:'live',WEBINAR_TURNSTILE_SITE_KEY:'site-key',WEBINAR_TURNSTILE_SECRET_KEY:'secret-key',RESEND_API_KEY:'mock-provider-key'};
const sample={email:'Student@example.com',token:'test-token'};
function mockResponse(status,data){return {ok:status>=200&&status<300,status,json:async()=>data};}
async function invoke({vars=env,body=sample,method='POST',origin=LIVE,headers={},now=clock,check={success:true,hostname:new URL(origin).hostname,action:'webinar-confirmation'},providerStatus=200,verifyStatus=200,emailData={id:'mock-id'},throwAt='',calls=[]}={}){
  const req={method,headers:{origin,'content-type':'application/json',...headers},body};
  const res={headers:{},setHeader(k,v){this.headers[k]=v;},end(x){this.body=JSON.parse(x);}};
  const request=async (url,opts)=>{calls.push({url,opts});if(url.includes('siteverify')){if(throwAt==='verify')throw Error('timeout');return mockResponse(verifyStatus,check);}if(throwAt==='resend')throw Error('timeout');return mockResponse(providerStatus,emailData);};
  await handler(req,res,{env:vars,request,now});return {res,calls};
}
test('default off: GET reveals only disabled state, POST never calls providers',async()=>{
 const off={...env,WEBINAR_RESEND_MODE:undefined};const g=await invoke({vars:off,method:'GET'});assert.deepEqual(g.res.body,{enabled:false,ready:false}); const p=await invoke({vars:off});assert.equal(p.res.statusCode,503);assert.equal(p.calls.length,0);
});
test('configuration exposes only public key',async()=>{const {res,calls}=await invoke({method:'GET'});assert.deepEqual(res.body,{enabled:true,ready:true,siteKey:'site-key'});assert.equal(calls.length,0);});
test('valid human token is verified before Resend; fixed branded template and normalized recipient',async()=>{
 const {res,calls}=await invoke();assert.equal(res.statusCode,200);assert.deepEqual(res.body,{accepted:true});assert.equal(calls.length,2);assert.match(calls[0].url,/siteverify/);assert.equal(calls[0].opts.body.get('response'),'test-token');assert.equal(calls[0].opts.body.get('secret'),'secret-key');assert.match(calls[1].url,/api.resend.com/);const mail=JSON.parse(calls[1].opts.body);assert.deepEqual(mail.to,['student@example.com']);assert.equal(mail.from,'PMpathshala <support@pmpathshala.com>');assert.equal(mail.reply_to,'support@pmpathshala.com');assert.match(mail.html,/10 January 2027/);assert.match(mail.html,/logo-email.png/);assert.doesNotMatch(mail.html,/gmail\.com|web3forms\.com|vercel\.app/i);assert.match(mail.html,/Privacy policy/);assert.match(mail.text,/90 minutes/);
});
test('idempotency is stable across capitalization and token; no raw email in key',async()=>{
 const a=await invoke(),b=await invoke({body:{email:'student@EXAMPLE.COM',token:'other'}});assert.equal(a.calls[1].opts.headers['Idempotency-Key'],b.calls[1].opts.headers['Idempotency-Key']);assert.doesNotMatch(a.calls[1].opts.headers['Idempotency-Key'],/@/);assert.equal(a.calls[1].opts.body,b.calls[1].opts.body);
});
test('invalid origin, body, content type or method never call providers',async()=>{
 for(const opts of [{origin:'https://evil.example'}, {body:{...sample,subject:'attacker'}},{body:{...sample,email:'invalid'}},{body:{...sample,token:''}},{headers:{'content-type':'text/plain'}},{headers:{'content-length':'5000'}},{body:{email:'a'.repeat(4100),token:'t'}},{method:'PUT'}]){
 const {res,calls}=await invoke(opts);assert.ok(res.statusCode>=400);assert.equal(calls.length,0);
 }
});
test('CAPTCHA failure, replay, hostname mismatch and action mismatch prevent sending',async()=>{
 for(const check of [{success:false},{success:false,'error-codes':['timeout-or-duplicate']},{success:true,hostname:'evil.example',action:'webinar-confirmation'},{success:true,hostname:'www.pmpathshala.com',action:'other'}]){const {res,calls}=await invoke({check});assert.equal(res.statusCode,403);assert.equal(calls.length,1);}
});
test('CAPTCHA timeout or provider rejection does not call Resend',async()=>{for(const opts of [{verifyStatus:500},{throwAt:'verify'}]){const {res,calls}=await invoke(opts);assert.equal(res.statusCode,503);assert.equal(calls.length,1);}});
test('Resend failure, timeout and malformed success are never reported accepted',async()=>{for(const opts of [{providerStatus:401},{providerStatus:429},{throwAt:'resend'},{emailData:{}}]){const {res,calls}=await invoke(opts);assert.equal(res.statusCode,502);assert.equal(res.body.accepted,undefined);assert.equal(calls.length,2);}});
test('expiry and missing configuration do not call any providers',async()=>{for(const opts of [{vars:{...env,RESEND_API_KEY:''}},{vars:{...env,WEBINAR_TURNSTILE_SECRET_KEY:''}},{now:()=>Date.parse('2027-01-09T00:00:00+05:30')}]){const {res,calls}=await invoke(opts);assert.equal(res.statusCode,503);assert.equal(calls.length,0);}});
test('live cannot be enabled on a preview deployment',async()=>{const {res,calls}=await invoke({vars:{...env,VERCEL_ENV:'preview'},origin:PREVIEW});assert.equal(res.statusCode,503);assert.equal(calls.length,0);});
test('preview test mode accepts only configured recipient and exact deployment hostname',async()=>{const vars={...env,VERCEL_ENV:'preview',WEBINAR_RESEND_MODE:'test',WEBINAR_RESEND_TEST_EMAIL:'student@example.com',VERCEL_BRANCH_URL:'test-branch-team.vercel.app'};const ok=await invoke({vars,origin:PREVIEW});assert.equal(ok.res.statusCode,200);for(const opts of [{body:{email:'other@example.com',token:'t'},origin:PREVIEW},{origin:'https://other.vercel.app'}]){const {res,calls}=await invoke({vars,...opts});assert.equal(res.statusCode,403);assert.equal(calls.length,0);}});
test('test cannot be enabled in production',async()=>{const {res,calls}=await invoke({vars:{...env,WEBINAR_RESEND_MODE:'test',WEBINAR_RESEND_TEST_EMAIL:'student@example.com'}});assert.equal(res.statusCode,503);assert.equal(calls.length,0);});
