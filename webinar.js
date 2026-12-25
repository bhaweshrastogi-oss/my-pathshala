/* PMpathshala AI PM webinar. No credentials belong in this browser file. */
(() => {
  'use strict';
  // Shared routing is configured in form-api.js; no keys in the browser.
  const ENDPOINT = window.PMPFormApi.url('/api/webinar-register');
  const CLOSE_AT = Date.parse('2027-01-09T00:00:00+05:30');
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
      status(form, 'Registration for the 8 January webinar is closed. Visit PMpathshala for future learning opportunities.', 'warning', false);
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
      const payload = {
        name: String(values.get('name') || '').trim(),
        email: String(values.get('email') || '').trim(),
        mobile, experience: values.get('experience'),
        aiKnowledge: values.get('aiKnowledge'), careerGoal: values.get('careerGoal'),
        otherGoal: String(values.get('otherGoal') || '').trim(),
        consent: values.get('consent') === 'on', website: String(values.get('website') || '')
      };
      const submit = form.querySelector('button[type="submit"]');
      form.dataset.pending = '1';
      submit.disabled = true;
      submit.textContent = 'Submitting…';
      status(form, 'Submitting your registration. Please wait.', 'info', false);
      try {
        const response = await fetch(ENDPOINT, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(payload), cache:'no-store', credentials:'same-origin', signal:AbortSignal.timeout(45000) });
        let data;
        try { data = await response.json(); } catch { throw Error('Unrecognized response'); }
        if (response.ok && data.registered === true) {
          form.dataset.complete = '1';
          form.reset();
          toggleOther(form);
          form.hidden = true;
          if (data.acknowledgement === 'accepted') {
            status(form, 'You’re registered! Your acknowledgement email has been queued for delivery. We’ll share the timing and joining details soon. Please check your inbox and spam folder.', 'success');
          } else {
            status(form, 'Your registration is confirmed. We couldn’t confirm delivery of the acknowledgement email. Please do not register again; contact support@pmpathshala.com if you need help.', 'warning');
          }
        } else if (response.status === 410) {
          form.dataset.complete = '1';
          form.hidden = true;
          closeCampaign();
          status(form, 'Registration for this webinar is closed.', 'warning');
        } else if (data.code === 'SUBMISSION_UNKNOWN') {
          form.dataset.complete = '1';
          form.hidden = true;
          form.reset();
          status(form,'We could not verify whether your registration was received. Please contact support@pmpathshala.com before trying again to avoid a duplicate.', 'warning');
        } else {
          status(form, data.message || 'Registration could not be completed. Please try again later.', 'error');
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
      if (previousFocus && !campaign.hidden) previousFocus.focus();
    });
  }
  if (Date.now() >= CLOSE_AT) closeCampaign();
  else {
    if (campaign) campaign.hidden = false;
    forms.forEach(form => form.hidden = false);
    // Client clock for display only, backend deadline is authoritative.
    const timer = setInterval(() => { checkExpiry(); if (closed) clearInterval(timer); }, 15000);
    document.addEventListener('visibilitychange', checkExpiry);
  }
})();
