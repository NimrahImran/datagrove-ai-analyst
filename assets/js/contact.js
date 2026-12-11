/* Contact form
 * 1) Our API sends the message by Gmail (fast, the owner's address stays on the server).
 * 2) If that fails, FormSubmit is tried from the browser using a private alias.
 * Every step has a time limit, so the button can never stay on "Sending…".
 */
(function () {
  var form = document.getElementById('contactForm');
  if (!form) return;
  var err = document.getElementById('cErr');
  var btn = document.getElementById('cBtn');
  var sent = document.getElementById('cSent');
  var label = btn.innerHTML;

  form.addEventListener('input', function () { err.textContent = ''; });

  // fetch with a time limit; resolves to null instead of hanging or throwing
  function fetchJson(url, opts, ms) {
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, ms);
    if (ctrl) opts.signal = ctrl.signal;
    var request = fetch(url, opts).then(function (r) {
      return r.json().catch(function () { return null; }).then(function (j) { return { ok: r.ok, body: j }; });
    }).catch(function () { return null; });
    var limit = new Promise(function (resolve) { setTimeout(function () { resolve(null); }, ms + 500); });
    return Promise.race([request, limit]).finally(function () { clearTimeout(timer); });
  }

  function viaGmail(data) {
    return fetchJson('/api/contact', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data)
    }, 25000).then(function (r) { return !!(r && r.ok && r.body && r.body.ok); });
  }

  function viaFormSubmit(data) {
    return fetchJson('/api/contact/route', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name, email: data.email, message: data.message })
    }, 10000).then(function (r) {
      var target = r && r.body && r.body.ok && r.body.target;
      if (!target) return false;
      var fd = new FormData();
      var fields = {
        name: data.name, email: data.email, subject: data.subject || '-', message: data.message,
        _replyto: data.email, _template: 'table', _captcha: 'false',
        _subject: '[Datagrove] ' + (data.subject || 'New message') + ' — from ' + data.name
      };
      Object.keys(fields).forEach(function (k) { fd.append(k, fields[k]); });
      // form data + Accept only = no CORS pre-check
      return fetchJson('https://formsubmit.co/ajax/' + encodeURIComponent(target), {
        method: 'POST', headers: { Accept: 'application/json' }, body: fd
      }, 10000).then(function (res) {
        var j = res && res.body;
        return !!(j && (String(j.success) === 'true' || /activat/i.test(j.message || '')));
      });
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = Object.fromEntries(new FormData(form).entries());
    if (!data.name.trim()) { err.textContent = 'Please enter your name.'; form.name.focus(); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email.trim())) { err.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
    if (data.message.trim().length < 10) { err.textContent = 'Please write a message of at least 10 characters.'; form.message.focus(); return; }
    if (data.website) { form.reset(); sent.hidden = false; return; } // bot trap

    btn.disabled = true;
    btn.textContent = 'Sending…';
    viaGmail(data)
      .then(function (ok) { return ok || viaFormSubmit(data); })
      .then(function (ok) {
        if (ok) { form.reset(); sent.hidden = false; }
        else err.textContent = 'Could not send your message right now. Please try again in a few minutes.';
      })
      .catch(function () { err.textContent = 'Could not send your message right now. Please try again in a few minutes.'; })
      .finally(function () { btn.disabled = false; btn.innerHTML = label; });
  });

  document.getElementById('cAgain').addEventListener('click', function () { sent.hidden = true; });
})();
