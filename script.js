/**
 * AetherAuth — script.js
 * Immersive Authentication Experience
 * Vanilla JS · No dependencies
 */

/* ═══════════════════════════════════════════════════════════════════
   0. UTILITIES
   ═══════════════════════════════════════════════════════════════════ */

const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];

/**
 * Throttle a function call to at most once per `limit` ms.
 */
function throttle(fn, limit) {
  let last = 0;
  return (...args) => {
    const now = performance.now();
    if (now - last >= limit) { last = now; fn(...args); }
  };
}

/**
 * Wait for `ms` milliseconds.
 */
const wait = ms => new Promise(r => setTimeout(r, ms));


/* ═══════════════════════════════════════════════════════════════════
   1. CANVAS PARTICLE FIELD
   ═══════════════════════════════════════════════════════════════════ */

(function initCanvas() {
  const canvas = $('#aether-canvas');
  const ctx    = canvas.getContext('2d');

  let W, H, particles, mouse = { x: -9999, y: -9999 };
  const COUNT = window.innerWidth < 600 ? 55 : 110;
  const CONNECT_DIST = 130;
  const MOUSE_DIST   = 160;

  /* — Particle constructor — */
  function Particle() {
    this.reset();
  }

  Particle.prototype.reset = function () {
    this.x  = Math.random() * W;
    this.y  = Math.random() * H;
    this.vx = (Math.random() - 0.5) * 0.35;
    this.vy = (Math.random() - 0.5) * 0.35;
    this.r  = Math.random() * 1.4 + 0.4;
    // Alternate between cyan and violet tones
    this.hue = Math.random() > 0.5
      ? `rgba(125,249,255,${(Math.random() * 0.4 + 0.3).toFixed(2)})`
      : `rgba(168,85,247,${(Math.random() * 0.3 + 0.2).toFixed(2)})`;
  };

  Particle.prototype.update = function () {
    this.x += this.vx;
    this.y += this.vy;

    /* Bounce at edges */
    if (this.x < 0 || this.x > W) this.vx *= -1;
    if (this.y < 0 || this.y > H) this.vy *= -1;

    /* Mouse repulsion */
    const dx  = this.x - mouse.x;
    const dy  = this.y - mouse.y;
    const d   = Math.hypot(dx, dy);
    if (d < MOUSE_DIST) {
      const force = (MOUSE_DIST - d) / MOUSE_DIST * 0.018;
      this.vx += (dx / d) * force;
      this.vy += (dy / d) * force;

      /* Speed cap */
      const speed = Math.hypot(this.vx, this.vy);
      if (speed > 1.8) { this.vx /= speed; this.vy /= speed; }
    }
  };

  /* — Init & Resize — */
  function resize() {
    W = canvas.width  = window.innerWidth;
    H = canvas.height = window.innerHeight;
    particles = Array.from({ length: COUNT }, () => new Particle());
  }

  /* — Draw loop — */
  function draw() {
    ctx.clearRect(0, 0, W, H);

    /* Update & draw dots */
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.update();

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.hue;
      ctx.fill();

      /* Connect nearby particles */
      for (let j = i + 1; j < particles.length; j++) {
        const q  = particles[j];
        const dx = p.x - q.x;
        const dy = p.y - q.y;
        const d  = Math.hypot(dx, dy);
        if (d < CONNECT_DIST) {
          const alpha = (1 - d / CONNECT_DIST) * 0.18;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          /* Gradient line */
          const g = ctx.createLinearGradient(p.x, p.y, q.x, q.y);
          g.addColorStop(0, `rgba(125,249,255,${alpha})`);
          g.addColorStop(1, `rgba(168,85,247,${alpha})`);
          ctx.strokeStyle = g;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(draw);
  }

  /* — Mouse tracking — */
  document.addEventListener('mousemove', throttle(e => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  }, 16));

  document.addEventListener('mouseleave', () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });

  window.addEventListener('resize', throttle(resize, 200));
  resize();
  draw();
})();


/* ═══════════════════════════════════════════════════════════════════
   2. CURSOR TRAIL
   ═══════════════════════════════════════════════════════════════════ */

(function initCursorTrail() {
  const TRAIL_COUNT = 8;
  const dots = Array.from({ length: TRAIL_COUNT }, (_, i) => {
    const el = document.createElement('div');
    el.className = 'cursor-trail';
    el.style.cssText = `
      width: ${7 - i * 0.6}px;
      height: ${7 - i * 0.6}px;
      opacity: ${(1 - i / TRAIL_COUNT) * 0.55};
      transition-delay: ${i * 28}ms;
    `;
    document.body.appendChild(el);
    return el;
  });

  let cx = 0, cy = 0;

  document.addEventListener('mousemove', e => {
    cx = e.clientX; cy = e.clientY;
    dots.forEach((dot, i) => {
      setTimeout(() => {
        dot.style.left = cx + 'px';
        dot.style.top  = cy + 'px';
        dot.style.opacity = (1 - i / TRAIL_COUNT) * 0.55;
      }, i * 28);
    });
  });

  document.addEventListener('mouseleave', () => {
    dots.forEach(d => d.style.opacity = 0);
  });
})();


/* ═══════════════════════════════════════════════════════════════════
   3. TAB SWITCHER (LOGIN ↔ REGISTER)
   ═══════════════════════════════════════════════════════════════════ */

(function initTabs() {
  const tabLogin    = $('#tabLogin');
  const tabRegister = $('#tabRegister');
  const slider      = $('#tabsSlider');
  const track       = $('#panelsTrack');
  const panelLogin  = $('#panelLogin');
  const panelReg    = $('#panelRegister');

  let current = 'login';

  function switchTo(target) {
    if (target === current) return;
    current = target;

    if (target === 'register') {
      /* Slide track right */
      track.classList.add('show-register');
      slider.classList.add('shifted');

      /* ARIA */
      tabRegister.classList.add('tab--active');
      tabLogin.classList.remove('tab--active');
      tabRegister.setAttribute('aria-selected', 'true');
      tabLogin.setAttribute('aria-selected', 'false');
      panelReg.hidden = false;
      panelLogin.hidden = true;

    } else {
      track.classList.remove('show-register');
      slider.classList.remove('shifted');

      tabLogin.classList.add('tab--active');
      tabRegister.classList.remove('tab--active');
      tabLogin.setAttribute('aria-selected', 'true');
      tabRegister.setAttribute('aria-selected', 'false');
      panelLogin.hidden = false;
      panelReg.hidden = true;
    }

    /* Re-trigger field entrance animations */
    const fields = $$('.field', target === 'register' ? panelReg : panelLogin);
    fields.forEach((f, i) => {
      f.style.animation = 'none';
      /* Force reflow */
      void f.offsetHeight;
      f.style.animation = '';
      f.style.animationDelay = `${i * 70}ms`;
    });
  }

  tabLogin.addEventListener('click', () => switchTo('login'));
  tabRegister.addEventListener('click', () => switchTo('register'));

  /* Keyboard navigation */
  [tabLogin, tabRegister].forEach(tab => {
    tab.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { tabRegister.focus(); switchTo('register'); }
      if (e.key === 'ArrowLeft')  { tabLogin.focus();    switchTo('login');    }
    });
  });
})();


/* ═══════════════════════════════════════════════════════════════════
   4. PASSWORD VISIBILITY TOGGLE
   ═══════════════════════════════════════════════════════════════════ */

$$('.field__toggle').forEach(btn => {
  const field  = btn.closest('.field');
  const input  = $('.field__input', field);
  const eyeShow = $('.eye-show', btn);
  const eyeHide = $('.eye-hide', btn);

  btn.addEventListener('click', () => {
    const isPass = input.type === 'password';
    input.type   = isPass ? 'text' : 'password';
    eyeShow.style.display = isPass ? 'none' : '';
    eyeHide.style.display = isPass ? ''     : 'none';
    btn.setAttribute('aria-label', isPass ? 'Hide password' : 'Show password');
  });
});


/* ═══════════════════════════════════════════════════════════════════
   5. VALIDATION HELPERS
   ═══════════════════════════════════════════════════════════════════ */

const rules = {
  email:    v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()),
  notEmpty: v => v.trim().length > 0,
  minLen:   (v, n) => v.length >= n,
};

/**
 * Show or clear a field's error state.
 * @param {HTMLElement} fieldEl - .field wrapper
 * @param {string|null} msg     - error message or null to clear
 */
function setFieldError(fieldEl, msg) {
  const errEl = $('.field__error', fieldEl);
  if (msg) {
    fieldEl.classList.add('has-error');
    fieldEl.classList.remove('has-valid');
    if (errEl) errEl.textContent = msg;
  } else {
    fieldEl.classList.remove('has-error');
    if (errEl) errEl.textContent = '';
  }
}

/**
 * Mark a field as valid (green border).
 */
function setFieldValid(fieldEl) {
  fieldEl.classList.add('has-valid');
  fieldEl.classList.remove('has-error');
  const errEl = $('.field__error', fieldEl);
  if (errEl) errEl.textContent = '';
}

/**
 * Clear all visual state from a field.
 */
function clearField(fieldEl) {
  fieldEl.classList.remove('has-error', 'has-valid');
  const errEl = $('.field__error', fieldEl);
  if (errEl) errEl.textContent = '';
}

/* Live validation on blur */
function attachLiveValidation(inputEl, fieldEl, validator) {
  inputEl.addEventListener('blur', () => {
    const { valid, msg } = validator(inputEl.value);
    if (inputEl.value.trim() === '') { clearField(fieldEl); return; }
    valid ? setFieldValid(fieldEl) : setFieldError(fieldEl, msg);
  });

  inputEl.addEventListener('input', () => {
    if (fieldEl.classList.contains('has-error') && inputEl.value.trim()) {
      const { valid, msg } = validator(inputEl.value);
      valid ? setFieldValid(fieldEl) : setFieldError(fieldEl, msg);
    }
    if (fieldEl.classList.contains('has-valid') && !inputEl.value.trim()) {
      clearField(fieldEl);
    }
  });
}


/* ═══════════════════════════════════════════════════════════════════
   6. PASSWORD STRENGTH METER
   ═══════════════════════════════════════════════════════════════════ */

(function initStrengthMeter() {
  const passInput = $('#regPass');
  const meter     = $('#strengthMeter');
  const bars      = $$('.strength__bar', meter);
  const label     = $('#strengthLabel');

  const levels = [
    { text: 'Too weak',   color: 'active-0' },
    { text: 'Weak',       color: 'active-1' },
    { text: 'Fair',       color: 'active-2' },
    { text: 'Strong',     color: 'active-3' },
  ];

  function calcStrength(pw) {
    if (!pw) return -1;
    let score = 0;
    if (pw.length >= 8)                     score++;
    if (pw.length >= 12)                    score++;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
    if (/\d/.test(pw))                      score++;
    if (/[^A-Za-z0-9]/.test(pw))           score++;
    return Math.min(3, Math.floor(score * 3 / 5));
  }

  passInput.addEventListener('input', () => {
    const pw = passInput.value;

    if (!pw) {
      meter.classList.remove('visible');
      bars.forEach(b => b.className = 'strength__bar');
      label.textContent = 'Enter a password';
      return;
    }

    meter.classList.add('visible');
    const strength = calcStrength(pw);

    bars.forEach((b, i) => {
      b.className = 'strength__bar' + (i <= strength ? ` ${levels[strength].color}` : '');
    });

    label.textContent = levels[strength].text;
    label.style.color = {
      'active-0': 'var(--error)',
      'active-1': '#FFAA5C',
      'active-2': '#FFDD6A',
      'active-3': 'var(--success)',
    }[levels[strength].color];
  });
})();


/* ═══════════════════════════════════════════════════════════════════
   7. LOGIN FORM
   ═══════════════════════════════════════════════════════════════════ */

(function initLoginForm() {
  const form    = $('#loginForm');
  const emailEl = $('#loginEmail');
  const passEl  = $('#loginPass');
  const btn     = $('#loginBtn');

  const fieldEmail = $('#field-login-email');
  const fieldPass  = $('#field-login-pass');

  /* Live validation */
  attachLiveValidation(emailEl, fieldEmail, v => ({
    valid: rules.email(v),
    msg: 'Please enter a valid email address.',
  }));

  attachLiveValidation(passEl, fieldPass, v => ({
    valid: rules.minLen(v, 6),
    msg: 'Password must be at least 6 characters.',
  }));

  /* Submit */
  form.addEventListener('submit', async e => {
    e.preventDefault();

    let ok = true;

    if (!rules.email(emailEl.value)) {
      setFieldError(fieldEmail, 'Please enter a valid email address.');
      shakeField(fieldEmail);
      ok = false;
    } else {
      setFieldValid(fieldEmail);
    }

    if (!rules.minLen(passEl.value, 6)) {
      setFieldError(fieldPass, 'Password must be at least 6 characters.');
      shakeField(fieldPass);
      ok = false;
    } else {
      setFieldValid(fieldPass);
    }

    if (!ok) return;

    /* Loading state */
    btn.classList.add('loading');

    await wait(1800); /* Simulate network request */

    btn.classList.remove('loading');
    showSuccess('Welcome back ✦', 'login');
  });

  /* Ripple on click */
  btn.addEventListener('click', createRipple);
})();


/* ═══════════════════════════════════════════════════════════════════
   8. REGISTER FORM
   ═══════════════════════════════════════════════════════════════════ */

(function initRegisterForm() {
  const form      = $('#registerForm');
  const fnameEl   = $('#regFirstName');
  const lnameEl   = $('#regLastName');
  const emailEl   = $('#regEmail');
  const passEl    = $('#regPass');
  const confirmEl = $('#regConfirm');
  const termsEl   = $('#regTerms');
  const btn       = $('#registerBtn');

  const fieldFname   = $('#field-reg-fname');
  const fieldLname   = $('#field-reg-lname');
  const fieldEmail   = $('#field-reg-email');
  const fieldPass    = $('#field-reg-pass');
  const fieldConfirm = $('#field-reg-confirm');

  /* Live validation */
  attachLiveValidation(fnameEl, fieldFname, v => ({
    valid: rules.notEmpty(v),
    msg: 'First name is required.',
  }));

  attachLiveValidation(lnameEl, fieldLname, v => ({
    valid: rules.notEmpty(v),
    msg: 'Last name is required.',
  }));

  attachLiveValidation(emailEl, fieldEmail, v => ({
    valid: rules.email(v),
    msg: 'Please enter a valid email address.',
  }));

  attachLiveValidation(passEl, fieldPass, v => ({
    valid: rules.minLen(v, 8),
    msg: 'Password must be at least 8 characters.',
  }));

  attachLiveValidation(confirmEl, fieldConfirm, v => ({
    valid: v === passEl.value && v.length > 0,
    msg: 'Passwords do not match.',
  }));

  /* Password input also re-validates confirm */
  passEl.addEventListener('input', () => {
    if (confirmEl.value && fieldConfirm.classList.contains('has-valid')) {
      if (confirmEl.value !== passEl.value) {
        setFieldError(fieldConfirm, 'Passwords do not match.');
      }
    }
  });

  /* Submit */
  form.addEventListener('submit', async e => {
    e.preventDefault();

    const checks = [
      { el: fnameEl,   field: fieldFname,   rule: v => rules.notEmpty(v),  msg: 'First name is required.'              },
      { el: lnameEl,   field: fieldLname,   rule: v => rules.notEmpty(v),  msg: 'Last name is required.'               },
      { el: emailEl,   field: fieldEmail,   rule: v => rules.email(v),     msg: 'Please enter a valid email address.'  },
      { el: passEl,    field: fieldPass,    rule: v => rules.minLen(v, 8), msg: 'Password must be at least 8 characters.' },
      { el: confirmEl, field: fieldConfirm, rule: v => v === passEl.value && v.length > 0, msg: 'Passwords do not match.' },
    ];

    let ok = true;

    checks.forEach(({ el, field, rule, msg }) => {
      if (!rule(el.value)) {
        setFieldError(field, msg);
        shakeField(field);
        ok = false;
      } else {
        setFieldValid(field);
      }
    });

    if (!termsEl.checked) {
      termsEl.closest('.checkbox-wrap').style.animation = 'none';
      void termsEl.closest('.checkbox-wrap').offsetHeight;
      termsEl.closest('.checkbox-wrap').style.animation = 'shakeX 0.4s ease';
      ok = false;
    }

    if (!ok) return;

    btn.classList.add('loading');
    await wait(2000);
    btn.classList.remove('loading');

    showSuccess(`Welcome, ${fnameEl.value} ✦`, 'register');
  });

  btn.addEventListener('click', createRipple);
})();


/* ═══════════════════════════════════════════════════════════════════
   9. SHAKE ANIMATION (field error micro-interaction)
   ═══════════════════════════════════════════════════════════════════ */

/* Inject shake keyframes */
const shakeStyle = document.createElement('style');
shakeStyle.textContent = `
  @keyframes shakeX {
    0%,100%{transform:translateX(0)}
    15%    {transform:translateX(-6px)}
    30%    {transform:translateX(6px)}
    45%    {transform:translateX(-4px)}
    60%    {transform:translateX(4px)}
    75%    {transform:translateX(-2px)}
    90%    {transform:translateX(2px)}
  }
`;
document.head.appendChild(shakeStyle);

function shakeField(fieldEl) {
  const input = $('.field__input', fieldEl);
  input.style.animation = 'none';
  void input.offsetHeight;
  input.style.animation = 'shakeX 0.4s ease';
  input.addEventListener('animationend', () => {
    input.style.animation = '';
  }, { once: true });
}


/* ═══════════════════════════════════════════════════════════════════
   10. BUTTON RIPPLE
   ═══════════════════════════════════════════════════════════════════ */

function createRipple(e) {
  const btn    = e.currentTarget;
  const ripple = $('.btn__ripple', btn);
  if (!ripple) return;

  const rect = btn.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const x    = e.clientX - rect.left - size / 2;
  const y    = e.clientY - rect.top  - size / 2;

  ripple.style.cssText = `
    width:  ${size}px;
    height: ${size}px;
    left:   ${x}px;
    top:    ${y}px;
  `;

  ripple.classList.remove('animate');
  void ripple.offsetHeight;
  ripple.classList.add('animate');
}


/* ═══════════════════════════════════════════════════════════════════
   11. SUCCESS OVERLAY
   ═══════════════════════════════════════════════════════════════════ */

function showSuccess(message, type) {
  const overlay  = $('#successOverlay');
  const textEl   = $('#successText');
  const cardScene = $('#cardScene');

  textEl.textContent = message;
  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('visible');

  /* Card scene becomes the positioning parent */
  cardScene.style.position = 'relative';

  /* Auto-hide after 3s and reset */
  wait(3200).then(() => {
    overlay.classList.remove('visible');
    overlay.setAttribute('aria-hidden', 'true');

    wait(400).then(() => {
      /* Reset forms if desired */
      if (type === 'login')    { $('#loginForm').reset();    $$('.field', $('#panelLogin')).forEach(clearField); }
      if (type === 'register') { $('#registerForm').reset(); $$('.field', $('#panelRegister')).forEach(clearField); $('#strengthMeter').classList.remove('visible'); }
    });
  });
}


/* ═══════════════════════════════════════════════════════════════════
   12. PARALLAX DEPTH on mouse move
   ═══════════════════════════════════════════════════════════════════ */

(function initParallax() {
  const card  = $('#cardScene');
  const brand = $('.brand');
  let tiltX = 0, tiltY = 0;
  let reqId;

  document.addEventListener('mousemove', throttle(e => {
    const cx = window.innerWidth  / 2;
    const cy = window.innerHeight / 2;
    const dx = (e.clientX - cx) / cx;  /* -1 … 1 */
    const dy = (e.clientY - cy) / cy;

    tiltX = dy * -4;   /* max 4 deg */
    tiltY = dx *  5;

    if (!reqId) reqId = requestAnimationFrame(applyTilt);
  }, 30));

  document.addEventListener('mouseleave', () => {
    tiltX = 0; tiltY = 0;
    if (!reqId) reqId = requestAnimationFrame(applyTilt);
  });

  let curX = 0, curY = 0;

  function applyTilt() {
    /* Lerp toward target */
    curX += (tiltX - curX) * 0.08;
    curY += (tiltY - curY) * 0.08;

    card.style.transform  = `perspective(900px) rotateX(${curX}deg) rotateY(${curY}deg)`;
    brand.style.transform = `translate(${curY * -0.8}px, ${curX * -0.5}px)`;

    const stillMoving = Math.abs(tiltX - curX) > 0.005 || Math.abs(tiltY - curY) > 0.005;
    reqId = stillMoving ? requestAnimationFrame(applyTilt) : null;
  }
})();


/* ═══════════════════════════════════════════════════════════════════
   13. SOCIAL BUTTON HOVER GLOW
   ═══════════════════════════════════════════════════════════════════ */

$$('.social-btn').forEach(btn => {
  btn.addEventListener('mouseenter', function (e) {
    const rect  = this.getBoundingClientRect();
    const glow  = document.createElement('div');
    glow.style.cssText = `
      position: absolute;
      inset: 0;
      border-radius: 10px;
      background: radial-gradient(circle at ${e.clientX - rect.left}px ${e.clientY - rect.top}px, rgba(125,249,255,0.12), transparent 70%);
      pointer-events: none;
      z-index: 0;
      animation: fadeIn 0.2s ease forwards;
    `;
    this.style.position = 'relative';
    this.appendChild(glow);
    this._hoverGlow = glow;
  });

  btn.addEventListener('mouseleave', function () {
    if (this._hoverGlow) {
      this._hoverGlow.remove();
      this._hoverGlow = null;
    }
  });
});

/* Add fadeIn keyframe */
const fadeStyle = document.createElement('style');
fadeStyle.textContent = `@keyframes fadeIn { from{opacity:0}to{opacity:1} }`;
document.head.appendChild(fadeStyle);


/* ═══════════════════════════════════════════════════════════════════
   14. INPUT FOCUS GLOW ON CARD
   ═══════════════════════════════════════════════════════════════════ */

$$('.field__input').forEach(input => {
  const field = input.closest('.field');

  input.addEventListener('focus', () => {
    /* Boost border on card */
    $('#cardScene').style.boxShadow = `
      0 0 0 0.5px rgba(125,249,255,0.15),
      0 12px 60px rgba(0,0,0,0.65),
      0 0 120px rgba(125,249,255,0.08),
      inset 0 1px 0 rgba(255,255,255,0.08)
    `;
  });

  input.addEventListener('blur', () => {
    $('#cardScene').style.boxShadow = '';
  });
});


/* ═══════════════════════════════════════════════════════════════════
   15. AMBIENT GRADIENT ANIMATION (orbs follow cursor loosely)
   ═══════════════════════════════════════════════════════════════════ */

(function initOrbTrack() {
  const orbA = $('.orb--a');
  const orbB = $('.orb--b');

  let targetX = 0, targetY = 0;
  let posX = 0, posY = 0;

  document.addEventListener('mousemove', throttle(e => {
    targetX = (e.clientX / window.innerWidth  - 0.5) * 60;
    targetY = (e.clientY / window.innerHeight - 0.5) * 40;
  }, 40));

  (function animOrbs() {
    posX += (targetX - posX) * 0.03;
    posY += (targetY - posY) * 0.03;

    orbA.style.transform = `translate(${posX * 0.4}px, ${posY * 0.3}px)`;
    orbB.style.transform = `translate(${-posX * 0.3}px, ${-posY * 0.2}px)`;

    requestAnimationFrame(animOrbs);
  })();
})();


/* ═══════════════════════════════════════════════════════════════════
   16. CINEMATIC PAGE ENTRANCE — stagger field animations
   ═══════════════════════════════════════════════════════════════════ */

(function staggerEntrance() {
  /* Apply individual delays to all fields in the login panel */
  const loginFields = $$('.field', $('#panelLogin'));
  loginFields.forEach((f, i) => {
    f.style.animationDelay = `${0.5 + i * 0.09}s`;
  });
})();


/* ═══════════════════════════════════════════════════════════════════
   17. CARD EDGE SHIMMER on hover
   ═══════════════════════════════════════════════════════════════════ */

(function initCardShimmer() {
  const card = $('#cardScene');

  card.addEventListener('mousemove', throttle(function (e) {
    const rect = this.getBoundingClientRect();
    const x    = ((e.clientX - rect.left) / rect.width)  * 100;
    const y    = ((e.clientY - rect.top)  / rect.height) * 100;

    this.style.setProperty('--mx', `${x}%`);
    this.style.setProperty('--my', `${y}%`);
    this.style.backgroundImage = `
      radial-gradient(circle at var(--mx) var(--my),
        rgba(125,249,255,0.045) 0%,
        transparent 55%),
      var(--surface)
    `;
  }, 20));

  card.addEventListener('mouseleave', function () {
    this.style.backgroundImage = '';
  });
})();


/* ═══════════════════════════════════════════════════════════════════
   18. KEYBOARD — submit forms on Enter
   ═══════════════════════════════════════════════════════════════════ */

['loginForm', 'registerForm'].forEach(id => {
  const form = $('#' + id);
  form.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.tagName !== 'BUTTON') {
      e.preventDefault();
      form.dispatchEvent(new Event('submit', { cancelable: true }));
    }
  });
});

/* ─── End of AetherAuth script.js ─── */
