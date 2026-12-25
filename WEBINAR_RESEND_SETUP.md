# PMpathshala | Webinar branded acknowledgement
**Target:** `release/webinar-2027-01-08` (the working direct Web3Forms release).
**Event:** Friday 8 January 2027 • free • 90 minutes • time to be announced.
**Default:** Resend feature OFF. Existing registration and response remain available.

## 1. What changed
- `webinar.js`: prepares an independent Turnstile anti-bot token; submits directly to the existing Web3Forms webinar form; only on confirmed Web3Forms acceptance calls the new email API. Failure to acknowledge never retries, cancels or marks a successful registration failed.
- `api/send-webinar-confirmation.js`: fixed branded HTML + plain-text email via your existing Resend key. Offers only a public configuration GET and validated POST. No PhonePe dependency. No personal Gmail or Web3Forms footer in the Resend email. The sender/reply-to is the business mailbox support@pmpathshala.com. The Resend key must permit sending from your verified pmpathshala.com domain.
- `privacy.html`: accurately documents the additional email/security services.
- Two test files: local provider and browser simulations; no actual email or form submissions.
- This guide.
**Do not change the older payment, enrolment, quiz or server-side form branch. Do not merge the older fix/web3forms-server-side branch.**

## 2. Apply patch locally, then create a Preview (not Production)
Download the zip to Downloads, then use Terminal:
```bash
cd ~/Downloads/PMpathshala-review
git status --short
```
If no changes are listed, continue (otherwise stop and preserve your changes):
```bash
git fetch origin
git switch -c release/webinar-resend origin/release/webinar-2027-01-08
unzip -o ~/Downloads/PMpathshala_Webinar_Resend_Upgrade.zip -d .
node --test tests/webinar-resend.test.js tests/webinar-browser.test.js
git add webinar.js privacy.html api/send-webinar-confirmation.js tests/webinar-resend.test.js tests/webinar-browser.test.js WEBINAR_RESEND_SETUP.md
git commit -m "Add protected branded webinar acknowledgement via Resend"
git push -u origin release/webinar-resend
```
If any command fails, stop. The prior webinar release must already exist on GitHub. Do not apply this on main or the old server-side branch. A push to the new branch lets Vercel create a Preview with Resend email disabled. Keep the current Web3Forms Auto Responder enabled.

## 3. Configure one free Turnstile widget
1. Log in at https://dash.cloudflare.com and open Turnstile. Choose **Add widget**.
2. Name the widget PMpathshala Webinar. Use Managed mode.
3. Add the hostnames www.pmpathshala.com and pmpathshala.com, and the exact **branch Preview hostname** displayed in Vercel for the NEW release/webinar-resend branch. Use the stable branch alias, not a changing deployment-specific URL. Enter hostnames without https:// or a path. Do not allow all of vercel.app.
4. Copy the Site Key and Secret Key. Do not share the Secret Key or put it in GitHub. Configure the keys in Vercel as described below.
5. Do **not** enable Turnstile in the Web3Forms form settings: this verification belongs to the independent email API, not the working Web3Forms submission.

## 4. Add the Vercel firewall rate limit before activation
In Vercel → my-pathshala → Firewall → Configure → New Rule:
- Name: Webinar acknowledgement rate limit
- Condition: Request Path starts with /api/send-webinar-confirmation
- AND Request Method equals POST
- Action: Rate Limit → Fixed Window
- Time window: 60 seconds; request limit: 5; source: IP
- When the limit is reached: Too Many Requests (429), not Log
Save Rule, review and apply the changes. Check that the rule is active, scoped only to the new route. Do not replace other existing security rules. If your account has no free rule slot, **stop and keep the email feature off** rather than omit this control. Vercel counters are per-region and IP-based; this is not a universal sending cap. See https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting for current plan limits and billing. Use a Vercel plan appropriate for your business.

## 5. Preview-only test configuration
In Vercel → my-pathshala → Settings → Environment Variables, add these for **Preview** (restrict to release/webinar-resend if the UI offers branch-specific values):
| Name | Value |
|---|---|
| WEBINAR_RESEND_MODE | test |
| WEBINAR_RESEND_TEST_EMAIL | your own email used for the end-to-end test |
| WEBINAR_TURNSTILE_SITE_KEY | public Site Key from Turnstile |
| WEBINAR_TURNSTILE_SECRET_KEY | secret from Turnstile (Sensitive) |
| WEBINAR_RESEND_PREVIEW_ORIGINS | exact stable preview URL, with https://, no trailing slash |

Existing RESEND_API_KEY must already be available in Preview. Do not change the existing Resend or PhonePe variables. If the key is invalid or not authorized for pmpathshala.com, do not change the production key; diagnose the existing configuration first.

Redeploy the **Preview** branch, then open its exact branch alias listed in step 3. If you configured Web3Forms trusted domains, temporarily add that exact preview hostname (without https://) to the Webinar form only. Submit one test registration with your own test email. Verify:
- Web3Forms shows the submission.
- The site confirms successful registration and that acknowledgement was accepted for sending.
- Resend dashboard shows the new email and it arrives in the mailbox.
- The new message is from PMpathshala <support@pmpathshala.com>, logo appears, and no personal Gmail or Web3Forms footer is present.
- The other forms and payment flow have not been changed.
Two messages can arrive during this test because the old Auto Responder is still enabled. That is expected. Test mode cannot send Resend emails to other addresses, and live mode cannot run in preview.
If preview fails, leave Auto Responder on and do not activate live mode.

## 6. Production cutover (only after successful Preview)
Add WEBINAR_TURNSTILE_SITE_KEY and WEBINAR_TURNSTILE_SECRET_KEY for **Production**. Set WEBINAR_RESEND_MODE=live for **Production only** after confirming the rate-limit rule is active. Do not set the test address or preview origins for Production. Open the GitHub compare link below and verify the diff: the release includes the previous five webinar files plus this patch (shared files appear only once). No old enrolment, quiz or payment files should be changed.
https://github.com/bhaweshrastogi-oss/my-pathshala/compare/main...release/webinar-resend?expand=1
Create the pull request and merge only after approval. Wait for Vercel production status Ready.
Verify a real registration on www.pmpathshala.com using your own email. For the short cutover period, two confirmations may arrive to the test recipient. When the branded email is confirmed, go to Web3Forms → Webinar → Settings → Auto Responder and disable it. Leave other forms' settings unchanged. Remove temporary preview hostnames from the Webinar trusted domains and Turnstile widget once testing is finished. Turn off preview test mode when no longer needed.
If branded delivery is failing: keep/re-enable the Web3Forms Auto Responder, set WEBINAR_RESEND_MODE=off for Production and redeploy. The existing Web3Forms registration remains functional. Do not delete submissions.
 
## Limitations and operating notes
- This is intentionally the browser-triggered approach, not a provider webhook. Web3Forms success is observed by the browser and is not proof trusted by the server. CAPTCHA, the IP rate limit, fixed template and exact-origin checks reduce abuse but cannot stop a determined human from requesting a confirmation for an arbitrary address or prove that registration took place. A provider-to-server authenticated webhook would be stronger.
- Resend idempotency suppresses identical requests for the same normalized email for 24 hours, not the full event lifetime. The same address can receive another confirmation after 24 hours. There is no new database. Monitor Resend activity and limits. The feature is disabled by default and must be activated only with firewall controls in place.
- If CAPTCHA fails, is blocked, or the email API fails, submitting to Web3Forms can still succeed. Registration success is preserved; the site displays "could not verify acknowledgement" and asks the user not to resubmit. Follow up using the recorded Web3Forms submissions.
- The browser waits up to 45 seconds for human verification when necessary. No actual provider calls are made by the local tests. Live Resend acceptance does not guarantee inbox delivery.
- The API stops sending at 00:00 IST on 9 January 2027. The website expires then too. Manually deactivate the Webinar form in the Web3Forms dashboard after the event; direct Web3Forms submissions otherwise remain possible.
- Never expose RESEND_API_KEY or WEBINAR_TURNSTILE_SECRET_KEY in browser files or GitHub. The existing public webinar form ID and Turnstile site key are not privileged credentials.

## Test result
18 mock tests pass (12 API tests and 6 browser-flow tests).
