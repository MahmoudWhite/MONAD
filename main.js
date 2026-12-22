// MONAD — site interactions (no libraries needed)
(function () {
  'use strict';

  // ---------- Mobile / tablet menu ----------
  var menuBtn = document.querySelector('.menuBtn');
  var sheet = document.getElementById('menuSheet');
  if (menuBtn && sheet) {
    var icon = menuBtn.querySelector('.menuIcon');
    var setMenu = function (open) {
      sheet.hidden = !open;
      menuBtn.setAttribute('aria-expanded', String(open));
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      if (icon) icon.setAttribute('d', open ? 'M6 6l12 12M18 6L6 18' : 'M4 9h16M4 15h16');
    };
    menuBtn.addEventListener('click', function () { setMenu(sheet.hidden); });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') setMenu(false); });
  }

  // ---------- Beach parallax (follows the mouse) ----------
  var hero = document.getElementById('hero');
  if (hero && window.matchMedia('(hover: hover)').matches) {
    var raf = 0, mx = 0, my = 0;
    hero.addEventListener('mousemove', function (e) {
      var r = hero.getBoundingClientRect();
      mx = ((e.clientX - r.left) / r.width - 0.5) * 2;
      my = ((e.clientY - r.top) / r.height - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(function () {
        raf = 0;
        hero.style.setProperty('--mx', mx.toFixed(3));
        hero.style.setProperty('--my', my.toFixed(3));
      });
    });
  }

  // ---------- Messages in a bottle ----------
  // Replace these with real testimonials.
  var MESSAGES = [
    { text: '[What person 1 says about MONAD]', who: '[Name 1], [city or online]' },
    { text: '[What person 2 says about MONAD]', who: '[Name 2], [city or online]' },
    { text: '[What person 3 says about MONAD]', who: '[Name 3], [city or online]' },
    { text: '[What person 4 says about MONAD]', who: '[Name 4], [city or online]' },
    { text: '[What person 5 says about MONAD]', who: '[Name 5], [city or online]' },
    { text: '[What person 6 says about MONAD]', who: '[Name 6], [city or online]' }
  ];
  var bottles = document.querySelectorAll('.bottle');
  var noteNum = document.getElementById('noteNum');
  var noteText = document.getElementById('noteText');
  var noteWho = document.getElementById('noteWho');
  var pickBottle = function (i) {
    bottles.forEach(function (b, j) {
      var on = i === j;
      b.setAttribute('aria-pressed', String(on));
      b.style.filter = on ? 'drop-shadow(0 0 14px rgba(30,143,213,0.8))' : '';
      b.style.opacity = on ? '1' : '.85';
    });
    if (noteNum) noteNum.textContent = String(i + 1);
    if (noteText) noteText.textContent = MESSAGES[i].text;
    if (noteWho) noteWho.textContent = MESSAGES[i].who;
  };
  bottles.forEach(function (b) {
    b.addEventListener('click', function () { pickBottle(Number(b.dataset.i)); });
  });
  if (bottles.length) pickBottle(0);

  // ---------- 5-minute test ----------
  // Replace the questions and answers with your own.
  var QUESTIONS = 5;
  var step = -1;
  var intro = document.getElementById('tIntro');
  var question = document.getElementById('tQuestion');
  var result = document.getElementById('tResult');
  var bar = document.getElementById('testBar');
  var boat = document.getElementById('testBoat');
  var renderTest = function () {
    if (!intro) return;
    intro.hidden = step >= 0;
    question.hidden = !(step >= 0 && step < QUESTIONS);
    result.hidden = step < QUESTIONS;
    var pct = step < 0 ? 4 : Math.min(100, Math.round((step / QUESTIONS) * 100));
    if (bar) bar.style.width = pct + '%';
    if (boat) boat.style.left = 'calc(' + pct + '% - 17px)';
    document.querySelectorAll('.qNum').forEach(function (el) { el.textContent = String(step + 1); });
  };
  var start = document.getElementById('startTest');
  var restart = document.getElementById('restartTest');
  if (start) start.addEventListener('click', function () { step = 0; renderTest(); });
  if (restart) restart.addEventListener('click', function () { step = -1; renderTest(); });
  document.querySelectorAll('.answer').forEach(function (a) {
    a.addEventListener('click', function () { step += 1; renderTest(); });
  });
  renderTest();

  // ---------- FAQ (new pages) ----------
  document.querySelectorAll('.faq button').forEach(function (b) {
    b.addEventListener('click', function () {
      var open = b.getAttribute('aria-expanded') === 'true';
      b.setAttribute('aria-expanded', String(!open));
      var panel = document.getElementById(b.getAttribute('aria-controls'));
      if (panel) panel.hidden = open;
    });
  });
})();
