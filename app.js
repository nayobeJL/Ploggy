'use strict';
(() => {
const $ = id => document.getElementById(id);
const MONF = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAY = 864e5, MON = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'], WD = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const CATS = [
  { name: 'Type', tags: ['Pebbles (1)', 'Lumpy (2)', 'Cracked (3)', 'Smooth (4)', 'Soft blobs (5)', 'Mushy (6)', 'Watery (7)'] },
  { name: 'Feel', tags: ['Easy', 'Struggle', 'Pain'] },
  { name: 'Cycle', tags: ['Before period', 'During period', 'After period'] },
  { name: 'Triggers', tags: ['Had caffeine', 'Had dairy', 'Lots of fruit', 'Took Adderall', 'Took fiber', 'Laxative', 'Stool softener', 'Big meal'] },
  { name: 'Life', tags: ['Little water', 'Lots of water', 'Poor sleep', 'Stressed', 'Exercised', 'Traveling', 'Ate late'] }
];
const OLD_TAGS = { pebbles: 'Pebbles (1)', hard: 'Lumpy (2)', normal: 'Smooth (4)', soft: 'Soft blobs (5)', diarrhea: 'Watery (7)', 'on period': 'During period', 'after coffee': 'Had caffeine', 'after meal': 'Big meal' };
const migrateNote = n => n ? n.split(/\s*,\s*/).map(p => OLD_TAGS[p.toLowerCase()] || p).join(', ') : n;
const bristol = t => { const m = /^(.*) \((\d)\)$/.exec(t); return m ? { n: m[2], w: m[1] } : null; };
const tagText = t => { const b = bristol(t); return b ? b.n + ' · ' + b.w : t; };
const TAGS = CATS.flatMap(c => c.tags);
const KEY = 'plog.v1', PREV = 'plog.v1.prev', TMP = 'plog.v1.tmp', SET = 'plog.settings';
const pad = n => String(n).padStart(2, '0');
const todayStr = () => { const d = new Date(); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); };
const nowTime = () => { const d = new Date(); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
const dn = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const fromDn = n => { const d = new Date(n * DAY); return d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate()); };
const fmt = s => { const d = new Date(dn(s) * DAY); return WD[d.getUTCDay()] + ', ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate(); };
const fmtY = s => fmt(s) + ', ' + s.slice(0, 4);
const fmtT = t => { if (!t) return ''; let [h, m] = t.split(':').map(Number); const ap = h < 12 ? 'am' : 'pm'; h = h % 12 || 12; return h + ':' + pad(m) + ap; };
const validDate = s => { if (!/^\d{4}-\d\d-\d\d$/.test(s)) return false; const [y, m, d] = s.split('-').map(Number); const x = new Date(Date.UTC(y, m - 1, d)); return x.getUTCMonth() === m - 1 && x.getUTCDate() === d && y >= 2000 && s <= todayStr(); };
const validEntry = e => e && validDate(e.d) && (e.t === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(e.t)) && typeof e.n === 'string' && e.n.length <= 80 && (e.k === 'bm' || e.k === 'gap') && typeof e.id === 'string' && /^[a-z0-9]{6,30}$/.test(e.id);
const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
const clean = e => { const c = { id: typeof e.id === 'string' && /^[a-z0-9]{6,30}$/.test(e.id) ? e.id : newId(), d: String(e.d || ''), t: String(e.t || ''), n: String(e.n || '').slice(0, 80), k: e.k === 'gap' ? 'gap' : 'bm', u: Math.max(0, Number(e.u) || 0) };
  c.f = typeof e.f === 'string' && e.f.length <= 120 ? e.f : c.d + '|' + c.t + '|' + c.n + '|' + c.k; return c; };
const sortAsc = (a, b) => a.d !== b.d ? (a.d < b.d ? -1 : 1) : ((a.t || '') < (b.t || '') ? -1 : (a.t || '') > (b.t || '') ? 1 : 0);

/* ---------- storage: validated, verified, with last-good copy ---------- */
let entries = [], dels = [], settings = { alert: true, lastBackup: '', lastSync: '' }, recovered = '';
function readKey(k, full) {
  try { const raw = localStorage.getItem(k); if (!raw) return null; const j = JSON.parse(raw); if (!j || j.v !== 1 || !Array.isArray(j.entries)) return null; return full ? j : j.entries; } catch (e) { return null; }
}
const validDel = x => x && typeof x.id === 'string' && /^[a-z0-9]{6,30}$/.test(x.id) && Number(x.u) > 0 && (x.f === undefined || typeof x.f === 'string' && x.f.length <= 120);
function load() {
  let full = readKey(KEY, true), list = full && full.entries;
  dels = full && Array.isArray(full.del) ? full.del.filter(validDel).map(x => ({ id: x.id, u: +x.u, f: x.f || '' })) : [];
  if (!full && localStorage.getItem(KEY)) { list = readKey(PREV); recovered = list ? 'Your saved log was damaged, so the last good copy was restored.' : 'Your saved log was damaged and couldn’t be recovered. Restore from a backup in Settings.'; }
  list = list || [];
  let bad = 0; entries = [];
  for (const e of list) { const c = clean(e); c.n = migrateNote(c.n).slice(0, 80); if (validEntry(c)) entries.push(c); else bad++; }
  if (bad) recovered += (recovered ? ' ' : '') + bad + ' invalid entr' + (bad > 1 ? 'ies were' : 'y was') + ' skipped.';
  try { const s = JSON.parse(localStorage.getItem(SET) || '{}'); settings = { alert: s.alert !== false, lastBackup: typeof s.lastBackup === 'string' ? s.lastBackup : '', lastSync: typeof s.lastSync === 'string' ? s.lastSync : '' }; } catch (e) {}
}
function persist() {
  if (dels.length > 1000) dels = dels.sort((a, b) => b.u - a.u).slice(0, 1000);
  const data = JSON.stringify({ v: 1, saved: Date.now(), entries, del: dels });
  try {
    localStorage.setItem(TMP, data);
    if (localStorage.getItem(TMP) !== data) throw new Error('verify');
    const cur = localStorage.getItem(KEY);
    if (cur && readKey(KEY)) localStorage.setItem(PREV, cur);
    localStorage.setItem(KEY, data);
    localStorage.removeItem(TMP);
    return true;
  } catch (e) { toast('Couldn’t save — your phone’s storage may be full'); return false; }
}
function saveSettings() { try { localStorage.setItem(SET, JSON.stringify(settings)); } catch (e) {} }
const sig = e => e.d + '|' + e.t + '|' + e.n + '|' + e.k;
function commit(mutator, msg, undoFn) {
  const before = entries.slice(), beforeDels = dels.slice(), prev = new Map(before.map(e => [e.id, e]));
  mutator();
  // stamp changes for syncing: new or edited entries get a fresh time, removed ones leave a marker
  const now = Date.now(), ids = new Set();
  entries = entries.map(e => { ids.add(e.id); const p = prev.get(e.id); return !p || sig(p) !== sig(e) ? { ...e, f: p ? p.f : e.f, u: now } : e; });
  before.forEach(e => { if (!ids.has(e.id)) dels.push({ id: e.id, u: now, f: e.f }); });
  dels = dels.filter(x => !ids.has(x.id));
  if (!persist()) { entries = before; dels = beforeDels; render(); return false; }
  render(); if (msg) toast(msg, undoFn); return true;
}

/* ---------- toast ---------- */
let undo = null, tTimer = 0;
function toast(msg, fn) { $('tMsg').textContent = msg; undo = fn || null; $('tUndo').classList.toggle('hide', !fn); $('toast').classList.remove('hide'); clearTimeout(tTimer); tTimer = setTimeout(() => { $('toast').classList.add('hide'); undo = null; }, 6000); }
$('tUndo').onclick = () => { const f = undo; undo = null; $('toast').classList.add('hide'); if (f) f(); };

/* ---------- analysis ---------- */
function analyse() {
  const bm = entries.filter(e => e.k === 'bm').sort(sortAsc);
  const marks = entries.filter(e => e.k === 'gap').map(e => dn(e.d));
  const gaps = []; let covered = 0;
  for (let i = 1; i < bm.length; i++) { const a = dn(bm[i - 1].d), b = dn(bm[i].d); if (marks.some(g => g > a && g <= b)) continue; gaps.push(b - a); covered += b - a; }
  const pos = gaps.filter(g => g > 0).sort((a, b) => a - b);
  const p90 = pos.length >= 10 ? pos[Math.ceil(.9 * pos.length) - 1] : null;
  const gl = []; for (let i = 1; i < bm.length; i++) { const a = dn(bm[i - 1].d), b = dn(bm[i].d); if (b > a && !marks.some(g => g > a && g <= b)) gl.push({ g: b - a, end: b, start: a }); }
  const model = tuneModel(gl);
  return { bm, pos, covered, p90, gl, model };
}
/* ---------- prediction model: recent gaps count more ---------- */
const HALF_LIVES = [90, 180, 365, 0]; // 0 = every gap counts the same
const weigh = (gl, asOf, hl) => gl.filter(x => x.end <= asOf).map(x => ({ g: x.g, w: hl ? Math.pow(.5, (asOf - x.end) / hl) : 1 }));
function nextDays(wl, s, from, n) {
  const base = wl.reduce((a, x) => a + (x.g >= Math.max(s, 1) ? x.w : 0), 0), out = [];
  for (let k = from; k < from + n; k++) out.push(base ? wl.reduce((a, x) => a + (x.g === s + k ? x.w : 0), 0) / base : 0);
  return out;
}
function medianDay(wl) { const p = nextDays(wl, 0, 1, 40); let c = 0; for (let i = 0; i < p.length; i++) { c += p[i]; if (c >= .5) return i + 1; } return null; }
let modelCache = { key: '', model: null };
function tuneModel(gl) {
  const key = gl.length + ':' + (gl.length ? gl[gl.length - 1].end : 0) + ':' + todayStr();
  if (modelCache.key === key) return modelCache.model;
  let best = { hl: 0, hit: -1, n: 0 };
  const tests = gl.slice(-120).filter((x, i, arr) => gl.indexOf(x) >= 15);
  HALF_LIVES.forEach(hl => {
    let hit = 0, n = 0;
    tests.forEach(x => { const wl = weigh(gl, x.start, hl); if (wl.length < 10) return; const d = medianDay(wl); if (d == null) return; n++; if (Math.abs(d - x.g) <= 1) hit++; });
    if (n && (hit / n > best.hit + 0.005 || best.hit < 0)) best = { hl, hit: hit / n, n };
  });
  const model = { hl: best.hl, acc: best.hit, n: best.n };
  modelCache = { key, model }; return model;
}

/* ---------- views ---------- */
let view = 'home', lastView = 'home';
$('seeIns').onclick = () => show('ins');
document.querySelectorAll('.gear').forEach(b => b.onclick = () => { lastView = view; show('set'); });
$('setDone').onclick = () => show(lastView);
document.querySelectorAll('nav button').forEach(b => b.onclick = () => show(b.dataset.v));
function show(v) {
  view = v;
  ['home', 'cal', 'ins', 'set'].forEach(x => $('v-' + x).classList.toggle('hide', x !== v));
  document.querySelector('nav').classList.toggle('hide', v === 'set');
  document.querySelectorAll('nav button').forEach(b => b.dataset.v === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  const el = $('v-' + v); el.classList.remove('view'); void el.offsetWidth; el.classList.add('view');
  scrollTo(0, 0); render();
}

/* ---------- tags ---------- */
const picked = new Set();
let cat = 0;
function renderSeg() {
  $('seg').querySelectorAll('button').forEach(b => b.remove());
  CATS.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === cat);
    b.textContent = c.name; const n = c.tags.filter(t => picked.has(t)).length;
    if (n) { const x = document.createElement('b'); x.textContent = n; b.append(x); }
    b.onclick = () => { if (cat !== i) { cat = i; renderSeg(); renderWheel(); } };
    $('seg').append(b);
  });
  $('segI').style.transform = 'translateX(' + (cat * 100) + '%)';
  $('bLegendBtn').classList.toggle('hide', cat !== 0); if (cat !== 0) $('bLegend').classList.add('hide');
}
function renderWheel() {
  $('wheel').querySelectorAll('.tag').forEach(b => b.remove());
  const tags = CATS[cat].tags, n = tags.length, off = n === 2 ? 90 : 0, size = n >= 7 ? 21 : n >= 5 ? 24 : 26;
  $('wheel').style.setProperty('--sz', size + '%'); $('wheel').style.setProperty('--r', (37 / size * 100).toFixed(0) + '%'); $('wheel').classList.toggle('many', n >= 7);
  tags.forEach((t, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tag'; b.dataset.t = t; const br = bristol(t);
    if (br) { const nb = document.createElement('b'); nb.className = 'bn'; nb.textContent = br.n; const w = document.createElement('span'); w.textContent = br.w; b.append(nb, w); b.classList.add('br'); b.setAttribute('aria-label', 'Type ' + br.n + ', ' + br.w); } else b.textContent = t;
    b.setAttribute('aria-pressed', picked.has(t));
    b.style.setProperty('--a', (off + i * 360 / n) + 'deg'); b.style.setProperty('--d', (i * 60) + 'ms');
    $('wheel').append(b);
  });
}
$('wheel').onclick = e => { const b = e.target.closest('.tag'); if (!b) return; const t = b.dataset.t; picked.has(t) ? picked.delete(t) : picked.add(t); b.setAttribute('aria-pressed', picked.has(t)); renderSeg(); };
renderSeg(); renderWheel();
/* ---------- fidget spin ---------- */
{
  const wh = $('wheel'); let rot = 0, vel = 0, last = null, lastT = 0, moved = 0, raf = 0, down = false, tick = 0, suppress = false;
  const setRot = r => { rot = r; wh.style.setProperty('--rot', rot.toFixed(2) + 'deg');
    const step = Math.floor(rot / 30); if (step !== tick) { tick = step; try { navigator.vibrate && navigator.vibrate(4); } catch (e) {} } };
  const ang = e => { const b = wh.getBoundingClientRect(); return Math.atan2(e.clientY - (b.top + b.height / 2), e.clientX - (b.left + b.width / 2)) * 180 / Math.PI; };
  const coast = () => { vel *= 0.965; setRot(rot + vel); if (Math.abs(vel) > 0.05) raf = requestAnimationFrame(coast); else wh.classList.remove('spinning'); };
  wh.addEventListener('pointerdown', e => { if (e.target.closest('#log')) return; cancelAnimationFrame(raf); down = true; moved = 0; vel = 0; last = ang(e); lastT = performance.now(); });
  wh.addEventListener('pointermove', e => { if (!down) return; const a = ang(e); let d = a - last; if (d > 180) d -= 360; if (d < -180) d += 360;
    moved += Math.abs(d); if (moved > 8 && !wh.classList.contains('spinning')) { wh.classList.add('spinning'); try { wh.setPointerCapture(e.pointerId); } catch (x) {} }
    if (moved > 8) { const now = performance.now(), dt = Math.max(1, now - lastT); vel = vel * 0.5 + (d / dt * 16) * 0.5; setRot(rot + d); lastT = now; }
    last = a; });
  const end = e => { if (!down) return; down = false; if (moved > 8) { suppress = true; setTimeout(() => suppress = false, 50);
      if (performance.now() - lastT > 80) vel = 0; vel = Math.max(-40, Math.min(40, vel));
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches && Math.abs(vel) > 0.3) raf = requestAnimationFrame(coast); else wh.classList.remove('spinning'); } };
  wh.addEventListener('pointerup', end); wh.addEventListener('pointercancel', end);
  wh.addEventListener('click', e => { if (suppress) { e.stopImmediatePropagation(); e.preventDefault(); } }, true);
}

function render() {
  const A = analyse(), { bm, pos, covered, p90 } = A, t = dn(todayStr());
  $('saved').textContent = $('saved2').textContent = $('saved3').textContent = bm.length + (bm.length === 1 ? ' entry' : ' entries');
  setGauge(0, null);
  // ---- home
  const alertEl = $('alert'); alertEl.classList.add('hide');
  if (recovered) { alertEl.textContent = recovered; alertEl.classList.remove('hide'); }
  if (!bm.length) { $('lead').textContent = 'No entries yet'; $('pred').textContent = '—'; $('sub').textContent = 'Import your history in Settings, or tap Log now.'; $('week').innerHTML = ''; }
  else {
    const last = bm[bm.length - 1], s = t - dn(last.d);
    const ago = s === 0 ? 'today' : s === 1 ? 'yesterday' : s + ' days ago';
    if (pos.length < 5) { $('lead').textContent = 'Last entry ' + ago; $('pred').textContent = 'Need more data'; $('sub').textContent = 'Predictions start after 6 entries.'; $('week').innerHTML = ''; }
    else {
      const startK = s === 0 ? 1 : 0, base = pos.filter(g => g >= Math.max(s, 1)).length;
      const wl = weigh(A.gl, t, A.model.hl), probs = nextDays(wl, s, startK, 30);
      const rows = []; let cum = 0, by50 = null;
      probs.forEach((p, i) => { const k = startK + i; cum += p; const d = fromDn(t + k); if (i < 5) rows.push({ d, p, k }); if (by50 == null && cum >= .5) by50 = d; });
      if (base < 3) { $('lead').textContent = 'Last entry ' + ago; $('pred').textContent = 'Longer than usual'; $('sub').textContent = 'This is longer than almost all your past gaps, so the odds below are rough.'; }
      else { $('lead').textContent = 'Most likely next day'; $('pred').textContent = by50 ? (by50 === todayStr() ? 'Today' : fmt(by50)) : 'Hard to say'; $('sub').textContent = '50% chance by then. Last entry ' + ago + (last.t ? ' at ' + fmtT(last.t) : '') + '.'; }
      const mx = Math.max(...rows.map(r => r.p), .01);
      const topP = Math.max(...rows.map(r => r.p));
      requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll('.ring').forEach(r => r.style.setProperty('--p', r.dataset.p))));
      $('week').innerHTML = rows.map(r => { const pc = Math.round(r.p * 100); return '<div><div class="ring' + (r.p === topP && pc ? ' top1' : '') + '" data-p="' + pc + '"><b>' + pc + '%</b></div><strong>' + (r.k === 0 ? 'Today' : r.k === 1 ? 'Tmrw' : fmt(r.d).slice(0, 3)) + '</strong><span>' + MON[+r.d.slice(5, 7) - 1] + ' ' + Number(r.d.slice(8)) + '</span></div>'; }).join('');
    }
    setGauge(s, A);
    if (settings.alert && p90 && s > p90) { alertEl.textContent = (recovered ? recovered + ' ' : '') + 'It’s been ' + s + ' days. That’s longer than 90% of your past gaps (' + p90 + ' days).'; alertEl.classList.remove('hide'); }
    try { if ('setAppBadge' in navigator) (settings.alert && p90 && s > p90) ? navigator.setAppBadge(1) : navigator.clearAppBadge(); } catch (e) {}
  }
  const timed = bm.filter(e => e.t).map(e => { const [h, m] = e.t.split(':').map(Number); return h * 60 + m; }).sort((a, b) => a - b);
  const mm = x => fmtT(pad(Math.floor(x / 60)) + ':' + pad(x % 60));
  { const med = pos.length ? pos[Math.floor((pos.length - 1) / 2)] : 0, wk = bm.filter(e => t - dn(e.d) < 7).length, rec = bm.filter(e => t - dn(e.d) < 90).length / 90 * 7;
    const q = $('qs'); q.textContent = '';
    (bm.length ? [[med ? med + ' days' : '—', 'usual gap'], [String(wk), 'last 7 days'], [rec.toFixed(1) + '/wk', 'last 90 days']] : []).forEach(([v, l]) => { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = v; s.textContent = l; d.append(b, s); q.append(d); });
    $('seeIns').classList.toggle('hide', !bm.length); }
  $('timeHint').textContent = timed.length >= 8 ? 'Usual time: ' + mm(timed[Math.floor(.25 * (timed.length - 1))]) + ' to ' + mm(timed[Math.floor(.75 * (timed.length - 1))]) + ' (middle half of ' + timed.length + ' timed entries).' : 'Time of day: ' + timed.length + ' of 8 timed entries. Log now saves the time, and after 8 you’ll see your usual time.';
  $('alertOn').checked = settings.alert;
  $('syncNote').textContent = (settings.lastSync ? 'Last synced ' + (settings.lastSync === todayStr() ? 'today' : fmtY(settings.lastSync)) + '. ' : '') + 'Send from the device you log on, then receive on the others. Entries, edits and deletes merge without duplicates.';
  $('alertInfo').textContent = p90 ? 'You’ll see a warning on the Home screen and a badge on the app icon (where your phone supports it) after ' + p90 + ' days.' : 'Needs at least 11 entries to set your usual limit.';
  if (settings.lastBackup === '' && entries.length >= 20 || settings.lastBackup && t - dn(settings.lastBackup) > 30 && entries.length) $('bkMsg').textContent = settings.lastBackup ? 'Last backup: ' + fmtY(settings.lastBackup) + '. Time for a new one.' : 'You haven’t saved a backup yet.';
  else if (settings.lastBackup) $('bkMsg').textContent = 'Last backup: ' + fmtY(settings.lastBackup) + '.';
  if (view === 'cal') renderCal();
  if (view === 'ins') { renderStats(A); renderInsights(A); }
}

/* ---------- gauge ---------- */
function setGauge(s, A) {
  const med = A && A.pos.length ? A.pos[Math.floor((A.pos.length - 1) / 2)] : 0;
  const end = A ? (A.p90 || Math.max(med * 2, 7)) : 7;
  const pt = f => { const th = Math.PI * (1 - Math.min(Math.max(f, 0), 1)); return [110 + 90 * Math.cos(th), 110 - 90 * Math.sin(th)]; };
  const f = A ? s / end : 0, [x, y] = pt(f), [ux, uy] = pt(med / end);
  $('arc').setAttribute('stroke-dasharray', (Math.min(f, 1) * 100).toFixed(1) + ' 300'); $('arc').style.visibility = f > 0 ? 'visible' : 'hidden';
  $('dot').setAttribute('cx', x.toFixed(1)); $('dot').setAttribute('cy', y.toFixed(1));
  $('usual').classList.toggle('hide', !med);
  if (med) { $('usual').setAttribute('cx', ux.toFixed(1)); $('usual').setAttribute('cy', uy.toFixed(1)); }
  $('endR').textContent = A && A.p90 ? 'Overdue at ' + A.p90 + ' days' : 'Overdue';
}

/* ---------- calendar ---------- */
let calY, calM, selDay = null;
{ const d = new Date(); calY = d.getFullYear(); calM = d.getMonth(); }
let calMode = 'month', tagFilter = '';
{ const sel = $('tagFilter'); CATS.forEach(c => { const g = document.createElement('optgroup'); g.label = c.name; c.tags.forEach(t => { const o = document.createElement('option'); o.value = t; o.textContent = tagText(t); g.append(o); }); sel.append(g); });
  sel.onchange = () => { tagFilter = sel.value; renderCal(); }; }
const hasTag = (e, t) => e.n && e.n.split(/\s*,\s*/).includes(t);
function filterDays() { if (!tagFilter) return null; const s = new Set(); entries.forEach(e => { if (e.k === 'bm' && hasTag(e, tagFilter)) s.add(e.d); }); return s; }
function filterNote(set, scope) { const n = $('filtNote'); if (!set) { n.classList.add('hide'); return; } const k = [...set].filter(scope).length; n.textContent = k + (k === 1 ? ' day' : ' days') + ' with ' + tagText(tagFilter) + ' here'; n.classList.remove('hide'); }
document.querySelectorAll('#calMode button').forEach(b => b.onclick = () => setMode(b.dataset.m));
function setMode(m) { calMode = m; document.querySelectorAll('#calMode button').forEach(x => x.setAttribute('aria-selected', x.dataset.m === m));
  $('yearCard').classList.toggle('hide', m !== 'year'); $('monthCard').classList.toggle('hide', m !== 'month'); $('dayCard').classList.toggle('hide', m !== 'month'); renderCal(); }
$('prevY').onclick = () => { calY--; renderCal(); };
$('nextY').onclick = () => { calY++; renderCal(); };
function renderYear() {
  const filt = filterDays(); filterNote(filt, d => d.slice(0, 4) === String(calY));
  $('yTitle').textContent = calY;
  const cnt = {}; entries.forEach(e => { if (e.k === 'bm') cnt[e.d] = (cnt[e.d] || 0) + 1; });
  const today = todayStr(), box = $('ygrid'); box.textContent = ''; let total = 0;
  for (let m = 0; m < 12; m++) {
    const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'ym';
    const t = document.createElement('b'); t.textContent = MON[m]; const g = document.createElement('div'); g.className = 'g';
    const first = new Date(calY, m, 1).getDay(), days = new Date(calY, m + 1, 0).getDate(); let n = 0;
    for (let i = 0; i < first; i++) { const x = document.createElement('i'); x.className = 'e'; g.append(x); }
    for (let d = 1; d <= days; d++) { const ds = calY + '-' + pad(m + 1) + '-' + pad(d), x = document.createElement('i');
      if (cnt[ds]) { x.classList.add(filt && !filt.has(ds) ? 'dim' : 'on'); n += cnt[ds]; } if (ds > today) x.classList.add('f'); if (ds === today) x.classList.add('t'); g.append(x); }
    total += n; btn.setAttribute('aria-label', MON[m] + ' ' + calY + ', ' + n + ' entries');
    btn.onclick = () => { calM = m; setMode('month'); };
    btn.append(t, g); box.append(btn);
  }
  $('yNote').textContent = total + (total === 1 ? ' entry' : ' entries') + ' in ' + calY + '. Tap a month to open it.';
}
$('prevM').onclick = () => { calM--; if (calM < 0) { calM = 11; calY--; } renderCal(); };
$('nextM').onclick = () => { calM++; if (calM > 11) { calM = 0; calY++; } renderCal(); };
function renderCal() {
  if (calMode === 'year') { renderYear(); return; }
  $('mTitle').textContent = MON[calM] + ' ' + calY;
  const first = new Date(calY, calM, 1).getDay(), days = new Date(calY, calM + 1, 0).getDate(), today = todayStr();
  const cnt = {}, gapD = new Set(), filt = filterDays();
  entries.forEach(e => { if (e.k === 'bm') cnt[e.d] = (cnt[e.d] || 0) + 1; else gapD.add(e.d); });
  filterNote(filt, d => d.slice(0, 7) === calY + '-' + pad(calM + 1));
  let h = WD.map(w => '<div class="wd">' + w[0] + '</div>').join('');
  for (let i = 0; i < first; i++) h += '<button class="blank" tabindex="-1" aria-hidden="true"></button>';
  for (let d = 1; d <= days; d++) {
    const ds = calY + '-' + pad(calM + 1) + '-' + pad(d), c = cnt[ds] || 0;
    const fd = filt && c && !filt.has(ds);
    const cls = [c ? (fd ? 'dim' : 'on') : '', gapD.has(ds) ? 'gapday' : '', ds === today ? 'today' : '', ds === selDay ? 'sel' : ''].join(' ');
    h += '<button class="' + cls + '" data-d="' + ds + '" aria-label="' + fmtY(ds) + (c ? ', ' + c + ' logged' : '') + '">' + d + (c > 1 ? '<small>×' + c + '</small>' : '') + '</button>';
  }
  $('cal').innerHTML = h;
  renderDay();
}
$('cal').onclick = e => { const b = e.target.closest('button[data-d]'); if (!b) return; selDay = b.dataset.d; closeAdd(); renderCal(); };
function renderDay() {
  const ul = $('dayList'); ul.textContent = ''; renderAddBtn();
  if (!selDay) { $('dayTitle').textContent = 'Tap a day to see or log it'; return; }
  $('dayTitle').textContent = fmtY(selDay);
  const list = entries.filter(e => e.d === selDay).sort(sortAsc);
  if (!list.length) { const li = document.createElement('li'); li.className = 'soft'; li.textContent = 'Nothing logged'; ul.append(li); return; }
  list.forEach(e => {
    const li = document.createElement('li'), sp = document.createElement('span');
    sp.textContent = e.k === 'gap' ? 'Missed logging before this day' : (e.t ? fmtT(e.t) : 'No time') + (e.n ? ' · ' + e.n : '');
    if (e.k === 'gap') sp.className = 'gapmark';
    const acts = document.createElement('div'); acts.className = 'acts';
    if (e.k === 'bm') { const ed = document.createElement('button'); ed.className = 'ed'; ed.textContent = 'Edit'; ed.setAttribute('aria-label', 'Edit ' + sp.textContent); ed.onclick = () => openForm(e); acts.append(ed); }
    const b = document.createElement('button'); b.textContent = 'Delete'; b.setAttribute('aria-label', 'Delete ' + sp.textContent);
    b.onclick = () => { const keep = e; if (editing === keep.id) closeAdd(); commit(() => { entries = entries.filter(x => x.id !== keep.id); }, 'Deleted', () => commit(() => entries.push(keep), 'Restored')); };
    acts.append(b); if (editing === e.id) li.className = 'editing'; li.append(sp, acts); ul.append(li);
  });
}
const aPicked = new Set();
let editing = null;
function closeAdd() { const was = editing; editing = null; $('addForm').classList.add('hide'); $('addBtn').classList.remove('hide'); $('aTime').value = ''; $('aNote').value = ''; aPicked.clear(); if (was) renderDay(); }
function renderAddBtn() {
  const none = !selDay, fut = !none && selDay > todayStr();
  $('addBtn').classList.toggle('hide', none || !$('addForm').classList.contains('hide')); $('addBtn').disabled = fut; $('gapBtn').classList.toggle('hide', none || fut);
  if (none) return;
  $('addBtn').textContent = fut ? 'Can’t log a future day' : '＋ Log ' + (selDay === todayStr() ? 'today' : fmt(selDay));
}
$('addBtn').onclick = () => openForm(null);
function openForm(entry) {
  editing = entry ? entry.id : null; aPicked.clear(); $('aNote').value = ''; $('aTime').value = '';
  if (entry) {
    const parts = entry.n ? entry.n.split(/\s*,\s*/) : [], other = [];
    parts.forEach(p => { const m = TAGS.find(t => t.toLowerCase() === p.toLowerCase()); m ? aPicked.add(m) : p && other.push(p); });
    $('aNote').value = other.join(', '); $('aTime').value = entry.t; $('aDate').value = entry.d; $('aDate').max = todayStr();
  }
  $('aDateWrap').classList.toggle('hide', !entry);
  $('aTitle').textContent = entry ? 'Edit entry' : 'New entry for ' + (selDay === todayStr() ? 'today' : fmt(selDay));
  $('aSave').textContent = entry ? 'Save changes' : 'Save';
  $('addBtn').classList.add('hide'); $('addForm').classList.remove('hide');
  const box = $('aTags'); box.textContent = '';
  CATS.forEach(c => { const l = document.createElement('span'); l.textContent = c.name; box.append(l);
    c.tags.forEach(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = tagText(t); b.setAttribute('aria-pressed', aPicked.has(t)); b.onclick = () => { aPicked.has(t) ? aPicked.delete(t) : aPicked.add(t); b.setAttribute('aria-pressed', aPicked.has(t)); }; box.append(b); }); });
  renderDay(); $('addForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('aCancel').onclick = closeAdd;
$('addForm').onsubmit = ev => { ev.preventDefault();
  const note = $('aNote').value.trim().replace(/,/g, ' ').replace(/\s+/g, ' ');
  const n = [...aPicked, ...(note ? [note] : [])].join(', ').slice(0, 80);
  if (editing) {
    const old = entries.find(x => x.id === editing); if (!old) { closeAdd(); return; }
    const e = clean({ id: old.id, d: $('aDate').value, t: $('aTime').value, n, k: 'bm' });
    if (!validEntry(e)) { toast('Pick a real date, not in the future'); return; }
    const keep = { ...old };
    if (commit(() => { entries = entries.map(x => x.id === keep.id ? e : x); }, 'Saved changes', () => commit(() => { entries = entries.map(x => x.id === keep.id ? keep : x); }, 'Change undone'))) {
      editing = null; if (e.d !== selDay) { selDay = e.d; const d = new Date(dn(e.d) * DAY); calY = d.getUTCFullYear(); calM = d.getUTCMonth(); }
      closeAdd(); renderCal(); }
    return;
  }
  const e = clean({ d: selDay, t: $('aTime').value, n, k: 'bm' });
  if (!validEntry(e)) { toast('Pick a real day, not in the future'); return; }
  if (commit(() => entries.push(e), 'Logged ' + fmt(e.d), () => commit(() => { entries = entries.filter(x => x.id !== e.id); }, 'Removed'))) closeAdd(); };
$('gapBtn').onclick = () => { const e = clean({ d: selDay, t: '', n: '', k: 'gap' }); if (!validEntry(e)) return;
  commit(() => entries.push(e), 'Marked missed logging', () => commit(() => { entries = entries.filter(x => x.id !== e.id); }, 'Removed')); };

/* ---------- stats ---------- */
function renderStats({ bm, pos, covered }) {
  if (!bm.length) { $('stats').innerHTML = ''; $('tagStats').textContent = 'No entries yet.'; return; }
  const t = dn(todayStr()), med = pos.length ? pos[Math.floor((pos.length - 1) / 2)] : 0;
  const perWk = covered ? bm.length / (covered + 1) * 7 : 0, recent = bm.filter(e => t - dn(e.d) < 90).length / 90 * 7, longest = pos.length ? pos[pos.length - 1] : 0;
  $('stats').innerHTML = '<div class="stat s1"><span>usual gap</span><div><b>' + (med || '—') + '</b><span>days between entries</span></div></div>'
    + '<div class="stat s2"><b>' + longest + '</b><span>longest gap, days</span></div>'
    + '<div class="stat s3"><b>' + perWk.toFixed(1) + '</b><span>per week, all time</span></div>'
    + '<div class="stat s4"><span>Last 90 days</span><b>' + recent.toFixed(1) + '<span style="display:inline;font-size:15px;font-weight:600"> a week</span></b></div>';
  const rec = bm.filter(e => t - dn(e.d) < 90), box = $('tagStats'); box.textContent = '';
  const counts = TAGS.map(tag => [tag, rec.filter(e => e.n.toLowerCase().split(/\s*[,/]\s*/).includes(tag.toLowerCase())).length]).filter(x => x[1]);
  if (!counts.length) { box.textContent = 'Tags you pick when logging show up here.'; box.className = 'tagc small soft'; return; }
  box.className = 'tagc';
  counts.sort((a, b) => b[1] - a[1]).forEach(([tag, c]) => { const sp = document.createElement('span'); sp.textContent = tag; const b = document.createElement('b'); b.textContent = c; sp.append(b); box.append(sp); });
}

function bars(el, rows, fmtv) {
  const mx = Math.max(1, ...rows.map(r => r[1])); el.textContent = '';
  rows.forEach(([lab, v]) => {
    const d = document.createElement('div'); d.className = 'ibr';
    const a = document.createElement('span'); a.textContent = lab;
    const t = document.createElement('div'); t.className = 't'; const i = document.createElement('i'); t.append(i);
    const b = document.createElement('b'); b.textContent = fmtv ? fmtv(v) : v;
    d.append(a, t, b); el.append(d);
    requestAnimationFrame(() => requestAnimationFrame(() => { i.style.width = (v / mx * 100) + '%'; }));
  });
}
let insYear = new Date().getFullYear();
$('insPrevY').onclick = () => { insYear--; render(); };
$('insNextY').onclick = () => { if (insYear < new Date().getFullYear()) { insYear++; render(); } };
function yearStats(bm, y) {
  const marks = entries.filter(e => e.k === 'gap').map(e => dn(e.d));
  const list = bm.filter(e => e.d.slice(0, 4) === String(y));
  const t = dn(todayStr()), start = Math.max(dn(y + '-01-01'), bm.length ? dn(bm[0].d) : 0), end = Math.min(dn(y + '-12-31'), t);
  const span = Math.max(0, end - start + 1);
  const gaps = []; let cov = 0; for (let i = 1; i < list.length; i++) { const a = dn(list[i - 1].d), b = dn(list[i].d); if (marks.some(g => g > a && g <= b)) continue; cov += b - a; if (b > a) gaps.push(b - a); }
  gaps.sort((a, b) => a - b);
  const months = Array.from({ length: 12 }, (_, m) => list.filter(e => +e.d.slice(5, 7) === m + 1).length);
  return { list, span, perWk: cov ? list.length / (cov + 1) * 7 : 0, med: gaps.length ? gaps[Math.floor((gaps.length - 1) / 2)] : 0, longest: gaps.length ? gaps[gaps.length - 1] : 0, months };
}
function renderYearOverview(bm) {
  const y = insYear, S = yearStats(bm, y), P = yearStats(bm, y - 1);
  $('insY').textContent = y + ' overview';
  $('insNextY').disabled = y >= new Date().getFullYear(); $('insPrevY').disabled = !bm.length || y <= +bm[0].d.slice(0, 4);
  const yo = $('yo'); yo.textContent = '';
  [[String(S.list.length), 'entries'], [S.perWk.toFixed(1), 'per week'], [S.med ? S.med + ' days' : '—', 'usual gap'], [S.longest ? S.longest + ' days' : '—', 'longest gap']].forEach(([v, l]) => { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = v; s.textContent = l; d.append(b, s); yo.append(d); });
  const box = $('yMonths'); box.textContent = ''; const mx = Math.max(1, ...S.months), hi = S.months.indexOf(Math.max(...S.months));
  S.months.forEach((n, m) => { const c = document.createElement('div'), b = document.createElement('b'), i = document.createElement('i'), l = document.createElement('span');
    b.textContent = n || ''; l.textContent = MON[m][0]; if (m === hi && n) i.className = 'hi'; i.dataset.h = n / mx * 80; c.append(b, i, l); box.append(c); });
  requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('i').forEach(i => { i.style.height = Math.max(3, +i.dataset.h) + 'px'; })));
  const now = new Date(), lastM = y === now.getFullYear() ? now.getMonth() : 11;
  const firstM = bm.length && +bm[0].d.slice(0, 4) === y ? +bm[0].d.slice(5, 7) - 1 : 0;
  let note = '';
  if (S.list.length) {
    const missing = entries.some(e => e.k === 'gap' && e.d.slice(0, 4) === String(y));
    const act = S.months.map((n, m) => [n, m]).filter(([n, m]) => m >= firstM && m <= lastM && (n > 0 || !missing));
    const best = act.reduce((a, b) => b[0] > a[0] ? b : a), low = act.reduce((a, b) => b[0] < a[0] ? b : a);
    note = 'Busiest month: ' + MON[best[1]] + ' (' + best[0] + '). Quietest: ' + MON[low[1]] + ' (' + low[0] + ').';
    if (P.list.length && P.perWk) { const ch = (S.perWk - P.perWk) / P.perWk * 100; note += ' Your pace is ' + (Math.abs(ch) < 5 ? 'about the same as' : Math.round(Math.abs(ch)) + '% ' + (ch > 0 ? 'higher than' : 'lower than')) + ' ' + (y - 1) + '.'; }
    if (missing) note += ' Some stretches weren’t logged, so a few months may look low.';
  } else note = 'No entries in ' + y + '.';
  $('yoNote').textContent = note;
}
function renderWrap(bm) {
  const now = new Date(); let y = now.getFullYear(), m = now.getMonth(), soFar = true;
  if (now.getDate() <= 3) { m--; if (m < 0) { m = 11; y--; } soFar = false; }
  const key = y + '-' + pad(m + 1), list = bm.filter(e => e.d.slice(0, 7) === key);
  const pk = m === 0 ? (y - 1) + '-12' : y + '-' + pad(m), prev = bm.filter(e => e.d.slice(0, 7) === pk).length;
  $('wrapKicker').textContent = soFar ? 'Your month so far' : 'Ploggy wrapped';
  $('wrapTitle').textContent = MONF[m] + ' in plops';
  const grid = $('wrapGrid'); grid.textContent = '';
  const tagsOf = e => e.n ? e.n.split(/\s*,\s*/) : [];
  const cnt = {}; list.forEach(e => tagsOf(e).forEach(t => { if (TAGS.includes(t)) cnt[t] = (cnt[t] || 0) + 1; }));
  const topTag = Object.entries(cnt).filter(([t]) => !bristol(t)).sort((a, b) => b[1] - a[1])[0];
  const topType = Object.entries(cnt).filter(([t]) => bristol(t)).sort((a, b) => b[1] - a[1])[0];
  const dw = [0, 0, 0, 0, 0, 0, 0]; list.forEach(e => dw[new Date(dn(e.d) * DAY).getUTCDay()]++);
  const topDay = dw.indexOf(Math.max(...dw));
  const FULL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  const cells = [[String(list.length), 'plops' + (prev ? ' (' + (list.length >= prev ? '+' : '') + (list.length - prev) + ' vs ' + MON[(m + 11) % 12] + ')' : '')], [list.length ? FULL[topDay] : '—', 'favorite day'], [topType ? 'Type ' + bristol(topType[0]).n : '—', topType ? 'most common type' : 'no types logged'], [topTag ? topTag[0] : '—', topTag ? 'top tag (' + topTag[1] + '×)' : 'no tags logged']];
  cells.forEach(([v, l]) => { const d = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span'); b.textContent = v; s.textContent = l; d.append(b, s); grid.append(d); });
  const fun = list.length === 0 ? 'Nothing logged yet this month. The calf is waiting.' : list.length >= 12 ? 'A very regular month. The calf is proud.' : list.length >= 6 ? 'Steady rhythm. Keep it moo-ving.' : 'A quieter month. Water and fiber might help things along.';
  $('wrapFun').textContent = fun;
}
function renderPatterns(A) {
  renderWrap(A.bm);
  const { bm, gl } = A, box = $('patterns'); box.textContent = '';
  const gapAt = new Map(); gl.forEach(x => gapAt.set(x.end, x.g));
  const allG = gl.map(x => x.g), avg = a => a.reduce((s, v) => s + v, 0) / (a.length || 1), base = avg(allG);
  const tagsOf = e => e.n ? e.n.split(/\s*,\s*/) : [];
  const rows = [];
  TAGS.filter(t => !bristol(t)).forEach(t => {
    const hits = bm.filter(e => tagsOf(e).includes(t)), g = hits.map(e => gapAt.get(dn(e.d))).filter(v => v != null);
    if (g.length < 3) return;
    const diff = avg(g) - base, ty = hits.map(e => tagsOf(e).map(bristol).find(Boolean)).filter(Boolean).map(b => +b.n);
    rows.push({ t, n: hits.length, diff, gap: avg(g), ty: ty.length >= 3 ? avg(ty) : null });
  });
  rows.sort((a, b) => Math.abs(b.diff) - Math.abs(a.diff));
  rows.slice(0, 8).forEach(r => {
    const d = document.createElement('div'); d.className = 'pat';
    const l = document.createElement('div'), b = document.createElement('b'), s = document.createElement('span');
    b.textContent = r.t; s.textContent = 'Came after ' + r.gap.toFixed(1) + ' days on average · ' + r.n + ' times' + (r.ty ? ' · usually type ' + Math.round(r.ty) : '');
    l.append(b, s);
    const tag = document.createElement('i'); const ad = Math.abs(r.diff);
    tag.textContent = ad < .3 ? 'No change' : ad.toFixed(1) + ' days ' + (r.diff < 0 ? 'sooner' : 'later');
    d.append(l, tag); box.append(d);
  });
  $('patNote').textContent = rows.length ? 'Compared with your usual wait of ' + base.toFixed(1) + ' days between entries. A pattern isn’t proof of a cause, and a few entries can be misleading.' : 'Patterns show up here once you’ve used a tag at least 3 times. Tag your logs and check back in a few weeks.';
  // Bristol distribution
  const t = dn(todayStr()), rec = bm.filter(e => t - dn(e.d) < 90), cnt = [0, 0, 0, 0, 0, 0, 0];
  rec.forEach(e => tagsOf(e).forEach(x => { const br = bristol(x); if (br) cnt[+br.n - 1]++; }));
  const total = cnt.reduce((a, v) => a + v, 0);
  bars($('bristolBars'), CATS[0].tags.map((x, i) => [String(i + 1) + ' ' + bristol(x).w.split(' ')[0], cnt[i]]));
  $('bristolNote').textContent = total ? Math.round((cnt[2] + cnt[3]) / total * 100) + '% were type 3–4, the ideal range. ' + Math.round((cnt[0] + cnt[1]) / total * 100) + '% were hard (1–2) and ' + Math.round((cnt[4] + cnt[5] + cnt[6]) / total * 100) + '% were loose (5–7).' : 'Pick a type when you log to see this.';
  // accuracy
  const m = A.model;
  $('accPct').textContent = m.n ? Math.round(m.acc * 100) + '%' : '—';
  $('accText').textContent = m.n ? 'within a day of the right day' : 'not enough history yet';
  $('accNote').textContent = m.n ? 'Tested on your last ' + m.n + ' entries, predicting each one using only the data before it. ' + (m.hl ? 'Recent gaps count more (they lose half their weight every ' + (m.hl >= 365 ? 'year' : m.hl >= 180 ? '6 months' : '3 months') + '), which tested best for you.' : 'Every gap counts equally, which tested best for you.') : 'Accuracy shows once you have about 25 entries.';
}
function renderInsights({ bm, pos }) {
  renderPatterns(arguments[0]);
  renderYearOverview(bm);
  if (!bm.length) { ['gapBars', 'months', 'dow'].forEach(id => $(id).textContent = ''); $('gapNote').textContent = 'No entries yet.'; $('dowNote').textContent = ''; $('todNote').textContent = ''; return; }
  const cnt = {}; pos.forEach(g => { const k = Math.min(g, 8); cnt[k] = (cnt[k] || 0) + 1; });
  bars($('gapBars'), Array.from({ length: 8 }, (_, i) => [(i + 1 === 8 ? '8+' : i + 1) + (i ? ' days' : ' day'), cnt[i + 1] || 0]));
  const within = pos.filter(g => g <= 3).length / (pos.length || 1), wk = pos.filter(g => g >= 7).length / (pos.length || 1);
  $('gapNote').textContent = Math.round(within * 100) + '% of the time it’s 3 days or less. A week or more happens ' + Math.round(wk * 100) + '% of the time.';
  // months
  const now = new Date(), box = $('months'); box.textContent = '';
  for (let k = 5; k >= 0; k--) {
    const d = new Date(now.getFullYear(), now.getMonth() - k, 1), key = d.getFullYear() + '-' + pad(d.getMonth() + 1);
    const days = k === 0 ? now.getDate() : new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
    const n = bm.filter(e => e.d.slice(0, 7) === key).length, rate = n / days * 7;
    const c = document.createElement('div'); const b = document.createElement('b'); b.textContent = rate.toFixed(1);
    const i = document.createElement('i'); const l = document.createElement('span'); l.textContent = MON[d.getMonth()];
    c.append(b, i, l); box.append(c); i.dataset.r = rate;
  }
  const mr = Math.max(.1, ...[...box.querySelectorAll('i')].map(i => +i.dataset.r));
  requestAnimationFrame(() => requestAnimationFrame(() => box.querySelectorAll('i').forEach(i => { i.style.height = Math.max(6, i.dataset.r / mr * 96) + 'px'; })));
  // day of week (distinct days)
  const days = [...new Set(bm.map(e => e.d))], dw = [0, 0, 0, 0, 0, 0, 0];
  days.forEach(s => dw[new Date(dn(s) * DAY).getUTCDay()]++);
  const order = [1, 2, 3, 4, 5, 6, 0];
  bars($('dow'), order.map(i => [WD[i], dw[i]]));
  const top = order.reduce((a, i) => dw[i] > dw[a] ? i : a, 1), low = order.reduce((a, i) => dw[i] < dw[a] ? i : a, 1);
  const FULL = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays'];
  $('dowNote').textContent = 'Most often on ' + FULL[top] + ', least on ' + FULL[low] + '. The difference is ' + (dw[top] - dw[low] <= days.length * .05 ? 'small, so the day of the week isn’t a strong pattern for you.' : 'noticeable.');
  const timed = bm.filter(e => e.t).map(e => { const [h, m] = e.t.split(':').map(Number); return h * 60 + m; }).sort((a, b) => a - b);
  const mm = x => fmtT(pad(Math.floor(x / 60)) + ':' + pad(x % 60));
  $('todNote').textContent = timed.length >= 8 ? 'Usually between ' + mm(timed[Math.floor(.25 * (timed.length - 1))]) + ' and ' + mm(timed[Math.floor(.75 * (timed.length - 1))]) + ', based on ' + timed.length + ' timed entries.' : timed.length + ' of 8 timed entries so far. Every Log now saves the time, and your usual time shows here after 8.';
}

const SAYS = ['Moo-velous!', 'Plop logged!', 'Udderly done!', 'Nice one!', 'Way to go!', 'Smooth moo-ve!', 'Got it!', 'Holy cow!'];
function calfPop() { const p = $('calfPop'); $('calfSay').textContent = SAYS[Math.floor(Math.random() * SAYS.length)]; p.classList.remove('hide'); p.style.animation = 'none'; void p.offsetWidth; p.style.animation = ''; clearTimeout(calfPop.t); calfPop.t = setTimeout(() => p.classList.add('hide'), 1900); }
/* ---------- log now ---------- */
let lastLog = 0;
$('bLegendBtn').onclick = () => $('bLegend').classList.toggle('hide');
$('noteBtn').onclick = () => { $('noteBtn').classList.add('hide'); $('note').classList.remove('hide'); $('note').focus(); };

$('log').onclick = () => {
  if (Date.now() - lastLog < 4000) { toast('Already logged a moment ago'); return; }
  const free = $('note').value.trim().replace(/,/g, ' ');
  const n = [...picked, ...(free ? [free] : [])].join(', ').slice(0, 80);
  const e = clean({ d: todayStr(), t: nowTime(), n, k: 'bm' });
  if (commit(() => entries.push(e), 'Logged ' + fmtT(e.t), () => commit(() => { entries = entries.filter(x => x.id !== e.id); }, 'Removed'))) {
    calfPop(); lastLog = Date.now(); const lb = $('log'); lb.classList.remove('done'); void lb.offsetWidth; lb.classList.add('done'); $('note').value = ''; $('note').classList.add('hide'); $('noteBtn').classList.remove('hide'); picked.clear(); renderSeg(); renderWheel();
  }
};

/* ---------- settings ---------- */
$('alertOn').onchange = () => { settings.alert = $('alertOn').checked; saveSettings(); render(); };
$('ics').onclick = () => {
  const A = analyse(); if (!A.bm.length || !A.p90) { toast('Needs at least 11 entries first'); return; }
  const due = fromDn(dn(A.bm[A.bm.length - 1].d) + A.p90 + 1), d = due.replace(/-/g, ''), nx = fromDn(dn(due) + 1).replace(/-/g, '');
  const now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ploggy//EN', 'BEGIN:VEVENT', 'UID:' + newId() + '@ploggy', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + nx, 'SUMMARY:Ploggy check-in', 'DESCRIPTION:Longer than your usual gap. Open Ploggy to log or check.', 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Ploggy check-in', 'TRIGGER:PT9H', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  saveFile('ploggy-reminder.ics', ics, 'text/calendar');
};
function saveFile(name, text, type) {
  const file = new File([text], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file], title: name }).catch(() => {}); return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}
function backupText() {
  return 'Ploggy backup ' + todayStr() + '\n' + entries.slice().sort(sortAsc).map(e => { const [y, m, d] = e.d.split('-'); return e.k === 'gap' ? '(Forgot to write)' : m + '/' + d + '/' + y + (e.t ? ' ' + fmtT(e.t) : '') + (e.n ? ' (' + e.n + ')' : ''); }).join('\n') + '\n';
}
function markBackup() { settings.lastBackup = todayStr(); saveSettings(); render(); }
$('share').onclick = () => { if (!entries.length) { toast('Nothing to back up yet'); return; } saveFile('ploggy-backup-' + todayStr() + '.txt', backupText(), 'text/plain'); markBackup(); };
$('cp').onclick = async () => { try { await navigator.clipboard.writeText(backupText()); markBackup(); toast('Backup copied'); } catch (e) { toast('Copy was blocked. Use Save backup.'); } };
let wipeArmed = 0;
$('wipe').onclick = () => {
  if (Date.now() - wipeArmed > 5000) { wipeArmed = Date.now(); $('wipe').textContent = 'Tap again to erase ' + entries.length + ' entries'; setTimeout(() => { $('wipe').textContent = 'Erase all entries on this phone'; }, 5000); return; }
  const keep = entries.slice(); wipeArmed = 0; $('wipe').textContent = 'Erase all entries on this phone';
  commit(() => { entries = []; }, 'All entries erased', () => commit(() => { entries = keep; }, 'Restored')); dels = []; persist();
};

/* ---------- import ---------- */
let plan = null;
function parse(text) {
  const out = [], probs = []; let pendingGap = false;
  text.trim().split(/\r?\n/).forEach((raw, i) => {
    const line = raw.replace(/^\s*(?:[-*•]\s*)?(?:\[[ xX]?\]\s*)?/, '').trim();
    if (!line || /^plog(gy)?( backup.*)?$/i.test(line)) return;
    if (/forgot|missed|gap/i.test(line) && !/\d{1,2}\/\d{1,2}\/\d{2,4}/.test(line)) { pendingGap = true; return; }
    const m = line.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})\b\s*(.*)$/) || line.match(/^(\d{4})-(\d\d)-(\d\d)\b\s*(.*)$/);
    if (!m) { probs.push('Line ' + (i + 1) + ': “' + line.slice(0, 30) + '” isn’t a date'); return; }
    let y, mo, d, rest;
    if (m[1].length === 4) { y = +m[1]; mo = +m[2]; d = +m[3]; } else { mo = +m[1]; d = +m[2]; y = +m[3]; if (y < 100) y += 2000; }
    rest = m[4];
    const ds = y + '-' + pad(mo) + '-' + pad(d);
    let t = ''; const tm = rest.match(/\b(\d{1,2}):(\d\d)\s*([ap]\.?m\.?)?/i);
    if (tm) { let h = +tm[1]; const ap = (tm[3] || '').toLowerCase(); if (ap.startsWith('p') && h < 12) h += 12; if (ap.startsWith('a') && h === 12) h = 0; if (h < 24 && +tm[2] < 60) t = pad(h) + ':' + tm[2]; rest = rest.replace(tm[0], ''); }
    let nr = rest.trim(); if (/^\(.*\)$/.test(nr)) nr = nr.slice(1, -1); else nr = nr.replace(/^\(+/, '');
    const n = migrateNote(nr.replace(/\s+/g, ' ').trim()).slice(0, 80);
    if (!validDate(ds)) { probs.push('Line ' + (i + 1) + ': ' + line.slice(0, 20) + ' — ' + (ds > todayStr() ? 'date is in the future' : 'not a real date')); return; }
    if (pendingGap) { const prev = out.filter(e => e.k === 'bm').pop(); if (prev) out.push(clean({ d: fromDn(dn(prev.d) + 1), t: '', n: '', k: 'gap' })); pendingGap = false; }
    out.push(clean({ d: ds, t, n, k: 'bm' }));
  });
  return { out, probs };
}
$('check').onclick = () => {
  if (/PLOGGY1\./.test($('paste').value)) { $('syncBox').classList.remove('hide'); $('syncPaste').value = $('paste').value; $('paste').value = ''; checkSync($('syncPaste').value); $('syncBox').scrollIntoView({ block: 'center' }); return; }
  const { out, probs } = parse($('paste').value);
  const have = {}; entries.forEach(e => { const k = e.k + '|' + e.d; have[k] = (have[k] || 0) + 1; });
  const seen = {}; plan = out.filter(e => { const k = e.k + '|' + e.d; seen[k] = (seen[k] || 0) + 1; return seen[k] > (have[k] || 0); });
  const nb = plan.filter(e => e.k === 'bm').length, ng = plan.length - nb, skip = out.length - plan.length;
  const pv = $('preview'); pv.textContent = '';
  const p = document.createElement('p'); p.textContent = 'Found ' + out.filter(e => e.k === 'bm').length + ' entries. Will add ' + nb + (ng ? ' and ' + ng + ' missed-logging gap' + (ng > 1 ? 's' : '') : '') + (skip ? '; ' + skip + ' already here will be skipped' : '') + '.'; pv.append(p);
  if (probs.length) { const q = document.createElement('p'); q.id = 'prob'; q.textContent = probs.length + ' line' + (probs.length > 1 ? 's' : '') + ' skipped: ' + probs.slice(0, 6).join(' · ') + (probs.length > 6 ? ' …' : ''); pv.append(q); }
  $('doImp').classList.toggle('hide', !plan.length);
};
$('doImp').onclick = () => {
  if (!plan || !plan.length) return; const add = plan; plan = null;
  const ids = new Set(add.map(e => e.id));
  if (commit(() => { entries = entries.concat(add); }, 'Imported ' + add.filter(e => e.k === 'bm').length + ' entries', () => commit(() => { entries = entries.filter(e => !ids.has(e.id)); }, 'Import undone'))) {
    $('paste').value = ''; $('preview').textContent = 'Saved ' + add.filter(e => e.k === 'bm').length + ' entries.'; $('doImp').classList.add('hide');
  }
};

/* ---------- doctor report ---------- */
let pdfLib = null;
function loadPdf() { if (pdfLib) return pdfLib; pdfLib = new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'jspdf.umd.min.js'; s.onload = () => ok(window.jspdf.jsPDF); s.onerror = () => { pdfLib = null; no(new Error('load')); }; document.head.append(s); }); return pdfLib; }
async function makeReport(days) {
  const jsPDF = await loadPdf(), doc = new jsPDF({ unit: 'pt', format: 'letter' });
  const W = 612, M = 48, t = dn(todayStr()), from = t - days + 1;
  const all = analyse(), bm = all.bm.filter(e => dn(e.d) >= from), marks = entries.filter(e => e.k === 'gap' && dn(e.d) >= from);
  const tagsOf = e => e.n ? e.n.split(/\s*,\s*/) : [];
  const gaps = all.gl.filter(x => x.end >= from).map(x => x.g), sorted = gaps.slice().sort((a, b) => a - b);
  const med = sorted.length ? sorted[Math.floor((sorted.length - 1) / 2)] : null, longest = sorted.length ? sorted[sorted.length - 1] : null;
  const COCOA = [59, 36, 32], ROSE = [231, 163, 174], SOFT = [107, 85, 80];
  let y = M;
  const line = (txt, size = 10, bold = false, col = [0, 0, 0], x = M) => { doc.setFont('helvetica', bold ? 'bold' : 'normal'); doc.setFontSize(size); doc.setTextColor(...col); doc.text(txt, x, y); };
  const need = h => { if (y + h > 792 - M) { doc.addPage(); y = M; } };
  const longFmt = s => { const d = new Date(dn(s) * DAY); return MON[d.getUTCMonth()] + ' ' + d.getUTCDate() + ', ' + d.getUTCFullYear(); };
  // header
  doc.setFillColor(...ROSE); doc.rect(0, 0, W, 6, 'F');
  line('Bowel movement log summary', 20, true, COCOA); y += 18;
  line(longFmt(fromDn(from)) + ' to ' + longFmt(todayStr()) + ' (' + days + ' days)  -  self-recorded with Ploggy', 10, false, SOFT); y += 26;
  // key numbers
  const perWk = bm.length / days * 7, longGaps = gaps.filter(g => g >= 4).length;
  const stats = [[String(bm.length), 'bowel movements'], [perWk.toFixed(1), 'per week'], [med ? med + ' days' : '-', 'typical time between'], [longest ? longest + ' days' : '-', 'longest gap']];
  stats.forEach(([v, l], i) => { const x = M + i * ((W - 2 * M) / 4); doc.setFont('helvetica', 'bold'); doc.setFontSize(18); doc.setTextColor(...COCOA); doc.text(v, x, y); doc.setFont('helvetica', 'normal'); doc.setFontSize(9); doc.setTextColor(...SOFT); doc.text(l, x, y + 13); });
  y += 32;
  line('Gaps of 4 days or more: ' + longGaps + '.' + (marks.length ? ' Some days in this period were not logged, so counts may be low.' : ''), 10); y += 26;
  // weekly bars
  line('Bowel movements per week', 12, true, COCOA); y += 10;
  const weeks = Math.ceil(days / 7), wc = Array(weeks).fill(0); bm.forEach(e => { const w = Math.floor((dn(e.d) - from) / 7); if (w >= 0 && w < weeks) wc[w]++; });
  const cw = (W - 2 * M) / weeks, mx = Math.max(1, ...wc), ch = 70;
  wc.forEach((n, i) => { const h = n / mx * ch, x = M + i * cw; doc.setFillColor(...(n ? ROSE : [240, 228, 226])); doc.rect(x + 2, y + ch - Math.max(h, 1.5), cw - 4, Math.max(h, 1.5), 'F'); doc.setFontSize(8); doc.setTextColor(...COCOA); if (n) doc.text(String(n), x + cw / 2, y + ch - h - 3, { align: 'center' }); });
  y += ch + 12; doc.setFontSize(8); doc.setTextColor(...SOFT); doc.text('week of ' + longFmt(fromDn(from)), M, y); doc.text('this week', W - M, y, { align: 'right' }); y += 26;
  // Bristol
  const bc = [0, 0, 0, 0, 0, 0, 0]; bm.forEach(e => tagsOf(e).forEach(x => { const b = bristol(x); if (b) bc[+b.n - 1]++; })); const bt = bc.reduce((a, v) => a + v, 0);
  line('Stool type (Bristol Stool Scale)', 12, true, COCOA); y += 16;
  if (bt) { const names = CATS[0].tags.map(x => bristol(x).w); bc.forEach((n, i) => { line('Type ' + (i + 1) + ' - ' + names[i], 10, false, [0, 0, 0]); doc.setFillColor(...ROSE); doc.rect(M + 150, y - 8, (W - 2 * M - 200) * n / Math.max(1, ...bc), 9, 'F'); line(String(n), 10, true, COCOA, W - M - 20); y += 15; });
    line(Math.round((bc[0] + bc[1]) / bt * 100) + '% hard (1-2), ' + Math.round((bc[2] + bc[3]) / bt * 100) + '% normal (3-4), ' + Math.round((bc[4] + bc[5] + bc[6]) / bt * 100) + '% loose (5-7), out of ' + bt + ' typed entries.', 9, false, SOFT); y += 24; }
  else { line('No stool types recorded in this period.', 10, false, SOFT); y += 24; }
  // symptoms and factors
  const groups = CATS.slice(1).map(c => [c.name === 'Feel' ? 'How it felt' : c.name === 'Triggers' ? 'Possible triggers' : c.name === 'Cycle' ? 'Menstrual cycle' : 'Lifestyle', c.tags.map(x => [x, bm.filter(e => tagsOf(e).includes(x)).length]).filter(x => x[1])]).filter(g => g[1].length);
  need(40); line('Symptoms and factors noted', 12, true, COCOA); y += 16;
  if (groups.length) groups.forEach(([name, list]) => { need(16); line(name + ':', 10, true); line(list.map(([x, n]) => x + ' (' + n + ')').join(', '), 10, false, [0, 0, 0], M + 110); y += 15; });
  else { line('None recorded in this period.', 10, false, SOFT); y += 15; }
  y += 14;
  // day by day
  need(40); line('Day-by-day log', 12, true, COCOA); y += 16;
  const rows = entries.filter(e => dn(e.d) >= from).sort(sortAsc);
  doc.setFontSize(9);
  rows.forEach(e => { need(13); const d = new Date(dn(e.d) * DAY), ds = WD[d.getUTCDay()] + ' ' + MON[d.getUTCMonth()] + ' ' + d.getUTCDate();
    if (e.k === 'gap') { line(ds + '   (days before this were not logged)', 9, false, SOFT); y += 12; return; }
    const notes = tagsOf(e).map(tagText).join(', ').replace(/·/g, '-');
    line(ds, 9, true, COCOA); line(e.t ? fmtT(e.t) : '-', 9, false, [0, 0, 0], M + 85); const wrapped = doc.splitTextToSize(notes || '', W - 2 * M - 150);
    wrapped.forEach((ln, i) => { if (i) { y += 11; need(11); } line(ln, 9, false, [0, 0, 0], M + 150); }); y += 13; });
  if (!rows.length) { line('No entries in this period.', 10, false, SOFT); }
  const pages = doc.getNumberOfPages(); for (let p = 1; p <= pages; p++) { doc.setPage(p); doc.setFontSize(8); doc.setTextColor(...SOFT); doc.text('Generated ' + longFmt(todayStr()) + '  -  page ' + p + ' of ' + pages, W / 2, 792 - 24, { align: 'center' }); }
  return doc.output('blob');
}
document.querySelectorAll('[data-rep]').forEach(b => b.onclick = async () => {
  if (!entries.length) { toast('Nothing to report yet'); return; }
  const days = +b.dataset.rep; toast('Making your report…');
  try { const blob = await makeReport(days), file = new File([blob], 'ploggy-report-' + days + 'd-' + todayStr() + '.pdf', { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Ploggy report' }); } catch (e) {} }
    else { const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = file.name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 2000); }
    $('toast').classList.add('hide');
  } catch (e) { toast('Couldn’t make the report. Open the app online once, then try again.'); }
});

/* ---------- sync between devices ---------- */
const b64u = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64u = s => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }
async function makeCode() {
  const json = JSON.stringify({ v: 1, e: entries.map(e => [e.id, e.d, e.t, e.n, e.k, e.u, e.f === sig(e) ? 0 : e.f]), x: dels.map(x => [x.id, x.u, x.f]) });
  const raw = new TextEncoder().encode(json);
  if ('CompressionStream' in window) { try { return 'PLOGGY1.z.' + b64u(await pipe(raw, new CompressionStream('deflate-raw'))); } catch (e) {} }
  return 'PLOGGY1.j.' + b64u(raw);
}
async function readCode(text) {
  const m = String(text || '').match(/PLOGGY1\.([zj])\.([A-Za-z0-9_-]+)/); if (!m) return null;
  let bytes = unb64u(m[2]);
  if (m[1] === 'z') { if (!('DecompressionStream' in window)) throw new Error('old'); bytes = await pipe(bytes, new DecompressionStream('deflate-raw')); }
  const j = JSON.parse(new TextDecoder().decode(bytes)); if (!j || j.v !== 1 || !Array.isArray(j.e)) throw new Error('bad');
  const e = j.e.map(a => clean({ id: a[0], d: a[1], t: a[2], n: a[3], k: a[4], u: a[5], f: a[6] || undefined })).filter(validEntry);
  const x = (Array.isArray(j.x) ? j.x : []).map(a => ({ id: a[0], u: +a[1], f: typeof a[2] === 'string' ? a[2] : '' })).filter(validDel);
  return { e, x };
}
function planMerge(inc) {
  const list = entries.map(e => ({ ...e })), dm = new Map(dels.map(x => [x.id, x]));
  let added = 0, updated = 0, removed = 0;
  const incIds = new Set(inc.e.map(e => e.id)), linked = new Set(), usedDel = new Set();
  // 1) entries: match by id, else pair with the same original entry from the other device
  inc.e.forEach(e => {
    let i = list.findIndex(x => x.id === e.id);
    if (i < 0) { const d = dm.get(e.id); if (d && d.u >= e.u) return;
      i = list.findIndex(x => !incIds.has(x.id) && !linked.has(x.id) && x.f === e.f);
      if (i >= 0) { const id = e.id < list[i].id ? e.id : list[i].id; if (e.u > list[i].u && sig(list[i]) !== sig(e)) { updated++; list[i] = { ...e, id }; } else list[i] = { ...list[i], id }; linked.add(id); return; }
      const ld = [...dm.values()].find(x => x.f && x.f === e.f && !usedDel.has(x) && x.u >= e.u); if (ld) { usedDel.add(ld); return; }
      list.push({ ...e }); linked.add(e.id); added++; return; }
    linked.add(list[i].id); if (e.u > list[i].u) { if (sig(list[i]) !== sig(e)) updated++; list[i] = { ...e }; }
  });
  // 2) deletes: by id, else an unpaired copy of the same original entry
  inc.x.forEach(x => {
    let i = list.findIndex(e => e.id === x.id);
    if (i < 0 && x.f) i = list.findIndex(e => !incIds.has(e.id) && !linked.has(e.id) && e.f === x.f);
    if (i >= 0 && list[i].u <= x.u) { list.splice(i, 1); removed++; }
    const cur = dm.get(x.id); if (!cur || cur.u < x.u) dm.set(x.id, x);
  });
  const ids = new Set(list.map(e => e.id));
  return { list, dels: [...dm.values()].filter(x => !ids.has(x.id)), added, updated, removed };
}
let syncPlan = null;
function syncPreview(p) {
  const box = $('syncPrev'); box.textContent = '';
  const msg = document.createElement('p'); msg.style.margin = '0';
  const parts = [p.added && p.added + ' new', p.updated && p.updated + ' updated', p.removed && p.removed + ' removed'].filter(Boolean);
  msg.textContent = parts.length ? 'Ready to merge: ' + parts.join(', ') + '.' : 'Everything is already in sync.';
  box.append(msg); $('syncDo').classList.toggle('hide', !parts.length && JSON.stringify(p.list.map(e => e.id).sort()) === JSON.stringify(entries.map(e => e.id).sort()));
}
async function checkSync(text) {
  try { const inc = await readCode(text); if (!inc) { $('syncPrev').textContent = 'That doesn’t look like a Ploggy sync code.'; $('syncDo').classList.add('hide'); return false; }
    syncPlan = planMerge(inc); syncPreview(syncPlan); return true; }
  catch (e) { $('syncPrev').textContent = e.message === 'old' ? 'This device’s browser is too old to read that code. Update iOS/Android and try again.' : 'That code is damaged or incomplete. Send it again.'; $('syncDo').classList.add('hide'); return false; }
}
$('syncSend').onclick = async () => {
  if (!entries.length) { toast('Nothing to send yet'); return; }
  const code = await makeCode(), text = 'Ploggy sync code. On your other device, open Ploggy → Settings → Receive from another device.\n\n' + code;
  try { if (navigator.share) { await navigator.share({ title: 'Ploggy sync', text }); settings.lastSync = todayStr(); saveSettings(); render(); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(code); settings.lastSync = todayStr(); saveSettings(); render(); toast('Code copied. Paste it on your other device'); } catch (e) { $('syncBox').classList.remove('hide'); $('syncPaste').value = code; $('syncPrev').textContent = 'Copy this code and paste it on your other device.'; }
};
$('syncRecv').onclick = async () => {
  $('syncBox').classList.remove('hide'); $('syncPaste').value = ''; $('syncPrev').textContent = ''; $('syncDo').classList.add('hide');
  try { const t = await navigator.clipboard.readText(); if (t && /PLOGGY1\./.test(t)) { $('syncPaste').value = t; await checkSync(t); return; } } catch (e) {}
  $('syncPrev').textContent = 'Paste the code you sent from your other device, then tap Check.'; $('syncPaste').focus();
};
$('syncCheck').onclick = () => checkSync($('syncPaste').value);
$('syncDo').onclick = () => {
  if (!syncPlan) return; const p = syncPlan; syncPlan = null;
  const before = entries.slice(), beforeDels = dels.slice();
  entries = p.list; dels = p.dels;
  if (!persist()) { entries = before; dels = beforeDels; return; }
  settings.lastSync = todayStr(); saveSettings(); render();
  $('syncBox').classList.add('hide'); $('syncPaste').value = '';
  toast('Synced', () => { entries = before; dels = beforeDels; persist(); render(); toast('Sync undone'); });
};

/* ---------- start ---------- */
function quickLog() {
  const q = new URLSearchParams(location.search); if (q.get('log') !== '1') return;
  try { history.replaceState(null, '', location.pathname); } catch (e) {}
  let last = 0; try { last = +localStorage.getItem('ploggy.qlog') || 0; } catch (e) {}
  if (Date.now() - last < 60000) return;
  try { localStorage.setItem('ploggy.qlog', String(Date.now())); } catch (e) {}
  const e = clean({ d: todayStr(), t: nowTime(), n: '', k: 'bm' });
  if (commit(() => entries.push(e), 'Logged ' + fmtT(e.t), () => commit(() => { entries = entries.filter(x => x.id !== e.id); }, 'Removed'))) calfPop();
}
setTimeout(() => { const sp = $('splash'); if (sp) { sp.classList.add('out'); setTimeout(() => sp.remove(), 700); } }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 300 : 1400);
load(); render(); setTimeout(quickLog, 1500);
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}
if ('serviceWorker' in navigator) {
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => { try { r.update(); } catch (e) {} }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) render(); });
window.addEventListener('storage', e => { if (e.key === KEY) { load(); render(); } });
})();
