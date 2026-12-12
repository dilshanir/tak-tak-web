'use strict';

/* ---------- booking rules (no DOM, checked by test.js) ---------- */
const pad = n => String(n).padStart(2, '0');
const localDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

// Tables are seated 5:00pm to 1:30am. Times after midnight belong to the evening that started before it.
const SLOTS = [];
for (let m = 17 * 60; m <= 25 * 60 + 30; m += 30) SLOTS.push(`${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`);

const slotDate = (day, time) => {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = time.split(':').map(Number);
  return new Date(y, mo - 1, h < 17 ? d + 1 : d, h, mi);
};

// Until 1:30am the current evening is still yesterday's date.
const firstNight = now => localDay(new Date(now.getTime() - 90 * 60000));

const timeLabel = time => {
  const [h, m] = time.split(':').map(Number);
  const label = `${h % 12 || 12}:${pad(m)}${h < 12 ? 'am' : 'pm'}`;
  return h < 17 ? `${label} (after midnight)` : label;
};

function check({ date, time, guests, name, phone }, now = new Date()) {
  const errors = {};
  if (!date) errors.date = 'Choose a night.';
  else if (date < firstNight(now)) errors.date = 'That night has passed. Choose tonight or later.';
  if (!time) errors.time = 'Choose a time.';
  else if (date && !errors.date && slotDate(date, time) <= now) errors.time = 'That time has passed. Choose a later one.';
  const n = Number(guests);
  if (n > 8) errors.guests = 'For more than 8 people, please call us.';
  else if (!Number.isInteger(n) || n < 1) errors.guests = 'Enter how many people, from 1 to 8.';
  if (!name.trim()) errors.name = 'Enter the name for the table.';
  if (phone.replace(/\D/g, '').length < 9 || /[^\d\s+()-]/.test(phone)) errors.phone = 'Enter a phone number with at least 9 digits.';
  return errors;
}

/* ---------- page ---------- */
function start() {
  const $ = id => document.getElementById(id);
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const hit = els => els.forEach(el => {
    el.classList.remove('tak');
    void el.offsetWidth; // restarts the animation
    el.classList.add('tak');
  });
  const heroWords = document.querySelectorAll('h1 .beat');

  /* intro, once per visit */
  const intro = $('intro');
  let seen = false;
  try { seen = sessionStorage.getItem('taktak-intro') === '1'; } catch { /* storage blocked: show it */ }
  if (!still && !seen && !location.hash) {
    const rest = [...document.querySelectorAll('body > :not(#intro, script)')];
    const words = intro.querySelectorAll('span');
    let over = false;
    const end = () => {
      if (over) return;
      over = true;
      intro.hidden = true;
      rest.forEach(el => { el.inert = false; });
      hit(heroWords);
      try { sessionStorage.setItem('taktak-intro', '1'); } catch { /* fine */ }
    };
    intro.hidden = false;
    rest.forEach(el => { el.inert = true; });
    $('intro-skip').addEventListener('click', end);
    addEventListener('keydown', e => { if (e.key === 'Escape') end(); });
    setTimeout(() => hit([words[0]]), 300);
    setTimeout(() => hit([words[1]]), 750);
    setTimeout(end, 1800);
  }

  /* one hit on every Book press */
  document.querySelectorAll('.btn').forEach(btn => btn.addEventListener('click', () => { if (!still) hit([btn]); }));

  /* moving line */
  const pause = $('run-pause');
  pause.addEventListener('click', () => {
    const paused = pause.closest('.run').classList.toggle('paused');
    pause.setAttribute('aria-pressed', paused);
    pause.textContent = paused ? 'Play' : 'Pause';
  });

  /* booking */
  const form = $('booking');
  const fields = ['date', 'time', 'guests', 'name', 'phone'];
  SLOTS.forEach(t => $('time').add(new Option(timeLabel(t), t)));
  $('date').min = $('date').value = firstNight(new Date());

  form.querySelectorAll('[data-step]').forEach(btn => btn.addEventListener('click', () => {
    const next = (Number($('guests').value) || 0) + Number(btn.dataset.step);
    $('guests').value = Math.min(8, Math.max(1, next));
  }));

  const show = errors => fields.forEach(f => {
    $(f).setAttribute('aria-invalid', f in errors);
    $(`${f}-error`).textContent = errors[f] || '';
    $(`${f}-error`).hidden = !errors[f];
  });

  form.addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(fields.map(f => [f, $(f).value]));
    const errors = check(data);
    show(errors);
    const bad = fields.find(f => f in errors);
    if (bad) { $(bad).focus(); return; }
    const night = slotDate(data.date, '17:00').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
    const people = data.guests === '1' ? '1 person' : `${data.guests} people`;
    $('done').textContent = `Table for ${people} under ${data.name.trim()}, ${night} at ${timeLabel(data.time)}. This is a demo, so nothing was sent.`;
    form.hidden = true;
    $('done').focus();
  });
  form.querySelector('[type="submit"]').disabled = false;
}

if (typeof document !== 'undefined') start();
else module.exports = { SLOTS, slotDate, firstNight, timeLabel, check };
