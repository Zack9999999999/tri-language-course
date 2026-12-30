{
const C = window.COURSE, LS = ['en', 'ja', 'tw'];
const INFO = {
  en: { n: '英文', hi: 'Hello', code: 'en-US', lang: 'en' },
  ja: { n: '日文', hi: 'こんにちは', code: 'ja-JP', lang: 'ja' },
  tw: { n: '台語', hi: '食飽未', code: '', lang: 'nan-Hant-TW' }
};
const LV = ['', '入門', '初級', '初中級', '中級', '中高級', '高階'];
const app = document.getElementById('app');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const dayNo = (d = new Date()) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const plain = s => (s || '').replace(/[{}]/g, '');
const show = (s, l) => l === 'ja' ? s.replace(/ /g, '') : s;           // spaces only mark word tiles
const mark = (s, l) => esc(show(s, l)).replace(/\{/g, '<b>').replace(/\}/g, '</b>');
const tag = (l, s, cls = '') => `<span lang="${INFO[l].lang}"${cls ? ` class="${cls}"` : ''}>${s}</span>`;

/* every card, addressable as unit.index */
const CARD = {}, UNIT = {};
for (const l of LS) for (const u of C[l]) { UNIT[u.id] = { ...u, l }; u.v.forEach((v, i) => CARD[u.id + '.' + i] = { ...v, l, u: u.id, key: u.id + '.' + i }); }

/* ---------- progress ---------- */
const blank = () => ({ done: {}, cards: {}, ex: {}, start: 0, st: 0 });
const S = { en: blank(), ja: blank(), tw: blank(), days: {} };
const KEY = 'tri-course-v1';
const merge = (a, b) => {
  if (!b) return a;
  for (const k in b.done || {}) a.done[k] = Math.max(a.done[k] || 0, b.done[k]);
  for (const k in b.ex || {}) a.ex[k] = Math.max(a.ex[k] || 0, b.ex[k]);
  for (const k in b.cards || {}) if (!a.cards[k] || b.cards[k][2] > a.cards[k][2]) a.cards[k] = [...b.cards[k]];
  if ((b.st || 0) > a.st) { a.start = b.start; a.st = b.st; }
  return a;
};
const mergeDays = b => { for (const k in b || {}) S.days[k] = Math.max(S.days[k] || 0, b[k]); };
try { const o = JSON.parse(localStorage.getItem(KEY) || '{}'); LS.forEach(l => merge(S[l], o[l])); mergeDays(o.days); } catch {}
let store = null, dirty = new Set(), busy = false, timer = 0;
const note = t => document.getElementById('save').textContent = t;
const save = l => {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  dirty.add(l); dirty.add('days'); clearTimeout(timer); timer = setTimeout(flush, 1200);
};
async function flush() {
  if (!store || busy || !dirty.size) return;
  busy = true;
  const k = [...dirty][0]; dirty.delete(k);
  try { await store.doc(k).set(JSON.parse(JSON.stringify(k === 'days' ? { days: S.days } : S[k]))); note('進度已存到你的帳號，換裝置也能接著學。'); }
  catch { dirty.add(k); note('進度暫存在這個瀏覽器，稍後會再試著同步。'); busy = false; clearTimeout(timer); timer = setTimeout(flush, 30000); return; }
  busy = false; flush();
}
async function connect() {
  const [db, user] = await Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]);
  const id = await user?.id?.(); if (!db || !id) return;
  const col = db.collection('data/users/' + id);
  for (const k of [...LS, 'days']) {
    const s = await col.doc(k).get();
    if (!s.exists && s.metadata?.fromCache) return;                       // no server answer: never overwrite
    if (s.exists) k === 'days' ? mergeDays(s.data().days) : merge(S[k], s.data());
  }
  store = col; LS.forEach(l => { if (Object.keys(S[l].done).length || Object.keys(S[l].cards).length || Object.keys(S[l].ex).length || S[l].st) dirty.add(l); });
  note('進度已連上你的帳號，換裝置也能接著學。');
  if (view.name === 'home') render();
  flush();
}
const GAP = [0, 1, 3, 7, 14, 30, 60];
const grade = (key, ok) => {
  const l = CARD[key].l, c = S[l].cards[key];
  if (ok && c && c[1] > dayNo()) return;                                  // right before it is due: the schedule stands, one step per interval
  const b = ok ? Math.min((c ? c[0] : 0) + 1, 6) : 0;
  S[l].cards[key] = [b, dayNo() + (ok ? GAP[b] : 0), Date.now()];
};
const due = l => Object.keys(S[l].cards).filter(k => CARD[k] && S[l].cards[k][1] <= dayNo());
/* backup file: numbers only, and only for units and words this course has */
const num = (v, hi) => Number.isFinite(v) ? Math.min(Math.max(v, 0), hi) : 0;
const clean = o => {
  if (!o || typeof o !== 'object' || !LS.some(l => o[l] && typeof o[l] === 'object')) return null;
  const now = Date.now(), nums = (m, ok, hi) => Object.fromEntries(Object.entries(m || {}).filter(([k, v]) => ok(k) && Number.isFinite(v)).map(([k, v]) => [k, num(v, hi)]));
  const out = { days: nums(o.days, k => /^\d+$/.test(k) && +k <= dayNo() + 1, 1e6) };
  for (const l of LS) {
    const b = o[l] || {};
    out[l] = { done: nums(b.done, k => UNIT[k]?.l === l, 100), ex: nums(b.ex, k => /^[1-6]$/.test(k), 100), start: Math.round(num(b.start, 6)), st: num(b.st, now),
      cards: Object.fromEntries(Object.entries(b.cards || {}).filter(([k, c]) => CARD[k]?.l === l && Array.isArray(c) && c.length === 3 && c.every(Number.isFinite)).map(([k, c]) => { const b = Math.round(num(c[0], 6)); return [k, [b, Math.round(num(c[1], dayNo() + GAP[b] + 1)), num(c[2], now)]]; })) };
  }
  return out;
};
const tell = t => { const e = document.getElementById('bk'); if (e) e.textContent = t; };
async function exportAll() {
  const d = new Date(), day = [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const f = new File([JSON.stringify({ app: KEY, ...S })], `tri-course-${day}.txt`, { type: 'text/plain' });
  if (matchMedia('(pointer:coarse)').matches && navigator.canShare?.({ files: [f] })) {
    try { await navigator.share({ files: [f] }); return tell('已匯出。'); } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1e4); tell(`已匯出成 ${f.name}。`);
}
async function importAll(f) {
  let o = null; try { o = clean(JSON.parse(await f.text())); } catch {}
  if (!o) return tell('這個檔案不是本課程的進度備份，沒有匯入。');
  LS.forEach(l => merge(S[l], o[l])); mergeDays(o.days); LS.forEach(save); render();
  tell(`已匯入。目前完成：${LS.map(l => `${INFO[l].n} ${Object.keys(S[l].done).length} 單元`).join('、')}。`);
}
const streak = () => { let d = dayNo(), n = 0; if (!S.days[d]) d--; while (S.days[d]) { n++; d--; } return n; };

/* ---------- speech: Taiwanese plays the dictionary recordings, English and Japanese are synthesised ---------- */
let tts = null;
const synth = window.speechSynthesis;
const voice = l => synth?.getVoices().find(v => v.lang.replace('_', '-').startsWith(INFO[l].code)) || synth?.getVoices().find(v => v.lang.startsWith(l));
const canSay = l => l === 'tw' || !!(voice(l) || tts);
const player = new Audio();
/* audio/<unit>.mp3 holds the recordings of a unit's words, audio/<unit>x.mp3 those of its extra listening sentences; "pack:start:length" is one of them */
const packs = {};
const size = p => Math.max(...(p.endsWith('x') ? UNIT[p.slice(0, -1)].s : UNIT[p].v).flatMap(v => [v.a, v.xa]).filter(Boolean).map(f => { const [, s, n] = f.split(':'); return +s + +n; }));   // changes when recordings are added
const url = u => 'audio/' + u + '.mp3?n=' + size(u);
const load = u => packs[u] ??= { wait: fetch(url(u)).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(b => packs[u].buf = b).catch(e => { delete packs[u]; throw e; }) };
/* one recording: cut from its pack when that is here, else fetched alone, because a mixed round needs a few seconds from each of many packs */
const clips = {};
const part = f => {
  const [u, s, n] = f.split(':'), a = +s, z = a + +n, cut = b => b.byteLength === z - a ? b : b.byteLength >= z ? b.slice(a, z) : Promise.reject(new Error('short'));
  if (packs[u]?.buf) return { buf: packs[u].buf.slice(a, z) };
  return clips[f] ??= { wait: (packs[u] ? packs[u].wait : fetch(url(u), { headers: { Range: `bytes=${a}-${z - 1}` } }).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status))).then(cut).then(b => clips[f].buf = b).catch(e => { delete clips[f]; throw e; }) };
};
let turn = 0;
const clip = (f, rate) => {
  const me = ++turn;
  const run = b => { if (me !== turn) return; if (player.src) URL.revokeObjectURL(player.src); player.src = URL.createObjectURL(new Blob([b], { type: 'audio/mpeg' })); player.defaultPlaybackRate = player.playbackRate = rate; return player.play(); };
  const k = part(f); return k.buf ? run(k.buf) : k.wait.then(run);
};
const YOMI = (window.YOMI || []).map(([a, b]) => [new RegExp(a, 'g'), b]);
const voiced = (s, l) => { s = show(plain(s), l).replace(/〜/g, ''); return l === 'ja' ? YOMI.reduce((t, [a, b]) => t.replace(a, b), s) : s; };   // kana where a voice would misread the kanji
const say = (l, s, f, btn, rate = 1) => {
  player.pause();
  if (f) { synth?.cancel(); Promise.resolve(clip(f, rate)).catch(e => { if (btn && e?.name !== 'AbortError') btn.textContent = '無法播放，再按一次'; }); return; }
  turn++;
  if (l === 'tw') return;
  s = voiced(s, l); rate *= .9;
  const v = voice(l);
  if (v) { synth.cancel(); const u = new SpeechSynthesisUtterance(s); u.voice = v; u.lang = v.lang; u.rate = rate; synth.speak(u); }
  else tts?.speak(s, l === 'en' ? { language: 'en', rate } : { rate }).catch(() => {});
};
const sayBtn = (l, s, f, t = '聽發音') => (l === 'tw' ? !f : !canSay(l)) ? '' : `<button class="say" data-say="${esc(s)}" data-sl="${l}" data-f="${esc(f)}" aria-label="${t}：${esc(show(plain(s), l))}">${t}</button>`;

/* ---------- questions (plain data, so a quiz can be restored) ---------- */
const bits = m => m.split(/[、；，／（）]|——/).map(s => s.trim()).filter(Boolean);
const reads = c => c.r.toLowerCase().split(' / ');                       // 買 bé / bué and 馬 bé sound the same
const clash = (a, b) => a.w === b.w || reads(a).some(x => reads(b).includes(x)) || bits(a.m).some(x => bits(b.m).includes(x));
const others = (c, out = []) => {                                                    // near units first, never a synonym
  const us = C[c.l], i = us.findIndex(u => u.id === c.u);
  const pool = us.map((u, j) => [Math.abs(i - j) + Math.random(), u]).sort((a, b) => a[0] - b[0]).flatMap(([, u]) => shuffle(u.v));
  for (const v of pool) if (!clash(v, c) && !out.some(o => clash(o, v))) { out.push(v); if (out.length === 3) break; }
  return out;
};
const pick = (o, right, wrong) => { const op = shuffle([right, ...wrong]); return { ...o, op, a: op.indexOf(right) }; };
const blankOf = c => c.l === 'tw' ? (c.x && c.x.includes(c.w) && c.x !== c.w ? c.x.split(c.w).join('＿＿') : '') : (c.x.match(/\{/g).length === 1 ? show(c.x.replace(/\{[^}]+\}/, '＿＿'), c.l) : '');
const answerForm = c => c.l === 'tw' ? c.w : show(c.x.match(/\{([^}]+)\}/)[1], c.l);
const full = c => ({ a: c.a, xa: c.xa, w: c.w, r: c.r, m: c.m, x: c.x, xr: c.xr, xm: c.xm });
const make = (c, kind) => {
  const o = { l: c.l, key: c.key, full: full(c) }, w = others(c);
  if (kind === 'mean') return pick({ ...o, k: 'mean', h: '這是什麼意思？', p: c.w, s: c.r === c.w ? '' : c.r, pl: 1 }, c.m, w.map(x => x.m));
  if (kind === 'hear') return pick({ ...o, k: 'hear', h: '聽發音，選出你聽到的詞', p: '', say: c.w, f: c.a, ol: 1 }, c.w, w.map(x => x.w));
  if (kind === 'fill') return pick({ ...o, k: 'fill', h: '選出空格裡的詞', p: blankOf(c), s: c.xm, pl: 1, ol: 1 }, answerForm(c), w.map(x => c.l === 'tw' ? x.w : show(x.x.match(/\{([^}]+)\}/)[1], c.l)));
  if (kind === 'type') return { ...o, k: 'type', h: '用英文拼出這個詞', p: c.m, s: c.x.replace(/\{[^}]+\}/g, m => m[1] + '…'), ans: c.w };
  if (kind === 'order') { const t = plain(c.x).split(' '); let q = shuffle(t); if (q.join() === t.join()) q = [...t].reverse(); return { ...o, k: 'order', h: '把詞排成正確的句子', p: c.xm, tk: q, ans: t.join(' ') }; }
  return pick({ ...o, k: 'word', h: '選出對應的說法', p: c.m, ol: 1 }, c.w, w.map(x => x.w));
};
const kinds = c => {
  const k = ['mean', 'word']; if (blankOf(c)) k.push('fill', 'fill');
  if ((c.l === 'tw' ? c.a : canSay(c.l)) && c.w[0] !== '〜') k.push('hear', ...(c.l === 'tw' ? ['hear'] : []));
  if (c.l === 'en' && /^[a-z]{3,11}$/.test(c.w)) k.push('type');
  return k;
};
const orderable = c => c.l !== 'tw' && c.x && (n => n >= 4 && n <= 10)(plain(c.x).split(' ').length);
const hand = (u, q) => pick({ l: u.l, k: 'hand', u: u.id, h: u.t, p: q.q, e: q.e, lv: u.lv }, q.o[0], q.o.slice(1));
const rnd = a => a[Math.floor(Math.random() * a.length)];
/* listening: hear a word or a sentence, choose what it means. One wrong word sounds alike, wrong sentences look alike */
const sound = c => { const r = reads(c)[0];
  return c.l === 'en' ? r.replace(/[ˈˌ]/g, '') : c.l === 'ja' ? r.replace(/[ァ-ヶ]/g, k => String.fromCharCode(k.charCodeAt(0) - 96)).replace(/〜/g, '') : r.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z]+/g, ' ').trim(); };
const far = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const q = [i]; for (let j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = q; } return p[b.length]; };
const cardsOf = l => C[l].flatMap(u => u.v.map((_, i) => CARD[u.id + '.' + i]));
const alike = c => {
  const t = sound(c), n = t.split(' ').length;                            // Taiwanese and English readings are split into parts, which must match in number
  const near = cardsOf(c.l).filter(v => !clash(v, c)).map(v => [v, sound(v)]).filter(([, r]) => r.split(' ').length === n).map(([v, r]) => [far(t, r) / Math.max(t.length, r.length), v]).filter(x => x[0] <= .4).sort((a, b) => a[0] - b[0]);
  return near.slice(0, 3).map(x => x[1]);
};
const chars = s => new Set(s.replace(/[^\p{L}\p{N}]/gu, ''));
const same = (a, b) => { const x = chars(a), y = chars(b); return [...x].filter(k => y.has(k)).length / Math.min(x.size, y.size); };
const wrongSentences = c => {
  const us = C[c.l], i = us.findIndex(u => u.id === c.u), n = c.xm.length;
  const pool = us.flatMap((u, j) => [...u.v.filter(v => (c.l !== 'tw' || v.xa) && v.w !== c.w), ...(u.s || [])].map(v => [Math.abs(v.xm.length - n) / n * 12 + Math.abs(i - j) / 6 + Math.random() * 3, v.xm])).sort((a, b) => a[0] - b[0]);
  const out = []; for (const [, m] of pool) if ([c.xm, ...out].every(o => same(o, m) < .6)) { out.push(m); if (out.length === 3) break; }
  return out;
};
const noTone = m => m.replace(/（[^）]*第 \d 調[^）]*）/, '');              // the tone number would give the answer away
const listen = (c, whole) => {
  const o = { l: c.l, key: c.key, full: full(c) };
  if (whole) return pick({ ...o, k: 'hs', h: '聽句子，選出意思', p: '', say: c.x, f: c.xa, free: 1 }, c.xm, wrongSentences(c));
  const s = rnd(alike(c)), w = others(c, s ? [s] : []);
  return pick({ ...o, k: 'hw', h: '聽發音，選出意思', p: '', say: c.w, f: c.a }, noTone(c.m), w.map(v => noTone(v.m)));
};
const TWOWAY = new Set(['live', 'resume', 'suspect', 'moderate', 'estimate', 'refund', 'increase']);   // on its own a voice may say the other word
const hearWord = c => c.l === 'tw' ? !!c.a : c.w[0] !== '〜' && !(c.l === 'en' && TWOWAY.has(c.w));
const hearLine = c => c.l === 'tw' ? !!c.xa : !!c.x;
/* a round: some words, more sentences, spread over the units, and first what this visit has not played yet */
const ROUND = 15, WORDS = 5, played = {};
const wordsOf = id => UNIT[id].v.map((_, i) => ({ c: CARD[id + '.' + i], id: 'w' + id + '.' + i })).filter(x => hearWord(x.c));
const linesOf = id => [...UNIT[id].v.map((_, i) => ({ c: CARD[id + '.' + i], id: 's' + id + '.' + i, whole: true })).filter(x => hearLine(x.c)),
  ...(UNIT[id].s || []).map((s, i) => ({ c: { l: UNIT[id].l, u: id, key: '', w: '', r: '', m: '', x: s.x, xr: s.xr, xm: s.xm, xa: s.a }, id: 'x' + id + '.' + i, whole: true }))];
const deal = (piles, n) => {
  const ps = shuffle(piles.map(p => shuffle(p).sort((a, b) => (played[a.id] || 0) - (played[b.id] || 0)))), out = [];
  while (out.length < n && ps.some(p => p.length)) for (const p of ps) if (p.length && out.length < n) out.push(p.shift());
  return out;
};
const listenRound = ids => {
  const words = deal(ids.map(wordsOf), WORDS), taken = new Set(words.map(x => x.c.key));   // not the same word twice, alone and in its sentence
  const out = [...words, ...deal(ids.map(id => linesOf(id).filter(x => !taken.has(x.c.key))), ROUND - words.length)];
  for (const x of out) played[x.id] = (played[x.id] || 0) + 1;
  return shuffle(out).map(x => listen(x.c, x.whole));
};
const listenMix = l => { const ids = C[l].filter(u => u.id in S[l].done).map(u => u.id), n = nextUnit(l); return listenRound(n ? [...ids, n.id] : ids); };   // finished units and the next one
const quizUnit = id => {
  const u = UNIT[id], cs = u.v.map((_, i) => CARD[id + '.' + i]);
  const a = shuffle(cs).map(c => make(c, rnd(kinds(c))));
  const o = shuffle(cs.filter(orderable)).slice(0, 3).map(c => make(c, 'order'));
  return [...a, ...shuffle([...o, ...u.q.map(q => hand(u, q))])];
};
const placeSet = (l, lv) => shuffle(C[l].filter(u => u.lv === lv)).slice(0, 4).map(u => hand(UNIT[u.id], rnd(u.q)));

/* level exam: 14 words and 6 written questions, spread over the level's units */
const PASS = 80;
const examSet = (l, lv) => {
  const us = shuffle(C[l].filter(u => u.lv === lv)), deal = n => Array.from({ length: n }, (_, i) => us[i % us.length].id);
  const seen = new Set(), draw = id => { const c = rnd(UNIT[id].v.map((_, i) => CARD[id + '.' + i]).filter(c => !seen.has(c.key))); seen.add(c.key); return c; };
  return shuffle([...deal(14).map(draw).map(c => make(c, orderable(c) && Math.random() < .25 ? 'order' : rnd(kinds(c)))), ...deal(6).map(id => hand(UNIT[id], rnd(UNIT[id].q)))]);
};

/* ---------- views ---------- */
let L = 'tw', view = { name: 'home' }, Q = null;
const nextUnit = l => C[l].find(u => !(u.id in S[l].done) && u.lv >= (S[l].start || 1)) || C[l].find(u => !(u.id in S[l].done));
const go = h => { if (location.hash === '#' + h) route(); else location.hash = h; };

function home() {
  const s = S[L], n = nextUnit(L), d = due(L).length, k = C[L].filter(u => u.id in s.done).length, st = streak();
  const col = { en: ['--b:var(--en);--f:#fff'], ja: ['--b:var(--ja);--f:#fff'], tw: ['--b:var(--tw);--f:#161616'] };
  const start = s.start ? `分級結果：從${LV[s.start]}開始。` : '';
  app.innerHTML = `<section class="band hero"><div class="in">
  <h1>英日台語課</h1>
  <div class="talk" role="group" aria-label="選擇語言">${LS.map(l => `<button id="lang-${l}" data-go="${l}" aria-pressed="${l === L}" style="${l === L ? '' : col[l]}"><b style="font-weight:inherit" lang="${INFO[l].lang}">${INFO[l].hi}</b><span>${INFO[l].n}</span></button>`).join('')}</div>
  <div><p>${INFO[L].n}已完成 ${k} / ${C[L].length} 單元。${start}${st ? `連續學習 ${st} 天。` : ''}</p><div class="dots" aria-hidden="true" style="margin-top:10px">${C[L].map(u => `<i class="${u.id in s.done ? 'on' : ''}"></i>`).join('')}</div></div>
  <div class="acts">${n ? `<button class="fill" id="next" data-go="${n.id}">${k ? '繼續' : '開始'}：${esc(n.t)}</button>` : ''}
  <button id="rev" data-act="review" ${d ? '' : 'disabled'}>複習 ${d} 個詞</button><button id="place" data-act="place">分級測驗</button>${canSay(L) ? '<button id="listen" data-act="listen">聽力練習</button>' : ''}</div>
  </div></section>
  <section class="band"><div class="in">${[1, 2, 3, 4, 5, 6].map(v => `<div class="lv"><div class="lh"><h2><b>${v}</b>${LV[v]}</h2><button class="say" id="exam-${v}" data-act="exam" data-lv="${v}" aria-label="${LV[v]}級測">級測</button>${v in s.ex ? `<small>${s.ex[v] >= PASS ? '已通過' : '尚未通過'}，最佳 ${s.ex[v]}%</small>` : ''}</div><div class="us">${C[L].filter(u => u.lv === v).map(u => `<a href="#${u.id}"><b>${esc(u.t)}</b><em>${u.id in s.done ? '最佳 ' + s.done[u.id] + '%' : ''}</em><small>${esc(u.goal)}</small></a>`).join('')}</div></div>`).join('')}</div></section>
  <section class="band alt"><div class="in">${table()}</div></section>
  <section class="band"><div class="in"><h2>查詞</h2><p class="dim" style="margin:8px 0 14px">可用中文、原文或拼音搜尋${INFO[L].n}課程裡的 ${C[L].reduce((a, u) => a + u.v.length, 0)} 個詞條。</p><label for="find">搜尋</label><input id="find" type="search" autocomplete="off" style="max-width:760px;display:block"><div class="find" id="hits"></div></div></section>
  <section class="band alt"><div class="in"><h2>備份進度</h2><p class="dim" style="margin:8px 0 14px">換裝置或清除瀏覽資料前，先匯出一份。匯入時會和現有進度合併，三種語言一起備份。</p><div class="acts"><button id="exp" data-act="export">匯出進度</button><button id="imp" data-act="import">匯入進度</button><input id="impf" type="file" accept=".txt,.json,text/plain,application/json" hidden></div><p id="bk" role="status" style="margin-top:12px"></p></div></section>`;
}
function table() {
  if (L === 'ja') {
    const h = ['あいうえお', 'かきくけこ', 'さしすせそ', 'たちつてと', 'なにぬねの', 'はひふへほ', 'まみむめも', 'や ゆ よ', 'らりるれろ', 'わ   を', 'ん    '];
    const r = ['a i u e o', 'ka ki ku ke ko', 'sa shi su se so', 'ta chi tsu te to', 'na ni nu ne no', 'ha hi fu he ho', 'ma mi mu me mo', 'ya  yu  yo', 'ra ri ru re ro', 'wa    o', 'n    '].map(x => x.split(' '));
    const kata = c => String.fromCharCode(c.charCodeAt(0) + 96);
    return `<h2>五十音</h2><p class="dim" style="margin-top:8px">每格依序是平假名、片假名、羅馬字。</p><div class="scroll"><table class="kana">${h.map((x, i) => `<tr>${[...x].map((c, j) => `<td>${c === ' ' ? '' : tag('ja', c + ' ' + kata(c)) + `<small>${r[i][j]}</small>`}</td>`).join('')}</tr>`).join('')}</table></div>`;
  }
  const t = L === 'tw'
    ? ['台語聲調', '口訣「獅虎豹鴨、牛馬象鹿」。變調寫的是連讀時前字的常見變化。', ['調', '例字', '台羅', '特徵', '連讀變成'], [['1', '獅', 'sai', '高而平', '7'], ['2', '虎', 'hóo', '由高往下降', '1'], ['3', '豹', 'pà', '低', '2'], ['4', '鴨', 'ah', '短促，偏低', '-h 變 2；-p、-t、-k 變 8'], ['5', '牛', 'gû', '往上揚', '7（南部常見）或 3'], ['7', '象', 'tshiūnn', '中而平', '3'], ['8', '鹿', 'lo̍k', '短促，偏高', '-h 變 3；-p、-t、-k 變 4']]]
    : ['英文常見音標', '課程用美式發音。這些是華語沒有、最容易混淆的音。', ['音標', '例字', '怎麼發'], [['ɪ / i', 'ship / sheep', '前者短而放鬆，後者長而嘴角拉開'], ['ɛ / æ', 'bed / bad', '後者嘴巴張更大'], ['θ / ð', 'think / this', '舌尖輕碰上排牙齒；後者聲帶振動'], ['v / w', 'vest / west', '前者上齒碰下唇，後者雙唇圓起'], ['l / r', 'light / right', '前者舌尖頂上顎，後者舌頭不碰上顎'], ['ə', 'about', '最輕最短的母音，非重音音節常見']]];
  return `<h2>${t[0]}</h2><p class="dim" style="margin-top:8px">${t[1]}</p><div class="scroll"><table><tr>${t[2].map(x => `<th>${x}</th>`).join('')}</tr>${t[3].map(r => `<tr>${r.map(x => `<td>${x}</td>`).join('')}</tr>`).join('')}</table></div>`;
}
function unit(id) {
  const rec = UNIT[id].v.some(v => v.a);
  if (rec) load(id).wait.catch(() => {});
  const u = UNIT[id], i = C[L].findIndex(x => x.id === id), nx = C[L][i + 1];
  const word = v => `<div class="wd"><div class="row"><div>${tag(L, esc(v.w), 't')}${v.r === v.w ? '' : ` <span class="r">${esc(v.r)}</span>`}</div>${sayBtn(L, v.w, v.a)}</div><p>${esc(v.m)}${L === 'tw' ? ` <small class="src dim"><a href="https://sutian.moe.edu.tw/zh-hant/su/${v.id}/" aria-label="${esc(v.w)}的辭典原頁">辭典原頁</a></small>` : ''}</p>${v.x ? `<div class="x"><p>${tag(L, L === 'tw' ? esc(v.x) : mark(v.x, L))}</p>${v.xr ? `<p class="dim">${esc(v.xr)}</p>` : ''}<p class="dim">${esc(v.xm)}${v.own ? ' <small>（自編）</small>' : ''}</p></div><div>${sayBtn(L, v.x, v.xa, '聽例句')}</div>` : ''}</div>`;
  const who = [...new Set(u.d.map(x => x[0]))];
  app.innerHTML = `<section class="band top"><div class="in"><a href="#${L}">回${INFO[L].n}課程</a><h1>${esc(u.t)}</h1><p>${LV[u.lv]}，第 ${i + 1} 單元。${esc(u.goal)}。</p></div></section>
  <section class="band"><div class="in"><h2>${u.t.startsWith('俗諺') ? '俗諺' : '詞彙'}</h2>${L === 'tw' && !rec ? '<p class="dim" style="margin-top:8px">這個單元還沒有收錄發音，可以按「辭典原頁」去聽。</p>' : ''}<div class="words">${u.v.map(word).join('')}</div></div></section>
  <section class="band alt"><div class="in"><h2>重點</h2><div class="notes">${u.g.map(g => `<div><h3>${esc(g[0])}</h3><p>${esc(g[1])}</p></div>`).join('')}</div>
  ${u.d.length ? `<h2 style="margin-top:44px">${who.length > 1 ? '對話' : '短文'}</h2><div class="dlg">${u.d.map(d => `<div class="${who.indexOf(d[0]) === 1 ? 'b' : ''}"><p class="o">${tag(L, esc(d[1]))}</p>${d[2] && d[2] !== d[1] ? `<p class="dim">${esc(d[2])}</p>` : ''}<p class="dim">${esc(d[3])}</p></div>`).join('')}</div>${L === 'tw' ? '' : `<p style="margin-top:18px" ${canSay(L) ? '' : 'hidden'}><button class="say" id="dlg-say" data-say="${esc(u.d.map(d => d[1]).join(' '))}" data-sl="${L}">聽整段</button></p>`}` : ''}</div></section>
  <section class="band"><div class="in acts"><button class="fill" id="practice" data-act="practice">開始練習</button>${(L === 'tw' ? rec : canSay(L)) ? `<button id="listen" data-act="listen" data-u="${id}">聽力練習</button>` : ''}${nx ? `<a class="btn" href="#${nx.id}">下一單元：${esc(nx.t)}</a>` : ''}</div></section>`;
}
const replay = q => {                                                     // no label with the word in it: that is the answer
  const b = (t, x = '') => sayBtn(q.l, q.say, q.f, t).replace(/ aria-label="[^"]*"/, x);
  return b(q.l === 'tw' ? '播放錄音' : '播放') + b('慢速播放', ' data-rate=".7"');
};
function quiz() {
  for (const x of Q.list.slice(Q.i, Q.i + 3)) for (const f of [x.full?.a, x.full?.xa]) if (f) part(f).wait?.catch(() => {});
  const q = Q.list[Q.i], n = Q.list.length, res = Q.res;
  const opt = o => q.ol ? tag(q.l, esc(o)) : esc(o);
  let body;
  if (q.op) body = `<div class="op">${q.op.map((o, i) => `<button id="op${i}" data-op="${i}" class="${res ? (i === q.a ? 'ok' : i === res.v ? 'no' : '') : ''}" ${res ? 'disabled' : ''}>${opt(o)}</button>`).join('')}</div>`;
  else if (q.k === 'type') body = `<form id="tf" class="op"><label for="ty">你的答案</label><input id="ty" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(Q.typed || '')}" ${res ? 'disabled' : ''}>${res ? '' : '<div><button class="fill" type="submit">檢查</button></div>'}</form>`;
  else { const used = Q.used || []; body = `<div class="tok slot" aria-label="你排的句子">${used.map((x, j) => `<button data-un="${j}" ${res ? 'disabled' : ''}>${tag(q.l, esc(q.tk[x]))}</button>`).join('')}</div><div class="tok">${q.tk.map((t, x) => used.includes(x) ? '' : `<button data-tk="${x}" ${res ? 'disabled' : ''}>${tag(q.l, esc(t))}</button>`).join('')}</div>${res ? '' : `<div><button class="fill" id="chk" data-act="check" ${used.length === q.tk.length ? '' : 'disabled'}>檢查</button></div>`}`; }
  const f = q.full, gloss = f?.w ? `${tag(q.l, esc(f.w))}${f.r === f.w ? '' : ' ' + esc(f.r)}：${esc(f.m)}` : '';
  const more = !res ? '' : `<div class="fb ${res.ok ? 'ok' : 'no'}" role="status"><strong>${res.ok ? '答對了' : '再記一次'}</strong>${f ? `${q.k === 'hs' ? '' : `<p>${gloss}</p>`}${f.x ? `<p>${tag(q.l, q.l === 'tw' ? esc(f.x) : mark(f.x, q.l), 'x')}</p>${f.xr ? `<p class="dim">${esc(f.xr)}</p>` : ''}<p class="dim">${esc(f.xm)}</p>` : ''}${q.k === 'hs' && gloss ? `<p>${gloss}</p>` : ''}<div class="acts">${sayBtn(q.l, f.w, f.a)}${f.x ? sayBtn(q.l, f.x, f.xa, f.w ? '聽例句' : '聽句子') : ''}</div>` : `${res.ok ? '' : `<p>正確答案：${esc(q.op[q.a])}</p>`}<p>${esc(q.e)}</p>`}<div style="margin-top:8px"><button class="fill" id="nxt" data-act="next">${Q.i + 1 < n ? '下一題' : '看結果'}</button></div></div>`;
  app.innerHTML = `<section class="band"><div class="quiz"><div class="acts" style="justify-content:space-between"><span>${esc(Q.title)}，第 ${Q.i + 1} / ${n} 題</span><button class="say" id="quit" data-act="quit">離開</button></div><div class="bar"><i style="width:${(Q.i + (res ? 1 : 0)) / n * 100}%"></i></div><p class="dim">${esc(q.h)}</p>${q.say ? `<div class="acts">${replay(q)}</div>` : ''}${q.p ? `<p class="p">${q.pl ? tag(q.l, esc(q.p)) : esc(q.p)}</p>` : ''}${q.s ? `<p class="dim">${esc(q.s)}</p>` : ''}${body}${more}</div></section>`;
  const t = document.getElementById(res ? 'nxt' : q.k === 'type' ? 'ty' : '');
  t?.focus({ preventScroll: !res });
}
function answer(ok, v) {
  const q = Q.list[Q.i]; Q.res = { ok, v };
  if (!q.again) { Q.n++; if (ok) Q.good++; }
  if (q.key && !q.free) grade(q.key, ok && !q.again);                     // a whole sentence says little about one word
  if (!ok && Q.mode === 'exam') { const m = q.u || CARD[q.key].u; if (!Q.miss.includes(m)) Q.miss.push(m); }
  if (!ok && Q.mode !== 'place' && Q.mode !== 'exam') { const r = q.op ? pick({ ...q, op: 0 }, q.op[q.a], q.op.filter((_, i) => i !== q.a)) : { ...q }; r.again = 1; Q.list.push(r); }
  if (Q.mode === 'place') Q.lvGood = (Q.lvGood || 0) + (ok ? 1 : 0);
  S.days[dayNo()] = (S.days[dayNo()] || 0) + 1; save(q.l); quiz();
}
function next() {
  Q.i++; Q.res = null; Q.used = []; Q.typed = '';
  if (Q.mode === 'place' && Q.i === Q.list.length) {
    if (Q.lvGood >= 3 && Q.lv < 6) { Q.lv++; Q.lvGood = 0; Q.list.push(...placeSet(L, Q.lv)); }
  }
  if (Q.i >= Q.list.length) return result();
  quiz(); const q = Q.list[Q.i]; if (q.say) say(q.l, q.say, q.f); scrollTo(0, 0);
}
function result() {
  const q = Q; Q = null; view = { name: 'result' };
  let h, p, b;
  if (q.mode === 'place') {
    S[L].start = q.lv; S[L].st = Date.now(); save(L); const n = nextUnit(L);
    const top = q.lv === 6 && q.lvGood >= 3;
    h = top ? '你已經有高階程度' : `建議從${LV[q.lv]}開始`; p = `共 ${q.n} 題，答對 ${q.good} 題。這只是快速估計，所有單元都可以自由打開。`;
    b = n ? `<button class="fill" data-go="${n.id}">前往：${esc(n.t)}</button>` : '';
  } else if (q.mode === 'exam') {
    const sc = Math.round(q.good / q.n * 100), ok = sc >= PASS; S[L].ex[q.lv] = Math.max(S[L].ex[q.lv] || 0, sc); save(L);
    h = ok ? `${LV[q.lv]}級測通過，${sc}%` : `${LV[q.lv]}級測 ${sc}%`;
    p = `${q.n} 題中答對 ${q.good} 題，${PASS}% 就算通過。${q.miss.length ? '答錯的題目來自下面這些單元，可以回去看看。' : ''}`;
    b = q.miss.map(m => `<button data-go="${m}">${esc(UNIT[m].t)}</button>`).join('') + `<button class="fill" id="again" data-act="exam" data-lv="${ok && q.lv < 6 ? q.lv + 1 : q.lv}">${ok && q.lv < 6 ? `挑戰${LV[q.lv + 1]}級測` : '再測一次'}</button>`;
  } else {
    const sc = Math.round(q.good / Math.max(q.n, 1) * 100);
    if (q.mode === 'unit') { S[L].done[q.unit] = Math.max(S[L].done[q.unit] || 0, sc); save(L); const n = C[L][C[L].findIndex(x => x.id === q.unit) + 1]; b = `${n ? `<button class="fill" data-go="${n.id}">下一單元：${esc(n.t)}</button>` : ''}<button data-go="${q.unit}">回到這個單元</button>`; }
    if (q.mode === 'listen') b = `<button class="fill" id="again" data-act="listen" data-u="${q.unit || ''}">再聽一輪</button>${q.unit ? `<button data-go="${q.unit}">回到這個單元</button>` : ''}`;
    h = `第一次作答答對 ${sc}%`; p = `${q.n} 題中答對 ${q.good} 題。答錯的詞今天會再出現在複習裡，答對的會隔幾天再考你。${q.mode === 'listen' ? '句子題只當練習，不排進複習。' : ''}`;
  }
  app.innerHTML = `<section class="band hero"><div class="in"><h1>${h}</h1><p>${p}</p><div class="acts">${b || ''}<button data-go="${L}">回${INFO[L].n}課程</button></div></div></section>`;
  scrollTo(0, 0);
}
const begin = o => { Q = { i: 0, n: 0, good: 0, res: null, used: [], ...o }; view = { name: 'quiz' }; quiz(); scrollTo(0, 0); const q = Q.list[0]; if (q.say) say(q.l, q.say, q.f); };
function render() { document.body.dataset.l = L; if (view.name === 'quiz' && Q) quiz(); else if (view.name === 'unit') unit(view.id); else home(); }
function route() {
  const h = location.hash.slice(1); Q = null;
  if (UNIT[h]) { L = UNIT[h].l; view = { name: 'unit', id: h }; } else { if (C[h]) L = h; view = { name: 'home' }; }
  try { localStorage.setItem(KEY + '-lang', L); } catch {}
  render(); scrollTo(0, 0);
}

app.addEventListener('click', e => {
  const t = e.target.closest('button'); if (!t || t.disabled) return; const d = t.dataset;
  if (d.say) return say(d.sl, d.say, d.f, t, +d.rate || 1);
  if (d.go) return go(d.go);
  if (d.op) return answer(+d.op === Q.list[Q.i].a, +d.op);
  if (d.tk) { Q.used.push(+d.tk); return quiz(); }
  if (d.un) { Q.used.splice(+d.un, 1); return quiz(); }
  if (d.act === 'check') { const q = Q.list[Q.i]; return answer(Q.used.map(x => q.tk[x]).join(' ') === q.ans); }
  if (d.act === 'next') return next();
  if (d.act === 'quit') { Q = null; return route(); }
  if (d.act === 'export') return exportAll();
  if (d.act === 'import') return document.getElementById('impf').click();
  if (d.act === 'practice') return begin({ mode: 'unit', unit: view.id, title: UNIT[view.id].t, list: quizUnit(view.id) });
  if (d.act === 'listen') return begin({ mode: 'listen', unit: d.u || '', title: d.u ? UNIT[d.u].t + '聽力' : '聽力練習', list: d.u ? listenRound([d.u]) : listenMix(L) });
  if (d.act === 'review') return begin({ mode: 'review', title: '複習', list: shuffle(due(L)).slice(0, 20).map(k => make(CARD[k], rnd(kinds(CARD[k])))) });
  if (d.act === 'exam') return begin({ mode: 'exam', title: LV[d.lv] + '級測', lv: +d.lv, miss: [], list: examSet(L, +d.lv) });
  if (d.act === 'place') return begin({ mode: 'place', title: '分級測驗', lv: 1, list: placeSet(L, 1) });
});
app.addEventListener('submit', e => { e.preventDefault(); const v = document.getElementById('ty').value.trim(); if (!v) return; Q.typed = v; answer(v.toLowerCase() === Q.list[Q.i].ans.toLowerCase()); });
const fold = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
app.addEventListener('input', e => {
  if (e.target.id === 'ty') { Q.typed = e.target.value; return; }
  if (e.target.id !== 'find') return;
  const k = fold(e.target.value.trim()), box = document.getElementById('hits');
  const r = k ? Object.values(CARD).filter(c => c.l === L && [c.w, c.r, c.m].some(x => fold(x).includes(k))).slice(0, 30) : [];
  box.innerHTML = r.map(c => `<a class="hit" href="#${c.u}"><span>${tag(L, esc(c.w))} <span class="dim">${c.r === c.w ? '' : esc(c.r)}</span></span><span>${esc(c.m)}</span></a>`).join('') || (k ? '<p class="dim">沒有找到，換個說法試試。</p>' : '');
});
app.addEventListener('change', e => { if (e.target.id !== 'impf' || !e.target.files[0]) return; importAll(e.target.files[0]); e.target.value = ''; });
addEventListener('hashchange', route);

const hot = window.claude?.hot;
hot?.snapshot?.(() => ({ L, view, Q }));
const start = d => {
  try { const l = localStorage.getItem(KEY + '-lang'); if (C[l]) L = l; } catch {}
  if (d?.Q?.list && d.view?.name === 'quiz') { L = d.L; view = d.view; Q = d.Q; render(); } else route();
  synth?.getVoices(); const heard = () => { if (view.name === 'unit' || (view.name === 'home' && canSay(L) && !document.getElementById('listen'))) render(); };
  synth?.addEventListener?.('voiceschanged', heard);
  connect().catch(() => {});
  window.claude?.use?.('tts').then(t => { tts = t; if (t) heard(); }).catch(() => {});
};
if (hot?.ready) hot.ready(start); else start(hot?.data ?? {});
}
