# PMpathshala — Secure forms + webinar | Review package
**Prepared 25 December 2026. No repository write, push, merge or deployment was performed.**

This combined package supersedes the earlier webinar-only ZIP. It contains complete replacements and new files, not a complete repository. Source checked against main at commit 23307bff7c2a6b705f095bbdcf4447260fd198fa. Keep the original repository and all its other files.

## Step 5 — Download and extract (now)
1. Save the ZIP to Downloads and double-click it to extract.
2. Keep the extracted folder separate. Do not upload it to the live branch, and do not delete any Web3Forms forms.
3. Reply with a screenshot of the Domains screen of your Vercel project (Settings → Domains). Hide any sensitive information. We will confirm where the APIs actually run before editing the public API URL.

## Release checklist — follow only after approving the next step
### A. Confirm where the site and backend run
The current repository has both a GitHub Pages workflow and Vercel functions; current checkout code uses same-origin API URLs. Do not infer from that which host serves production. Inspect Vercel project Settings → Domains and Settings → Git; verify the project is connected to bhaweshrastogi-oss/my-pathshala, the production branch is main, and Vercel's Preview deployments are enabled for the development branch. Check GitHub → Settings → Pages too.
- If the same Vercel origin serves the frontend and API, leave the empty PRODUCTION_API_ORIGIN in form-api.js alone.
- If GitHub Pages serves the domain and Vercel serves the API separately, insert only the **verified public HTTPS Vercel API origin**, without /api or trailing slash, into PRODUCTION_API_ORIGIN. It is a public URL, not a secret. Existing payment routing in enroll.js is deliberately unchanged; verify separately that the current checkout's BACKEND_URL matches its working deployment before changing it.
- Verify Vercel exposes its VERCEL_ENV and VERCEL_URL system environment variables. The production gate relies on VERCEL_ENV and is not a substitute for separation of Preview and Production. Configure FORMS_ALLOWED_ORIGINS with exact allowed website origins and the exact preview alias if it differs from VERCEL_URL. Do not trust every vercel.app host.

### B. Create a review branch, not a production change
Use one new development branch from the reviewed main commit, e.g. fix/web3forms-server-side. An earlier webinar branch is not a release; do not combine the older webinar-only ZIP with this one. If main has moved, compare changes before copying. No changes to payment-fix or Learner Hub branches. No push or deployment is authorized yet. Once approved, overlay the files at their exact relative paths, including hidden .github and .gitignore, on that branch only; upload files, not this ZIP itself. Keep existing course assets and APIs. Review GitHub's diff and confirm production will not be affected by branch builds. Do not click Merge.

### C. Vercel Preview secrets (you reported setting the first three)
In Settings → Environment Variables, check the following *names* in Preview. Never share the values in chat, commit them or paste them in browser source.
- ENROLLMENT_WEB3FORMS_ACCESS_KEY — newly created replacement enrolment form
- QUIZ_WEB3FORMS_ACCESS_KEY — AI PM Quiz enrolment
- WEBINAR_WEB3FORMS_ACCESS_KEY — Webinar
- RESEND_API_KEY — authorized sending key
- RESEND_FROM — approved, verified sender, such as PMpathshala <support@pmpathshala.com> only if verified in Resend
- FORMS_ALLOWED_ORIGINS — https://pmpathshala.com,https://www.pmpathshala.com plus verified preview alias if needed
- WEBINAR_REGISTRATION_CLOSED — 0
Do not replace production secrets yet. No actual keys or values are included in the ZIP. FORMS_PRODUCTION_ENABLED remains off for production until the reviewed release is approved (set to 1 only at cutover). Existing payment credentials are not changed; for preview checkout use separate PhonePe sandbox credentials and verify sandbox mode, not live funds.

### D. Inspect Web3Forms and n8n before testing
In each new form, confirm destination email, spam settings and any integrations. Keep original Enrollment Form (325 submissions shown in your screenshot) and any old quiz form active while current live pages depend on them. If existing n8n flows rely on form IDs or status strings, review mappings against the new payloads. Do not enable duplicate lead actions or automatic fulfilment. Web3Forms access keys are designed to be included in public forms, but routing them server-side lets PMpathshala restrict submissions and hide the replacement IDs. Public endpoint abuse remains possible.

### E. Protect the public routes
Before allowing public traffic, set and test route-specific Vercel Firewall/rate-limit rules for POST /api/enrollment-lead, POST /api/quiz-lead and POST /api/webinar-register (for example, start with 5 submissions/minute/IP per route, then adjust for real shared-network learners). Verify availability, pricing and enforcement on your Vercel plan before enabling. Limit only these form endpoints; don't block PhonePe callbacks or payment APIs. Exact origin checks, validation, and honeypots are not authentication. Configure stronger bot protection if abuse warrants it. This package uses no persistent database or transactional deduplication; identical direct requests may produce repeated form notifications. Resend acknowledgement has an idempotency key, but this doesn't deduplicate Web3Forms submissions across requests.

### F. Test a Preview deployment before production
Only after approved upload to the dev branch, open the exact Vercel Preview URL and test with controlled test email addresses.
- Home: new free webinar hero above existing course hero; click modal, fill six fields and consent; verify Web3Forms receives one entry and Resend reports accepted; check inbox. Try dedicated webinar.html too. Date 8 Jan 2027; 90 minutes; time TBA; registration closes 9 Jan 2027 00:00 IST on both frontend and backend. On provider rejection the app must not show confirmed registration. If acknowledgement fails after a confirmed entry, registration remains confirmed.
- Quiz: enter details, take the 15-question quiz, and inspect started/completed rows in the new quiz form. Verify score display/download and CTA. The legacy quiz.js is not referenced by current HTML; if reactivated, load form-api.js first. It sends to the new quiz form.
- Enrolment: submit the existing form and verify lead fields, intended course and server price. Test checkout only with PhonePe sandbox. The lead API is non-blocking to checkout: failure displays an honest warning instead of claiming success. A completed payment review notice does not include unverified browser identity; match the reference with the original enrollment lead and PhonePe. No real purchase or production acknowledgement should be triggered in preview.
- Provider compatibility: actual server-to-server Web3Forms requests and Resend verified sender must be tested. Web3Forms documentation shows browser submissions; domain restriction and spam settings must be tested against server-origin traffic. If it rejects the Vercel request, stop and resolve with the provider rather than putting keys back into JavaScript.
- Verify GitHub Pages output contains only the expected public assets, not /api, /lib, /tools or env templates. Test both desktop and mobile as headless browser could not launch in the build environment.

### G. Production cutover (separate approval)
Only after passing Preview and user review: configure the three replacement keys, origin allowlist, Resend sender and explicit production gate in Production; verify rate limits and automation mapping; coordinate any split frontend/backend publish sequence and confirm no temporary breakage. Recheck all production flows immediately, using non-payment test leads. Disable/rotate old keys only once their live uses are removed. Preserve old form submissions; do not delete the form history. If old IDs are in Git history, changing current source is not history removal. Rotation/deactivation after cutover is the effective protection for old IDs; no destructive history rewrite is necessary merely to hide public-form identifiers. Review any actual secret separately. If an actual privileged credential (Resend, PhonePe or waitlist secret) was exposed, revoke/rotate immediately with a separate recovery plan.

## Changed and new files
| Path | What changes |
|---|---|
| index.html | Webinar hero/modal, shared form client, enrolment honeypot; existing course content preserved |
| enroll.js | Removed direct Web3Forms key; secure lead and payment-review notifications |
| ai-pm-quiz.html | Removed direct key; start/completion notifications through API |
| quiz.js | Removed legacy key; routes legacy lead to quiz API |
| privacy.html | Adds webinar, quiz and processor disclosures |
| webinar.html | Dedicated webinar registration page |
| webinar.css | PMpathshala branded component styling |
| webinar.js | Webinar modal/forms, deadline, accessible status feedback |
| form-api.js | Public API routing; no credentials |
| api/enrollment-lead.js | Validates leads; gets canonical course price; checks payment state independently |
| api/quiz-lead.js | Validates quiz submissions; distinguishes self-reported scores |
| api/webinar-register.js | Validates webinar fields, expiry, Web3Forms then acknowledgement |
| lib/formGateway.js | Exact origins, production gate, size and field validation, provider error handling |
| lib/webinarEmail.js | Resend acknowledgement template and idempotency |
| env.example | Empty credential placeholders; deployment controls |
| .gitignore | Local credential and export exclusions |
| .github/workflows/static.yml | Main-only Pages deployment with explicit public-file allowlist |
| tests/form-security.test.js | Mocked enrollment and quiz endpoint tests |
| tests/webinar.test.js | Mocked webinar endpoint and acknowledgement tests |
| SECURE_FORMS_SETUP.md | This review guide |

## Scope and test results
24 automated Node tests passed with mocked Web3Forms, Resend and PhonePe responses. The modified browser scripts and inline quiz script were syntax-checked. Headless browser executable could not launch here. No actual Web3Forms submissions, Resend sends, live PhonePe transactions or deployment were performed. The current frontend key strings have been removed in these replacements; the existing production deployment and Git history remain unchanged.

This is form-security and webinar work, not payment fulfilment hardening. Existing checkout endpoints and student payment confirmation are preserved. New admin payment status is PAYMENT_REVIEW_REQUIRED, not automatic enrolment; check existing n8n automations before release. The separate payment security branch has not been merged. Do not use a Web3Forms notice or a browser-supplied contact identity as proof of payment. Server-side PhonePe order verification and authenticated buyer/order binding are different concerns. The form fixes do not guarantee protection against all spam or impersonation.
