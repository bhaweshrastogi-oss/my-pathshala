'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../webinar.js'),'utf8');
const CONFIRM='/api/send-webinar-confirmation';
const W3='https://api.web3forms.com/submit';
function mockResponse(status,data){return {ok:status>=200&&status<300,status,json:async()=>data};}
async function run({config={enabled:true,ready:true,siteKey:'site-test'},w3Status=200,w3Data={success:true},emailStatus=200,emailData={accepted:true},captcha='mock-token',networkError='',honeypot='',at='2026-12-25T00:00:00+05:30'}={}){
 const calls=[],handlers={},panel={dataset:{},focus(){},hidden:true,textContent:''},formData={name:'Test Person',email:'student@example.com',mobile:'+911234567890',experience:'0–2 years',aiKnowledge:'Basic awareness',careerGoal:'Transition into AI PM',consent:'on',website:honeypot};
 const submit={before(){},textContent:'Register',disabled:false};const form={dataset:{},hidden:true,parentElement:{querySelector:()=>panel},elements:{mobile:{value:formData.mobile,addEventListener(){},setCustomValidity(){},reportValidity(){}},careerGoal:{value:formData.careerGoal,addEventListener(){}},otherGoal:{},name:{focus(){}}},querySelector(sel){return sel.includes('button')?submit:{hidden:true};},addEventListener(type,fn){handlers[type]=fn;},reportValidity(){return true;},reset(){}};
 const campaign={hidden:true}; const document={querySelector(sel){return sel.includes('campaign')?campaign:null;},querySelectorAll(sel){return sel.includes('wb-form')?[form]:[];},addEventListener(){},createElement(){return{style:{},remove(){}};},head:{appendChild(){throw Error('mock Turnstile already loaded');}}};
 const window={turnstile:{render(el,options){assert.equal(options['response-field'],false);assert.equal(options.action,'webinar-confirmation'); if(captcha) options.callback(captcha);else options['error-callback']();return 'widget';},remove(){}}};
 class MockDate extends Date{static now(){return Date.parse(at);}}
 class FD{get(name){return formData[name];}}
 async function fetch(url,opts={}){calls.push({url,opts});if (networkError===url || networkError===url+':'+opts.method)throw Error('offline');if(url===W3)return mockResponse(w3Status,w3Data);if(url===CONFIRM&&opts.method==='POST')return mockResponse(emailStatus,emailData);assert.equal(url,CONFIRM);return mockResponse(200,config);}
 vm.runInNewContext(code,{document,window,fetch,FormData:FD,Date:MockDate,AbortSignal,setInterval:()=>1,clearInterval(){},setTimeout,clearTimeout,console});
 await handlers.submit({preventDefault(){}});return {calls,panel,form};
}
test('successful Web3Forms registration triggers one browser acknowledgement call, token never sent to Web3Forms',async()=>{
 const {calls,panel,form}=await run();assert.deepEqual(calls.map(c=>[c.url,c.opts.method||'GET']),[[CONFIRM,'GET'],[W3,'POST'],[CONFIRM,'POST']]);const w3=JSON.parse(calls[1].opts.body),email=JSON.parse(calls[2].opts.body);assert.equal(w3.token,undefined);assert.deepEqual(email,{email:'student@example.com',token:'mock-token'});assert.match(panel.textContent,/accepted for sending/);assert.equal(form.dataset.complete,'1');
});
test('disabled mode preserves original registration and sends no Resend request',async()=>{const {calls,panel}=await run({config:{enabled:false,ready:false}});assert.equal(calls.length,2);assert.match(panel.textContent,/You’re registered/);});
test('rejected or uncertain Web3Forms result sends no confirmation',async()=>{for(const opts of [{w3Status:400,w3Data:{success:false}},{w3Status:503,w3Data:{success:false}},{networkError:W3}]){const {calls,panel}=await run(opts);assert.equal(calls.length,2);assert.doesNotMatch(panel.textContent,/You’re registered/);}});
test('email failure preserves success and does not retry registration',async()=>{for(const opts of [{emailStatus:502,emailData:{}},{networkError:CONFIRM+':POST'}]){const {calls,panel,form}=await run(opts);assert.equal(calls.length,3);assert.match(panel.textContent,/registration is recorded/);assert.equal(form.dataset.complete,'1');}});
test('unavailable CAPTCHA or config does not block registration and does not send email',async()=>{for(const opts of [{captcha:''},{config:{enabled:true,ready:false}},{networkError:CONFIRM}]){const {calls,panel}=await run(opts);assert.equal(calls.length,2);assert.match(panel.textContent,/registration is recorded/);}});
test('honeypot and expiry prevent all provider requests',async()=>{for(const opts of [{honeypot:'bot'},{at:'2027-01-09T00:00:00+05:30'}]){const {calls}=await run(opts);assert.equal(calls.length,0);}});
