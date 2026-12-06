/* ملاعبنا — النواة المشتركة: البيانات، التواريخ، الأسعار، الواجهة */
(() => {
'use strict';

const PITCHES = [
  { id: 'p1', name: 'ملعب النجوم', kind: 'خماسي', price: 500, features: 'نجيل صناعي · إضاءة ليلية', capacity: '٥ ضد ٥', players: 10, amenities: ['إضاءة ليلية', 'نجيل صناعي', 'منطقة انتظار'] },
  { id: 'p2', name: 'ملعب الأبطال', kind: 'سباعي', price: 750, features: 'مساحة أوسع · غرف تغيير', capacity: '٧ ضد ٧', players: 14, amenities: ['مساحة سباعية', 'غرف تغيير', 'مواقف سيارات'] },
  { id: 'p3', name: 'ملعب التدريب', kind: 'تدريب', price: 350, features: 'تدريب مرن · سعر اقتصادي', capacity: 'تدريب ومجموعات', players: 10, amenities: ['تدريب مرن', 'إضاءة مسائية', 'سعر اقتصادي'] },
];
const EXTRAS = [
  { id: 'ball', icon: '⚽', name: 'كورة إضافية', price: 40 },
  { id: 'bibs', icon: '🎽', name: 'طقم فسفوري', price: 60 },
  { id: 'water', icon: '🧊', name: 'صندوق مياه', price: 90 },
  { id: 'ref', icon: '🟨', name: 'حكم للماتش', price: 150 },
  { id: 'video', icon: '🎥', name: 'تصوير الماتش', price: 200 },
];
const HOURS = Array.from({ length: 16 }, (_, i) => i + 8);
const KEY = 'mal3abna.v1';
const LOYALTY_EVERY = 5;
const DEFAULT_PIN = '2468';

/* ---------- أدوات عامة ---------- */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => (window.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
const num = n => new Intl.NumberFormat('ar-EG').format(n);
const money = n => num(Math.round(Number(n) || 0)) + ' ج.م';
const latinDigits = s => String(s ?? '').replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776);
const normPhone = s => {
  let d = latinDigits(s).replace(/\D/g, '');
  if (d.startsWith('0020')) d = d.slice(4);
  if (d.startsWith('20') && d.length === 12) d = d.slice(2);
  if (d.length === 10 && d.startsWith('1')) d = '0' + d;
  return d;
};
const validPhone = s => /^01[0125]\d{8}$/.test(normPhone(s));
const clamp = (n, min, max, fallback) => (Number.isFinite(Number(n)) && n !== '' && n !== null ? Math.min(max, Math.max(min, Number(n))) : fallback);

/* ---------- التواريخ ---------- */
const pad = n => String(n).padStart(2, '0');
const isoDay = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => isoDay(new Date());
const parseDay = (s, hour = 12) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, hour); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return isoDay(d); };
const validDay = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && isoDay(parseDay(s)) === s;
const slotName = h => pad(h) + ':00';
const dayLabel = s => new Intl.DateTimeFormat('ar-EG', { weekday: 'long', day: 'numeric', month: 'long' }).format(parseDay(s));
const slotStart = (date, hour) => parseDay(date, Number(hour));
const isPast = (date, hour) => slotStart(date, hour).getTime() <= Date.now();
const isOver = b => slotStart(b.date, b.hour).getTime() + 36e5 <= Date.now();
const hoursUntil = b => (slotStart(b.date, b.hour).getTime() - Date.now()) / 36e5;

/* ---------- التخزين ---------- */
const list = v => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : []);
function normalize(raw) {
  const s = raw && typeof raw === 'object' ? raw : {};
  const cfg = s.settings || {};
  const prices = {};
  PITCHES.forEach(p => { prices[p.id] = clamp(cfg.prices?.[p.id] ?? s.pitchPrices?.[p.id], 1, 100000, p.price); });
  const goodSlot = x => PITCHES.some(p => p.id === x.pitch) && validDay(String(x.date)) && HOURS.includes(Number(x.hour));
  return {
    user: s.user && typeof s.user.name === 'string' && s.user.phone ? { name: s.user.name.slice(0, 60), phone: normPhone(s.user.phone) } : null,
    bookings: list(s.bookings).filter(goodSlot).map(b => ({
      ...b,
      id: String(b.id || uid()),
      userName: String(b.userName || 'لاعب').slice(0, 60),
      phone: normPhone(b.phone),
      hour: Number(b.hour),
      price: clamp(b.price, 0, 1e7, 0),
      total: clamp(b.total ?? b.price, 0, 1e7, 0),
      deposit: clamp(b.deposit, 0, 1e7, 0),
      extras: Array.isArray(b.extras) ? b.extras.filter(id => EXTRAS.some(e => e.id === id)) : [],
      status: ['confirmed', 'checked', 'cancelled'].includes(b.status) ? b.status : 'confirmed',
      rating: clamp(b.rating, 0, 5, 0),
      review: String(b.review || '').slice(0, 200),
    })),
    blocked: list(s.blocked).filter(goodSlot).map(b => ({ id: String(b.id || uid()), pitch: b.pitch, date: b.date, hour: Number(b.hour) })),
    favorites: Array.isArray(s.favorites) ? s.favorites.filter(id => PITCHES.some(p => p.id === id)) : [],
    coupons: list(s.coupons).map(c => ({
      id: String(c.id || uid()), code: String(c.code || '').toUpperCase().slice(0, 20), percent: clamp(c.percent, 1, 90, 10),
      owner: String(c.owner || ''), source: String(c.source || 'admin'), day: String(c.day || ''),
      usedBy: Array.isArray(c.usedBy) ? c.usedBy.map(String) : [],
    })).filter(c => c.code),
    settings: {
      prices,
      deposit: clamp(cfg.deposit ?? s.depositPercent, 0, 100, 20),
      morningOff: clamp(cfg.morningOff, 0, 70, 10),
      cancelHours: clamp(cfg.cancelHours, 0, 72, 6),
      pin: /^\d{4,8}$/.test(cfg.pin) ? cfg.pin : DEFAULT_PIN,
    },
  };
}
function read() {
  try { return normalize(JSON.parse(localStorage.getItem(KEY))); } catch { return normalize(null); }
}
let state = read();
const pref = {
  get(k, fallback = null) { try { const v = localStorage.getItem(k); return v === null ? fallback : v; } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* التخزين غير متاح */ } },
};
/** كل تعديل يبدأ من أحدث نسخة محفوظة، حتى لا يمسح تاب تعديلات تاب آخر. */
function update(fn) {
  try { if (localStorage.getItem(KEY) !== null) state = read(); } catch { /* نكمل بالنسخة الحالية */ }
  const result = fn(state);
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { toast('المتصفح مانع الحفظ — البيانات هتضيع بعد قفل الصفحة'); }
  return result;
}
const replaceState = raw => update(() => { state = normalize(raw); });

/* ---------- منطق الحجز ---------- */
const pitchOf = id => PITCHES.find(p => p.id === id);
const active = () => state.bookings.filter(b => b.status !== 'cancelled');
const bookingAt = (pitch, date, hour) => active().find(b => b.pitch === pitch && b.date === date && b.hour === Number(hour));
const blockAt = (pitch, date, hour) => state.blocked.find(b => b.pitch === pitch && b.date === date && b.hour === Number(hour));
const isBusy = (pitch, date, hour, exceptId) => {
  const b = bookingAt(pitch, date, hour);
  return Boolean((b && b.id !== exceptId) || blockAt(pitch, date, hour));
};
const isFree = (pitch, date, hour, exceptId) => !isPast(date, hour) && !isBusy(pitch, date, hour, exceptId);
const basePrice = p => state.settings.prices[p.id];
const priceAt = (p, hour) => Math.round(basePrice(p) * (Number(hour) < 12 ? 1 - state.settings.morningOff / 100 : 1));
function quote(pitch, hour, extras = [], percent = 0) {
  const price = priceAt(pitch, hour);
  const extrasTotal = EXTRAS.filter(e => extras.includes(e.id)).reduce((n, e) => n + e.price, 0);
  const discount = Math.round(price * percent / 100);
  const total = price - discount + extrasTotal;
  return { price, extrasTotal, discount, total, deposit: Math.ceil(total * state.settings.deposit / 100) };
}
const couponsFor = phone => state.coupons.filter(c => (!c.owner || c.owner === phone) && !c.usedBy.includes(phone));
const couponCode = prefix => prefix + '-' + Math.random().toString(36).slice(2, 7).toUpperCase();
const myBookings = () => (state.user ? state.bookings.filter(b => b.phone === state.user.phone) : []);
const byTime = (a, b) => slotStart(a.date, a.hour) - slotStart(b.date, b.hour);
const nextMatch = () => myBookings().filter(b => b.status !== 'cancelled' && !isOver(b)).sort(byTime)[0];
function syncLoyalty() {
  if (!state.user) return;
  const phone = state.user.phone;
  const attended = myBookings().filter(b => b.status === 'checked').length;
  const have = state.coupons.filter(c => c.source === 'loyalty' && c.owner === phone).length;
  const due = Math.floor(attended / LOYALTY_EVERY) - have;
  if (due <= 0) return;
  update(s => { for (let i = 0; i < due; i++) s.coupons.push({ id: uid(), code: couponCode('GOLD'), percent: 25, owner: phone, source: 'loyalty', day: today(), usedBy: [] }); });
}
function cancelBooking(id, byAdmin = false) {
  return update(s => {
    const b = s.bookings.find(x => x.id === id);
    if (!b || b.status !== 'confirmed') return null;
    b.status = 'cancelled';
    b.refund = byAdmin || hoursUntil(b) >= s.settings.cancelHours;
    if (b.refund && b.couponId) {
      const stillUsed = s.bookings.some(x => x.status !== 'cancelled' && x.couponId === b.couponId && x.phone === b.phone);
      const c = s.coupons.find(x => x.id === b.couponId);
      if (c && !stillUsed) c.usedBy = c.usedBy.filter(p => p !== b.phone);
    }
    return b;
  });
}

/* ---------- الواجهة ---------- */
let toastTimer, lastFocus, onModalClose;
function toast(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 3000);
}
function modal(html, onClose) {
  const box = $('#modal'), back = $('#modalBack');
  if (!back.classList.contains('show')) lastFocus = document.activeElement;
  onModalClose = onClose;
  box.innerHTML = `<button class="modal-x" data-close aria-label="إغلاق">✕</button>${html}`;
  back.classList.add('show');
  $$('[data-close]', box).forEach(b => (b.onclick = closeModal));
  box.scrollTop = 0;
  box.focus();
}
function closeModal() {
  const back = $('#modalBack');
  if (!back.classList.contains('show')) return;
  back.classList.remove('show');
  const cb = onModalClose;
  onModalClose = null;
  cb?.();
  lastFocus?.focus?.();
}
function ask(title, text, yes, action) {
  modal(`<span class="section-kicker">تأكيد</span><h2>${esc(title)}</h2><p>${esc(text)}</p><div class="modal-actions"><button class="btn ghost" data-close>رجوع</button><button class="btn danger" id="askYes">${esc(yes)}</button></div>`);
  $('#askYes').onclick = () => { closeModal(); action(); };
}
function openAuth(then) {
  modal(`<span class="section-kicker">انضم للماتش</span><h2>بيانات اللاعب</h2><p>اكتب اسمك ورقم موبايلك عشان نحفظ حجزك على الجهاز ده.</p>
  <form id="authForm" novalidate><label for="authName">الاسم</label><input id="authName" maxlength="60" placeholder="اسم اللاعب" autocomplete="name">
  <label for="authPhone">رقم الموبايل</label><input id="authPhone" inputmode="tel" maxlength="20" placeholder="01xxxxxxxxx" autocomplete="tel">
  <small class="error-text" id="authError"></small>
  <div class="modal-actions"><button type="button" class="btn ghost" data-close>رجوع</button><button class="btn primary">متابعة</button></div></form><small class="notice">بيانات العرض محفوظة محليًا في المتصفح.</small>`);
  $('#authName').focus();
  $('#authForm').onsubmit = e => {
    e.preventDefault();
    const name = $('#authName').value.trim(), phone = $('#authPhone').value;
    if (name.length < 2) { $('#authError').textContent = 'اكتب اسمك (حرفين على الأقل).'; return; }
    if (!validPhone(phone)) { $('#authError').textContent = 'رقم الموبايل لازم ١١ رقم ويبدأ بـ 010 أو 011 أو 012 أو 015.'; return; }
    update(s => { s.user = { name, phone: normPhone(phone) }; });
    closeModal();
    refresh();
    toast('أهلًا بيك في ملاعبنا');
    then?.();
  };
}
function showProfile() {
  syncLoyalty();
  const coupons = couponsFor(state.user.phone);
  modal(`<span class="section-kicker">حساب اللاعب</span><h2>أهلًا ${esc(state.user.name)}</h2><p>${esc(state.user.phone)}</p>
  <h4>🎁 كوبوناتك</h4>${coupons.length ? coupons.map(c => `<div class="coupon"><b>${esc(c.code)}</b><span>خصم ${num(c.percent)}٪</span></div>`).join('') : '<p>لسه مفيش. العب ضربات الجزاء أو اجمع حضور ٥ ماتشات.</p>'}
  <div class="modal-actions"><button class="btn ghost" id="signOut">تسجيل خروج</button><button class="btn primary" data-close>تمام</button></div>`);
  $('#signOut').onclick = () => { update(s => { s.user = null; }); closeModal(); refresh(); toast('تم تسجيل الخروج'); };
}
function celebrate() {
  const layer = document.createElement('div');
  layer.className = 'celebration';
  for (let i = 0; i < 46; i++) {
    const bit = document.createElement('i');
    bit.style.left = Math.random() * 100 + '%';
    bit.style.background = ['#d8ff5f', '#ef9250', '#a9f1ff', '#ffd477'][i % 4];
    bit.style.animationDelay = Math.random() * 0.55 + 's';
    bit.style.setProperty('--drift', Math.random() * 180 - 90 + 'px');
    layer.appendChild(bit);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 2600);
}
let audio;
function beep(times = 1, freq = 2100, length = 0.28) {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    audio.resume();
    for (let i = 0; i < times; i++) {
      const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + i * (length + 0.14);
      o.type = 'square'; o.frequency.value = freq; g.gain.setValueAtTime(0.08, t); g.gain.exponentialRampToValueAtTime(0.001, t + length);
      o.connect(g).connect(audio.destination); o.start(t); o.stop(t + length);
    }
  } catch { /* الصوت غير مدعوم */ }
}
function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1500);
}
const whatsapp = (text, phone = '') => window.open(`https://wa.me/${phone ? '2' + phone : ''}?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast('اتنسخ ✓'); }
  catch { modal(`<h2>انسخ النص</h2><textarea class="copy-box" rows="8" readonly>${esc(text)}</textarea>`); $('.copy-box').select(); }
}

/* ---------- المظهر ---------- */
const THEMES = { 'theme-green': 'الملعب الأخضر', 'theme-ocean': 'موجة المحيط', 'theme-violet': 'نيون بنفسجي', 'theme-sunset': 'غروب الملاعب', 'theme-neon': 'طاقة النيون' };
function applyTheme(name) {
  if (!THEMES[name]) name = 'theme-green';
  document.body.classList.remove(...Object.keys(THEMES));
  document.body.classList.add(name);
  pref.set('mal3abna.theme', name);
  $$('[data-theme-choice]').forEach(b => b.classList.toggle('chosen', b.dataset.themeChoice === name));
}
function applyDark(on) {
  document.body.classList.toggle('dark', on);
  const b = $('#darkToggle');
  if (b) { b.textContent = on ? '☀️' : '🌙'; b.setAttribute('aria-pressed', String(on)); }
}

/* ---------- الإقلاع ---------- */
const renderers = [];
let booted = false;
function refresh() {
  const b = $('#accountButton');
  if (b) b.textContent = state.user ? state.user.name.split(' ')[0] + ' ▾' : 'دخول';
  renderers.forEach(fn => fn());
}
const page = document.body.dataset.page;

function boot() {
  applyTheme(pref.get('mal3abna.theme', 'theme-green'));
  applyDark(pref.get('mal3abna.dark', window.matchMedia?.('(prefers-color-scheme: dark)').matches ? '1' : '0') === '1');
  $('#darkToggle').onclick = () => { const on = !document.body.classList.contains('dark'); applyDark(on); pref.set('mal3abna.dark', on ? '1' : '0'); };
  const picker = $('#themePicker');
  $('[data-theme-toggle]').onclick = () => picker.classList.toggle('hidden');
  $$('[data-theme-choice]').forEach(b => (b.onclick = () => { applyTheme(b.dataset.themeChoice); picker.classList.add('hidden'); toast('تم اختيار ' + THEMES[b.dataset.themeChoice]); }));
  const nav = $('.main-nav'), menu = $('#menuToggle');
  menu.onclick = () => menu.setAttribute('aria-expanded', String(nav.classList.toggle('mobile-open')));
  document.addEventListener('click', e => {
    if (!e.target.closest('.theme-control')) picker.classList.add('hidden');
    if (!e.target.closest('.main-nav, #menuToggle')) nav.classList.remove('mobile-open');
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') { closeModal(); picker.classList.add('hidden'); nav.classList.remove('mobile-open'); } });
  $('#modalBack').addEventListener('click', e => { if (e.target.id === 'modalBack') closeModal(); });
  $$('[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === page));
  $('#accountButton').onclick = () => (state.user ? showProfile() : openAuth());
  window.addEventListener('storage', e => { if (e.key === KEY || e.key === null) { state = read(); refresh(); } });
  setInterval(() => { if (!$('#modalBack').classList.contains('show') && !document.activeElement?.matches('input,select,textarea')) refresh(); }, 60000);
  booted = true;
  refresh();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});
}

window.M = {
  PITCHES, EXTRAS, HOURS, LOYALTY_EVERY, DEFAULT_PIN,
  get state() { return state; },
  $, $$, esc, uid, num, money, latinDigits, normPhone, validPhone, clamp, pad,
  today, addDays, validDay, parseDay, slotName, dayLabel, slotStart, isPast, isOver, hoursUntil,
  update, replaceState, pref,
  pitchOf, active, bookingAt, blockAt, isBusy, isFree, basePrice, priceAt, quote, couponsFor, couponCode, myBookings, nextMatch, byTime, syncLoyalty, cancelBooking,
  toast, modal, closeModal, ask, openAuth, celebrate, beep, download, whatsapp, copy,
  onRender: fn => { renderers.push(fn); if (booted) fn(); }, refresh, page,
};
document.addEventListener('DOMContentLoaded', boot);
})();
