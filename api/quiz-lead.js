'use strict';
const {gate,readBody,clean,person,stamp,submitWeb3,replySubmission}=require('../lib/formGateway');
const EXPERIENCE=new Set(['Student / Fresher','0-2 years','2-5 years','5-10 years','10+ years']);
function createHandler({env=process.env,fetchImpl=fetch,now=Date.now}={}) {
 return async (req,res)=>{
  if(!gate(req,res,env))return;
  const reject=(code,message)=>res.status(code).json({ok:false,message});
  let raw;try{raw=await readBody(req);}catch{return reject(400,'Invalid request.');}
  const event=clean(raw.event,24);
  if(!['started','completed','legacy_started'].includes(event)) return reject(400,'Invalid quiz event.');
  const legacy=event==='legacy_started',p=person(raw,{phoneRequired:!legacy}),experience=clean(raw.experience,40);
  if(!p || (!legacy&&!EXPERIENCE.has(experience))) return reject(400,'Please check the quiz fields.');
  const timestamp=stamp(now);
  let payload={...p,from_name:legacy?'PMpathshala Quiz':'PMpathshala AI PM Readiness Quiz',timestamp};
  if(legacy) {
    payload={...payload,subject:'New Legacy PM Quiz Lead',source:'PMPathshala Interactive Quiz',status:'QUIZ_LEAD_CAPTURED — Quiz not yet completed',message:'Legacy quiz lead. Name: '+p.name+'; Email: '+p.email+'; Phone: '+(p.phone||'—')};
  } else {
    payload={...payload,experience,course:'AI Product Manager (Quiz Lead)'};
    if(event==='started') {
      payload={...payload,subject:'AI PM Quiz Signup',status:'QUIZ_STARTED',message:'AI PM quiz started. Name: '+p.name+'; Email: '+p.email+'; Experience: '+experience};
    } else {
      if(!Number.isInteger(raw.score)||raw.score<0||raw.score>15) return reject(400,'Invalid quiz score.');
      const band=raw.score>=12?'AI PM READY':raw.score>=7?'BUILDING THE BASE':'JUST STARTING OUT';
      payload={...payload,subject:'AI PM Quiz Completed',status:'QUIZ_COMPLETED',score:raw.score+'/15',band,score_source:'Self-reported browser quiz result; not certified',message:'AI PM quiz completed. Name: '+p.name+'; Email: '+p.email+'; Score: '+raw.score+'/15 ('+band+'). Browser-reported result.'};
    }
  }
  return replySubmission(res,await submitWeb3(env.QUIZ_WEB3FORMS_ACCESS_KEY,payload,fetchImpl));
 };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
