'use strict';
const crypto = require('node:crypto');
const SUBJECT = 'Registration Confirmed | PMpathshala AI PM Webinar – 8th January 2027';
const TEXT = `Hello,

Thank you for registering for the PMpathshala AI Product Management webinar.

Your registration is confirmed.

Date: Friday, 8 January 2027
Duration: 90 minutes
Fee: Free
Time: To be announced

We will share the session timing, joining link and additional details soon via email.

We look forward to seeing you!

Team PMpathshala
Learn • Build • Lead
https://www.pmpathshala.com
support@pmpathshala.com`;
const HTML = `<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f7ff;font-family:Arial,sans-serif;color:#201a53">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f7ff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#fff;border:1px solid #e2dcf5">
<tr><td style="padding:26px 28px;background:#30206b;color:#fff;font-size:22px;font-weight:bold;">PMpathshala<br><span style="font-size:12px;font-weight:normal;color:#e9e3ff">Learn • Build • Lead</span></td></tr>
<tr><td style="padding:30px 28px;font-size:15px;line-height:1.65;color:#302653">
<p style="margin:0 0 8px;color:#6d28d9;font-size:12px;font-weight:bold;letter-spacing:1px">AI PM WEBINAR</p>
<h1 style="margin:0 0 18px;font-size:27px;line-height:1.2;color:#201a53">You're registered!</h1>
<p style="margin:0 0 16px">Thank you for registering for the PMpathshala AI Product Management webinar.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f0ff"><tr><td style="padding:16px;font-size:14px;color:#302653;line-height:1.7">
<strong>Friday, 8 January 2027</strong><br>90 minutes · Free to attend<br>Time: To be announced
</td></tr></table>
<p style="margin:18px 0">We will share the session timing, joining link and additional details soon via email.</p>
<p style="margin:0 0 20px">We look forward to seeing you!</p>
<p style="margin:0"><strong>Team PMpathshala</strong><br><a href="https://www.pmpathshala.com" style="color:#5420b0">www.pmpathshala.com</a></p>
</td></tr><tr><td style="padding:16px 28px;border-top:1px solid #e2dcf5;font-size:12px;color:#635b82">You are receiving this acknowledgement because you registered for this webinar. Questions? <a href="mailto:support@pmpathshala.com" style="color:#5420b0">Contact us</a>.</td></tr>
</table></td></tr></table></body></html>`;

async function sendAcknowledgement({ email, apiKey, from, fetchImpl = fetch }) {
  // Stable payload per recipient, no user-provided content or header values.
  // Resend retains idempotency keys for 24 hours, not for the entire campaign.
  const key = 'webinar-2027-01-08/' + crypto.createHash('sha256').update(email.toLowerCase()).digest('hex');
  const body = JSON.stringify({ from, to: [email], subject: SUBJECT, html: HTML, text: TEXT });
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchImpl('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json', 'Idempotency-Key': key },
        body, signal: AbortSignal.timeout(6000)
      });
      if (res.ok) {
        const data = await res.json();
        return typeof data.id === 'string' && data.id.length > 0;
      }
      // Retry only potentially transient server errors, not invalid recipients/credentials.
      if (res.status < 500) return false;
    } catch {
      // Same key and exact same payload on retry after an uncertain network result.
    }
  }
  return false;
}
module.exports = { sendAcknowledgement, SUBJECT, HTML, TEXT };
