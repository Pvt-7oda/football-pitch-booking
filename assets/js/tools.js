/* ملاعبنا — أدوات الماتش ولعبة ضربات الجزاء */
(() => {
'use strict';
const { $, $$, esc, uid, num, money, latinDigits, clamp, pad, today, update, couponCode, pref, toast, openAuth, celebrate, beep, whatsapp, copy, ask, onRender, page } = window.M;
const S = () => window.M.state;
const load = (k, fallback) => { try { return JSON.parse(pref.get(k)) || fallback; } catch { return fallback; } };
const store = (k, v) => pref.set(k, JSON.stringify(v));
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const lines = v => v.split(/\n|,|،/).map(x => x.trim()).filter(Boolean);

/* ---------- قرعة الفرق ---------- */
let teamsText = '';
function draw() {
  const players = lines($('#players').value).map(line => {
    const m = latinDigits(line).match(/^(.*?)\s+(10|[1-9])$/);
    return m ? { name: line.slice(0, m[1].length).trim(), skill: Number(m[2]) } : { name: line, skill: 5 };
  });
  const count = Number($('#teamCount').value);
  if (players.length < count * 2) { toast(`محتاج ${num(count * 2)} لعيبة على الأقل`); return; }
  const teams = Array.from({ length: count }, () => ({ list: [], skill: 0 }));
  const cap = Math.ceil(players.length / count);
  // الأقوى أولًا للفريق الأضعف، مع خلط المتساويين
  shuffle(players).sort((a, b) => b.skill - a.skill).forEach(p => {
    const t = teams.filter(x => x.list.length < cap).sort((a, b) => a.list.length - b.list.length || a.skill - b.skill)[0];
    t.list.push(p); t.skill += p.skill;
  });
  const names = ['🟢 الفريق الأخضر', '🟠 الفريق البرتقالي', '🔵 الفريق الأزرق', '🟣 الفريق البنفسجي'];
  $('#teamsOut').innerHTML = teams.map((t, i) => `<div class="team-card team-${i}"><h4>${names[i]}<small>قوة ${num(t.skill)}</small></h4><ol>${shuffle(t.list).map((p, j) => `<li>${esc(p.name)}${j === 0 ? ' <b title="الكابتن">©</b>' : ''}</li>`).join('')}</ol></div>`).join('');
  teamsText = teams.map((t, i) => `${names[i]}\n${t.list.map(p => '• ' + p.name).join('\n')}`).join('\n\n');
  $('#teamShare').classList.remove('hidden');
  store('mal3abna.players', $('#players').value);
}

/* ---------- قسمة الحساب ---------- */
function split() {
  const v = id => clamp(latinDigits($(id).value), 0, 1e6, 0);
  const total = v('#splitTotal'), players = Math.max(1, Math.floor(v('#splitPlayers'))), paid = Math.min(v('#splitPaid'), total);
  const each = Math.ceil(total / players), left = total - paid;
  $('#splitResult').innerHTML = `<span>على كل لاعب</span><b class="big">${money(each)}</b><span>العربون المدفوع</span><b>${money(paid)}</b><span>المطلوب عند الملعب</span><b>${money(left)}</b><span>الفكة الزيادة</span><b>${money(each * players - total)}</b>`;
  return `💰 حساب الماتش: ${money(total)}\n👥 ${num(players)} لعيبة\n👈 على كل واحد ${money(each)}`;
}

/* ---------- لوحة النتيجة والتايمر ---------- */
const clock = { left: 30 * 60e3, end: 0, timer: 0 };
const score = [0, 0];
const paintClock = () => {
  const ms = clock.end ? Math.max(0, clock.end - Date.now()) : clock.left;
  const s = Math.ceil(ms / 1000);
  $('#clock').textContent = `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
  if (clock.end && ms === 0) { stopClock(); clock.left = 0; beep(3, 2100, 0.5); toast('صافرة النهاية! 🏁'); }
};
function stopClock() { if (clock.end) clock.left = Math.max(0, clock.end - Date.now()); clock.end = 0; clearInterval(clock.timer); $('#clockStart').textContent = '▶ ابدأ'; }
function toggleClock() {
  if (clock.end) { stopClock(); return; }
  if (!clock.left) resetClock();
  clock.end = Date.now() + clock.left; clock.timer = setInterval(paintClock, 200); $('#clockStart').textContent = '⏸ إيقاف'; beep(1);
}
function resetClock() { stopClock(); clock.left = clamp($('#minutes').value, 1, 120, 30) * 60e3; paintClock(); }

/* ---------- دوري مصغر ---------- */
let league = load('mal3abna.league', null);
function makeLeague(names) {
  const t = [...names]; if (t.length % 2) t.push(null);
  const games = [];
  for (let r = 0; r < t.length - 1; r++) {
    for (let i = 0; i < t.length / 2; i++) { const a = t[i], b = t[t.length - 1 - i]; if (a !== null && b !== null) games.push({ r: r + 1, a: names.indexOf(a), b: names.indexOf(b), x: '', y: '' }); }
    t.splice(1, 0, t.pop());
  }
  return { names, games };
}
function standings() {
  const rows = league.names.map(name => ({ name, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0 }));
  league.games.filter(g => g.x !== '' && g.y !== '').forEach(g => {
    [[rows[g.a], +g.x, +g.y], [rows[g.b], +g.y, +g.x]].forEach(([r, f, a]) => { r.p++; r.gf += f; r.ga += a; if (f > a) { r.w++; r.pts += 3; } else if (f === a) { r.d++; r.pts++; } else r.l++; });
  });
  return rows.sort((a, b) => b.pts - a.pts || (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}
function paintTable() {
  $('#standings').innerHTML = `<table><thead><tr><th>#</th><th>الفريق</th><th>لعب</th><th>ف</th><th>ت</th><th>خ</th><th>فارق</th><th>نقاط</th></tr></thead><tbody>${standings().map((r, i) => `<tr><td>${num(i + 1)}</td><td>${esc(r.name)}</td><td>${num(r.p)}</td><td>${num(r.w)}</td><td>${num(r.d)}</td><td>${num(r.l)}</td><td dir="ltr">${num(r.gf - r.ga)}</td><td><b>${num(r.pts)}</b></td></tr>`).join('')}</tbody></table>`;
}
function paintLeague() {
  $('#leagueArea').classList.toggle('hidden', !league);
  if (!league) return;
  $('#fixtures').innerHTML = league.games.map((g, i) => `<div class="fixture"><small>ج${num(g.r)}</small><span>${esc(league.names[g.a])}</span><input type="number" min="0" max="99" value="${esc(g.x)}" data-g="${i}" data-k="x" aria-label="أهداف ${esc(league.names[g.a])}"><b>-</b><input type="number" min="0" max="99" value="${esc(g.y)}" data-g="${i}" data-k="y" aria-label="أهداف ${esc(league.names[g.b])}"><span>${esc(league.names[g.b])}</span></div>`).join('');
  $$('#fixtures input').forEach(el => (el.oninput = () => { league.games[el.dataset.g][el.dataset.k] = el.value === '' ? '' : String(Math.floor(clamp(el.value, 0, 99, 0))); store('mal3abna.league', league); paintTable(); }));
  paintTable();
}

function initTools() {
  const q = new URLSearchParams(location.search);
  if (q.has('total')) { $('#splitTotal').value = q.get('total'); $('#splitPaid').value = q.get('paid') || 0; $('#splitPlayers').value = q.get('players') || 10; }
  $('#players').value = load('mal3abna.players', '');
  $('#drawBtn').onclick = draw;
  $('#teamCopy').onclick = () => copy(teamsText);
  $('#teamWa').onclick = () => whatsapp(teamsText);
  ['#splitTotal', '#splitPlayers', '#splitPaid'].forEach(s => ($(s).oninput = split));
  $('#splitWa').onclick = () => whatsapp(split());
  split();
  $('#clockStart').onclick = toggleClock;
  $('#clockReset').onclick = () => { score[0] = score[1] = 0; $$('.score b').forEach(b => (b.textContent = num(0))); resetClock(); };
  $('#minutes').onchange = resetClock;
  $('#whistle').onclick = () => beep(1, 2300, 0.45);
  $$('[data-goal]').forEach(b => (b.onclick = () => { const i = Number(b.dataset.goal); score[i] = Math.max(0, score[i] + Number(b.dataset.by)); $('#score' + i).textContent = num(score[i]); if (b.dataset.by === '1') { beep(2, 900, 0.12); celebrate(); } }));
  resetClock();
  $('#leagueBtn').onclick = () => {
    const names = [...new Set(lines($('#leagueTeams').value))];
    if (names.length < 3 || names.length > 8) { toast('اكتب من ٣ لـ ٨ فرق بأسماء مختلفة'); return; }
    const start = () => { league = makeLeague(names); store('mal3abna.league', league); paintLeague(); };
    league ? ask('دوري جديد؟', 'نتائج الدوري الحالي هتتمسح.', 'ابدأ من جديد', start) : start();
  };
  if (league) $('#leagueTeams').value = league.names.join('\n');
  paintLeague();
  const ad = () => `📣 ناقصنا ${num(clamp($('#needCount').value, 1, 20, 1))} لعيبة!\n🧤 المركز: ${$('#needRole').value}\n📍 ${$('#needPitch').value}\n🕒 ${$('#needWhen').value.trim() || 'هنحدد المعاد'}\nاللي جاهز يرد 👇`;
  const paintAd = () => ($('#needPreview').textContent = ad());
  const next = window.M.nextMatch();
  if (next) { $('#needPitch').value = window.M.pitchOf(next.pitch).name; $('#needWhen').value = `${window.M.dayLabel(next.date)} · ${window.M.slotName(next.hour)}`; }
  $$('#need input, #need select').forEach(el => (el.oninput = paintAd));
  $('#needWa').onclick = () => whatsapp(ad());
  $('#needCopy').onclick = () => copy(ad());
  paintAd();
}

/* ---------- ضربات الجزاء ---------- */
function initGame() {
  const canvas = $('#pitchCanvas'), ctx = canvas.getContext('2d');
  const W = 720, H = 460, goal = { x: 120, y: 70, w: 480, h: 200 };
  const spot = { x: 360, y: 400 };
  let shots = [], aim = { x: 360, y: 170 }, anim = null, keeper = { x: 360, y: 205, lean: 0 }, best = Number(pref.get('mal3abna.best', 0));
  const over = () => shots.length >= 5;
  function hud() {
    $('#shotDots').innerHTML = Array.from({ length: 5 }, (_, i) => `<i class="${shots[i] === undefined ? '' : shots[i] ? 'goal-dot' : 'miss-dot'}">${shots[i] === undefined ? '' : shots[i] ? '⚽' : '✕'}</i>`).join('');
    $('#goals').textContent = num(shots.filter(Boolean).length);
    $('#best').textContent = num(best);
  }
  function scene() {
    ctx.fillStyle = '#0d2b3a'; ctx.fillRect(0, 0, W, 150);
    for (let i = 0; i < 90; i++) { ctx.fillStyle = ['#d8ff5f55', '#ffffff33', '#ef925055'][i % 3]; ctx.fillRect((i * 83) % W, 10 + (i * 37) % 55, 5, 5); }
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#1f734e' : '#1a6645'; ctx.fillRect(0, 150 + i * 40, W, 40); }
    ctx.strokeStyle = '#ffffff30'; ctx.lineWidth = 1;
    for (let x = goal.x; x <= goal.x + goal.w; x += 24) { ctx.beginPath(); ctx.moveTo(x, goal.y); ctx.lineTo(x, goal.y + goal.h); ctx.stroke(); }
    for (let y = goal.y; y <= goal.y + goal.h; y += 24) { ctx.beginPath(); ctx.moveTo(goal.x, y); ctx.lineTo(goal.x + goal.w, y); ctx.stroke(); }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 8; ctx.strokeRect(goal.x, goal.y, goal.w, goal.h);
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(spot.x, spot.y + 14, 9, 4, 0, 0, 7); ctx.fill();
  }
  function drawKeeper() {
    ctx.save(); ctx.translate(keeper.x, keeper.y); ctx.rotate(keeper.lean);
    ctx.lineCap = 'round'; ctx.strokeStyle = '#ef9250'; ctx.lineWidth = 16;
    ctx.beginPath(); ctx.moveTo(-48, -38); ctx.lineTo(0, -12); ctx.lineTo(48, -38); ctx.stroke();
    ctx.lineWidth = 30; ctx.beginPath(); ctx.moveTo(0, -18); ctx.lineTo(0, 20); ctx.stroke();
    ctx.strokeStyle = '#102820'; ctx.lineWidth = 13; ctx.beginPath(); ctx.moveTo(-18, 62); ctx.lineTo(0, 28); ctx.lineTo(18, 62); ctx.stroke();
    ctx.fillStyle = '#f1c7a0'; ctx.beginPath(); ctx.arc(0, -50, 17, 0, 7); ctx.fill();
    ctx.fillStyle = '#d8ff5f'; [-52, 52].forEach(x => { ctx.beginPath(); ctx.arc(x, -41, 11, 0, 7); ctx.fill(); });
    ctx.restore();
  }
  function drawBall(x, y, r) { ctx.font = `${r * 2}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('⚽', x, y); }
  function frame(now) {
    scene();
    if (anim) {
      const t = Math.min(1, (now - anim.start) / 520), e = 1 - (1 - t) ** 2;
      keeper.x = 360 + (anim.dive.x - 360) * e; keeper.y = 205 + (anim.dive.y - 205) * e; keeper.lean = (anim.dive.x - 360) / 190 * e;
      drawKeeper();
      drawBall(spot.x + (anim.to.x - spot.x) * e, spot.y + (anim.to.y - spot.y) * e - Math.sin(t * Math.PI) * 40, 24 - 9 * e);
      if (t >= 1) {
        ctx.font = '700 52px "IBM Plex Sans Arabic", Arial'; ctx.fillStyle = anim.goal ? '#d8ff5f' : '#fff'; ctx.textAlign = 'center'; ctx.fillText(anim.message, 360, 340);
        if (!anim.done) { anim.done = true; shots.push(anim.goal); hud(); anim.goal ? beep(2, 880, 0.12) : beep(1, 220, 0.3); setTimeout(finishShot, 850); }
      }
    } else {
      if (!over()) keeper.x = 360 + Math.sin(now / 420) * 34;
      drawKeeper(); drawBall(spot.x, spot.y, 24);
      if (!over()) {
        // دقة التصويب: المؤشر يتهز حول النقطة المختارة
        const wx = aim.x + Math.sin(now / 170) * 26, wy = aim.y + Math.cos(now / 131) * 20;
        ctx.strokeStyle = '#d8ff5f'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(wx, wy, 17, 0, 7); ctx.moveTo(wx - 26, wy); ctx.lineTo(wx + 26, wy); ctx.moveTo(wx, wy - 26); ctx.lineTo(wx, wy + 26); ctx.stroke();
        aim.live = { x: wx, y: wy };
      }
    }
    requestAnimationFrame(frame);
  }
  function shoot() {
    if (anim || over() || !aim.live) return;
    const to = { ...aim.live };
    const guess = Math.random() < 0.42;
    const dive = guess ? { x: to.x + (Math.random() * 90 - 45), y: Math.max(135, Math.min(215, to.y + 25)) } : { x: [210, 360, 510][Math.floor(Math.random() * 3)], y: 140 + Math.random() * 75 };
    const inside = to.x > goal.x + 8 && to.x < goal.x + goal.w - 8 && to.y > goal.y + 8 && to.y < goal.y + goal.h;
    const saved = inside && Math.hypot(to.x - dive.x, (to.y - (dive.y - 20)) * 1.1) < 66;
    anim = { start: performance.now(), to, dive, goal: inside && !saved, message: !inside ? 'برّه المرمى!' : saved ? 'صدّها الحارس 🧤' : 'جووووول!' };
    beep(1, 140, 0.07);
  }
  function finishShot() {
    anim = null; keeper = { x: 360, y: 205, lean: 0 };
    if (over()) end();
  }
  function end() {
    const n = shots.filter(Boolean).length;
    if (n > best) { best = n; pref.set('mal3abna.best', n); }
    hud();
    if (n >= 4) { celebrate(); reward(); } else $('#gameResult').innerHTML = `<b>جبت ${num(n)} من ٥.</b> محتاج ٤ أهداف عشان تكسب كوبون. جرّب تاني!`;
  }
  function reward() {
    const out = $('#gameResult');
    if (!S().user) { out.innerHTML = '<b>كسبت! 🎉</b> سجّل دخولك عشان تاخد الكوبون. <button class="btn lime small" id="claim">دخول واستلام</button>'; $('#claim').onclick = () => openAuth(reward); return; }
    const result = update(s => {
      const mine = s.coupons.find(c => c.source === 'game' && c.owner === s.user.phone && c.day === today());
      if (mine) return { c: mine, fresh: false };
      const c = { id: uid(), code: couponCode('GOAL'), percent: 10, owner: s.user.phone, source: 'game', day: today(), usedBy: [] };
      s.coupons.push(c); return { c, fresh: true };
    });
    out.innerHTML = result.fresh ? `<b>مبروك! 🎉</b> كوبون خصم ١٠٪: <span class="coupon"><b>${esc(result.c.code)}</b></span> هتلاقيه وقت الحجز.` : '<b>لعب جامد!</b> أخدت كوبون النهارده بالفعل، ارجع بكرة.';
  }
  const point = e => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; };
  const move = p => { aim.x = Math.max(100, Math.min(620, p.x)); aim.y = Math.max(55, Math.min(260, p.y)); };
  canvas.onpointerdown = e => { move(point(e)); aim.live = { x: aim.x + Math.sin(performance.now() / 170) * 26, y: aim.y + Math.cos(performance.now() / 131) * 20 }; shoot(); };
  canvas.onpointermove = e => { if (e.pointerType === 'mouse') move(point(e)); };
  canvas.onkeydown = e => {
    const step = { ArrowLeft: [-30, 0], ArrowRight: [30, 0], ArrowUp: [0, -25], ArrowDown: [0, 25] }[e.key];
    if (step) { e.preventDefault(); move({ x: aim.x + step[0], y: aim.y + step[1] }); }
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); shoot(); }
  };
  $('#restart').onclick = () => { if (anim) return; shots = []; $('#gameResult').textContent = 'اضغط على المرمى عشان تشوط.'; hud(); };
  hud();
  requestAnimationFrame(frame);
}

document.addEventListener('DOMContentLoaded', () => {
  if (page === 'tools') initTools();
  if (page === 'game') initGame();
});
})();
