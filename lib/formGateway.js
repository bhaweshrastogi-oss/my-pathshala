'use strict';
const DEFAULT_ORIGINS = 'https://pmpathshala.com,https://www.pmpathshala.com';
const MAX_BYTES = 4096;
function originAllowed(origin, env) {
  if (!origin || typeof origin !== 'string') return false;
  const allowed = (env.FORMS_ALLOWED_ORIGINS || env.WEBINAR_ALLOWED_ORIGINS || DEFAULT_ORIGINS).split(',').map(s => s.trim()).filter(Boolean);
  if (env.VERCEL_ENV === 'preview' && env.VERCEL_URL) allowed.push('https://' + env.VERCEL_URL);
  return allowed.some(x => {
    try {
      const u = new URL(x);
      const local = env.VERCEL_ENV !== 'production' && u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname);
      return (u.protocol === 'https:' || local) && u.origin === x && x === origin;
    } catch { return false; }
  });
}
function gate(req,res,env) {
  const reject = (code,message) => { res.status(code).json({ok:false,message}); return false; };
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Vary','Origin');
  res.setHeader('X-Content-Type-Options','nosniff');
  const origin = req.headers.origin;
  if (!originAllowed(origin,env)) return reject(403,'Please submit from the PMpathshala website.');
  res.setHeader('Access-Control-Allow-Origin',origin);
  res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers','Content-Type');
  res.setHeader('Access-Control-Max-Age','600');
  if (req.method === 'OPTIONS') { res.status(204).end(); return false; }
  if (req.method !== 'POST') {res.setHeader('Allow','POST, OPTIONS'); return reject(405,'Method not allowed.');}
  if (env.VERCEL_ENV === 'production' && env.FORMS_PRODUCTION_ENABLED !== '1') return reject(503,'Form is temporarily unavailable.');
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return reject(415,'Use JSON.');
  return true;
}
async function readBody(req) {
  const len = req.headers['content-length'];
  if (len !== undefined && (!/^\d+$/.test(String(len)) || Number(len)>MAX_BYTES)) throw Error('size');
  let raw = req.body;
  if (raw == null) {
    let size = 0; const chunks = [];
    for await (const chunk of req) {
      const buffer = Buffer.from(chunk); size += buffer.length;
      if(size > MAX_BYTES) throw Error('size');
      chunks.push(buffer);
    }
    raw = Buffer.concat(chunks);
  }
  if (typeof raw === 'string' || Buffer.isBuffer(raw)) {
    if (Buffer.byteLength(raw)>MAX_BYTES) throw Error('size');
    raw = JSON.parse(raw.toString());
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw) || Buffer.byteLength(JSON.stringify(raw)) > MAX_BYTES) throw Error('body');
  return raw;
}
function clean(v,max) { return typeof v === 'string' && v.trim().length<=max && !/[\u0000-\u001f\u007f<>]/.test(v) ? v.trim() : ''; }
function isEmail(s) {return /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]{2,}$/.test(s);}
function person(raw,{phoneRequired=true}={}) {
  const name=clean(raw.name,100),email=clean(raw.email,254).toLowerCase(),phone=clean(raw.phone,32);
  if(!name || !isEmail(email)) return null;
  if((phoneRequired || raw.phone) && (!phone || !/^\+?[\d ()-]+$/.test(phone) || !/^\d{7,17}$/.test(phone.replace(/\D/g,'')))) return null;
  if(raw.website !== undefined && (typeof raw.website !== 'string' || raw.website.trim()!=='')) return null;
  return {name,email,phone};
}
function stamp(now=Date.now) {
  return new Date(now()).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:true});
}
async function submitWeb3(accessKey, payload, fetchImpl=fetch) {
  if (!accessKey) return {ok:false,code:'NOT_CONFIGURED'};
  try {
    const response=await fetchImpl('https://api.web3forms.com/submit',{
      method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
      body:JSON.stringify({...payload,access_key:accessKey}),redirect:'error',signal:AbortSignal.timeout(8000)
    });
    let data; try{data=await response.json();}catch{return {ok:false,code:'SUBMISSION_UNKNOWN'};}
    if(response.ok && data?.success===true) return {ok:true};
    return {ok:false,code:response.status>=500 || response.ok?'SUBMISSION_UNKNOWN':'REJECTED'};
  } catch { return {ok:false,code:'SUBMISSION_UNKNOWN'}; }
}
function replySubmission(res,result) {
  if(result.ok) return res.status(200).json({ok:true});
  const message=result.code==='NOT_CONFIGURED'?'Form is temporarily unavailable.':result.code==='SUBMISSION_UNKNOWN'?'Submission could not be verified. Contact support before resubmitting.':'Submission was not accepted. Please contact support.';
  return res.status(result.code==='NOT_CONFIGURED'?503:502).json({ok:false,code:result.code,message});
}
module.exports={originAllowed,gate,readBody,clean,person,stamp,submitWeb3,replySubmission};
