// Homepage behaviour: the hero's Short link / QR code tabs, the floating "Start now"
// buttons and the monthly / yearly price switch. The hero form sends the URL to the
// dashboard (app.tololink.com/?url=...&type=link|qr), which asks the visitor to sign in
// or sign up and then opens Home with the URL filled in.
(function () {
  'use strict';

  var COPY = {
    link: { title: 'Shorten a long link', label: 'Paste your long link here', submit: 'Get your link for free →' },
    qr: { title: 'Create a QR code', label: 'Enter your website address', submit: 'Get your QR code for free →' },
  };

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role="tab"]'));
  var form = document.getElementById('maker-form');

  function select(type, focus) {
    tabs.forEach(function (tab) {
      var on = tab.getAttribute('data-type') === type;
      tab.setAttribute('aria-selected', on ? 'true' : 'false');
      tab.tabIndex = on ? 0 : -1;
      if (on) form.setAttribute('aria-labelledby', tab.id);
    });
    document.getElementById('maker-type').value = type;
    document.getElementById('maker-title').textContent = COPY[type].title;
    document.getElementById('maker-label').textContent = COPY[type].label;
    document.getElementById('maker-submit').textContent = COPY[type].submit;
    if (focus) document.getElementById('maker-url').focus({ preventScroll: true });
  }

  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { select(tab.getAttribute('data-type'), true); });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      var next = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      next.focus();
      select(next.getAttribute('data-type'), false);
    });
  });

  Array.prototype.forEach.call(document.querySelectorAll('.start-now a'), function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      document.getElementById('maker').scrollIntoView({ behavior: 'smooth', block: 'center' });
      select(a.getAttribute('data-type'), true);
    });
  });

  // The prices come from the HTML (deploy/site-render.mjs writes them from the plans in the database).
  var priceEl = document.getElementById('pro-price');
  var noteEl = document.getElementById('pro-note');
  var segs = Array.prototype.slice.call(document.querySelectorAll('.billing .seg'));
  segs.forEach(function (seg) {
    seg.addEventListener('click', function () {
      var period = seg.getAttribute('data-period');
      segs.forEach(function (s) { s.setAttribute('aria-pressed', s === seg ? 'true' : 'false'); });
      priceEl.querySelector('strong').textContent = priceEl.getAttribute('data-' + period);
      noteEl.textContent = noteEl.getAttribute('data-' + period);
    });
  });
})();
