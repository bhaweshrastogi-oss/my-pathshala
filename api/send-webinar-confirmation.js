/* Independent email endpoint. Never submit to Web3Forms here.
 * Web3Forms success is observed by the browser, not independently authenticated.
 * This endpoint is limited by Turnstile, exact origin, test-mode recipient,
 * a fixed template, Resend idempotency, expiry and a REQUIRED Vercel WAF rule.
 */
'use strict';
const { createHash } = require('node:crypto');
const CLOSE_AT = Date.parse('2027-01-09T00:00:00+05:30');
const SUPPORT = 'support@pmpathshala.com';
const ACTION = 'webinar-confirmation';
const MAX_BODY = 4096;
const SUBJECT = 'Registration confirmed | PMpathshala AI PM Webinar';
const PLAINTEXT = [
  'Dear Participant,', '',
  'Thank you for registering for PMpathshala’s free AI Product Management webinar.',
  'Sunday, 10 January 2027 | 90 minutes | Free | Time to be announced.',
  'We’re excited to explore AI Product Management with you. The session timing and joining details will be shared by email shortly.',
  '', 'See you at the webinar!', 'Team PMpathshala', 'Learn • Build • Lead', '',
  'Questions? Write to support@pmpathshala.com.',
  'You are receiving this message in connection with a webinar registration at PMpathshala.'
].join('\n');
const HTML = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PMpathshala webinar registration</title></head>
<body style="margin:0;padding:0;background:#f3f2fb;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f3f2fb;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:14px;font-family:Arial,Helvetica,sans-serif;color:#262344;">
<tr><td align="center" style="padding:24px 16px;"><a href="https://www.pmpathshala.com" style="text-decoration:none;"><img src="https://www.pmpathshala.com/logo-email.png" alt="PMpathshala" width="180" style="display:block;width:180px;max-width:100%;height:auto;border:0;color:#5b36cc;font-size:22px;font-weight:bold;"></a></td></tr>
<tr><td style="padding:30px 26px;background:#392382;background-image:linear-gradient(130deg,#24204e,#642ac7);color:#fff;">
<p style="margin:0 0 10px;color:#b9edff;font-size:12px;letter-spacing:1px;font-weight:bold;">FREE LIVE WEBINAR</p>
<h1 style="margin:0;font-size:28px;line-height:1.25;color:#fff;">You're registered!</h1><p style="margin:9px 0 0;font-size:17px;color:#ece5ff;">AI Product Management · PMpathshala</p>
</td></tr>
<tr><td style="padding:26px 26px 12px;font-size:15px;line-height:1.65;"><p style="margin:0 0 14px;">Dear Participant,</p><p style="margin:0 0 18px;">Thank you for registering for our free AI Product Management webinar. We’re excited to explore what it takes to build a career in AI product management with you.</p>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f5f2ff;border-radius:10px;"><tr><td style="padding:20px;"><p style="margin:0 0 4px;font-size:12px;color:#6d28d9;font-weight:bold;">YOUR WEBINAR DETAILS</p><p style="margin:4px 0;font-size:20px;color:#262344;font-weight:bold;">Sunday, 10 January 2027</p><p style="margin:6px 0 0;color:#4b4665;">90-minute live session · Free registration</p><p style="margin:4px 0 0;color:#4b4665;">Time: To be announced</p></td></tr></table>
<p style="margin:20px 0 18px;">The session timing and joining details will be shared with you shortly via email. No payment is required.</p><p style="margin:0 0 20px;">See you at the webinar!<br><strong>Team PMpathshala</strong><br><span style="color:#6942ba;">Learn • Build • Lead</span></p></td></tr>
<tr><td align="center" style="padding:0 26px 24px;"><a href="https://www.pmpathshala.com/webinar.html" style="display:inline-block;background:#6328c6;color:#fff;text-decoration:none;border-radius:8px;font-size:15px;font-weight:bold;padding:14px 23px;">View webinar details &rarr;</a></td></tr>
<tr><td align="center" style="padding:18px 24px;background:#f9f8fc;font-size:12px;line-height:1.6;color:#625d77;border-top:1px solid #eae7f2;">Questions? <a href="mailto:support@pmpathshala.com" style="color:#6332c2;">support@pmpathshala.com</a><br>You are receiving this message in connection with a webinar registration at PMpathshala.<br><a href="https://www.pmpathshala.com/privacy.html" style="color:#6332c2;">Privacy policy</a></td></tr>
</table></td></tr></table></body></html>`;
function mode(env) {
  const m = env.WEBINAR_RESEND_MODE;
  // Live is restricted to production deployments. When not configured, do nothing.
  if (m === 'live' && env.VERCEL_ENV === 'production') return 'live';
  if (m === 'test' && env.VERCEL_ENV === 'preview') return 'test';
  return 'off';
}
function normalizedEmail(value) {
  if (typeof value !== 'string') return '';
  const email = value.trim().toLowerCase();
  return email.length <= 254 && /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?\.[a-z]{2,63}$/i.test(email) ? email : '';
}
function allowedOrigins(env, m) {
  if (m === 'live') return new Set(['https://www.pmpathshala.com', 'https://pmpathshala.com']);
  const hosts = [env.VERCEL_URL, env.VERCEL_BRANCH_URL].filter(Boolean);
  const list = hosts.map(h => 'https://' + h).concat((env.WEBINAR_RESEND_PREVIEW_ORIGINS || '').split(',').map(x=>x.trim()));
  return new Set(list.filter(x => /^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/i.test(x)));
}
function ready(env, m) {
  return m !== 'off' && !!(env.WEBINAR_TURNSTILE_SITE_KEY && env.WEBINAR_TURNSTILE_SECRET_KEY && env.RESEND_API_KEY) &&
    (m !== 'test' || !!normalizedEmail(env.WEBINAR_RESEND_TEST_EMAIL));
}
async function readBody(req) {
  const declared = Number(req.headers['content-length'] || 0);
  if (!Number.isFinite(declared) || declared < 0 || declared > MAX_BODY) throw Error('size');
  if (req.body !== undefined) {
    const raw = Buffer.isBuffer(req.body) || typeof req.body === 'string' ? req.body : JSON.stringify(req.body);
    if (Buffer.byteLength(raw) > MAX_BODY) throw Error('size');
    return JSON.parse(String(raw));
  }
  const chunks = []; let count = 0;
  for await (const chunk of req) {
    count += Buffer.byteLength(chunk);
    if (count > MAX_BODY) throw Error('size');
    chunks.push(Buffer.from(chunk));
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
function send(res, status, body) {
  res.statusCode = status; res.setHeader('Content-Type','application/json; charset=utf-8');
  res.setHeader('Cache-Control','no-store'); res.setHeader('X-Content-Type-Options','nosniff');
  res.end(JSON.stringify(body));
}
async function handler(req, res, { env = process.env, request = fetch, now = Date.now } = {}) {
  const m = mode(env);
  const available = now() < CLOSE_AT && ready(env,m);
  if (req.method === 'GET') {
    return send(res, 200, { enabled: m !== 'off' && now() < CLOSE_AT, ready: available, ...(available ? {siteKey: env.WEBINAR_TURNSTILE_SITE_KEY} : {}) });
  }
  if (req.method !== 'POST') { res.setHeader('Allow','GET, POST'); return send(res,405,{error:'method'}); }
  if (!available) return send(res,503,{error:'email_unavailable'});
  const origin = req.headers.origin;
  if (typeof origin !== 'string' || !allowedOrigins(env,m).has(origin)) return send(res,403,{error:'origin'});
  if (!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type'] || '')) return send(res,415,{error:'content_type'});
  let body;
  try { body = await readBody(req); } catch { return send(res,400,{error:'invalid_body'}); }
  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).some(k=>!['email','token'].includes(k))) return send(res,400,{error:'invalid_body'});
  const email = normalizedEmail(body.email);
  if (!email || typeof body.token !== 'string' || body.token.length < 1 || body.token.length > 2048) return send(res,400,{error:'invalid_fields'});
  if (m === 'test' && email !== normalizedEmail(env.WEBINAR_RESEND_TEST_EMAIL)) return send(res,403,{error:'test_recipient_only'});
  // Don't log submitted email, token, secret or provider response bodies.
  let check;
  try {
    const verification = await request('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method:'POST', headers:{'Content-Type':'application/x-www-form-urlencoded'},
      body:new URLSearchParams({secret:env.WEBINAR_TURNSTILE_SECRET_KEY,response:body.token}),
      signal:AbortSignal.timeout(8000), redirect:'error'
    });
    if (!verification.ok) return send(res,503,{error:'verification_unavailable'});
    check = await verification.json();
  } catch { return send(res,503,{error:'verification_unavailable'}); }
  if (check?.success !== true || check.hostname !== new URL(origin).hostname || check.action !== ACTION) return send(res,403,{error:'verification_failed'});
  if (now() >= CLOSE_AT) return send(res,410,{error:'closed'});
  // Fixed message and normalized email make same-key repeat payload identical.
  // Resend stores keys for 24h (not event-lifetime deduplication).
  const key = 'webinar-2027-01-08-' + createHash('sha256').update(email).digest('hex');
  try {
    const result = await request('https://api.resend.com/emails', {
      method:'POST', headers:{Authorization:'Bearer '+env.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},
      body:JSON.stringify({from:'PMpathshala <'+SUPPORT+'>',to:[email],reply_to:SUPPORT,subject:SUBJECT,html:HTML,text:PLAINTEXT}),
      signal:AbortSignal.timeout(10000), redirect:'error'
    });
    if (!result.ok) { console.warn('[webinar-email] Resend declined request:',result.status); return send(res,502,{error:'email_unconfirmed'}); }
    const data = await result.json();
    if (typeof data?.id !== 'string' || !data.id) return send(res,502,{error:'email_unconfirmed'});
    return send(res,200,{accepted:true});
  } catch { return send(res,502,{error:'email_unconfirmed'}); }
}
// Vercel invokes this wrapper (no caller-controlled dependencies or clock).
module.exports = (req,res) => handler(req,res);
module.exports.handler = handler;
