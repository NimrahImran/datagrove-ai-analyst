/* Contact form — delivered by FormSubmit (formsubmit.co).
 *
 * 1) Quick path: a "simple" form-data request (no CORS pre-check), so the page
 *    stays put and shows the thank-you card.
 * 2) Sure path: if the quick path is blocked, the form is submitted the classic
 *    way FormSubmit is designed for, and FormSubmit sends the visitor back here.
 * The destination is a private FormSubmit alias fetched at send time; the owner's
 * email address is never written in the page.
 */
(function () {
  var form = document.getElementById('contactForm');
  if (!form) return;
  var err = document.getElementById('cErr');
  var btn = document.getElementById('cBtn');
  var sent = document.getElementById('cSent');
  var label = btn.innerHTML;
  var SITE = location.origin;

  // Returning from FormSubmit after a classic submit
  if (/[?&]sent=1/.test(location.search)) {
    sent.hidden = false;
    history.replaceState(null, '', location.pathname);
  }

  form.addEventListener('input', function () { err.textContent = ''; });

  function getTarget(data) {
    return fetch('/api/contact/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name, email: data.email, message: data.message })
    }).then(function (r) { return r.json(); }).then(function (j) { return j && j.ok ? j.target : null; });
  }

  function fields(data) {
    return {
      name: data.name,
      email: data.email,
      subject: data.subject || '-',
      message: data.message,
      _replyto: data.email,
      _subject: '[Datagrove] ' + (data.subject || 'New message') + ' — from ' + data.name,
      _template: 'table',
      _captcha: 'false'
    };
  }

  // Quick path: multipart form data + Accept header only → no pre-check request
  function quickSend(target, data) {
    var fd = new FormData();
    var f = fields(data);
    Object.keys(f).forEach(function (k) { fd.append(k, f[k]); });
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    return fetch('https://formsubmit.co/ajax/' + encodeURIComponent(target), {
      method: 'POST', headers: { Accept: 'application/json' }, body: fd, signal: ctrl ? ctrl.signal : undefined
    })
      .then(function (r) { return r.json(); })
      .then(function (j) { return !!j && (String(j.success) === 'true' || /activat/i.test(j.message || '')); })
      .catch(function () { return false; })
      .finally(function () { clearTimeout(timer); });
  }

  // Sure path: a normal form post to FormSubmit, which redirects back here
  function classicSend(target, data) {
    var f = fields(data);
    f._next = SITE + '/contact?sent=1';
    var post = document.createElement('form');
    post.method = 'POST';
    post.action = 'https://formsubmit.co/' + encodeURIComponent(target);
    post.style.display = 'none';
    Object.keys(f).forEach(function (k) {
      var i = document.createElement('input');
      i.type = 'hidden'; i.name = k; i.value = f[k];
      post.appendChild(i);
    });
    document.body.appendChild(post);
    post.submit();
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
    getTarget(data)
      .then(function (target) {
        if (!target) throw new Error('not configured');
        return quickSend(target, data).then(function (ok) {
          if (ok) { form.reset(); sent.hidden = false; return; }
          classicSend(target, data); // page leaves and comes back with the thank-you card
          return 'leaving';
        });
      })
      .catch(function () { err.textContent = 'Could not send your message right now. Please try again in a moment.'; })
      .then(function (state) { if (state !== 'leaving') { btn.disabled = false; btn.innerHTML = label; } });
  });

  document.getElementById('cAgain').addEventListener('click', function () { sent.hidden = true; });
})();
