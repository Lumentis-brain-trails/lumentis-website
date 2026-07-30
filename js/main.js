/* ─── Nav: transparent → frosted on scroll ───────────────────────────────── */
const nav = document.getElementById('nav');
const scrollThreshold = 60;

window.addEventListener('scroll', () => {
  if (window.scrollY > scrollThreshold) {
    nav.classList.add('scrolled');
  } else {
    nav.classList.remove('scrolled');
  }
  updateActiveLink();
}, { passive: true });

/* ─── Active nav link highlighting ──────────────────────────────────────── */
const sections    = document.querySelectorAll('section[id]');
const navLinks    = document.querySelectorAll('.nav-links a[href^="#"]');

function updateActiveLink() {
  let current = '';
  sections.forEach(sec => {
    if (window.scrollY >= sec.offsetTop - 120) {
      current = sec.getAttribute('id');
    }
  });
  navLinks.forEach(a => {
    a.classList.toggle('active', a.getAttribute('href') === '#' + current);
  });
}

/* ─── Mobile hamburger ───────────────────────────────────────────────────── */
const hamburger  = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobile-menu');

hamburger.addEventListener('click', () => {
  const open = mobileMenu.classList.toggle('open');
  hamburger.classList.toggle('open', open);
  hamburger.setAttribute('aria-expanded', open);
});

/* Close mobile menu when a link is clicked */
mobileMenu.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    mobileMenu.classList.remove('open');
    hamburger.classList.remove('open');
    hamburger.setAttribute('aria-expanded', false);
  });
});

/* ─── Scroll Reveal via IntersectionObserver ─────────────────────────────── */
const revealEls = document.querySelectorAll('.reveal');

const observer = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, {
  threshold: 0.12,
  rootMargin: '0px 0px -40px 0px',
});

revealEls.forEach(el => observer.observe(el));

/* ─── Smooth scroll for all anchor links ─────────────────────────────────── */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener('click', e => {
    const target = document.querySelector(a.getAttribute('href'));
    if (!target) return;
    e.preventDefault();
    const offset = target.getBoundingClientRect().top + window.scrollY - 80;
    window.scrollTo({ top: offset, behavior: 'smooth' });
  });
});

/* ─── Contact form: subject dropdown "Other…" reveal ─────────────────────── */
const subjectSelect  = document.getElementById('subject');
const otherField      = document.getElementById('subject-other-field');
const otherInput      = document.getElementById('subject-other');

function syncOtherField() {
  const isOther = subjectSelect.value === 'other';
  otherField.hidden = !isOther;
  otherInput.required = isOther;
}

if (subjectSelect && otherField && otherInput) {
  subjectSelect.addEventListener('change', syncOtherField);
}

/* ─── CTA buttons: pre-select the matching contact-form subject ──────────── */
document.querySelectorAll('[data-subject]').forEach((el) => {
  el.addEventListener('click', () => {
    if (!subjectSelect) return;
    subjectSelect.value = el.dataset.subject;
    syncOtherField();
  });
});

/* ─── Contact form: Netlify honeypot + submission feedback ───────────────── */
const form = document.getElementById('contact-form');
if (form) {
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = form.querySelector('button[type="submit"]');
    btn.textContent = 'Sending…';
    btn.disabled = true;

    try {
      const res = await fetch('/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams(new FormData(form)).toString(),
      });
      if (res.ok) {
        btn.textContent = 'Message sent!';
        form.reset();
        if (otherField) { otherField.hidden = true; otherInput.required = false; }
      } else {
        throw new Error('Network error');
      }
    } catch {
      btn.textContent = 'Error — try again';
      btn.disabled = false;
    }
  });
}
