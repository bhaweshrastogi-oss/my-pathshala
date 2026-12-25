'use strict';
const { sendAcknowledgement } = require('../lib/webinarEmail');
const CLOSE_AT = Date.parse('2027-01-09T00:00:00+05:30');
const { originAllowed,readBody } = require('../lib/formGateway');
const EXPERIENCE = new Set(['Student / Fresher','0–2 years','2–5 years','5–10 years','10–15 years','15+ years']);
const KNOWLEDGE = new Set(['Absolute beginner','Basic awareness','Familiar with AI tools','Intermediate','Advanced / Hands-on']);
const GOALS = new Set(['Transition into AI PM','Upskill as an existing PM','Build AI products','Transition from a technical role','Explore AI career opportunities','Other']);
const clean = (value, max) => typeof value === 'string' && value.trim().length <= max && !/[\u0000-\u001f\u007f]/.test(value) ? value.trim() : '';
const fail = (message, code) => ({ registered: false, message, ...(code ? {code} : {}) });

function validate(raw) {
  const name = clean(raw.name,100);
  const email = clean(raw.email,254).toLowerCase();
  const mobile = clean(raw.mobile,30).replace(/[()\s-]/g,'');
  const experience = clean(raw.experience,40);
  const aiKnowledge = clean(raw.aiKnowledge,40);
  const careerGoal = clean(raw.careerGoal,80);
  const otherGoal = careerGoal === 'Other' ? clean(raw.otherGoal,250) : '';
  if (typeof raw.website !== 'string' || raw.website.trim() !== '') return null;
  if (name.length < 2 || !/^[^<>]+$/u.test(name) || !/^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(email) ||
      !/^\+[1-9]\d{7,14}$/.test(mobile) || !EXPERIENCE.has(experience) || !KNOWLEDGE.has(aiKnowledge) || !GOALS.has(careerGoal) ||
      (careerGoal === 'Other' && (!otherGoal || /[<>]/.test(otherGoal))) || raw.consent !== true) return null;
  return { name,email,mobile,experience,aiKnowledge,careerGoal,otherGoal };
}
function createHandler({ env = process.env, fetchImpl = fetch, now = Date.now } = {}) {
  return async function handler(req,res) {
    const json = (status, data) => res.status(status).json(data);
    const origin = req.headers.origin;
    res.setHeader('Cache-Control','no-store');
    res.setHeader('Vary','Origin');
    res.setHeader('X-Content-Type-Options','nosniff');
    if (!originAllowed(origin,env)) return json(403,fail('Registration is available only on the PMpathshala website.'));
    res.setHeader('Access-Control-Allow-Origin',origin);
    res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers','Content-Type');
    res.setHeader('Access-Control-Max-Age','600');
    if (req.method === 'OPTIONS') return res.status(204).end();
    if (req.method !== 'POST') {res.setHeader('Allow','POST, OPTIONS');return json(405,fail('Method not allowed.'));}
    if (env.VERCEL_ENV === 'production' && env.FORMS_PRODUCTION_ENABLED !== '1') return json(503,fail('Registration is temporarily unavailable.'));
    if (env.WEBINAR_REGISTRATION_CLOSED === '1' || now() >= CLOSE_AT) return json(410,fail('Webinar registration is closed.'));
    if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return json(415,fail('Use JSON for registration.'));
    let raw;
    try { raw = await readBody(req); } catch { return json(400,fail('Invalid registration request.')); }
    const person = validate(raw);
    if (!person) return json(400,fail('Please check all six fields, your international mobile number, and consent.'));
    const accessKey = env.WEBINAR_WEB3FORMS_ACCESS_KEY;
    const apiKey = env.RESEND_API_KEY;
    const from = env.RESEND_FROM;
    if (!accessKey || !apiKey || !from) return json(503,fail('Registration is temporarily unavailable. Please contact support@pmpathshala.com.'));
    // A route-specific Vercel WAF rate-limit rule is required before public launch.
    // Origins and honeypot reduce browser misuse but are not authentication.
    const payload = {
      access_key: accessKey, subject:'PMpathshala AI PM Webinar | 8 January 2027',
      from_name:'PMpathshala Webinar', name:person.name, email:person.email,
      mobile:person.mobile, experience:person.experience, ai_knowledge:person.aiKnowledge,
      career_goal:person.careerGoal, ...(person.otherGoal ? {other_career_goal:person.otherGoal} : {}),
      webinar:'AI Product Management | 2027-01-08', webinar_consent:'Yes',
      submitted_at:new Date(now()).toISOString()
    };
    // Do not retry Web3Forms automatically: an upstream timeout may mean it accepted the form.
    try {
      const upstream = await fetchImpl('https://api.web3forms.com/submit', {
        method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json'},
        body:JSON.stringify(payload),redirect:'error',signal:AbortSignal.timeout(10000)
      });
      let result;
      try {result = await upstream.json();} catch { return json(502,fail('Registration outcome could not be verified. Contact support before retrying.','SUBMISSION_UNKNOWN')); }
      if (!(upstream.ok && result?.success === true)) {
        if (upstream.status >= 500 || upstream.ok) return json(502,fail('Registration outcome could not be verified. Contact support before retrying.','SUBMISSION_UNKNOWN'));
        return json(502,fail('Registration was not accepted. Please try again later or contact support.'));
      }
    } catch {
      return json(502,fail('Registration outcome could not be verified. Contact support before retrying.','SUBMISSION_UNKNOWN'));
    }
    // Confirm data submission before trying acknowledgement. Never log PII or provider bodies.
    let accepted = false;
    try { accepted = await sendAcknowledgement({email: person.email,apiKey,from,fetchImpl}); } catch {}
    if (!accepted) console.warn('[webinar] Registration accepted; acknowledgement not confirmed. Check Resend status and webinar inbox.');
    return json(200,{registered:true,acknowledgement:accepted?'accepted':'unconfirmed'});
  };
}
module.exports = createHandler();
module.exports.createHandler = createHandler;
module.exports.validate = validate;
