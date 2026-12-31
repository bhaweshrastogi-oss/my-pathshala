/* PMpathshala webinar — Web3Forms public Form ID, intentionally client-side.
   No privileged API keys (Resend, PhonePe, waitlist, admin) belong here. */
(() => {
  'use strict';
  const ENDPOINT = 'https://api.web3forms.com/submit';
  const WEBINAR_FORM_ID = '602ca19b-0bad-4951-a8f9-a327b5d26503';
  const CLOSE_AT = Date.parse('2027-01-09T00:00:00+05:30');
  const CONFIRM_ENDPOINT = '/api/send-webinar-confirmation';
  const TURNSTILE_SCRIPT = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
  let turnstileLoading;
  function loadTurnstile() {
    if (window.turnstile?.render) return Promise.resolve(window.turnstile);
    if (!turnstileLoading) turnstileLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const timer = setTimeout(() => { script.remove(); reject(new Error('Verification script timed out')); }, 8000);
      script.src = TURNSTILE_SCRIPT;
      script.async = true;
      script.onload = () => { clearTimeout(timer); window.turnstile?.render ? resolve(window.turnstile) : reject(new Error('Verification unavailable')); };
      script.onerror = () => { clearTimeout(timer); script.remove(); reject(new Error('Verification unavailable')); };
      document.head.appendChild(script);
    }).catch(error => { turnstileLoading = undefined; throw error; });
    return turnstileLoading;
  }
  async function prepareConfirmation(form, submit) {
    // GET returns a public site key only. No email or other personal information is sent.
    let config;
    try {
      const response = await fetch(CONFIRM_ENDPOINT, {cache:'no-store', credentials:'same-origin', signal:AbortSignal.timeout(4000)});
      if (!response.ok) throw new Error('Email config unavailable');
      config = await response.json();
      if (config?.enabled === false) return {mode:'off'};
      if (config?.enabled !== true || config?.ready !== true || typeof config.siteKey !== 'string') return {mode:'unavailable'};
    } catch { return {mode:'unavailable'}; }
    let widget, container, api;
    try {
      api = await loadTurnstile();
      container = document.createElement('div');
      container.style.maxWidth = '100%';
      submit.before(container);
      status(form, 'Please complete the security check if prompted. Your registration will still be submitted if email verification is unavailable.', 'info', false);
      const token = await new Promise((resolve) => {
        let settled = false;
        const finish = value => { if (!settled) { settled = true; clearTimeout(timer); resolve(value); } };
        const timer = setTimeout(() => finish(''), 45000);
        try {
          widget = api.render(container, {
            sitekey: config.siteKey,
            action: 'webinar-confirmation',
            appearance: 'interaction-only',
            size:'flexible',
            'response-field':false,
            callback: value => finish(typeof value === 'string' ? value : ''),
            'error-callback': () => { finish(''); return true; },
            'expired-callback': () => finish(''),
            'timeout-callback': () => finish('')
          });
        } catch { finish(''); }
      });
      return token ? {mode:'resend',token} : {mode:'unavailable'};
    } catch { return {mode:'unavailable'}; }
    finally {
      try { if (widget !== undefined) api.remove(widget); } catch {}
      container?.remove();
    }
  }
  async function sendConfirmation(email, prepared) {
    if (prepared.mode === 'off') return 'off';
    if (prepared.mode !== 'resend') return 'unconfirmed';
    try {
      const response = await fetch(CONFIRM_ENDPOINT, {
        method:'POST', headers:{'Content-Type':'application/json',Accept:'application/json'},
        credentials:'same-origin', cache:'no-store', redirect:'error',
        body: JSON.stringify({email,token:prepared.token}),
        signal: AbortSignal.timeout(20000)
      });
      const data = await response.json();
      return response.ok && data?.accepted === true ? 'accepted' : 'unconfirmed';
    } catch { return 'unconfirmed'; }
  }
  const campaign = document.querySelector('[data-wb-campaign]');
  const dialog = document.querySelector('#wb-dialog');
  const forms = [...document.querySelectorAll('[data-wb-form]')];
  let previousFocus;
  let previousOverflow;
  let closed = false;

  function status(form, message, kind, focus = true) {
    const panel = form.parentElement.querySelector('[data-wb-status]');
    panel.textContent = message;
    panel.dataset.kind = kind;
    panel.hidden = false;
    if (focus) panel.focus({ preventScroll: false });
  }
  function closeCampaign() {
    closed = true;
    if (campaign) campaign.hidden = true;
    forms.forEach(form => {
      if (form.dataset.complete || form.dataset.pending) return;
      form.hidden = true;
      status(form, 'Registration for the 10 January webinar is closed. Visit PMpathshala for future learning opportunities.', 'warning', false);
    });
  }
  function checkExpiry() {
    if (Date.now() >= CLOSE_AT) closeCampaign();
  }
  function mobileValue(raw) {
    return raw.trim().replace(/[()\s-]/g, '');
  }
  function toggleOther(form) {
    const field = form.querySelector('[data-wb-other]');
    const visible = form.elements.careerGoal.value === 'Other';
    field.hidden = !visible;
    form.elements.otherGoal.disabled = !visible;
    form.elements.otherGoal.required = visible;
    if (!visible) form.elements.otherGoal.value = '';
  }
  forms.forEach(form => {
    form.elements.careerGoal.addEventListener('change', () => toggleOther(form));
    form.elements.mobile.addEventListener('input', () => form.elements.mobile.setCustomValidity(''));
    toggleOther(form);
    form.addEventListener('submit', async event => {
      event.preventDefault();
      checkExpiry();
      if (closed || form.dataset.pending || form.dataset.complete) return;
      const mobile = mobileValue(form.elements.mobile.value);
      if (!/^\+[1-9]\d{7,14}$/.test(mobile)) {
        form.elements.mobile.setCustomValidity('Enter a valid international number including the + country code.');
        form.elements.mobile.reportValidity();
        return;
      }
      if (!form.reportValidity()) return;
      const values = new FormData(form);
      // Reject a filled honeypot before sending; Web3Forms also applies provider spam controls.
      if (String(values.get('website') || '').trim()) {
        status(form, 'Registration could not be completed. Please contact support@pmpathshala.com.', 'error');
        return;
      }
      const name = String(values.get('name') || '').trim();
      if (name.length < 2 || values.get('consent') !== 'on') {
        status(form, 'Please check your name and consent.', 'error');
        return;
      }
      const payload = {
        access_key: WEBINAR_FORM_ID,
        subject: 'PMpathshala AI PM Webinar | 10 January 2027',
        from_name: 'PMpathshala Webinar',
        name, email: String(values.get('email') || '').trim(),
        mobile,
        experience: String(values.get('experience') || ''),
        ai_knowledge: String(values.get('aiKnowledge') || ''),
        career_goal: String(values.get('careerGoal') || ''),
        ...(values.get('careerGoal') === 'Other' ? { other_career_goal: String(values.get('otherGoal') || '').trim() } : {}),
        webinar: 'AI Product Management | 2027-01-08',
        webinar_consent: 'Yes',
        submitted_at: new Date().toISOString()
      };
      const submit = form.querySelector('button[type="submit"]');
      form.dataset.pending = '1';
      submit.disabled = true;
      submit.textContent = 'Submitting…';
      status(form, 'Submitting your registration. Please wait.', 'info', false);
      try {
        // Email preparation must not block or reroute registration through a server.
        const prepared = await prepareConfirmation(form, submit);
        // Respect the expiry if a security challenge took time.
        checkExpiry();
        if (closed) {
          form.hidden = true;
          status(form, 'Registration for this webinar is closed.', 'warning');
          return;
        }
        status(form, 'Submitting your registration. Please wait.', 'info', false);
        const response = await fetch(ENDPOINT, {
          method: 'POST',
          headers: {'Content-Type':'application/json', Accept:'application/json'},
          body: JSON.stringify(payload),
          cache: 'no-store',
          credentials: 'omit',
          redirect: 'error',
          signal: AbortSignal.timeout(20000)
        });
        let data;
        try { data = await response.json(); } catch { throw Error('Unrecognized response'); }
        if (response.ok && data?.success === true) {
          form.dataset.complete = '1';
          form.reset();
          toggleOther(form);
          form.hidden = true;
          status(form, 'You’re registered! Preparing your acknowledgement email…', 'success');
          // The browser calls this API ONLY after a successful Web3Forms response.
          // Failure to send email cannot undo registration or trigger a form retry.
          const emailState = await sendConfirmation(payload.email, prepared);
          if (emailState === 'accepted') {
            status(form, 'You’re registered! Your acknowledgement has been accepted for sending. Please check your inbox and spam folder. Webinar timing and joining details will be shared soon.', 'success');
          } else if (emailState === 'off') {
            status(form, 'You’re registered! Please check your inbox and spam folder for your acknowledgement. We’ll share the webinar details soon.', 'success');
          } else {
            status(form, 'You’re registered! We could not verify that your acknowledgement was sent. Your registration is recorded; do not resubmit. If you need assistance, email support@pmpathshala.com.', 'success');
          }
        } else if ((response.status >= 400 && response.status < 500) && data?.success === false) {
          // An explicit, definitive provider rejection. Do not display provider response bodies.
          status(form, response.status === 429 ? 'Too many requests. Please wait before trying again.' : 'Registration was not accepted. Please contact support@pmpathshala.com.', 'error');
        } else {
          // Unknown outcome: do not auto-retry because the provider may have accepted the form.
          form.dataset.complete = '1';
          form.hidden = true;
          form.reset();
          status(form,'We could not verify whether your registration was received. Please contact support@pmpathshala.com before trying again to avoid a duplicate.', 'warning');
        }
      } catch {
        form.dataset.complete = '1';
        form.hidden = true;
        form.reset();
        status(form, 'We could not verify the result of your registration. Please contact support@pmpathshala.com before trying again.', 'warning');
      } finally {
        delete form.dataset.pending;
        submit.disabled = false;
        submit.textContent = 'Register for free →';
        if (closed && !form.dataset.complete) closeCampaign();
      }
    });
  });
  if (dialog && typeof dialog.showModal === 'function') {
    document.querySelectorAll('[data-wb-open]').forEach(link => link.addEventListener('click', event => {
      checkExpiry();
      if (closed) return;
      event.preventDefault();
      previousFocus = link;
      previousOverflow = document.body.style.overflow;
      dialog.showModal();
      document.body.style.overflow = 'hidden';
      const form = dialog.querySelector('[data-wb-form]');
      if (!form.hidden) form.elements.name.focus();
    }));
    dialog.querySelector('[data-wb-close]').addEventListener('click', () => {
      if (!dialog.querySelector('[data-wb-form]').dataset.pending) dialog.close();
    });
    dialog.addEventListener('cancel', event => {
      if (dialog.querySelector('[data-wb-form]').dataset.pending) event.preventDefault();
    });
    dialog.addEventListener('close', () => {
      document.body.style.overflow = previousOverflow || '';
      if (previousFocus && campaign && !campaign.hidden) previousFocus.focus();
    });
  }
  if (Date.now() >= CLOSE_AT) closeCampaign();
  else {
    if (campaign) campaign.hidden = false;
    forms.forEach(form => form.hidden = false);
    // Website expiry is client-side. Deactivate the Web3Forms form in its dashboard at the deadline to prevent direct API submissions.
    const timer = setInterval(() => { checkExpiry(); if (closed) clearInterval(timer); }, 15000);
    document.addEventListener('visibilitychange', checkExpiry);
  }
})();
