/* Contact form — FormSubmit (formsubmit.co), the classic way.
 * The form is posted straight to FormSubmit with the owner's private alias
 * (never the email address). FormSubmit delivers the message to the owner's
 * inbox and sends the visitor back here, where the "Message sent" card shows.
 */
(function () {
  var form = document.getElementById('contactForm');
  if (!form) return;
  var err = document.getElementById('cErr');
  var btn = document.getElementById('cBtn');
  var sent = document.getElementById('cSent');
  var label = btn.innerHTML;

  if (/[?&]sent=1/.test(location.search)) {
    sent.hidden = false;
    history.replaceState(null, '', location.pathname);
  }

  form.addEventListener('input', function () { err.textContent = ''; });

  function classicSend(target, data) {
    var fields = {
      name: data.name, email: data.email, subject: data.subject || '-', message: data.message,
      _replyto: data.email, _template: 'table', _captcha: 'false',
      _subject: '[Datagrove] ' + (data.subject || 'New message') + ' — from ' + data.name,
      _next: location.origin + '/contact?sent=1'
    };
    var post = document.createElement('form');
    post.method = 'POST';
    post.action = 'https://formsubmit.co/' + encodeURIComponent(target);
    post.style.display = 'none';
    Object.keys(fields).forEach(function (k) {
      var i = document.createElement('input');
      i.type = 'hidden'; i.name = k; i.value = fields[k];
      post.appendChild(i);
    });
    document.body.appendChild(post);
    post.submit();
  }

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

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var data = Object.fromEntries(new FormData(form).entries());
    if (!data.name.trim()) { err.textContent = 'Please enter your name.'; form.name.focus(); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email.trim())) { err.textContent = 'Please enter a valid email address.'; form.email.focus(); return; }
    if (data.message.trim().length < 10) { err.textContent = 'Please write a message of at least 10 characters.'; form.message.focus(); return; }
    if (data.website) { form.reset(); sent.hidden = false; return; } // bot trap

    btn.disabled = true;
    btn.textContent = 'Sending…';
    fetchJson('/api/contact/route', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name, email: data.email, message: data.message })
    }, 10000).then(function (r) {
      var target = r && r.body && r.body.ok && r.body.target;
      if (target) { classicSend(target, data); return; } // page goes to FormSubmit and comes back
      return viaGmail(data).then(function (ok) {
        if (ok) { form.reset(); sent.hidden = false; }
        else err.textContent = 'Could not send your message right now. Please try again in a few minutes.';
        btn.disabled = false; btn.innerHTML = label;
      });
    });
  });

  document.getElementById('cAgain').addEventListener('click', function () { sent.hidden = true; });
})();
