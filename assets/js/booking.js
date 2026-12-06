/* ملاعبنا — الرئيسية، الملاعب والحجز، حجوزاتي */
(() => {
'use strict';
const { PITCHES, EXTRAS, HOURS, LOYALTY_EVERY, $, $$, esc, uid, num, money, today, addDays, validDay, slotName, dayLabel, slotStart, isPast, isOver, hoursUntil, update, pitchOf, active, isBusy, isFree, basePrice, priceAt, quote, couponsFor, myBookings, nextMatch, byTime, syncLoyalty, cancelBooking, toast, modal, closeModal, ask, openAuth, celebrate, download, whatsapp, copy, onRender, refresh, page } = window.M;
const S = () => window.M.state;

let compareIds = [], period = 'all', favOnly = false;
const inPeriod = (h, p) => p === 'all' || p === 'any' || (p === 'morning' ? h < 12 : p === 'day' ? h >= 12 && h < 17 : h >= 17);
const selectedDate = () => { const v = $('#date')?.value; return v && validDay(v) && v >= today() ? v : today(); };
const ratingOf = id => {
  const r = S().bookings.filter(b => b.pitch === id && b.rating);
  return r.length ? { avg: r.reduce((n, b) => n + b.rating, 0) / r.length, count: r.length } : null;
};

/* ---------- نافذة الحجز ---------- */
function openBooking(slot) {
  if (!S().user) { openAuth(() => openBooking(slot)); return; }
  const p = pitchOf(slot.pitch);
  if (!p || !isFree(p.id, slot.date, slot.hour)) { refresh(); toast('الموعد ده مش متاح، اختار معاد تاني'); return; }
  const phone = S().user.phone;
  syncLoyalty();
  const coupons = couponsFor(phone);
  modal(`<span class="section-kicker">تأكيد الماتش</span><h2>${p.name}</h2><p>${dayLabel(slot.date)} · الساعة ${slotName(slot.hour)} · ${p.capacity}</p>
  <label>إضافات للماتش</label><div class="extras">${EXTRAS.map(e => `<label class="extra"><input type="checkbox" value="${e.id}"><span>${e.icon} ${e.name}</span><b>${money(e.price)}</b></label>`).join('')}</div>
  <div class="two-cols"><div><label for="repeat">تكرار الحجز</label><select id="repeat"><option value="1">مرة واحدة</option><option value="2">أسبوعين ورا بعض</option><option value="4">٤ أسابيع (ميعاد ثابت)</option></select></div>
  <div><label for="coupon">كوبون الخصم</label><select id="coupon"><option value="">بدون كوبون</option>${coupons.map(c => `<option value="${esc(c.id)}">${esc(c.code)} · ${num(c.percent)}٪</option>`).join('')}</select></div></div>
  <div class="booking-total" id="total"></div>
  <label for="pay">طريقة الدفع للعرض</label><select id="pay"><option>بطاقة بنكية · محاكاة</option><option>محفظة إلكترونية · محاكاة</option><option>الدفع عند الملعب · تجريبي</option></select>
  <p class="notice">لا يتم خصم أموال حقيقية. الإلغاء قبل الماتش بـ ${num(S().settings.cancelHours)} ساعات على الأقل يرجّع العربون.</p>
  <div class="modal-actions"><button class="btn ghost" data-close>رجوع</button><button class="btn primary" id="confirmBooking">ثبّت الحجز ⚽</button></div>`);

  const choice = () => {
    const extras = $$('.extra input:checked').map(i => i.value);
    const coupon = couponsFor(phone).find(c => c.id === $('#coupon').value);
    const weeks = Number($('#repeat').value);
    const dates = Array.from({ length: weeks }, (_, i) => addDays(slot.date, i * 7));
    const free = dates.filter(d => isFree(p.id, d, slot.hour));
    const quotes = free.map((d, i) => quote(p, slot.hour, extras, i === 0 && coupon ? coupon.percent : 0));
    return { extras, coupon, dates, free, quotes };
  };
  const paint = () => {
    const c = choice();
    const sum = k => c.quotes.reduce((n, q) => n + q[k], 0);
    const skipped = c.dates.length - c.free.length;
    $('#total').innerHTML = `<span>سعر الساعة${slot.hour < 12 && S().settings.morningOff ? ' (خصم الصبح)' : ''}</span><b>${money(priceAt(p, slot.hour))}</b>
      ${c.dates.length > 1 ? `<span>عدد الماتشات المتاحة</span><b>${num(c.free.length)} من ${num(c.dates.length)}</b>` : ''}
      <span>الإضافات</span><b>${money(sum('extrasTotal'))}</b>
      ${sum('discount') ? `<span>الخصم</span><b>− ${money(sum('discount'))}</b>` : ''}
      <span>الإجمالي</span><b>${money(sum('total'))}</b>
      <span>العربون · ${num(S().settings.deposit)}٪</span><b class="big">${money(sum('deposit'))}</b>
      ${skipped ? `<small class="warn">${num(skipped)} أسبوع مشغول وهيتم تخطيه.</small>` : ''}`;
  };
  $$('.extra input, #repeat, #coupon').forEach(el => (el.onchange = paint));
  paint();

  $('#confirmBooking').onclick = () => {
    const pay = $('#pay').value, picked = $$('.extra input:checked').map(i => i.value), couponId = $('#coupon').value, weeks = Number($('#repeat').value);
    const made = update(s => {
      // إعادة الفحص بعد قراءة أحدث البيانات لمنع الحجز المزدوج
      const coupon = couponsFor(phone).find(c => c.id === couponId);
      const dates = Array.from({ length: weeks }, (_, i) => addDays(slot.date, i * 7));
      if (!isFree(p.id, dates[0], slot.hour)) return [];
      const series = weeks > 1 ? uid() : '';
      const created = dates.filter(d => isFree(p.id, d, slot.hour)).map((date, i) => {
        const q = quote(p, slot.hour, picked, i === 0 && coupon ? coupon.percent : 0);
        return { id: uid(), userName: s.user?.name || 'لاعب', phone, pitch: p.id, date, hour: slot.hour, ...q, extras: picked, couponId: i === 0 && coupon ? coupon.id : '', series, pay, status: 'confirmed', created: new Date().toISOString(), rating: 0, review: '' };
      });
      s.bookings.push(...created);
      if (coupon) s.coupons.find(c => c.id === coupon.id).usedBy.push(phone);
      return created;
    });
    if (!made.length) { closeModal(); refresh(); toast('سبقك لاعب تاني للموعد'); return; }
    closeModal();
    refresh();
    celebrate();
    showTicket(made[0], made.length);
  };
}

/* ---------- التذكرة والمشاركة ---------- */
const matchText = b => `⚽ ماتشنا اتحجز!\n🏟️ ${pitchOf(b.pitch).name} (${pitchOf(b.pitch).kind})\n📅 ${dayLabel(b.date)}\n🕒 الساعة ${slotName(b.hour)}\n💰 الإجمالي ${money(b.total)} — الفرد تقريبًا ${money(Math.ceil(b.total / pitchOf(b.pitch).players))}\nمتتأخروش 👟`;
function icsFile(b) {
  const stamp = d => `${d.getFullYear()}${window.M.pad(d.getMonth() + 1)}${window.M.pad(d.getDate())}T${window.M.pad(d.getHours())}0000`;
  const start = slotStart(b.date, b.hour), end = new Date(start.getTime() + 36e5);
  const now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mal3abna//AR', 'BEGIN:VEVENT', `UID:${b.id}@mal3abna`, `DTSTAMP:${now}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`, `SUMMARY:ماتش في ${pitchOf(b.pitch).name}`, 'BEGIN:VALARM', 'TRIGGER:-PT2H', 'ACTION:DISPLAY', 'DESCRIPTION:الماتش بعد ساعتين', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'];
  download('match.ics', new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' }));
}
function ticketImage(b) {
  const c = document.createElement('canvas');
  c.width = 1000; c.height = 520;
  const x = c.getContext('2d'), css = getComputedStyle(document.body);
  const g = x.createLinearGradient(0, 0, 1000, 520);
  g.addColorStop(0, css.getPropertyValue('--hero-a').trim() || '#103c2c');
  g.addColorStop(1, css.getPropertyValue('--hero-b').trim() || '#1d6644');
  x.fillStyle = g; x.fillRect(0, 0, 1000, 520);
  x.strokeStyle = '#ffffff22'; x.lineWidth = 3; x.strokeRect(24, 24, 952, 472);
  x.beginPath(); x.arc(150, 260, 100, 0, 7); x.stroke();
  x.beginPath(); x.moveTo(150, 24); x.lineTo(150, 496); x.stroke();
  x.direction = 'rtl'; x.textAlign = 'right';
  const font = (size, w = 700) => (x.font = `${w} ${size}px "IBM Plex Sans Arabic", Arial, sans-serif`);
  const line = (t, y, size, color = '#fff') => { font(size); x.fillStyle = color; x.fillText(t, 940, y); };
  line('ملاعبنا · تذكرة ماتش', 90, 28, '#d8ff5f');
  line(pitchOf(b.pitch).name, 175, 62);
  line(`${dayLabel(b.date)} · ${slotName(b.hour)}`, 250, 36);
  line(`اللاعب: ${b.userName}`, 320, 30);
  line(`الإجمالي ${money(b.total)} · العربون ${money(b.deposit)}`, 375, 28);
  line(`رقم الحجز ${String(b.id).slice(0, 8)}`, 450, 22, '#ffffffaa');
  font(80); x.textAlign = 'center'; x.fillText('⚽', 150, 288);
  c.toBlob(blob => blob && download(`ticket-${String(b.id).slice(0, 8)}.png`, blob));
}
function showTicket(b, count = 1) {
  const p = pitchOf(b.pitch);
  modal(`<span class="section-kicker">${count > 1 ? `اتحجز ${num(count)} ماتشات ثابتة` : 'تذكرة الماتش'}</span><h2>${p.name}</h2><p>${dayLabel(b.date)} · الساعة ${slotName(b.hour)}</p>
  <div class="booking-total"><span>الإجمالي</span><b>${money(b.total)}</b><span>العربون</span><b>${money(b.deposit)}</b><span>الباقي عند الملعب</span><b>${money(b.total - b.deposit)}</b><span>الإضافات</span><b>${b.extras.length ? EXTRAS.filter(e => b.extras.includes(e.id)).map(e => e.icon).join(' ') : '—'}</b></div>
  <div class="share-grid"><button class="btn lime" id="tWa">واتساب 💬</button><button class="btn ghost" id="tCopy">نسخ التفاصيل</button><button class="btn ghost" id="tCal">أضف للتقويم 📅</button><button class="btn ghost" id="tImg">تنزيل التذكرة 🎟️</button></div>
  <div class="modal-actions"><a class="btn primary" href="tools.html?total=${b.total}&paid=${b.deposit}&players=${p.players}#split">قسّم الحساب على اللعيبة</a></div>`);
  $('#tWa').onclick = () => whatsapp(matchText(b));
  $('#tCopy').onclick = () => copy(matchText(b));
  $('#tCal').onclick = () => icsFile(b);
  $('#tImg').onclick = () => ticketImage(b);
}

/* ---------- صفحة الملاعب ---------- */
function showPitchDetails(id) {
  const p = pitchOf(id), r = ratingOf(id);
  const reviews = S().bookings.filter(b => b.pitch === id && b.review).slice(-3).reverse();
  modal(`<span class="section-kicker">اعرف الملعب</span><h2>${p.name}</h2><p>${p.features}</p><div class="booking-total"><span>نوع الملعب</span><b>${p.kind} · ${p.capacity}</b><span>السعر</span><b>${money(basePrice(p))} / ساعة</b>${S().settings.morningOff ? `<span>سعر الصبح (٨–١٢)</span><b>${money(priceAt(p, 8))}</b>` : ''}<span>التقييم</span><b>${r ? `★ ${num(Number(r.avg.toFixed(1)))} (${num(r.count)})` : 'لسه مفيش تقييمات'}</b></div>
  <ul class="detail-list">${p.amenities.map(a => `<li>✓ ${a}</li>`).join('')}</ul>
  ${reviews.length ? `<h4>آراء اللاعبين</h4>${reviews.map(b => `<blockquote class="review"><b>${'★'.repeat(b.rating)}</b> ${esc(b.review)}<small>${esc(b.userName)}</small></blockquote>`).join('')}` : ''}
  <div class="modal-actions"><button class="btn primary" data-close>تمام</button></div>`);
}
function renderDays() {
  const strip = $('#dayStrip');
  if (!strip) return;
  const sel = selectedDate();
  strip.innerHTML = Array.from({ length: 10 }, (_, i) => addDays(today(), i)).map(d => {
    const free = PITCHES.reduce((n, p) => n + HOURS.filter(h => isFree(p.id, d, h)).length, 0);
    const dt = window.M.parseDay(d);
    return `<button class="day-chip ${d === sel ? 'active' : ''}" data-day="${d}"><small>${new Intl.DateTimeFormat('ar-EG', { weekday: 'short' }).format(dt)}</small><b>${num(dt.getDate())}</b><i style="--fill:${free / 48}"></i></button>`;
  }).join('');
  $$('[data-day]', strip).forEach(b => (b.onclick = () => { $('#date').value = b.dataset.day; refresh(); }));
}
function renderPitches() {
  const grid = $('#pitchGrid');
  if (!grid) return;
  const date = selectedDate();
  $('#date').min = today();
  $('#date').value = date;
  const type = $('#area').value, sort = $('#sortPrices').value;
  const pitches = PITCHES.filter(p => (type === 'all' || p.kind === type) && (!favOnly || S().favorites.includes(p.id)))
    .sort((a, b) => (sort === 'high' ? basePrice(b) - basePrice(a) : basePrice(a) - basePrice(b)));
  const hours = HOURS.filter(h => inPeriod(h, period));
  $('#availabilityCount').textContent = num(pitches.reduce((n, p) => n + hours.filter(h => isFree(p.id, date, h)).length, 0)) + ' موعد متاح';
  grid.innerHTML = pitches.map(p => {
    const fav = S().favorites.includes(p.id), cmp = compareIds.includes(p.id), r = ratingOf(p.id);
    return `<article class="pitch"><div class="pitch-cover pitch-field"><span>⚽</span><button class="fav-btn ${fav ? 'active' : ''}" data-fav="${p.id}" aria-pressed="${fav}" aria-label="المفضلة">${fav ? '♥' : '♡'}</button>${r ? `<em class="rating-chip">★ ${num(Number(r.avg.toFixed(1)))}</em>` : ''}</div>
    <div class="pitch-body"><div class="pitch-title"><div><h3>${p.name}</h3><small>${p.kind} · ${p.features}</small></div><span class="price">${money(basePrice(p))}<small>/ ساعة</small></span></div>
    <div class="meta"><span>عربون ${num(S().settings.deposit)}٪${S().settings.morningOff ? ` · ☀️ خصم الصبح ${num(S().settings.morningOff)}٪` : ''}</span><button class="details-link" data-details="${p.id}">تفاصيل ↗</button></div>
    <button class="compare-pick ${cmp ? 'selected' : ''}" data-compare="${p.id}">${cmp ? '✓ مضاف للمقارنة' : '＋ قارن الملعب'}</button>
    <div class="slot-row">${hours.map(h => {
      const past = isPast(date, h), busy = isBusy(p.id, date, h);
      return `<button class="slot ${past ? 'past' : busy ? 'busy' : ''}" ${past || busy ? 'disabled' : ''} title="${past ? 'الوقت عدّى' : busy ? 'محجوز' : money(priceAt(p, h))}" data-pitch="${p.id}" data-hour="${h}">${slotName(h)}</button>`;
    }).join('')}</div></div></article>`;
  }).join('') || `<div class="empty wide">${favOnly ? 'مفيش ملاعب مفضلة بالفلتر ده. احفظ الملعب من علامة القلب.' : 'مفيش ملاعب بالفلتر ده.'}</div>`;
  $$('.slot:not(:disabled)', grid).forEach(b => (b.onclick = () => openBooking({ pitch: b.dataset.pitch, hour: Number(b.dataset.hour), date })));
  $$('[data-fav]', grid).forEach(b => (b.onclick = () => {
    const id = b.dataset.fav;
    const added = update(s => { const has = s.favorites.includes(id); s.favorites = has ? s.favorites.filter(x => x !== id) : [...s.favorites, id]; return !has; });
    refresh(); toast(added ? 'اتضاف للمفضلة ♥' : 'اتشال من المفضلة');
  }));
  $$('[data-details]', grid).forEach(b => (b.onclick = () => showPitchDetails(b.dataset.details)));
  $$('[data-compare]', grid).forEach(b => (b.onclick = () => {
    const id = b.dataset.compare;
    if (compareIds.includes(id)) compareIds = compareIds.filter(x => x !== id);
    else if (compareIds.length < 2) compareIds.push(id);
    else { toast('قارن ملعبين بس في كل مرة'); return; }
    refresh();
  }));
  $('#compareTray').classList.toggle('hidden', !compareIds.length);
  $('#compareSummary').textContent = compareIds.map(id => pitchOf(id).name).join(' × ') + (compareIds.length === 1 ? ' · اختار ملعب تاني' : '');
  $('#compareNow').disabled = compareIds.length !== 2;
  renderDays();
  setTimeout(() => grid.classList.add('settled'), 900);
}
function comparePitches() {
  if (compareIds.length !== 2) return;
  const ps = compareIds.map(pitchOf);
  const row = (label, fn) => `<b>${label}</b>${ps.map(p => `<span>${fn(p)}</span>`).join('')}`;
  modal(`<span class="section-kicker">مقارنة سريعة</span><h2>اختار ملعبك الصح</h2><div class="compare-table"><div></div>${ps.map(p => `<div class="compare-head"><span>⚽</span><b>${p.name}</b><small>${p.kind}</small></div>`).join('')}
  ${row('السعر للساعة', p => money(basePrice(p)))}${row('عدد اللاعبين', p => p.capacity)}${row('الفرد تقريبًا', p => money(Math.ceil(basePrice(p) / p.players)))}${row('العربون', p => money(quote(p, 20).deposit))}${row('المميزات', p => p.amenities.join(' · '))}</div>
  <div class="modal-actions">${ps.map(p => `<button class="btn primary" data-first="${p.id}">أقرب معاد · ${p.name}</button>`).join('')}</div>`);
  $$('[data-first]').forEach(b => (b.onclick = () => {
    const slot = findSlot([pitchOf(b.dataset.first)], selectedDate(), 'any');
    closeModal();
    if (slot) openBooking(slot); else toast('مفيش مواعيد قريبة للملعب ده');
  }));
}
function findSlot(pitches, from, time) {
  for (let i = 0; i < 14; i++) {
    const date = addDays(from, i);
    for (const p of pitches) {
      const hour = HOURS.find(h => inPeriod(h, time) && isFree(p.id, date, h));
      if (hour !== undefined) return { pitch: p.id, date, hour };
    }
  }
  return null;
}
function recommend() {
  const team = $('#teamType').value, time = $('#timePreference').value, budget = $('#budget').value, date = selectedDate();
  const wanted = team === '5' ? 'خماسي' : team === '7' ? 'سباعي' : '';
  // الملعب المطابق للعدد أولًا، وملعب التدريب بديل للخماسي فقط
  const fits = PITCHES.filter(p => !wanted || p.kind === wanted || (team === '5' && p.kind === 'تدريب'))
    .sort((a, b) => (b.kind === wanted) - (a.kind === wanted) || basePrice(a) - basePrice(b));
  let found = null;
  for (let i = 0; i < 14 && !found; i++) {
    const d = addDays(date, i);
    for (const p of fits) {
      const hour = HOURS.find(h => inPeriod(h, time) && isFree(p.id, d, h) && (budget === 'all' || priceAt(p, h) <= Number(budget)));
      if (hour !== undefined) { found = { pitch: p.id, date: d, hour }; break; }
    }
  }
  const out = $('#matchResult');
  if (!found) { out.innerHTML = '<div class="empty-match">مفيش موعد بالشروط دي خلال أسبوعين. جرّب وقت تاني أو زوّد الميزانية.</div>'; return; }
  const p = pitchOf(found.pitch);
  out.innerHTML = `<div class="recommend-card"><div><b>ترشيحنا ليك: ${p.name}</b><small>${p.kind} · ${dayLabel(found.date)} · ${slotName(found.hour)} · ${money(priceAt(p, found.hour))}${found.date !== date ? ' (أقرب يوم متاح)' : ''}</small></div><button class="btn lime small" id="bookSuggestion">احجز الترشيح ↗</button></div>`;
  $('#bookSuggestion').onclick = () => openBooking(found);
}
function initPitches() {
  const type = new URLSearchParams(location.search).get('type');
  if (type && PITCHES.some(p => p.kind === type)) $('#area').value = type;
  $('#date').value = today();
  ['#date', '#area', '#sortPrices'].forEach(s => ($(s).onchange = refresh));
  $('#findMatch').onclick = recommend;
  $('#compareNow').onclick = comparePitches;
  $('#clearCompare').onclick = () => { compareIds = []; refresh(); };
  $$('[data-period]').forEach(b => (b.onclick = () => { period = b.dataset.period; $$('[data-period]').forEach(x => x.classList.toggle('active', x === b)); refresh(); }));
  $('#onlyFavorites').onclick = e => { favOnly = !favOnly; e.currentTarget.classList.toggle('active', favOnly); e.currentTarget.textContent = favOnly ? '♥ عرض الكل' : '♡ المفضلة فقط'; refresh(); };
  onRender(renderPitches);
}

/* ---------- الرئيسية ---------- */
function countdownText(b) {
  const ms = slotStart(b.date, b.hour) - Date.now();
  if (ms <= 0) return 'الماتش شغال دلوقتي 🔥';
  const d = Math.floor(ms / 864e5), h = Math.floor(ms / 36e5) % 24, m = Math.floor(ms / 6e4) % 60, s = Math.floor(ms / 1000) % 60;
  return `${d ? num(d) + ' يوم ' : ''}${num(h)} س ${num(m)} د ${num(s)} ث`;
}
function renderHome() {
  const free = PITCHES.reduce((n, p) => n + HOURS.filter(h => isFree(p.id, today(), h)).length, 0);
  $('#homeAvailable').textContent = num(free) + ' موعد';
  const b = nextMatch();
  $('#heroLabel').textContent = b ? 'ماتشك الجاي بعد' : 'مواعيد متاحة النهارده';
  $('#availabilityHero').textContent = b ? countdownText(b) : num(free) + ' موعد';
  $('#heroNote').textContent = b ? `${pitchOf(b.pitch).name} · ${slotName(b.hour)}` : 'اختار ملعبك';
  $('#homeMyBookings').textContent = S().user ? num(myBookings().filter(x => x.status !== 'cancelled').length) + ' ماتش' : 'ابدأ أول حجز';
}

/* ---------- حجوزاتي ---------- */
let tab = 'upcoming';
function reschedule(id) {
  const b = S().bookings.find(x => x.id === id);
  if (!b || b.status !== 'confirmed') return;
  const p = pitchOf(b.pitch);
  modal(`<span class="section-kicker">تغيير المعاد</span><h2>${p.name}</h2><p>الحالي: ${dayLabel(b.date)} · ${slotName(b.hour)}</p><label for="newDate">التاريخ الجديد</label><input type="date" id="newDate" min="${today()}" value="${b.date}"><label for="newHour">الساعة</label><select id="newHour"></select><div class="modal-actions"><button class="btn ghost" data-close>رجوع</button><button class="btn primary" id="saveMove">حفظ المعاد</button></div>`);
  const paint = () => {
    const d = $('#newDate').value;
    const opts = validDay(d) ? HOURS.filter(h => isFree(p.id, d, h, id) && !(d === b.date && h === b.hour)) : [];
    $('#newHour').innerHTML = opts.map(h => `<option value="${h}">${slotName(h)} · ${money(priceAt(p, h))}</option>`).join('') || '<option value="">مفيش مواعيد</option>';
    $('#saveMove').disabled = !opts.length;
  };
  $('#newDate').onchange = paint;
  paint();
  $('#saveMove').onclick = () => {
    const date = $('#newDate').value, hour = Number($('#newHour').value);
    const ok = update(s => {
      const x = s.bookings.find(y => y.id === id);
      if (!x || x.status !== 'confirmed' || !isFree(x.pitch, date, hour, id)) return false;
      const coupon = s.coupons.find(c => c.id === x.couponId);
      Object.assign(x, { date, hour }, quote(p, hour, x.extras, coupon ? coupon.percent : 0));
      return true;
    });
    closeModal(); refresh(); toast(ok ? 'اتغير المعاد ✓' : 'المعاد ده مبقاش متاح');
  };
}
function rate(id) {
  const b = S().bookings.find(x => x.id === id);
  if (!b) return;
  let stars = b.rating || 5;
  modal(`<span class="section-kicker">رأيك يهمنا</span><h2>قيّم ${pitchOf(b.pitch).name}</h2><div class="stars">${[1, 2, 3, 4, 5].map(i => `<button data-star="${i}" aria-label="${i} نجوم">★</button>`).join('')}</div><label for="reviewText">تعليق (اختياري)</label><textarea id="reviewText" maxlength="200" rows="3">${esc(b.review)}</textarea><div class="modal-actions"><button class="btn ghost" data-close>رجوع</button><button class="btn primary" id="saveRate">حفظ التقييم</button></div>`);
  const paint = () => $$('[data-star]').forEach(x => x.classList.toggle('on', Number(x.dataset.star) <= stars));
  $$('[data-star]').forEach(x => (x.onclick = () => { stars = Number(x.dataset.star); paint(); }));
  paint();
  $('#saveRate').onclick = () => {
    const text = $('#reviewText').value.trim();
    update(s => { const x = s.bookings.find(y => y.id === id); if (x) { x.rating = stars; x.review = text; } });
    closeModal(); refresh(); toast('شكرًا على تقييمك ★');
  };
}
function renderMine() {
  const profile = $('#profileArea'), box = $('#myBookings');
  if (!S().user) {
    profile.innerHTML = '<div class="profile-empty"><span>👋</span><div><h3>سجّل دخولك الأول</h3><p>عشان نشوف حجوزاتك على الجهاز ده.</p></div><button id="profileLogin" class="btn primary">دخول اللاعب</button></div>';
    $('#profileLogin').onclick = () => openAuth();
    box.innerHTML = '<div class="empty">حجوزاتك هتظهر هنا بعد تسجيل الدخول.</div>';
    $('#loyalty').innerHTML = '';
    return;
  }
  syncLoyalty();
  const mine = myBookings().sort(byTime), u = S().user;
  const attended = mine.filter(b => b.status === 'checked').length, spent = mine.filter(b => b.status === 'checked').reduce((n, b) => n + b.total, 0);
  const rank = attended >= 15 ? '👑 أسطورة' : attended >= 5 ? '🥇 محترف' : attended >= 1 ? '⚡ هداف صاعد' : '🌱 لاعب جديد';
  profile.innerHTML = `<div class="profile-card"><div class="avatar">${esc(u.name.slice(0, 1))}</div><div><small>${rank}</small><h3>${esc(u.name)}</h3><p>${esc(u.phone)}</p></div><span class="member-chip">⚽ ${num(attended)} حضور · ${money(spent)}</span></div>`;
  const step = attended % LOYALTY_EVERY, coupons = couponsFor(u.phone);
  $('#loyalty').innerHTML = `<div class="loyalty"><div><b>🎁 كارت الولاء</b><small>كل ${num(LOYALTY_EVERY)} ماتشات تحضرها = كوبون خصم ٢٥٪</small></div><div class="stamps">${Array.from({ length: LOYALTY_EVERY }, (_, i) => `<i class="${i < step ? 'on' : ''}">⚽</i>`).join('')}</div>${coupons.length ? `<div class="coupon-row">${coupons.map(c => `<span class="coupon"><b>${esc(c.code)}</b> ${num(c.percent)}٪</span>`).join('')}</div>` : ''}</div>`;
  const groups = {
    upcoming: mine.filter(b => b.status === 'confirmed' && !isOver(b) || b.status === 'checked' && !isOver(b)),
    past: mine.filter(b => b.status !== 'cancelled' && isOver(b)).reverse(),
    cancelled: mine.filter(b => b.status === 'cancelled').reverse(),
  };
  $$('[data-mine]').forEach(t => { t.classList.toggle('active', t.dataset.mine === tab); t.querySelector('b').textContent = num(groups[t.dataset.mine].length); });
  box.innerHTML = groups[tab].map(b => {
    const p = pitchOf(b.pitch), over = isOver(b);
    const badge = b.status === 'cancelled' ? `<span class="badge cancel">ملغي${b.refund === false ? ' · العربون غير مسترد' : ''}</span>` : b.status === 'checked' ? '<span class="badge">تم الحضور</span>' : over ? '<span class="badge wait">انتهى</span>' : '<span class="badge">مؤكد</span>';
    const buttons = b.status === 'confirmed' && !isPast(b.date, b.hour)
      ? `<button class="btn lime small" data-act="ticket">التذكرة</button><button class="btn ghost small" data-act="move">تغيير المعاد</button><button class="btn ghost small" data-act="cancel">إلغاء</button>`
      : b.status === 'checked' ? `<button class="btn lime small" data-act="rate">${b.rating ? 'عدّل تقييمك ' + '★'.repeat(b.rating) : 'قيّم الملعب ★'}</button>` : '';
    return `<article class="ticket ${b.status === 'cancelled' ? 'ticket-cancel' : ''}" data-id="${esc(b.id)}"><div class="ticket-date"><b>${num(Number(b.date.slice(8)))}</b><small>${new Intl.DateTimeFormat('ar-EG', { month: 'short' }).format(window.M.parseDay(b.date))}</small></div><div class="ticket-info"><span class="section-kicker">${p.kind}</span><h3>${p.name}</h3><p>🕒 ${dayLabel(b.date)} · ${slotName(b.hour)}</p><p>إجمالي ${money(b.total)} · عربون ${money(b.deposit)} ${badge}</p><small>رقم الحجز ${esc(b.id.slice(0, 8))}${b.series ? ' · حجز ثابت 🔁' : ''}</small></div><div class="ticket-actions">${buttons}<a class="text-link" href="pitches.html">احجز تاني ↗</a></div></article>`;
  }).join('') || `<div class="empty">${tab === 'upcoming' ? 'مفيش ماتشات جاية. احجز ماتشك دلوقتي!' : tab === 'past' ? 'لسه مفيش ماتشات سابقة.' : 'مفيش حجوزات ملغية.'}</div>`;
  setTimeout(() => box.classList.add('settled'), 900);
  $$('[data-act]', box).forEach(btn => (btn.onclick = () => {
    const id = btn.closest('[data-id]').dataset.id, b = S().bookings.find(x => x.id === id);
    if (!b) return;
    if (btn.dataset.act === 'ticket') showTicket(b);
    if (btn.dataset.act === 'move') {
      if (hoursUntil(b) < S().settings.cancelHours) toast('فات ميعاد التعديل لهذا الحجز'); else reschedule(id);
    }
    if (btn.dataset.act === 'rate') rate(id);
    if (btn.dataset.act === 'cancel') {
      const refund = hoursUntil(b) >= S().settings.cancelHours;
      ask('إلغاء الحجز؟', refund ? `العربون (${money(b.deposit)}) هيرجعلك.` : `فاضل أقل من ${num(S().settings.cancelHours)} ساعات، العربون (${money(b.deposit)}) مش هيرجع.`, 'أيوه، الغي الحجز', () => { cancelBooking(id); refresh(); toast('تم إلغاء الحجز'); });
    }
  }));
}

document.addEventListener('DOMContentLoaded', () => {
  if (page === 'pitches') initPitches();
  if (page === 'home') { onRender(renderHome); setInterval(renderHome, 1000); }
  if (page === 'my-bookings') { $$('[data-mine]').forEach(t => (t.onclick = () => { tab = t.dataset.mine; refresh(); })); onRender(renderMine); }
});
})();
