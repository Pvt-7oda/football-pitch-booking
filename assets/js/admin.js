/* ملاعبنا — لوحة الإدارة */
(() => {
'use strict';
const { PITCHES, HOURS, DEFAULT_PIN, $, $$, esc, uid, num, money, latinDigits, normPhone, validPhone, clamp, today, addDays, validDay, parseDay, slotName, dayLabel, isPast, isOver, update, replaceState, pitchOf, active, bookingAt, blockAt, isBusy, quote, couponCode, byTime, cancelBooking, toast, modal, closeModal, ask, download, whatsapp, onRender, refresh } = window.M;
const S = () => window.M.state;
const SESSION = 'mal3abna.admin';
const unlocked = () => { try { return sessionStorage.getItem(SESSION) === '1'; } catch { return false; } };
const setUnlocked = v => { try { v ? sessionStorage.setItem(SESSION, '1') : sessionStorage.removeItem(SESSION); } catch { /* غير متاح */ } };
let open = false, settingsDirty = false;

const date = () => { const v = $('#adminDate').value; return validDay(v) ? v : today(); };
const stat = (label, value, note = '') => `<article class="stat"><span>${label}</span><b>${value}</b><small>${note}</small></article>`;
const bar = (label, value, max, text) => `<div class="occupancy-row"><span>${label}</span><div class="progress"><i style="width:${value ? Math.max(4, value / max * 100) : 0}%"></i></div><b>${text}</b></div>`;
const sum = (list, k) => list.reduce((n, b) => n + b[k], 0);
/** الدخل المسجل: عربون المؤكد، إجمالي من حضر، وعربون الملغي غير المسترد */
const income = b => (b.status === 'checked' ? b.total : b.status === 'confirmed' || b.refund === false ? b.deposit : 0);

function renderOverview() {
  const d = date(), day = active().filter(b => b.date === d);
  const blocked = S().blocked.filter(b => b.date === d).length;
  const total = PITCHES.length * HOURS.length;
  const open_ = PITCHES.reduce((n, p) => n + HOURS.filter(h => !isPast(d, h) && !isBusy(p.id, d, h)).length, 0);
  $('#adminStats').innerHTML = stat('حجوزات اليوم', num(day.length), blocked ? `${num(blocked)} موعد محظور` : 'ماتش') + stat('عربون اليوم', money(sum(day, 'deposit')), 'قيمة تجريبية') + stat('قيمة ماتشات اليوم', money(sum(day, 'total')), 'شاملة الإضافات') + stat('مواعيد لسه متاحة', num(open_), `من ${num(total)}`);
  $('#adminOccupancy').innerHTML = PITCHES.map(p => { const n = day.filter(b => b.pitch === p.id).length; return bar(p.name, n, HOURS.length, `${num(n)}/${num(HOURS.length)}`); }).join('');
  const coming = active().filter(b => b.status === 'confirmed' && !isOver(b)).sort(byTime).slice(0, 5);
  $('#upcomingList').innerHTML = coming.map(b => `<div class="upcoming-row"><span class="time-pill">${slotName(b.hour)}</span><div><b>${esc(b.userName)}</b><small>${pitchOf(b.pitch).name} · ${dayLabel(b.date)}</small></div></div>`).join('') || '<div class="empty">مفيش حجوزات جاية لسه.</div>';
}
function filtered() {
  const q = latinDigits($('#adminSearch').value).trim().toLowerCase(), st = $('#statusFilter').value, only = $('#onlyDay').checked;
  return S().bookings.filter(b => (st === 'all' || b.status === st) && (!only || b.date === date()) && (!q || `${b.userName} ${b.phone}`.toLowerCase().includes(q))).sort((a, b) => byTime(b, a));
}
function renderRows() {
  const rows = filtered();
  $('#adminRows').innerHTML = rows.map(b => {
    const label = { confirmed: 'مؤكد', checked: 'حضر', cancelled: 'ملغي' }[b.status];
    const cls = { confirmed: 'wait', checked: '', cancelled: 'cancel' }[b.status];
    return `<tr data-id="${esc(b.id)}"><td>${esc(b.userName)}<small>${esc(b.phone)}</small></td><td>${pitchOf(b.pitch).name}</td><td>${esc(b.date)} · ${slotName(b.hour)}</td><td>${money(b.total)}<small>عربون ${money(b.deposit)}</small></td><td><span class="badge ${cls}">${label}</span></td><td>${b.status === 'confirmed' ? `${b.date <= today() ? '<button class="btn lime small" data-do="check">حضور</button> ' : ''}<button class="btn ghost small" data-do="cancel">إلغاء</button> ` : ''}<button class="btn ghost small" data-do="wa" aria-label="واتساب">💬</button></td></tr>`;
  }).join('') || '<tr><td colspan="6">لا توجد حجوزات.</td></tr>';
  $$('#adminRows [data-do]').forEach(btn => (btn.onclick = () => {
    const id = btn.closest('tr').dataset.id, b = S().bookings.find(x => x.id === id);
    if (!b) return;
    if (btn.dataset.do === 'check') { update(s => { const x = s.bookings.find(y => y.id === id); if (x?.status === 'confirmed') x.status = 'checked'; }); refresh(); toast('اتسجل الحضور ✓'); }
    if (btn.dataset.do === 'cancel') ask('إلغاء حجز ' + b.userName + '؟', 'إلغاء الإدارة يرجّع العربون للاعب.', 'إلغاء الحجز', () => { cancelBooking(id, true); refresh(); });
    if (btn.dataset.do === 'wa') whatsapp(`أهلًا ${b.userName}، بنأكد حجزك في ${pitchOf(b.pitch).name} يوم ${dayLabel(b.date)} الساعة ${slotName(b.hour)}.`, validPhone(b.phone) ? b.phone : '');
  }));
}
function manualBooking(pitch, hour) {
  const p = pitchOf(pitch), d = date(), q = quote(p, hour);
  modal(`<span class="section-kicker">${p.name} · ${slotName(hour)}</span><h2>حجز تليفوني / حظر</h2><p>${dayLabel(d)} · ${money(q.total)}</p><label for="mName">اسم اللاعب</label><input id="mName" maxlength="60"><label for="mPhone">الموبايل</label><input id="mPhone" inputmode="tel" maxlength="20"><small class="error-text" id="mError"></small><div class="modal-actions"><button class="btn ghost" id="mBlock">حظر الموعد</button><button class="btn primary" id="mSave">تسجيل الحجز</button></div>`);
  $('#mBlock').onclick = () => { block(pitch, d, [hour]); closeModal(); };
  $('#mSave').onclick = () => {
    const name = $('#mName').value.trim(), phone = $('#mPhone').value;
    if (name.length < 2 || !validPhone(phone)) { $('#mError').textContent = 'اكتب اسم ورقم موبايل مصري صحيح.'; return; }
    const ok = update(s => {
      if (isBusy(pitch, d, hour)) return false;
      s.bookings.push({ id: uid(), userName: name, phone: normPhone(phone), pitch, date: d, hour, ...q, extras: [], status: 'confirmed', pay: 'حجز من الإدارة', created: new Date().toISOString(), rating: 0, review: '' });
      return true;
    });
    closeModal(); refresh(); toast(ok ? 'اتسجل الحجز ✓' : 'الموعد مشغول');
  };
}
function block(pitch, d, hours) {
  const n = update(s => {
    const free = hours.filter(h => !isPast(d, h) && !isBusy(pitch, d, h));
    free.forEach(hour => s.blocked.push({ id: uid(), pitch, date: d, hour }));
    return free.length;
  });
  refresh(); toast(n ? `اتحظر ${num(n)} موعد` : 'مفيش مواعيد فاضية تتحظر');
}
function renderSchedule() {
  const d = date(), pitch = $('#schedulePitch').value;
  $('#scheduleGrid').innerHTML = HOURS.map(h => {
    const b = bookingAt(pitch, d, h), x = blockAt(pitch, d, h), past = isPast(d, h);
    return `<button class="calendar-slot ${b ? 'busy' : x ? 'blocked' : past ? 'blocked' : ''}" data-hour="${h}" ${!b && !x && past ? 'disabled' : ''}><b>${slotName(h)}</b><small>${b ? 'محجوز · ' + esc(b.userName) : x ? 'محظور · اضغط للفك' : past ? 'انتهى' : 'متاح · اضغط'}</small></button>`;
  }).join('');
  $$('#scheduleGrid [data-hour]').forEach(btn => (btn.onclick = () => {
    const h = Number(btn.dataset.hour), b = bookingAt(pitch, d, h), x = blockAt(pitch, d, h);
    if (b) modal(`<span class="section-kicker">${slotName(h)}</span><h2>${esc(b.userName)}</h2><p>${esc(b.phone)} · ${money(b.total)}</p><div class="modal-actions"><button class="btn primary" data-close>تمام</button></div>`);
    else if (x) { update(s => { s.blocked = s.blocked.filter(y => y.id !== x.id); }); refresh(); toast('اتفك الحظر'); }
    else manualBooking(pitch, h);
  }));
}
function renderCustomers() {
  const map = new Map();
  S().bookings.forEach(b => {
    const c = map.get(b.phone) || { name: b.userName, phone: b.phone, all: 0, came: 0, cancel: 0, value: 0 };
    c.name = b.userName; c.all++; c.came += b.status === 'checked'; c.cancel += b.status === 'cancelled'; c.value += income(b);
    map.set(b.phone, c);
  });
  const rows = [...map.values()].sort((a, b) => b.value - a.value);
  $('#customerRows').innerHTML = rows.map((c, i) => `<tr><td>${['🥇', '🥈', '🥉'][i] || num(i + 1)}</td><td>${esc(c.name)}<small>${esc(c.phone)}</small></td><td>${num(c.all)}</td><td>${num(c.came)}</td><td>${num(c.cancel)}</td><td>${money(c.value)}</td></tr>`).join('') || '<tr><td colspan="6">لسه مفيش عملاء.</td></tr>';
}
function renderReports() {
  const a = active(), all = S().bookings;
  $('#reportStats').innerHTML = stat('الحجوزات النشطة', num(a.length)) + stat('الدخل المسجل', money(all.reduce((n, b) => n + income(b), 0)), 'تجريبي') + stat('نسبة الإلغاء', num(all.length ? Math.round((all.length - a.length) / all.length * 100) : 0) + '٪') + stat('عربون غير مسترد', money(sum(all.filter(b => b.status === 'cancelled' && b.refund === false), 'deposit')));
  const by = PITCHES.map(p => ({ p, n: all.filter(b => b.pitch === p.id).reduce((t, b) => t + income(b), 0) }));
  const max = Math.max(1, ...by.map(x => x.n));
  $('#revenueChart').innerHTML = by.map(x => bar(x.p.name, x.n, max, money(x.n))).join('');
  const days = Array.from({ length: 7 }, (_, i) => addDays(date(), i - 3)).map(d => ({ d, n: a.filter(b => b.date === d).length }));
  const top = Math.max(1, ...days.map(x => x.n));
  $('#weekChart').innerHTML = days.map(x => `<div class="chart-col"><span>${num(x.n)}</span><i style="height:${x.n / top * 75}%"></i><small>${new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(parseDay(x.d))}</small></div>`).join('');
  const counts = {}; a.forEach(b => { const k = parseDay(b.date).getDay() + '-' + b.hour; counts[k] = (counts[k] || 0) + 1; });
  const peak = Math.max(1, ...Object.values(counts));
  const week = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  $('#heatmap').innerHTML = `<span></span>${HOURS.map(h => `<b>${num(h)}</b>`).join('')}` + week.map((w, i) => `<b>${w}</b>` + HOURS.map(h => { const n = counts[i + '-' + h] || 0; return `<i style="--heat:${n / peak}" title="${w} ${slotName(h)}: ${n} حجز"></i>`; }).join('')).join('');
}
function renderSettings() {
  if (settingsDirty) return;
  const c = S().settings;
  PITCHES.forEach(p => ($('#price-' + p.id).value = c.prices[p.id]));
  $('#setDeposit').value = c.deposit; $('#setMorning').value = c.morningOff; $('#setCancel').value = c.cancelHours;
  $('#couponList').innerHTML = S().coupons.filter(x => !x.owner).map(x => `<div class="upcoming-row"><span><b>${esc(x.code)}</b> · ${num(x.percent)}٪ · استخدمه ${num(x.usedBy.length)}</span><button class="btn ghost small" data-del="${esc(x.id)}">حذف</button></div>`).join('') || '<p class="sub">مفيش أكواد عامة.</p>';
  $$('[data-del]').forEach(b => (b.onclick = () => { update(s => { s.coupons = s.coupons.filter(x => x.id !== b.dataset.del); }); refresh(); }));
}
function render() {
  const show = open;
  $('#adminGate').classList.toggle('hidden', show);
  $('#adminDashboard').classList.toggle('hidden', !show);
  $('#pinHint').textContent = S().settings.pin === DEFAULT_PIN ? 'رمز العرض التجريبي: ' + DEFAULT_PIN : '';
  if (!show) return;
  renderOverview(); renderRows(); renderSchedule(); renderCustomers(); renderReports(); renderSettings();
}
function csv() {
  // البادئة ' تمنع Excel من تنفيذ أي نص يبدأ كمعادلة
  const cell = x => { let v = String(x ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replaceAll('"', '""') + '"'; };
  const rows = [['اللاعب', 'الهاتف', 'الملعب', 'التاريخ', 'الساعة', 'الإجمالي', 'العربون', 'الحالة'], ...S().bookings.map(b => [b.userName, b.phone, pitchOf(b.pitch).name, b.date, slotName(b.hour), b.total, b.deposit, b.status])];
  download('mal3abna-report.csv', new Blob(['﻿' + rows.map(r => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
}
function seedDemo() {
  const n = update(s => {
    let made = 0;
    for (let i = 0; i < 60; i++) {
      const p = PITCHES[i % 3], d = addDays(today(), Math.floor(Math.random() * 10) - 6), hour = Math.random() < 0.65 ? 17 + Math.floor(Math.random() * 7) : HOURS[Math.floor(Math.random() * HOURS.length)];
      if (isBusy(p.id, d, hour)) continue;
      const k = 1 + Math.floor(Math.random() * 9);
      s.bookings.push({ id: uid(), userName: 'لاعب تجريبي ' + k, phone: '0100000000' + k, pitch: p.id, date: d, hour, ...quote(p, hour), extras: [], status: isPast(d, hour) ? 'checked' : 'confirmed', demo: true, created: new Date().toISOString(), rating: 0, review: '' });
      made++;
    }
    return made;
  });
  refresh(); toast(`اتضاف ${num(n)} حجز تجريبي`);
}

document.addEventListener('DOMContentLoaded', () => {
  open = unlocked();
  $('#adminDate').value = today();
  $('#schedulePitch').innerHTML = PITCHES.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
  $('#priceFields').innerHTML = PITCHES.map(p => `<label>${p.name}<input type="number" min="1" max="100000" id="price-${p.id}"></label>`).join('');
  $('#gateForm').onsubmit = e => {
    e.preventDefault();
    if (latinDigits($('#adminPin').value) !== S().settings.pin) { $('#adminError').textContent = 'الرمز مش صحيح، جرّب تاني.'; return; }
    $('#adminPin').value = ''; $('#adminError').textContent = '';
    open = true; setUnlocked(true); refresh();
  };
  $('#adminLogout').onclick = () => { open = false; setUnlocked(false); refresh(); };
  ['#adminDate', '#statusFilter', '#schedulePitch', '#onlyDay'].forEach(s => ($(s).onchange = refresh));
  $('#adminSearch').oninput = renderRows;
  $$('[data-admin-tab]').forEach(b => (b.onclick = () => {
    $$('[data-admin-tab]').forEach(x => x.classList.toggle('active', x === b));
    $$('[data-admin-panel]').forEach(x => x.classList.toggle('active', x.dataset.adminPanel === b.dataset.adminTab));
    settingsDirty = false; refresh();
  }));
  $('#blockDay').onclick = () => ask('حظر باقي اليوم؟', 'هيتم حظر كل المواعيد الفاضية للملعب ده في اليوم المختار.', 'حظر', () => block($('#schedulePitch').value, date(), HOURS));
  $('#settingsForm').oninput = () => (settingsDirty = true);
  $('#settingsForm').onsubmit = e => {
    e.preventDefault();
    const pin = latinDigits($('#setPin').value).trim();
    if (pin && !/^\d{4,8}$/.test(pin)) { toast('الرمز من ٤ لـ ٨ أرقام'); return; }
    update(s => {
      PITCHES.forEach(p => (s.settings.prices[p.id] = clamp($('#price-' + p.id).value, 1, 100000, s.settings.prices[p.id])));
      s.settings.deposit = clamp($('#setDeposit').value, 0, 100, s.settings.deposit);
      s.settings.morningOff = clamp($('#setMorning').value, 0, 70, s.settings.morningOff);
      s.settings.cancelHours = clamp($('#setCancel').value, 0, 72, s.settings.cancelHours);
      if (pin) s.settings.pin = pin;
    });
    $('#setPin').value = ''; settingsDirty = false; refresh(); toast('اتحفظت الإعدادات ✓');
  };
  $('#couponForm').onsubmit = e => {
    e.preventDefault();
    const code = latinDigits($('#newCode').value).trim().toUpperCase().replace(/[^A-Z0-9-]/g, '') || couponCode('PROMO');
    if (S().coupons.some(c => c.code === code)) { toast('الكود موجود بالفعل'); return; }
    update(s => s.coupons.push({ id: uid(), code, percent: clamp($('#newPercent').value, 1, 90, 10), owner: '', source: 'admin', day: today(), usedBy: [] }));
    e.target.reset(); refresh(); toast('اتعمل الكوبون ' + code);
  };
  $('#downloadCsv').onclick = csv;
  $('#backup').onclick = () => { const { user, settings, ...data } = S(); download(`mal3abna-backup-${today()}.json`, new Blob([JSON.stringify({ ...data, settings }, null, 2)], { type: 'application/json' })); };
  $('#restore').onchange = async e => {
    const file = e.target.files[0]; e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 3e6) throw new Error('big');
      const data = JSON.parse(await file.text());
      if (!Array.isArray(data?.bookings)) throw new Error('shape');
      ask('استرجاع النسخة؟', 'هتستبدل كل البيانات الحالية بالنسخة المختارة.', 'استرجاع', () => { replaceState({ ...data, user: S().user }); settingsDirty = false; refresh(); toast('اترجعت البيانات ✓'); });
    } catch { toast('ملف النسخة غير صالح'); }
  };
  $('#seedDemo').onclick = seedDemo;
  $('#clearDemo').onclick = () => { update(s => { s.bookings = s.bookings.filter(b => !b.demo); }); refresh(); toast('اتمسحت البيانات التجريبية'); };
  $('#wipe').onclick = () => ask('مسح كل البيانات؟', 'الحجوزات والكوبونات والإعدادات هتتمسح نهائيًا.', 'امسح الكل', () => { replaceState(null); settingsDirty = false; refresh(); });
  onRender(render);
});
})();
