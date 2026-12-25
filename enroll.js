/* ═══════════════════════════════════════════════════════════════════════════
   PMpathshala — enroll.js
   Handles: form validation (country code + phone + experience) · Web3Forms (with timestamp) ·
            PhonePe payment redirect · email confirmation trigger
   ═════════════════════════════════════════════════════════════════ */

// ── CONFIG ──────────────────────────
const CFG = {
  web3forms_key : 'cf83d387-9bb4-4849-a2aa-d982c809155e',

  // PhonePe: client_secret + OAuth happen only on the server (/api/create-payment).
  // Deploy this repo (or /api folder) on Vercel and set env vars there.

  courses: {
    basic: {
      name   : 'Basic to Advanced Product Management',
      price  : '₹25,000',        
      amount : 25000,            
      // batch  : 'August 22, 2026 · Weekends 2 PM – 5 PM IST',  // commented out — restore when next batch date is set
    },
    ai: {
      name   : 'AI Product Manager',
      price  : '₹40,000',
      amount : 40000,
      // Personal waitlist link price (server re-checks: lib/courses.js + lib/waitlist.js)
      waitlistPrice : '₹30,000',
      waitlistAmount: 30000,
      batch  : 'Starts 23 January 2027 · Saturdays & Sundays · 2 PM – 5 PM IST',
    }
  },

  support_email : 'support@pmpathshala.com',
};

// ── CURRICULUM ────────────────────────────────────────────────────────────────────────────
const CURRICULUM = {
  basic: {
    meta: '8 Weeks · 32+ Hours · 4 Assignments · Weekends 9:30 AM – 12:30 PM IST',
    weeks: [
      { t:'PM Foundations & User Research', i:['What is Product Management?','PM Roles & Responsibilities','Product Lifecycle Overview','User Interview Techniques','Creating User Personas','Jobs-to-be-Done Framework'] },
      { t:'Market Analysis & Strategy',     i:['Market Sizing (TAM/SAM/SOM)','Competitive Analysis & SWOT','Porter\'s Five Forces','Crafting Product Vision','OKRs & North Star Metrics','Strategic Roadmapping'] },
      { t:'Prioritisation & Requirements',  i:['RICE Scoring Model','MoSCoW & Kano Model','Value vs Effort Matrix','Writing User Stories','PRD Structure & Best Practices','Acceptance Criteria'] },
      { t:'UX Design & Prototyping',        i:['UX Fundamentals for PMs','Wireframing & Prototyping','Design Thinking Process','Usability Testing','Working with Designers','Design Review Best Practices'] },
      { t:'Agile & Engineering Collaboration',i:['Agile Methodology Deep Dive','Scrum Framework','Sprint Planning & Execution','Working with Engineers','Technical Debt Management','Release Management'] },
      { t:'Analytics & Metrics',            i:['Key Product Metrics','Analytics Tools (Mixpanel, Amplitude)','Funnel & Cohort Analysis','A/B Testing Methodology','Data-Driven Decisions','Experiment Design'] },
      { t:'Go-to-Market & Growth',          i:['GTM Strategy Framework','Launch Planning','Positioning & Messaging','Growth Frameworks','Feature Flags & Rollouts','Viral & Network Effects'] },
      { t:'Leadership & Career Growth',     i:['Stakeholder Management','Executive Communication','PM Career Ladder','Building Your PM Portfolio','Interview Preparation','Capstone Project Presentation'] },
    ]
  },
  ai: {
    meta: '8 Weeks · 40+ Hours · 4 Assignments · Weekends 2 PM – 5 PM IST',
    weeks: [
      { t:'AI/ML Fundamentals for Product Managers',        i:['AI → ML → Deep Learning → Generative AI','How LLMs Actually Work — PM Version','The Modern Model Landscape','Model Parameters That Affect Product Behaviour','LLM Limitations','The AI Product Stack','Choosing the Right Model','AI vs Rules vs Traditional ML'] },
      { t:'AI Product Discovery, Strategy & Feasibility', i:['Finding AI-Native Product Opportunities','Workflow Decomposition','PMpathshala AI Opportunity Framework','4-Axis AI Feasibility Check','Build vs Buy vs Partner','AI Product Strategy & Moats','AI Business Models'] },
      { t:'Designing AI Experiences & Prototyping', i:['AI Interaction Models','Copilot → Autopilot Spectrum','Designing for Trust','Designing AI Failure States','The AI PM Stack: A 7-Step Framework','Human-in-the-Loop Design','AI Prototyping'] },
      { t:'Prompting, RAG, Context Engineering & AI Architecture', i:['Prompt Engineering Fundamentals','From Prompt Engineering → Context Engineering','Embeddings & Semantic Search','RAG — Retrieval-Augmented Generation','RAG Failure Modes','Choosing the Architecture'] },
      { t:'AI Agents, Tool Use, MCP & Agentic Products',           i:['What Is an AI Agent?','The Agent Stack: Tools, Memory, Context, Orchestration','Agentic Loops & Self-Improving Systems','Single Agent vs Multi-Agent','Understanding MCP & AI Distribution','Agent Safety & Control'] },
      { t:'AI Evals, Metrics & Experimentation', i:['Why Traditional QA Breaks for AI','Building Eval Datasets','Eval Methods','Evaluating Agents','Offline vs Online Evals','Product Metrics for AI'] },
      { t:'AI Economics, Growth & Production Operations', i:['AI Unit Economics','The Right Economic Metric','Quality × Cost Trade-off','Cost Optimisation','AI Product Growth','AI Feedback Loops','Production Observability'] },
      { t:'Responsible AI, Security, Enterprise Readiness & Capstone', i:['Responsible AI','AI Privacy & Data','AI Security','Agentic Risk','AI Governance','Enterprise AI Readiness','AI Launch Strategy','AI Product Review Board / Capstone'] },
    ]
  }
};

const FAQS = [
  { q:'When does the AI PM cohort start?', a:'The AI Product Manager cohort starts on Saturday, 23 January 2027. Classes run every Saturday and Sunday, 2 PM – 5 PM IST. Enrolment is open now — use the Enrol button to reserve your seat (30 seats only).' },
  { q:'Do I need prior PM experience?',    a:'No — the AI PM course starts with a foundations week covering core PM concepts before it gets into AI-specific material, so you don\'t need to have completed another course first. Some prior exposure to product work helps, but it isn\'t required.' },
  { q:'What are the class timings?',       a:'Both courses run on weekends (Saturday & Sunday). Basic to Advanced PM: 9:30 AM – 12:30 PM IST. AI Product Manager: 2 PM – 5 PM IST. All sessions are recorded and shared within 24 hours.' },
  { q:'Are sessions live or recorded?',    a:'Every session is live on Zoom with full interaction — polls, breakouts, Q&A. Recordings are available within 24 hours and remain accessible for 1 year.' },
  { q:'What career support is included?',  a:'Resume reviews, LinkedIn profile critiques, mock PM interviews, and warm referrals in our hiring network.' },
  { q:'What is the refund policy?',        a:'Join with confidence. If you’re not satisfied, request a refund within the first 15 calendar days of the course, provided you’ve attended no more than 2 sessions. The course start date counts as Day 1. Email support@pmpathshala.com by the end of Day 15 to request your refund.' },
  { q:'How is refund calculated',          a:'Eligible refunds will cover the course fee paid, less applicable taxes. The tax deduction and net refund amount will be communicated before processing.' }, 
  { q:'How many students per batch?',      a:'Maximum 30 students per batch — this is a firm cap, not a sales tactic. It ensures every student gets direct attention from Bhawesh during sessions and 1:1s.' },
  { q:'Can I pay in instalments?',         a:'We currently offer one-time payment via PhonePe (UPI, Net Banking, Cards, Wallets). Reach out via WhatsApp if you\'d like to discuss alternative arrangements.' },
];

// ── CURRICULUM RENDER ────────────────────────────────────────────────────────────
function renderCurriculum(type) {
  const data = CURRICULUM[type];
  const metaEl = document.getElementById('curr-meta');
  const gridEl = document.getElementById('curr-grid');
  if (!metaEl || !gridEl) return;
  metaEl.textContent = data.meta;
  gridEl.innerHTML = data.weeks.map((w, i) => `
    <div class="week-card" id="wk-${i}">
      <div class="week-header" onclick="toggleWeek(${i})">
        <div class="week-num">${i+1}</div>
        <div class="week-label">${w.t}</div>
        <div class="week-chevron">▾</div>
      </div>
      <div class="week-body">
        <ul>${w.i.map(t => `<li>${t}</li>`).join('')}</ul>
      </div>
    </div>`).join('');
}

function toggleWeek(i) { document.getElementById('wk-'+i).classList.toggle('open'); }

function switchCurr(type, btn) {
  document.querySelectorAll('.curr-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  renderCurriculum(type);
}

renderCurriculum('ai');

// ── FAQ RENDER ──────────────────────────────────────────────────────────────────
(function() {
  const el = document.getElementById('faq-list');
  if (!el) return;
  el.innerHTML = FAQS.map((f, i) => `
    <div class="faq-item" id="faq-${i}">
      <div class="faq-q" onclick="toggleFaq(${i})">
        <span>${f.q}</span>
        <span class="faq-icon">+</span>
      </div>
      <div class="faq-a">${f.a}</div>
    </div>`).join('');
})();

function toggleFaq(i) { document.getElementById('faq-'+i).classList.toggle('open'); }

// ── MODAL CONTROL ──────────────────────────────────────────────────────────────────
let selectedCourse = 'ai';

// ── WAITLIST OFFER (personal link: ?offer=<code>) ──────────────────
// The code is only a claim; it is verified against the email on submit
// (/api/verify-offer) and again, authoritatively, in /api/create-payment.
let offerToken = null;
(function readOfferFromUrl() {
  try {
    const p = new URLSearchParams(window.location.search);
    const fromUrl = p.get('offer');
    if (fromUrl) {
      offerToken = fromUrl.trim().slice(0, 64);
      sessionStorage.setItem('pm_offer', offerToken);
      p.delete('offer');
      const qs = p.toString();
      window.history.replaceState({}, '', window.location.pathname + (qs ? '?' + qs : '') + window.location.hash);
    } else {
      offerToken = sessionStorage.getItem('pm_offer') || null;
    }
  } catch (_) {}
})();

function clearOffer() {
  offerToken = null;
  try { sessionStorage.removeItem('pm_offer'); } catch (_) {}
  renderOfferUI();
}

// Shows/hides the waitlist banner and the course-card price in the Enrol form.
function renderOfferUI() {
  const ai = CFG.courses.ai;
  const banner = document.getElementById('offer-banner');
  const price  = document.getElementById('opt-ai-price');
  if (banner) banner.style.display = offerToken ? '' : 'none';
  if (price) price.innerHTML = offerToken
    ? ai.waitlistPrice + ' <s>' + ai.price + '</s>'
    : ai.price + ' <s>₹50,000</s>';
}
document.addEventListener('DOMContentLoaded', function () {
  renderOfferUI();
  if (offerToken && new URLSearchParams(window.location.search).get('payment') !== 'success') openModal('ai');
});

function openModal(course) {
  if (course) selectCourse(course);
  document.getElementById('modal-overlay').classList.add('open');
  document.body.style.overflow = 'hidden';
  document.getElementById('form-wrap').style.display = '';
  document.getElementById('form-success').style.display = 'none';
}

function closeModal() {
  document.getElementById('modal-overlay').classList.remove('open');
  document.body.style.overflow = '';
}

function handleOverlayClick(e) {
  if (e.target.id === 'modal-overlay') closeModal();
}

function selectCourse(key) {
  if (!CFG.courses[key]) return;
  selectedCourse = key;
  document.querySelectorAll('.course-option-card').forEach(c => c.classList.remove('selected'));
  const el = document.getElementById('opt-' + key);
  if (el) el.classList.add('selected');
  const sp = document.getElementById('submit-price');
  if (sp) sp.textContent = '— ' + CFG.courses[key].price;
}

// ── HELPERS ──────────────────────────────────────────────────────────────────────────
function nowIST() {
  return new Date().toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: true
  });
}

function generateRef() {
  return 'PMP-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2,5).toUpperCase();
}

// ── PHONE: COUNTRY CODES + VALIDATION ─────────────────────────────────────────
// Dial codes offered in the Enrol form. India is the default.
const COUNTRY_CODES = [
  ['+91','India'],['+1','USA / Canada'],['+44','United Kingdom'],['+971','UAE'],['+65','Singapore'],
  ['+61','Australia'],['+64','New Zealand'],['+49','Germany'],['+33','France'],['+31','Netherlands'],
  ['+353','Ireland'],['+41','Switzerland'],['+46','Sweden'],['+974','Qatar'],['+966','Saudi Arabia'],
  ['+968','Oman'],['+965','Kuwait'],['+973','Bahrain'],['+60','Malaysia'],['+852','Hong Kong'],
  ['+81','Japan'],['+82','South Korea'],['+977','Nepal'],['+94','Sri Lanka'],['+880','Bangladesh'],
  ['+92','Pakistan'],['+27','South Africa'],['+234','Nigeria'],['+254','Kenya'],
];

(function populateCountryCodes() {
  const sel = document.getElementById('f-cc');
  if (!sel || sel.options.length) return;
  sel.innerHTML = COUNTRY_CODES.map(([code, label]) =>
    `<option value="${code}"${code === '+91' ? ' selected' : ''}>${code} ${label}</option>`).join('');
})();

// Returns { ok, digits, message }.
//  • +91 (India): exactly 10 digits, first digit 6–9 (Indian mobile numbers)
//  • all other countries: 6–14 digits (E.164 allows at most 15 digits including the country code)
function validatePhone(countryCode, raw) {
  const digits = String(raw || '').replace(/[\s\-().]/g, '');
  if (!digits) return { ok:false, digits, message:'Please enter your phone number' };
  if (!/^\d+$/.test(digits)) return { ok:false, digits, message:'Phone number can contain digits only' };
  if (countryCode === '+91') {
    if (!/^[6-9]\d{9}$/.test(digits)) return { ok:false, digits, message:'Enter a valid 10-digit Indian mobile number' };
  } else if (digits.length < 6 || digits.length > 14) {
    return { ok:false, digits, message:'Enter a valid phone number (6–14 digits)' };
  }
  return { ok:true, digits, message:'' };
}

function isValidEmail(v) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
}

// ── FORM SUBMIT ──────────────────────────────────────────────────────────────────────────
let enrollData = {};

async function handleSubmit() {
  // Validate
  const name  = document.getElementById('f-name').value.trim();
  const email = document.getElementById('f-email').value.trim();
  const countryCode = document.getElementById('f-cc').value;
  const phoneRaw    = document.getElementById('f-phone').value;
  const experience  = document.getElementById('f-exp').value;
  const agree = document.getElementById('f-agree').checked;
  const course = CFG.courses[selectedCourse];

  ['name','email','phone','exp'].forEach(f => document.getElementById('err-'+f).style.display = 'none');
  document.getElementById('err-email').textContent = 'Please enter a valid email';
  let valid = true;
  if (!name)                  { document.getElementById('err-name').style.display  = 'block'; valid = false; }
  if (!isValidEmail(email))   { document.getElementById('err-email').style.display = 'block'; valid = false; }
  const ph = validatePhone(countryCode, phoneRaw);
  if (!ph.ok) {
    const el = document.getElementById('err-phone');
    el.textContent = ph.message;
    el.style.display = 'block';
    valid = false;
  }
  if (!experience)            { document.getElementById('err-exp').style.display   = 'block'; valid = false; }
  if (!valid) return;
  if (!agree) { alert('Please agree to the Terms of Service and Privacy Policy.'); return; }

  const phone = countryCode + ' ' + ph.digits;   // e.g. "+91 9876543210"

  // Waitlist offer: confirm the link belongs to this email before showing the lower price.
  let finalCourse = course;
  let usedOfferToken = null;
  if (offerToken) {
    let ok = false;
    try {
      const vr = await fetch(paymentApiUrl('/api/verify-offer'), {
        method : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body   : JSON.stringify({ email, offer_token: offerToken, course_key: selectedCourse }),
      });
      const vd = vr.ok ? await vr.json() : null;
      ok = !!(vd && vd.valid);
    } catch (_) {
      alert('We could not verify your waitlist offer right now. Please check your connection and try again.');
      return;
    }
    if (!ok) {
      const el = document.getElementById('err-email');
      el.textContent = 'This waitlist offer is for the email you joined the waitlist with. Use that email — or submit again to continue at ' + course.price + '.';
      el.style.display = 'block';
      clearOffer();
      return;
    }
    finalCourse = Object.assign({}, course, { price: course.waitlistPrice, amount: course.waitlistAmount, offer: 'waitlist' });
    usedOfferToken = offerToken;
  }

  const btn = document.getElementById('form-submit-btn');
  btn.disabled = true;
  document.getElementById('submit-text').textContent = 'Saving…';

  const orderRef  = generateRef();
  const timestamp = nowIST();

  enrollData = { name, email, phone, countryCode, experience, course: finalCourse, courseKey: selectedCourse, offerToken: usedOfferToken, orderRef, timestamp };

  // ── 1. Push to Web3Forms (with timestamp) ────────────
  // This fires a notification email to Bhawesh immediately on form submission
  try {
    await fetch('https://api.web3forms.com/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        access_key : CFG.web3forms_key,
        subject    : `🎓 New Enrollment Lead: ${finalCourse.name} — ${name}`,
        from_name  : 'PMpathshala Enrollment',
        name, email, phone,
        experience,
        offer      : usedOfferToken ? 'WAITLIST ₹30,000 link' : 'public price',
        course     : finalCourse.name,
        amount     : finalCourse.price,
        batch      : finalCourse.batch,
        order_ref  : orderRef,
        timestamp  : timestamp,   // ← IST timestamp included
        status     : 'LEAD_CAPTURED — Awaiting Payment',
        message    : [
          `📋 NEW ENROLLMENT LEAD`,
          `────────────────────`,
          `Name      : ${name}`,
          `Email     : ${email}`,
          `Phone     : ${phone}`,
          `Experience: ${experience}`,
          `Price Type: ${usedOfferToken ? 'Waitlist link' : 'Public'}`,
          `Course    : ${finalCourse.name}`,
          `Amount    : ${finalCourse.price}`,
          `Batch     : ${finalCourse.batch}`,
          `Order Ref : ${orderRef}`,
          `Timestamp : ${timestamp} IST`,
          `Status    : Lead captured — redirecting to PhonePe`,
          `────────────────────`,
        ].join('\n'),
      })
    });
  } catch(err) { console.warn('Web3Forms (non-blocking):', err); }

  // ── 2. Show success micro-state ──────────────
  document.getElementById('form-wrap').style.display    = 'none';
  document.getElementById('form-success').style.display = '';

  setTimeout(() => {
    closeModal();
    showPayPage();
    btn.disabled = false;
    document.getElementById('submit-text').textContent = 'Continue to Secure Payment';
  }, 1200);
}

// ── PAYMENT PAGE ──────────────────────────────────────────────────────────────────
function showPayPage() {
  const { name, email, phone, course, orderRef } = enrollData;

  document.getElementById('pay-course').textContent  = course.name;
  document.getElementById('pay-amount').textContent  = course.price;
  document.getElementById('pay-btn-amount').textContent = course.price.replace('₹','');
  document.getElementById('ss-name').textContent  = name;
  document.getElementById('ss-email').textContent = email;
  document.getElementById('ss-phone').textContent = phone;
  document.getElementById('ss-ref').textContent   = orderRef;

  document.getElementById('pay-main').style.display    = '';
  document.getElementById('pay-success').style.display = 'none';
  document.getElementById('ps-confirm').className = 'ps';

  document.getElementById('pay-page').classList.add('show');
  window.scrollTo(0, 0);
  document.body.style.overflow = 'hidden';
}

// ── PHONEPE PAYMENT INITIATION (SDK + iframe checkout) ─────────

// ── PAYMENT API BASE URL ───────────────────────────
// • '' (empty)     → same origin: deploy static site + /api on ONE Vercel project
// • full URL       → e.g. GitHub Pages frontend calling a separate Vercel API project
// Example: 'https://my-pathshala-api.vercel.app'
const BACKEND_URL = '';

function isBackendReady() {
  if (typeof BACKEND_URL !== 'string' || BACKEND_URL.includes('YOUR')) return false;
  if (BACKEND_URL === '') return true;
  return BACKEND_URL.replace(/\/$/, '').length > 10;
}

function paymentApiUrl(path) {
  const base = BACKEND_URL.replace(/\/$/, '');
  return `${base}${path}`;
}

(function warnIfPagesNeedsBackendUrl() {
  if (typeof window === 'undefined') return;
  const h = window.location.hostname || '';
  if (!BACKEND_URL && (h.endsWith('.github.io') || h === 'localhost')) {
    console.warn(
      '[PMpathshala] Payment API: BACKEND_URL is empty. On GitHub Pages set BACKEND_URL in enroll.js to your Vercel API URL. On localhost use PHONEPE_ALLOW_INSECURE_CORS=1 on Vercel or test from the Vercel preview URL.'
    );
  }
})();

async function initiatePhonePePayment() {
  if (isBackendReady()) {
    await initiatePhonePeRedirect();
  } else {
    showContactFallback();
  }
}

async function initiatePhonePeRedirect() {
  const btn = document.getElementById('pay-cta-btn');
  btn.disabled = true;
  btn.innerHTML = '<span style="display:flex;align-items:center;gap:0.5rem"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/></svg>Creating secure session…</span>';

  const { name, email, phone, course, orderRef, timestamp } = enrollData;
  try {
    const redirectUrl = `${window.location.origin}${window.location.pathname}?payment=success`;
    const res = await fetch(paymentApiUrl('/api/create-payment'), {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({
        order_id : orderRef,
        name, email, phone,
        course     : course.name,
        course_key : selectedCourse,
        offer_token: enrollData.offerToken || undefined,
        timestamp,
        redirect_url: redirectUrl,
      })
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Backend responded ${res.status}: ${errText}`);
    }

    const data = await res.json();

    if (!data.redirectUrl) {
      throw new Error('No redirectUrl in response: ' + JSON.stringify(data));
    }

    notifyPaymentInitiated(orderRef, name, email, course, timestamp).catch(() => {});

    if (window.PhonePeCheckout) {
      let _pollTimer   = null;
      let _concluded   = false;

      async function handleConcluded(fromCallback) {
        if (_concluded) return;
        _concluded = true;
        clearInterval(_pollTimer);
        try { window.PhonePeCheckout.closePage(); } catch (_) {}

        // Give PhonePe's servers a moment to settle
        await new Promise(r => setTimeout(r, 1200));

        try {
          const statusRes = await fetch(
            paymentApiUrl('/api/order-status?order_id=' + encodeURIComponent(orderRef))
          );
          const statusData = statusRes.ok ? await statusRes.json() : null;

          if (statusData && statusData.state === 'COMPLETED') {
            await confirmPaymentSuccess();
          } else {
            // FAILED, indeterminate, or the status check itself came back
            // unusable — never default an unclear result to "success".
            _concluded = false; // allow retry
            btn.disabled = false;
            btn.innerHTML = '<span>Pay ' + course.price + ' via PhonePe →</span>';
            alert(
              statusData && statusData.state === 'FAILED'
                ? 'Payment failed. Please try again or contact us.'
                : 'We could not confirm your payment status. Please check your email, or contact us with order ref ' + orderRef + ' before retrying to avoid a duplicate charge.'
            );
          }
        } catch (_e) {
          _concluded = false; // allow retry
          btn.disabled = false;
          btn.innerHTML = '<span>Pay ' + course.price + ' via PhonePe →</span>';
          alert('We could not confirm your payment status. Please check your email, or contact us with order ref ' + orderRef + ' before retrying to avoid a duplicate charge.');
        }
      }

      // Poll every 3 s — catches cases where the iframe callback never fires
      _pollTimer = setInterval(async () => {
        if (_concluded) { clearInterval(_pollTimer); return; }
        try {
          const r = await fetch(
            paymentApiUrl('/api/order-status?order_id=' + encodeURIComponent(orderRef))
          );
          const d = r.ok ? await r.json() : {};
          if (d.state === 'COMPLETED') await handleConcluded(false);
          if (d.state === 'FAILED')    await handleConcluded(false);
        } catch (_) {}
      }, 3000);

      window.PhonePeCheckout.transact({
        tokenUrl: data.redirectUrl,
        type: 'IFRAME',
        callback: async function (response) {
          if (response === 'USER_CANCEL') {
            _concluded = true;
            clearInterval(_pollTimer);
            try { window.PhonePeCheckout.closePage(); } catch (_) {}
            btn.disabled = false;
            btn.innerHTML = '<span>Pay ' + course.price + ' via PhonePe →</span>';
            return;
          }
          if (response === 'CONCLUDED') {
            await handleConcluded(true);
          }
        },
      });
    } else {
      window.location.href = data.redirectUrl;
    }

  } catch (err) {
    console.error('[PhonePe] Payment initiation failed:', err);
    btn.disabled = false;
    btn.innerHTML = '<span>Pay ' + course.price + ' via PhonePe →</span>';
    showContactFallback(err.message);
  }
}

// ── CONTACT FALLBACK (shown when backend is not yet configured) ────
// This replaces the old UPI fallback — no fake UPI IDs, no confusion.
// Students are directed to WhatsApp/phone to complete payment manually.
function showContactFallback(debugMsg) {
  const { course, orderRef } = enrollData;
  const info = document.querySelector('.phonepe-info');
  if (!info) return;

  // Log debug info to console only (not shown to user)
  if (debugMsg) console.warn('[Payment backend]', debugMsg);

  const waMsg = encodeURIComponent(
    `Hi Bhawesh! I'd like to enrol in ${course.name}.\n\nMy details:\nName: ${enrollData.name}\nEmail: ${enrollData.email}\nPhone: ${enrollData.phone}\nOrder Ref: ${orderRef}\nAmount: ${course.price}\n\nPlease find attached payment snapshot.`
  );

  info.innerHTML = `
    <div style="text-align:center;padding:0.3rem 0">
      <div style="font-size:2.2rem;margin-bottom:0.8rem">⚙️</div>
      <p style="font-weight:700;font-size:0.95rem;color:var(--ink);margin-bottom:0.5rem">Payment gateway is being activated</p>
      <p style="font-size:0.84rem;color:var(--ink2);line-height:1.7;margin-bottom:1.3rem">
        Our PhonePe checkout is currently being set up. Please make the payment on the UPI ID mentioned below and share the payment screenshot on WhatsApp to confirm your enrolment.
      </p>
      <div style="background:var(--bg2);border:1px solid var(--border2);border-radius:12px;padding:0.9rem 1rem;margin-bottom:1.2rem;font-size:0.82rem;text-align:left">
        <div style="display:flex;justify-content:space-between;padding:0.25rem 0;border-bottom:1px solid var(--border)"><span style="color:var(--ink3)">Course</span><span style="font-weight:700;color:var(--ink)">${course.name}</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.25rem 0;border-bottom:1px solid var(--border)"><span style="color:var(--ink3)">UPI ID</span><span style="font-weight:700;color:var(--ink)"> bhaweshrastogi@okhdfcbank</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.25rem 0;border-bottom:1px solid var(--border)"><span style="color:var(--ink3)">Amount</span><span style="font-weight:700;color:var(--indigo)">${course.price}</span></div>
        <div style="display:flex;justify-content:space-between;padding:0.25rem 0"><span style="color:var(--ink3)">Your Ref</span><span style="font-weight:700;font-family:monospace;font-size:0.78rem;color:var(--ink)">${orderRef}</span></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:0.6rem">
        <a href="https://wa.me/919667783900?text=${waMsg}"
           target="_blank"
           style="display:flex;align-items:center;justify-content:center;gap:0.6rem;background:linear-gradient(135deg,#25D366,#128C7E);color:#fff;padding:0.85rem 1.5rem;border-radius:50px;font-weight:700;font-size:0.9rem;text-decoration:none;box-shadow:0 4px 16px rgba(37,211,102,0.35)">
          💬 Message Bhawesh on WhatsApp
        </a>
        <a href="tel:+919667783900"
           style="display:flex;align-items:center;justify-content:center;gap:0.6rem;background:var(--bg2);border:1.5px solid var(--border2);color:var(--ink2);padding:0.75rem 1.5rem;border-radius:50px;font-weight:600;font-size:0.87rem;text-decoration:none">
          📞 Call +91-9667783900
        </a>
      </div>
      <p style="font-size:0.73rem;color:var(--ink3);margin-top:1rem">Your details and order reference have been saved. Bhawesh will confirm your seat within a few hours.</p>
    </div>`;

  // Update the Pay button to hide it (contact links above are the CTAs now)
  const btn = document.getElementById('pay-cta-btn');
  if (btn) btn.style.display = 'none';
}

// ── PAYMENT INITIATED NOTIFICATION ──────────────────────────
async function notifyPaymentInitiated(orderRef, name, email, course, timestamp) {
  await fetch('https://api.web3forms.com/submit', {
    method : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body   : JSON.stringify({
      access_key : CFG.web3forms_key,
      subject    : `💳 Payment Initiated: ${course.name} — ${name}`,
      from_name  : 'PMpathshala Payments',
      name, email,
      order_ref  : orderRef,
      course     : course.name,
      amount     : course.price,
      timestamp  : timestamp,
      status     : 'PAYMENT_INITIATED — Redirected to PhonePe',
      message    : [
        `💳 PAYMENT INITIATED`,
        `────────────────────`,
        `Name      : ${name}`,
        `Email     : ${email}`,
        `Course    : ${course.name}`,
        `Amount    : ${course.price}`,
        `Order Ref : ${orderRef}`,
        `Timestamp : ${timestamp} IST`,
        `Status    : Student redirected to PhonePe checkout`,
        `────────────────────`,
      ].join('\n'),
    })
  });
}

// ── PAYMENT SUCCESS (called from redirect landing) ──────────────
// When PhonePe redirects back with ?payment=success in the URL,
// this function is triggered to:
//   1. Verify the payment server-side
//   2. Show the confirmation screen
//   3. Send a confirmation email notification via Web3Forms
//   4. Trigger the student email via backend
async function handlePaymentReturn() {
  const params = new URLSearchParams(window.location.search);
  if (params.get('payment') !== 'success') return;

  // Clean the ?payment=success from the URL bar without reload
  try {
    const cleanUrl = window.location.pathname;
    window.history.replaceState({}, '', cleanUrl);
  } catch (_) {}

  const saved = JSON.parse(sessionStorage.getItem('pm_enroll') || '{}');

  if (!saved.name) {
    // sessionStorage lost (e.g. private browsing or cross-tab) — show generic success
    document.getElementById('pay-page').classList.add('show');
    document.body.style.overflow = 'hidden';
    document.getElementById('pay-main').style.display    = 'none';
    document.getElementById('pay-success').style.display = 'block';
    document.getElementById('success-email').textContent = 'your registered email';
    return;
  }

  enrollData = saved;
  // Restore which course this order was for (selectedCourse resets on page load)
  if (saved.courseKey && CFG.courses[saved.courseKey]) {
    selectedCourse = saved.courseKey;
    // Keep the saved (waitlist-priced) course object when an offer was used.
    if (!saved.offerToken) enrollData.course = CFG.courses[saved.courseKey];
  }
  showPayPage();

  // SECURITY: the ?payment=success query param alone is not proof of
  // payment — it's just a redirect target, trivially forgeable by anyone
  // who visits that URL directly. Verify server-side before confirming.
  try {
    const statusRes = await fetch(
      paymentApiUrl('/api/order-status?order_id=' + encodeURIComponent(saved.orderRef))
    );
    const statusData = statusRes.ok ? await statusRes.json() : null;

    if (statusData && statusData.state === 'COMPLETED') {
      await confirmPaymentSuccess();
    } else {
      document.getElementById('pay-main').style.display    = '';
      document.getElementById('pay-success').style.display = 'none';
      alert('We could not confirm your payment yet. If you completed payment, please contact support with your order reference: ' + (saved.orderRef || ''));
    }
  } catch (_e) {
    document.getElementById('pay-main').style.display    = '';
    document.getElementById('pay-success').style.display = 'none';
    alert('We could not confirm your payment status. Please contact support with your order reference: ' + (saved.orderRef || ''));
  }
}

async function confirmPaymentSuccess() {
  const { name, email, phone, course, orderRef, timestamp } = enrollData;

  // Show success UI
  document.getElementById('ps-confirm').classList.add('active');
  document.getElementById('pay-main').style.display    = 'none';
  document.getElementById('pay-success').style.display = 'block';
  document.getElementById('success-email').textContent = email || '';

  // ── 1. Student confirmation email (HTML) — sent by /api/send-confirmation ──
  // Independent of the admin notice below, so a Web3Forms hiccup can never
  // stop the student's email. The server re-verifies the order with PhonePe
  // and builds the email from its own course registry (lib/courses.js).
  try {
    await fetch(paymentApiUrl('/api/send-confirmation'), {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({
        name,
        email,
        phone,
        course_key: enrollData.courseKey || selectedCourse,
        offer_token: enrollData.offerToken || undefined,
        orderRef,
      }),
    });
  } catch (e) { console.warn('Student confirmation email request failed:', e); }

  // ── 2. Admin notice to Bhawesh via Web3Forms ──
  try {
    await fetch('https://api.web3forms.com/submit', {
      method : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body   : JSON.stringify({
        access_key : CFG.web3forms_key,
        subject    : `✅ PAYMENT CONFIRMED: ${course.name} — ${name}`,
        from_name  : 'PMpathshala Payments',
        name, email, phone,
        experience : enrollData.experience || '',
        course     : course.name,
        amount     : course.price,
        order_ref  : orderRef,
        timestamp  : timestamp,
        confirmed_at: nowIST(),
        status     : 'PAYMENT_CONFIRMED ✅',
        message    : [
          `✅ PAYMENT CONFIRMED`,
          `══════════════════════════`,
          `Name         : ${name}`,
          `Email        : ${email}`,
          `Phone        : ${phone}`,
          `Experience   : ${enrollData.experience || '—'}`,
          `Course       : ${course.name}`,
          `Amount       : ${course.price}`,
          `Order Ref    : ${orderRef}`,
          `Lead Time    : ${timestamp} IST`,
          `Confirmed At : ${nowIST()} IST`,
          `══════════════════════════`,
          `ACTION: Send WhatsApp & batch joining instructions to student.`,
        ].join('\n'),
      })
    });
  } catch(e) { console.warn('Admin notification:', e); }
}



// ── SAVE ENROLL DATA TO SESSION (for post-redirect retrieval) ──────
function saveEnrollSession() {
  if (enrollData.name) {
    sessionStorage.setItem('pm_enroll', JSON.stringify(enrollData));
  }
}

// Override showPayPage to also save session
const _orig_showPayPage = showPayPage;
window.showPayPage = function() {
  saveEnrollSession();
  _orig_showPayPage();
};

// ── NAV HELPERS ───────────────────────────────────────────────────────────
function backToForm() {
  document.getElementById('pay-page').classList.remove('show');
  document.body.style.overflow = '';
  openModal(selectedCourse);
}

function closePay() {
  document.getElementById('pay-page').classList.remove('show');
  document.body.style.overflow = '';
  sessionStorage.removeItem('pm_enroll');
}

// ── INIT ──────────────────────────────────────────────────────────────────────────
// Check if returning from PhonePe redirect
document.addEventListener('DOMContentLoaded', handlePaymentReturn);
