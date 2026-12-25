'use strict';
const {gate,readBody,clean,person,stamp,submitWeb3,replySubmission}=require('../lib/formGateway');
const {getCourse}=require('../lib/courses');
const {resolveAmountPaise}=require('../lib/waitlist');
const EXPERIENCE=new Set(['Student / Fresher (0 years)','Less than 1 year','1 – 3 years','3 – 5 years','5 – 10 years','10+ years']);
const money=(p)=>'₹'+(p/100).toLocaleString('en-IN');
function createHandler({env=process.env,fetchImpl=fetch,now=Date.now,orderStatus=(id)=>require('../lib/phonepe').getOrderStatus(id),resolvePrice=resolveAmountPaise}={}) {
  return async (req,res)=>{
    if(!gate(req,res,env))return;
    const reject=(code,message)=>res.status(code).json({ok:false,message});
    let raw; try{raw=await readBody(req);}catch{return reject(400,'Invalid request.');}
    const p=person(raw);
    const event=clean(raw.event,32);
    const experience=clean(raw.experience,50);
    const orderRef=clean(raw.order_ref,63);
    const courseKey=clean(raw.course_key,10);
    if(!p || !/^(basic|ai)$/.test(courseKey) || !/^[A-Za-z0-9_-]{4,63}$/.test(orderRef) || !['lead','payment_initiated','payment_review'].includes(event) || (event==='lead' && (!EXPERIENCE.has(experience)||raw.consent!==true))) return reject(400,'Please check the enrollment fields.');
    if(raw.offer_token!==undefined && raw.offer_token!==null && (typeof raw.offer_token!=='string'||raw.offer_token.length>200)) return reject(400,'Invalid offer.');
    const course=getCourse(courseKey);
    let price;try{price=resolvePrice(course,p.email,raw.offer_token);}catch{return reject(400,'Invalid course offer.');}
    const amount=money(price.amountPaise),timestamp=stamp(now);
    const base={from_name:'PMpathshala Enrollment',name:p.name,email:p.email,phone:p.phone,experience:EXPERIENCE.has(experience)?experience:'',offer:price.offer?'WAITLIST ₹30,000 link':'public price',course:course.name,amount,batch:course.batch||'',order_ref:orderRef,timestamp};
    let payload;
    if(event==='lead') {
      payload={...base,subject:'New Enrollment Lead: '+course.name,status:'LEAD_CAPTURED — Awaiting Payment',consent:'Yes',message:'NEW ENROLLMENT LEAD\nName: '+p.name+'\nEmail: '+p.email+'\nPhone: '+p.phone+'\nExperience: '+experience+'\nCourse: '+course.name+'\nAmount: '+amount+'\nOrder Ref: '+orderRef+'\nStatus: Lead captured; payment not confirmed.'};
    } else {
      // No public caller can simply assert an order is paid. Re-query PhonePe;
      // do not treat browser-supplied contact details as proof of purchaser identity.
      let verified;try{verified=await orderStatus(orderRef);}catch{return reject(502,'Could not verify payment status.');}
      if(!verified || !Number.isSafeInteger(verified.amount) || verified.amount!==price.amountPaise || (verified.merchantOrderId&&verified.merchantOrderId!==orderRef)) return reject(409,'Order details could not be verified.');
      if(event==='payment_initiated') {
        if(!['PENDING','COMPLETED'].includes(verified.state)) return reject(409,'Checkout is not pending or completed.');
        payload={...base,from_name:'PMpathshala Payments',subject:'Payment Initiated: '+course.name,status:'PAYMENT_INITIATED — Checkout verified by PhonePe',payment_state:verified.state,identity_status:'Contact details supplied by browser; verify purchaser separately',message:'Checkout exists in PhonePe. Order: '+orderRef+'; amount: '+amount+'; state: '+verified.state+'. Contact details are unverified. This is not a payment confirmation.'};
      } else {
        if(verified.state!=='COMPLETED') return reject(409,'Payment is not completed.');
        // Do not label as PAYMENT_CONFIRMED, which an old automation could treat as a fulfilment trigger.
        // Source only confirmed order/amount, not browser-provided buyer identity.
        payload={from_name:'PMpathshala Payments',subject:'PAYMENT REVIEW REQUIRED: '+orderRef,status:'PAYMENT_REVIEW_REQUIRED — PhonePe order completed',order_ref:orderRef,amount,payment_state:'COMPLETED',timestamp,identity_status:'Purchaser identity must be verified in PhonePe',message:'PhonePe reports a completed order for '+amount+'. Order: '+orderRef+'. Match this reference against the original enrollment lead and PhonePe dashboard before granting access. This is not an automatic enrollment instruction.'};
      }
    }
    return replySubmission(res,await submitWeb3(env.ENROLLMENT_WEB3FORMS_ACCESS_KEY,payload,fetchImpl));
  };
}
module.exports=createHandler();
module.exports.createHandler=createHandler;
