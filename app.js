{
// ───────── 공통 도구 ─────────
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 데이터 문자열은 항상 이스케이프한 뒤, **강조**만 형광펜으로, 줄바꿈은 <br>로 바꾼다
const rich = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<mark>$1</mark>').replace(/\n/g, '<br>');
// 저장 키 앞에 'jcert:'를 붙인다. 같은 주소(dawningwise.github.io)의 다른 앱(jstudy)과 기록이 섞이지 않게
const store = {
  get(k, d) { try { const v = localStorage.getItem('jcert:' + k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('jcert:' + k, JSON.stringify(v)); } catch {} },
};
const cache = new Map();
const load = p => {
  if (!cache.has(p)) cache.set(p, fetch(p).then(r => { if (!r.ok) throw new Error(p + ' (' + r.status + ')'); return r.json(); }));
  return cache.get(p);
};
const shuffle = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
// 여러 묶음에서 번갈아 하나씩 꺼내 한 줄로: 앞부분만 잘라도 묶음(단원)마다 고르게 들어감
const roundRobin = gs => { const out = []; for (let i = 0; gs.some(g => i < g.length); i++) gs.forEach(g => { if (i < g.length) out.push(g[i]); }); return out; };

const CIRC = ['①', '②', '③', '④', '⑤', '⑥'];
let C = null, prefs = {}, Q = null;
const stats = store.get('stats', {}); // "단원id:문제id" → {ok, ng, last(1맞음/0틀림), t}

const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const parseDay = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const daysTo = s => Math.round((parseDay(s) - today()) / 864e5);
function dday(s) {
  if (!s) return '날짜 미정';
  const n = daysTo(s);
  return n > 0 ? 'D-' + n : n === 0 ? 'D-DAY' : '시험 끝';
}
const md = s => s ? s.slice(5).replace('-', '.') : '';

// ───────── 데이터 접근 ─────────
const SUBJ = () => Object.keys(C.subjects);
const subj = id => C.subjects[id] || { name: id, short: id, color: '#888', majors: [] };
const subjLabel = id => `${subj(id).no}과목 ${subj(id).name}`;
const qkey = (u, q) => u.id + ':' + q.id;
const unitsOf = s => C.units.filter(u => !s || u.subject === s);
const loadUnit = id => {
  const m = C.units.find(u => u.id === id);
  if (!m) return Promise.reject(new Error('등록되지 않은 단원: ' + id));
  return load(m.file).then(u => ({ ...u, ...m }));
};
function progress(u) {
  const n = u.questions.length, done = u.questions.filter(q => stats[qkey(u, q)]?.ok).length;
  return { n, done, pct: n ? Math.round(done * 100 / n) : 0 };
}
const sumProg = ps => { const n = ps.reduce((t, p) => t + p.n, 0), done = ps.reduce((t, p) => t + p.done, 0); return { n, done, pct: n ? Math.round(done * 100 / n) : 0 }; };
function record(key, ok) {
  const s = stats[key] || { ok: 0, ng: 0 };
  ok ? s.ok++ : s.ng++; s.last = ok ? 1 : 0; s.t = Date.now();
  stats[key] = s; store.set('stats', stats);
}
const bar = p => `<div class="bar" role="img" aria-label="${p.n}문제 중 ${p.done}문제 맞힘"><i style="width:${p.pct}%"></i></div>`;
// 시험일: 직접 고른 응시일이 있으면 그 날, 없으면 아직 끝나지 않은 다음 회차
function nextRound() {
  const t = today();
  return (C.schedule || []).filter(r => r.to && parseDay(r.to) >= t).sort((a, b) => a.from.localeCompare(b.from))[0] || null;
}
function target() {
  const r = nextRound();
  if (prefs.examDate) return { date: prefs.examDate, mine: true, r };
  return r ? { date: r.from, r } : null;
}
// 회차 시작일이 지났으면(시험 기간 중) D-day 대신 '시험 기간'
const ddayOf = t => !t ? 'D-?' : !t.mine && daysTo(t.date) < 0 ? '시험 기간' : dday(t.date);

// 코드 블록: 언어 이름 + 고정폭 글자. SQL은 대문자 예약어만 굵게(이스케이프한 뒤라 안전)
const LANG = { sql: 'SQL', c: 'C', java: 'Java', python: 'Python', text: '' };
const SQLKW = /\b(SELECT|FROM|WHERE|GROUP BY|HAVING|ORDER BY|INSERT INTO|INSERT|INTO|VALUES|UPDATE|SET|DELETE|CREATE|ALTER|DROP|TRUNCATE|TABLE|VIEW|INDEX|PROCEDURE|FUNCTION|TRIGGER|EVENT|GRANT|REVOKE|ON|TO|AS|AND|OR|NOT|NULL|IN|EXISTS|ANY|ALL|SOME|BETWEEN|LIKE|IS|DISTINCT|JOIN|INNER|LEFT|RIGHT|FULL|OUTER|CROSS|NATURAL|USING|UNION|INTERSECT|EXCEPT|MINUS|PRIMARY KEY|FOREIGN KEY|REFERENCES|UNIQUE|CHECK|DEFAULT|CONSTRAINT|CASCADE|RESTRICT|COMMIT|ROLLBACK|SAVEPOINT|BEGIN|END|DECLARE|IF|THEN|ELSE|ELSIF|CASE|WHEN|LOOP|WHILE|FOR|RETURN|RETURNS|EXCEPTION|OVER|PARTITION BY|ROLLUP|CUBE|WITH|ASC|DESC|LIMIT|ADD|COLUMN|MODIFY|BEFORE|AFTER|EACH ROW|NEW|OLD|REPLACE|OPTION)\b/g;
// C·Java·Python: 문자열·주석은 그대로 두고 예약어만 굵게, 주석은 흐리게.
const KW = {
  c: 'int char short long float double void unsigned signed const static extern auto register struct union enum typedef sizeof if else switch case default for while do break continue return goto',
  java: 'public private protected class interface extends implements abstract final static void int long short byte char float double boolean new this super if else switch case default for while do break continue return try catch finally throw throws import package instanceof null true false',
  python: 'def class return if elif else for while in not and or is None True False import from as try except finally raise with lambda pass break continue global nonlocal yield del',
};
const KWSET = Object.fromEntries(Object.entries(KW).map(([k, v]) => [k, new Set(v.split(' '))]));
const TOK = { c: /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|([A-Za-z_]\w*)/g,
  python: /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*')|(#[^\n]*)|([A-Za-z_]\w*)/g };
TOK.java = TOK.c;
function hilite(src, lang) {
  const re = TOK[lang], kw = KWSET[lang];
  let out = '', last = 0;
  src.replace(re, (m, str, com, word, i) => {
    out += esc(src.slice(last, i)); last = i + m.length;
    out += com ? `<i>${esc(m)}</i>` : word && kw.has(m) ? `<b>${m}</b>` : esc(m);
    return m;
  });
  return out + esc(src.slice(last));
}
function codeBlock(c) {
  return [].concat(c || []).map(x => {
    let h = TOK[x.lang] ? hilite(x.src, x.lang) : esc(x.src);
    if (x.lang === 'sql') h = h.replace(SQLKW, '<b>$1</b>');
    return `<div class="code">${LANG[x.lang] ? `<span class="lang">${LANG[x.lang]}</span>` : ''}<pre><code>${h}</code></pre></div>`;
  }).join('');
}

// ───────── 그림 (data/figs/이름.svg, 데이터에서는 이름만 참조) ─────────
// 카드 figure, 문제 figure(문제 아래), 문제 explainFigure(풀이 아래). 문자열 또는 문자열 배열.
// 그림 파일은 우리가 직접 그린 SVG만 둔다(교과서·외부 이미지 복제 금지). 색은 style.css의 .fig 클래스를 쓴다.
const figCache = new Map();
const loadFig = name => {
  if (!figCache.has(name)) figCache.set(name, fetch('data/figs/' + name + '.svg').then(r => { if (!r.ok) throw new Error(name); return r.text(); }));
  return figCache.get(name);
};
const figs = f => [].concat(f || []).map(n => `<figure class="fig" data-fig="${esc(n)}"></figure>`).join('');
function hydrateFigs(root = view) {
  root.querySelectorAll('figure[data-fig]:not(.ready)').forEach(el => {
    el.classList.add('ready');
    loadFig(el.dataset.fig).then(svg => {
      el.innerHTML = svg.replace(/^<\?xml[^>]*>\s*/, '');
      const s = el.querySelector('svg'), vb = s?.viewBox?.baseVal;
      // viewBox 1칸 ≈ 화면 1.1px: 그림마다 글자 크기가 비슷하게 보이도록
      if (vb?.width) s.style.maxWidth = Math.round(vb.width * 1.1) + 'px';
    }).catch(() => el.remove());
  });
}

// cell: 칸 글자를 HTML로 바꾸는 함수 (단원 카드에서는 용어 링크까지 거는 함수를 넘김). 칸에서도 **강조**가 형광펜으로 보이게 rich
const table = (t, cell = rich) => `<div class="scroll"><table><thead><tr>${t.head.map(h => `<th>${rich(h)}</th>`).join('')}</tr></thead>
  <tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${cell(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

// ───────── 용어 사전 (data/terms/과목.json, catalog.json의 glossaries에 등록) ─────────
// 단원 설명·풀이에 나오는 용어 글자에 자동으로 링크를 걸고, 누르면 뜻풀이 창을 띄운다.
// 문제(지문·보기)에는 걸지 않는다: 답을 미리 알려 줄 수 있어서.
const GL = new Map(); // 과목 → { key, list, byId, bySurface, re }
const reEsc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function gloss(subject) {
  const key = subject;
  if (!GL.has(key)) {
    const m = (C.glossaries || []).find(g => g.subject === subject);
    GL.set(key, (m ? load(m.file) : Promise.resolve({ terms: [] })).catch(() => ({ terms: [] })).then(d => {
      const list = d.terms || [], byId = new Map(list.map(t => [t.id, t])), bySurface = new Map();
      list.forEach(t => [t.term, ...(t.aka || [])].forEach(n => bySurface.set(esc(n), t.id)));
      const g = { key, subject, list, byId, bySurface, reBy: new Map() };
      GL.set(key, Object.assign(Promise.resolve(g), { ready: g }));
      return g;
    }));
  }
  return GL.get(key);
}
const glossNow = subject => GL.get(subject)?.ready; // 이미 불러온 사전 (없으면 undefined)
// 단원 uid에서 찾을 용어: 그 단원을 units에 적은 용어만 (다른 단원의 비슷한 낱말에 잘못 걸리지 않게)
function termRe(g, uid) {
  if (!g.reBy.has(uid)) {
    // 긴 말부터: '슈퍼키'가 '키'보다 먼저 걸리게
    const names = [...g.bySurface].filter(([, id]) => { const u = g.byId.get(id).units; return !u?.length || u.includes(uid); })
      .map(([n]) => n).sort((a, b) => b.length - a.length);
    g.reBy.set(uid, names.length ? new RegExp(names.map(reEsc).join('|'), 'g') : null);
  }
  return g.reBy.get(uid);
}
// rich()로 만든 HTML의 글자 부분에서만 용어를 찾아 버튼으로 감싼다. used: 한 묶음(카드·풀이) 안에서 용어마다 첫 번째만
function linkTerms(html, g, uid, used = new Set()) {
  const re = g && termRe(g, uid);
  if (!re) return html;
  const AN = /[A-Za-z0-9]/; // 'SOA'가 'SOAP' 안에서 걸리지 않게: 영문·숫자 끝은 앞뒤도 영문·숫자가 아니어야 함
  return html.split(/(<[^>]+>)/).map((part, i) => i % 2 ? part : part.replace(re, (w, at, s) => {
    if ((AN.test(w[0]) && AN.test(s[at - 1] || '')) || (AN.test(w.at(-1)) && AN.test(s[at + w.length] || ''))) return w;
    const id = g.bySurface.get(w);
    if (used.has(id)) return w;
    used.add(id);
    return `<button type="button" class="term" data-g="${g.key}" data-term="${esc(id)}">${w}</button>`;
  })).join('');
}
// ───────── 창(dialog) 공통: 휴대폰 '뒤로' 버튼이 페이지 대신 맨 위 창을 닫도록 기록을 한 칸씩 추가 ─────────
const pushedModals = []; // 기록을 한 칸 추가하고 연 창들
let dlgGo = null; // 창 안의 링크를 눌렀을 때, 창을 닫은 뒤 이동할 주소
function openModal(d) {
  if (d.open) return;
  d.showModal();
  if (d.hasAttribute('tabindex')) d.focus({ preventScroll: true }); // 닫기 버튼에 테두리가 먼저 생기지 않게
  try { history.pushState({ modal: 1 }, ''); pushedModals.push(d); } catch {} // 막힌 환경이면 그냥 넘어감
}
function modalClosed(d) {
  const i = pushedModals.indexOf(d);
  if (i >= 0) { pushedModals.splice(i, 1); history.back(); } // 추가한 기록 한 칸을 되돌림 → popstate에서 dlgGo로 이동
  else if (dlgGo) { location.hash = dlgGo; dlgGo = null; }
  setTimeout(() => { if (dlgGo) { location.hash = dlgGo; dlgGo = null; } }, 400); // popstate가 오지 않는 환경 대비
}
addEventListener('popstate', () => {
  const top = [...document.querySelectorAll('dialog[open]')].pop(); // 나중에 놓인 창(그림 보기)이 위
  if (top) { const i = pushedModals.indexOf(top); if (i >= 0) pushedModals.splice(i, 1); top.close(); }
  else if (dlgGo) { const h = dlgGo; dlgGo = null; location.hash = h; }
});

const dlg = $('#termDlg');
let termStack = [];
async function openTerm(subject, id, push = true) {
  const g = await gloss(subject), t = g.byId.get(id);
  if (!t) return;
  if (push) termStack.push([subject, id]);
  const units = (t.units || []).map(uid => C.units.find(u => u.id === uid)).filter(Boolean);
  const sees = (t.see || []).map(s => g.byId.get(s)).filter(Boolean);
  $('#termBody').innerHTML = `<div class="sheet-h">
      ${termStack.length > 1 ? '<button type="button" class="linkbtn" data-dlg="prev">← 앞 용어</button>' : `<span class="tag">${esc(subj(subject).name)} 용어</span>`}
      <button type="button" class="x" data-dlg="close" aria-label="닫기">✕</button></div>
    <h2 id="termTitle">${esc(t.term)}</h2>
    ${t.en ? `<p class="en" lang="en">${esc(t.en)}</p>` : ''}
    ${t.aka?.filter(a => a !== t.en).length ? `<p class="sub">같은 말: ${t.aka.filter(a => a !== t.en).map(esc).join(', ')}</p>` : ''}
    ${t.hanja ? `<div class="hanja"><p class="hj" lang="ko">${esc(t.hanja)}</p>
      <div class="hchars">${(t.chars || []).map(([h, hun]) => `<span><b lang="ko">${esc(h)}</b>${esc(hun)}</span>`).join('')}</div>
      ${t.gloss ? `<p class="hgloss"><b>글자로 풀면</b>${rich(t.gloss)}</p>` : ''}</div>` : ''}
    <p class="def">${rich(t.def)}</p>
    ${t.ex ? `<p class="ex"><b>예</b>${rich(t.ex)}</p>` : ''}
    ${figs(t.figure)}
    ${sees.length ? `<div class="see"><b>함께 보기</b>${sees.map(s => `<button type="button" class="chip" data-g="${g.key}" data-term="${esc(s.id)}">${esc(s.term)}</button>`).join('')}</div>` : ''}
    ${units.length ? `<div class="see"><b>나오는 단원</b>${units.map(u => `<a class="chip" href="#unit-${esc(u.id)}">${esc(u.title)}</a>`).join('')}</div>` : ''}
    <a class="linkbtn" href="#terms-${esc(subject)}">${esc(subj(subject).name)} 용어 사전 전체 보기</a>`;
  hydrateFigs($('#termBody'));
  $('#termBody').scrollTop = 0;
  openModal(dlg);
}
document.addEventListener('click', e => {
  const f = e.target.closest('figure.fig.ready');
  if (f?.querySelector('svg')) { openFig(f); return; }
  const t = e.target.closest('[data-term]');
  if (t) { e.preventDefault(); openTerm(t.dataset.g, t.dataset.term); return; }
  if (!dlg.open) return;
  const d = e.target.closest('[data-dlg]');
  if (d?.dataset.dlg === 'close' || e.target === dlg) dlg.close(); // 바깥 어두운 곳을 눌러도 닫힘
  else if (d?.dataset.dlg === 'prev') { termStack.pop(); openTerm(...termStack[termStack.length - 1], false); }
  else { const a = e.target.closest('a[href^="#"]'); if (a) { e.preventDefault(); dlgGo = a.getAttribute('href'); dlg.close(); } }
});
dlg.addEventListener('close', () => { termStack = []; modalClosed(dlg); });

// ───────── 그림 크게 보기: 그림을 누르면 전체 화면. 두 손가락 확대·축소, 한 손가락 끌어 이동, 두 번 톡 치면 확대 ─────────
const fdlg = $('#figDlg'), stage = $('#fvStage'), box = $('#fvBox'), MAXS = 5;
let fv = { s: 1, x: 0, y: 0 };
function fvApply(anim) {
  const w = stage.clientWidth, h = stage.clientHeight;
  fv.s = Math.min(MAXS, Math.max(1, fv.s));
  fv.x = Math.min(0, Math.max(w * (1 - fv.s), fv.x)); // 그림이 화면 밖으로 빠져나가지 않게
  fv.y = Math.min(0, Math.max(h * (1 - fv.s), fv.y));
  box.style.transition = anim ? 'transform .2s' : 'none';
  box.style.transform = `translate(${fv.x}px,${fv.y}px) scale(${fv.s})`;
  $('#fvPct').textContent = Math.round(fv.s * 100) + '%';
}
function fvZoomAt(s, cx, cy, anim) { // (cx, cy) 자리를 그대로 두고 배율만 바꿈
  const k = Math.min(MAXS, Math.max(1, s)) / fv.s;
  fv = { s: fv.s * k, x: cx - (cx - fv.x) * k, y: cy - (cy - fv.y) * k };
  fvApply(anim);
}
function openFig(fig) {
  const c = fig.querySelector('svg').cloneNode(true);
  c.removeAttribute('style');
  box.replaceChildren(c);
  fv = { s: 1, x: 0, y: 0 };
  openModal(fdlg);
  fvApply();
}
const pts = new Map();
let g0 = null, lastTap = null, tap = null; // tap: 지금 손가락이 '톡'인지 (한 손가락, 짧게, 거의 안 움직임)
const rel = e => { const r = stage.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
function gStart() { // 손가락 수가 바뀔 때마다 기준을 새로 잡음
  const p = [...pts.values()];
  g0 = { ...fv, p };
  if (p.length >= 2) { g0.d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1; g0.m = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 }; }
}
stage.addEventListener('pointerdown', e => {
  try { stage.setPointerCapture(e.pointerId); } catch {}
  pts.set(e.pointerId, rel(e));
  gStart();
  if (pts.size === 1) { const p = rel(e); tap = { t: Date.now(), x: p.x, y: p.y }; } else tap = null; // 두 손가락이면 톡 아님
});
stage.addEventListener('pointermove', e => {
  if (!pts.has(e.pointerId)) return;
  pts.set(e.pointerId, rel(e));
  const p = [...pts.values()];
  if (tap && Math.hypot(p[0].x - tap.x, p[0].y - tap.y) > 10) tap = null;
  if (p.length >= 2 && g0.d) {
    const d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y), m = { x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 };
    const s = Math.min(MAXS, Math.max(1, g0.s * d / g0.d)), k = s / g0.s;
    fv = { s, x: m.x - (g0.m.x - g0.x) * k, y: m.y - (g0.m.y - g0.y) * k };
    fvApply();
  } else if (p.length === 1 && g0.p.length === 1) {
    fv = { s: fv.s, x: g0.x + p[0].x - g0.p[0].x, y: g0.y + p[0].y - g0.p[0].y };
    fvApply();
  }
});
const pEnd = e => {
  pts.delete(e.pointerId); gStart();
  if (e.type !== 'pointerup' || !tap || pts.size) { if (!pts.size) tap = null; return; }
  const now = Date.now(), t = tap; tap = null;
  if (now - t.t > 250) { lastTap = null; return; }
  if (lastTap && now - lastTap.t < 350 && Math.hypot(t.x - lastTap.x, t.y - lastTap.y) < 40) { // 두 번 톡
    fvZoomAt(fv.s > 1.2 ? 1 : 2.5, t.x, t.y, true); lastTap = null; gStart();
  } else lastTap = { t: now, x: t.x, y: t.y };
};
stage.addEventListener('pointerup', pEnd);
stage.addEventListener('pointercancel', pEnd);
stage.addEventListener('wheel', e => { e.preventDefault(); const p = rel(e); fvZoomAt(fv.s * Math.exp(-e.deltaY * 0.002), p.x, p.y); }, { passive: false });
fdlg.addEventListener('click', e => {
  const b = e.target.closest('[data-fv]');
  if (!b) return;
  const w = stage.clientWidth / 2, h = stage.clientHeight / 2;
  if (b.dataset.fv === 'close') fdlg.close();
  else fvZoomAt(b.dataset.fv === 'in' ? fv.s * 1.6 : fv.s / 1.6, w, h, true);
});
fdlg.addEventListener('close', () => { pts.clear(); modalClosed(fdlg); });
addEventListener('resize', () => { if (fdlg.open) fvApply(); });

// ───────── 시험 카드 (D-day) ─────────
function examCard(tag = 'a') {
  const t = target(), r = t?.r, ex = C.exam;
  const href = tag === 'a' ? ' href="#exams"' : '';
  const when = t?.mine ? `내 응시일 ${t.date.replace(/-/g, '.')}` : r ? `시험 기간 ${r.from.replace(/-/g, '.')} ~ ${md(r.to)}` : '응시일을 정해 주세요';
  return `<${tag} class="exam"${href}>
    <div class="exam-t"><span>${esc(ex.name)} · ${ex.questions}문항 ${ex.minutes / 60}시간</span><b>${r ? esc(r.title) : '다음 시험'}</b></div>
    <div class="dday">${ddayOf(t)}</div>
    <div class="exam-s"><span>${esc(when)}</span><span>과목당 ${ex.cut}점 이상 · 평균 ${ex.pass}점 이상 합격</span></div>
    ${r && !r.verified && !t?.mine ? `<p class="note">${esc(r.note || '예상 일정이에요. 큐넷 공고로 확인해 주세요.')}</p>` : ''}
  </${tag}>`;
}
// ───────── 홈 화면에 추가 (앱처럼 설치) ─────────
let installEvt = null; // 안드로이드 크롬 등: 설치 창을 직접 띄울 수 있음
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (C && /^#?(home)?$/.test(location.hash)) route(); });
addEventListener('appinstalled', () => { installEvt = null; store.set('installHide', 1); });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
function installBox() {
  // 이미 설치해서 연 경우, 다른 페이지 안에 들어 있는 경우, '다음에'를 누른 경우는 숨김
  if (standalone() || window.top !== window || store.get('installHide', 0)) return '';
  if (!installEvt && !matchMedia('(pointer: coarse)').matches) return ''; // 컴퓨터에서는 설치 창이 뜰 때만
  const how = installEvt ? '<button type="button" class="btn" data-act="install">홈 화면에 추가</button>'
    : isIOS ? '<p>Safari 아래쪽 <b>공유 버튼</b>(네모에 위쪽 화살표)을 누르고 <b>홈 화면에 추가</b>를 고르세요.</p>'
    : '<p>브라우저 메뉴(⋮)에서 <b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 고르세요.</p>';
  return `<section class="install"><h3>앱처럼 쓰기</h3>
    <p class="sub">홈 화면에 추가하면 아이콘을 눌러 바로 열려요. 인터넷이 끊겨도 마지막으로 본 내용은 볼 수 있어요.</p>
    ${how}<button type="button" class="linkbtn" data-act="install-hide">다음에 할게요</button></section>`;
}
// 과목별 진도: 그 과목 단원을 모두 불러와 맞힌 문제 비율
async function subjProg(s) {
  const us = await Promise.all(unitsOf(s).map(m => loadUnit(m.id)));
  return { us, p: sumProg(us.map(progress)) };
}

// ───────── 화면: 홈 ─────────
async function vHome() {
  const ps = await Promise.all(SUBJ().map(subjProg));
  const wrongN = Object.values(stats).filter(s => s.last === 0).length;
  const last = store.get('mocks', [])[0];
  return `${examCard()}
  ${last ? `<a class="lastmock ${last.pass ? 'ok' : 'ng'}" href="#exams"><span>최근 모의고사 · ${esc(last.title)}</span><b>${esc(last.label || (last.pass ? '합격' : '불합격'))} ${last.avg}점</b></a>` : ''}
  <h2>과목별 학습</h2>
  <div class="subjects">${SUBJ().map((s, i) => { const { us, p } = ps[i]; return `<a class="subj" href="#study-${esc(s)}" style="--c:${esc(subj(s).color)}">
      <small>${subj(s).no}과목</small><b>${esc(subj(s).name)}</b>
      <span>${us.length ? `단원 ${us.length}개 · 문제 ${p.n}개` : '준비 중'}</span>${us.length ? bar(p) : ''}</a>`; }).join('')}</div>
  ${wrongN ? `<a class="wrongbox" href="#wrong">오답노트에 <b>${wrongN}문제</b>가 모여 있어요. 다시 풀어 보기</a>` : ''}
  ${installBox()}`;
}

// ───────── 화면: 학습 (과목 → 주요항목 → 단원) ─────────
async function vStudy(subject) {
  const cur = C.subjects[subject] ? subject : (SUBJ().find(s => unitsOf(s).length) || SUBJ()[0]);
  const S = subj(cur);
  const { us } = await subjProg(cur);
  const g = await gloss(cur);
  const li = u => { const p = progress(u); return `<li><a href="#unit-${esc(u.id)}"><b>${esc(u.title)}</b><small>${p.done}/${p.n}</small>${bar(p)}</a></li>`; };
  const majors = S.majors.map(m => {
    const mu = us.filter(u => u.major === m.no);
    const covered = new Set(mu.flatMap(u => u.covers || []));
    const todo = m.items.flatMap(it => it.topics).filter(t => !covered.has(t));
    return `<section class="major"><h2 class="ugroup"><span class="mno">${m.no}</span>${esc(m.title)}</h2>
      ${mu.length ? `<ol class="units">${mu.map(li).join('')}</ol>` : ''}
      ${todo.length ? `<p class="todo"><b>${mu.length ? '아직 단원 없음' : '준비 중'}</b>${todo.map(esc).join(' · ')}</p>` : ''}</section>`;
  }).join('');
  return `<h1>학습</h1>
  <nav class="chips">${SUBJ().map(s => `<a href="#study-${esc(s)}" class="${s === cur ? 'on' : ''}">${esc(subj(s).short)}</a>`).join('')}</nav>
  <p class="sub">${subjLabel(cur)} · ${S.questions}문항 · 주요항목 ${S.majors.length}개</p>
  ${g.list.length ? `<a class="glossbtn" href="#terms-${esc(cur)}"><b>${esc(S.short)} 용어 사전</b><span>용어 ${g.list.length}개 뜻풀이</span></a>` : ''}
  ${us.length ? `<a class="btn ghost submock" href="#mock-${esc(cur)}">${esc(S.short)} 모의고사 ${Math.min(S.questions, us.reduce((t, u) => t + u.questions.length, 0))}문제</a>` : ''}
  ${majors}`;
}
// 마인드맵: 가운데(단원) → 가지(개념 카드의 map.label) → 잎(map.leaves)
const BRANCH = ['#0f766e', '#e8590c', '#7b3fe4', '#2350d8', '#c2255c', '#b7791f', '#2f9e44', '#5c7cfa', '#d6336c'];
function mindmap(u) {
  return `<section class="mm" id="mm">
    <div class="mm-head"><div class="mm-root">${esc(u.title)}</div>
      <button type="button" class="mm-toggle" data-act="hide" aria-pressed="false">잎 가리고 떠올리기</button></div>
    <ul class="mm-br">${u.cards.map((c, i) => {
      const m = c.map || { label: c.title, leaves: [] };
      return `<li style="--c:${BRANCH[i % BRANCH.length]}">
        <button type="button" class="mm-node${c.kind === 'warn' ? ' warn' : ''}" data-act="goto" data-i="${i}">${esc(m.label)}</button>
        ${m.leaves?.length ? `<ul class="mm-lf">${m.leaves.map(l => `<li><button type="button" class="mm-leaf" data-act="peek">${rich(l)}</button></li>`).join('')}</ul>` : ''}
      </li>`; }).join('')}</ul>
    <p class="mm-tip">가지를 누르면 자세한 설명으로 이동해요.</p>
  </section>`;
}
view.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if (a === 'hide') { const on = $('#mm').classList.toggle('hiding'); b.setAttribute('aria-pressed', on); b.textContent = on ? '잎 모두 보기' : '잎 가리고 떠올리기'; $('#mm').querySelectorAll('.mm-leaf').forEach(x => x.classList.remove('shown')); }
  else if (a === 'peek') b.classList.toggle('shown');
  else if (a === 'goto') $('#c' + b.dataset.i)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  else if (a === 'reset-ask') $('#reset').innerHTML = `<p><b>모든 단원의 진도, 오답, 모의고사 기록을 지울까요?</b><br><small>지운 기록은 되돌릴 수 없어요. 응시일 설정은 그대로예요.</small></p>
    <div class="reset-row"><button type="button" class="btn danger" data-act="reset-do">지우기</button><button type="button" class="btn ghost" data-act="reset-no">취소</button></div>`;
  else if (a === 'reset-no') route();
  else if (a === 'install' && installEvt) { installEvt.prompt(); installEvt.userChoice.finally(() => { installEvt = null; route(); }); }
  else if (a === 'install-hide') { store.set('installHide', 1); b.closest('.install')?.remove(); }
  else if (a === 'reset-do') { Object.keys(stats).forEach(k => delete stats[k]); store.set('stats', stats); store.set('mocks', []); route(); }
  else if (a === 'date-clear') { delete prefs.examDate; store.set('prefs', prefs); route(); }
});
function card(c, i, idx, g, uid) {
  const used = new Set(), lk = t => linkTerms(rich(t), g, uid, used); // 카드 하나 안에서 용어마다 첫 번째만 링크
  return `<article class="card${c.kind === 'warn' ? ' warn' : ''}" id="c${idx}">
    <h3><span class="no">${c.kind === 'warn' ? '!' : i + 1}</span>${esc(c.title)}</h3>
    ${(c.body || []).map(t => `<p>${lk(t)}</p>`).join('')}
    ${c.formula ? `<div class="formula">${c.formula.map(f => `<div>${lk(f)}</div>`).join('')}</div>` : ''}
    ${c.table ? table(c.table, x => linkTerms(rich(x), g, uid, used)) : ''}
    ${codeBlock(c.code)}
    ${c.after ? c.after.map(t => `<p>${lk(t)}</p>`).join('') : ''}
    ${figs(c.figure)}
  </article>`;
}
async function vUnit(id) {
  const u = await loadUnit(id);
  const g = await gloss(u.subject);
  const key = g.list.filter(t => t.units?.includes(u.id));
  const major = subj(u.subject).majors.find(m => m.no === u.major);
  const n = u.questions.length;
  let k = 0;
  return `<a class="back" href="#study-${esc(u.subject)}">← ${esc(subj(u.subject).short)} 단원 목록</a>
  <h1>${esc(u.title)}</h1>
  <p class="sub">${subjLabel(u.subject)}${major ? ` · ${major.no}. ${esc(major.title)}` : ''}</p>
  ${u.covers?.length ? `<p class="covers"><b>출제기준</b>${u.covers.map(esc).join(' · ')}</p>` : ''}
  ${u.summary ? `<p class="lead">${linkTerms(rich(u.summary), g, u.id)}</p>` : ''}
  ${mindmap(u)}
  ${key.length ? `<section class="keyterms"><h3>이 단원 용어 <small>눌러서 뜻 보기</small></h3><div>${key.map(t => `<button type="button" class="chip" data-g="${g.key}" data-term="${esc(t.id)}">${esc(t.term)}</button>`).join('')}</div></section>` : ''}
  <h2>자세히 보기</h2>
  ${u.cards.map((c, idx) => card(c, c.kind === 'warn' ? 0 : k++, idx, g, u.id)).join('')}
  <div class="dock"><a class="btn" href="#quiz-${esc(u.id)}">확인문제 ${n}개 풀기</a></div>`;
}

// ───────── 화면: 모의고사 (시험 정보, 응시일, 과목별·전 과목 모의고사, 기록) ─────────
async function vExams() {
  const ps = await Promise.all(SUBJ().map(subjProg));
  const ready = SUBJ().map((s, i) => ({ s, n: Math.min(subj(s).questions, ps[i].p.n) })).filter(x => x.n);
  const total = ready.reduce((t, x) => t + x.n, 0);
  const mocks = store.get('mocks', []);
  const ex = C.exam, r = nextRound();
  return `<h1>모의고사</h1>
  ${examCard('div')}
  <section class="card"><h3>내 응시일</h3>
    <p class="sub">CBT라 회차 기간 안에서 날짜를 골라 접수해요. 접수한 날을 넣으면 D-day가 그 날로 바뀌어요.</p>
    <div class="daterow"><input type="date" id="myDate" value="${esc(prefs.examDate || '')}"${r ? ` min="${esc(r.from)}" max="${esc(r.to)}"` : ''} aria-label="응시일">
    ${prefs.examDate ? '<button type="button" class="btn ghost" data-act="date-clear">지우기</button>' : ''}</div></section>
  <section class="card"><h3>합격 기준</h3>
    <ul class="rules"><li>${SUBJ().length}과목 × ${ex.questions / SUBJ().length}문항 = <b>${ex.questions}문항</b>, ${ex.minutes}분 (CBT 객관식 4지선다)</li>
    <li>과목마다 100점 만점으로 환산해 <b>${ex.cut}점 미만이면 과락</b> (20문항 중 8문항 미만)</li>
    <li>${SUBJ().length}과목 <b>평균 ${ex.pass}점 이상</b>이면 합격</li></ul>
    <p class="src">${esc(ex.basis)}</p></section>
  <h2>모의고사 보기</h2>
  ${total ? `<a class="btn" href="#mock-all">전 과목 모의고사 ${total}문제 · ${Math.round(total * ex.minutes / ex.questions)}분</a>
    ${ready.length < SUBJ().length ? `<p class="sub mt">아직 문제가 있는 과목만 나와요: ${ready.map(x => esc(subj(x.s).short)).join(', ')}</p>` : ''}
    <div class="mocklist">${ready.map(x => `<a class="btn ghost" href="#mock-${esc(x.s)}">${esc(subj(x.s).short)} ${x.n}문제</a>`).join('')}</div>`
    : '<div class="empty">아직 문제가 없어요.</div>'}
  ${mocks.length ? `<h2>지난 기록</h2><ol class="hist">${mocks.map(m => `<li class="${m.pass ? 'ok' : 'ng'}">
      <div><b>${esc(m.title)}</b><small>${new Date(m.t).toLocaleDateString('ko-KR')}</small></div>
      <span>${m.avg}점 ${esc(m.label || (m.pass ? '합격' : '불합격'))}</span>
      <p>${Object.entries(m.subs).map(([s, [ok, n]]) => `${esc(subj(s).short)} ${Math.round(ok * 100 / n)}`).join(' · ')}</p></li>`).join('')}</ol>` : ''}`;
}

// ───────── 화면: 용어 사전 (#terms-과목) ─────────
async function vTerms(subject) {
  const gs = await Promise.all(SUBJ().map(s => gloss(s)));
  const has = gs.filter(g => g.list.length);
  if (!has.length) return '<h1>용어 사전</h1><div class="empty">용어 사전을 준비하고 있어요.</div>';
  const g = has.find(x => x.subject === subject) || has[0];
  // 단원별로 묶음. 한 용어가 여러 단원에 나오면 첫 단원에만
  const units = unitsOf(g.subject), seen = new Set();
  const groups = units.map(u => ({ title: u.title, ts: g.list.filter(t => t.units?.includes(u.id) && !seen.has(t.id) && seen.add(t.id)) }));
  const rest = g.list.filter(t => !seen.has(t.id));
  if (rest.length) groups.push({ title: '그 밖의 용어', ts: rest });
  const item = t => `<li data-s="${esc([t.term, ...(t.aka || []), t.en || '', t.def].join(' ').toLowerCase())}"><button type="button" class="titem" data-g="${g.key}" data-term="${esc(t.id)}"><b>${esc(t.term)}${t.en ? ` <small class="ens" lang="en">${esc(t.en)}</small>` : ''}</b><span>${esc(t.def)}</span></button></li>`;
  return `<a class="back" href="#study-${esc(g.subject)}">← ${esc(subj(g.subject).short)} 단원 목록</a>
  <h1>용어 사전</h1>
  <nav class="chips">${has.map(x => `<a href="#terms-${esc(x.subject)}" class="${x === g ? 'on' : ''}">${esc(subj(x.subject).short)}</a>`).join('')}</nav>
  <input id="termq" type="search" placeholder="${esc(subj(g.subject).short)} 용어 ${g.list.length}개에서 찾기 (한글·영어)" aria-label="용어 찾기" autocomplete="off">
  ${groups.filter(x => x.ts.length).map(x => `<section class="tgroup"><h3>${esc(x.title)}</h3><ul class="tlist">${x.ts.map(item).join('')}</ul></section>`).join('')}
  <div class="empty" id="termnone" hidden>찾는 용어가 없어요.</div>`;
}
view.addEventListener('input', e => {
  if (e.target.id !== 'termq') return;
  const w = e.target.value.trim().toLowerCase();
  view.querySelectorAll('.tlist li').forEach(li => { li.hidden = !!w && !li.dataset.s.includes(w); });
  view.querySelectorAll('.tgroup').forEach(s => { s.hidden = !s.querySelector('li:not([hidden])'); });
  $('#termnone').hidden = !!view.querySelector('.tlist li:not([hidden])');
});

// ───────── 화면: 오답노트 ─────────
async function wrongItems() {
  const ids = [...new Set(Object.keys(stats).filter(k => stats[k].last === 0).map(k => k.split(':')[0]))]
    .filter(id => C.units.some(u => u.id === id));
  const us = await Promise.all(ids.map(loadUnit));
  return us.flatMap(u => u.questions.filter(q => stats[qkey(u, q)]?.last === 0).map(q => ({ u, q })));
}
// 학습 기록(진도·오답·모의고사) 지우기: 두 번 눌러야 지워짐 (화면 안에서 확인)
const resetBox = () => Object.keys(stats).length ? `<section class="reset" id="reset">
  <p class="sub">이 기기에 저장된 진도와 오답 기록 ${Object.keys(stats).length}문제 분량</p>
  <button type="button" class="btn ghost" data-act="reset-ask">학습 기록 모두 지우기</button></section>` : '';
async function vWrong() {
  const items = await wrongItems();
  if (!items.length) return '<h1>오답노트</h1><div class="empty">틀린 문제가 없어요.<br>문제를 풀다 틀리면 여기에 자동으로 모여요.</div>' + resetBox();
  const groups = new Map();
  items.forEach(({ u, q }) => { if (!groups.has(u.id)) groups.set(u.id, { u, qs: [] }); groups.get(u.id).qs.push(q); });
  return `<h1>오답노트</h1>
  <p class="sub">마지막으로 풀었을 때 틀린 ${items.length}문제예요. 다시 풀어서 맞히면 목록에서 빠져요.</p>
  ${[...groups.values()].map(({ u, qs }) => `<section class="card"><h3>${esc(u.title)}</h3>
    <ol class="wl">${qs.map(q => `<li>${rich(q.q)} <small>틀린 횟수 ${stats[qkey(u, q)].ng}</small></li>`).join('')}</ol></section>`).join('')}
  ${resetBox()}
  <div class="dock"><a class="btn" href="#retry">오답 ${items.length}문제 다시 풀기</a></div>`;
}

// ───────── 문제 풀이 ─────────
let timer = null;
const clock = ms => { const s = Math.max(0, Math.round(ms / 1000)); return `${Math.floor(s / 3600)}:${String(Math.floor(s / 60) % 60).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
function tick() {
  const el = $('#timer');
  if (!Q?.deadline || !el) { clearInterval(timer); timer = null; return; }
  const left = Q.deadline - Date.now();
  el.textContent = left > 0 ? '남은 시간 ' + clock(left) : '시간 끝';
  el.classList.toggle('late', left < 5 * 60e3);
}
async function startQuiz(kind, id) {
  if (kind === 'quiz') {
    const u = await loadUnit(id);
    Q = { title: u.title, items: u.questions.map(q => ({ u, q })), back: '#unit-' + u.id };
  } else if (kind === 'mock') {
    // #mock-all → 전 과목, #mock-과목 → 그 과목만. 과목마다 단원별로 번갈아 뽑아 한 단원에 몰리지 않게, 실제 시험처럼 과목 순서대로
    const subs = id === 'all' ? SUBJ() : [id];
    if (!subs.every(s => C.subjects[s])) throw new Error('없는 과목: ' + id);
    const per = await Promise.all(subs.map(async s => {
      const us = await Promise.all(unitsOf(s).map(m => loadUnit(m.id)));
      return shuffle(roundRobin(shuffle(us.map(u => shuffle(u.questions.map(q => ({ u, q })))))).slice(0, subj(s).questions));
    }));
    const items = per.flat();
    if (!items.length) throw new Error('이 과목은 아직 문제가 없어요');
    Q = { title: id === 'all' ? '전 과목 모의고사' : `${subj(id).short} 모의고사`, items, back: '#exams', mock: true, start: Date.now(),
      deadline: Date.now() + Math.round(items.length * C.exam.minutes / C.exam.questions) * 60e3 };
  } else {
    Q = { title: '오답 다시 풀기', items: await wrongItems(), back: '#wrong' };
  }
  Object.assign(Q, { i: 0, score: 0, wrong: [] });
  await Promise.all([...new Set(Q.items.map(x => x.u.subject))].map(s => gloss(s)));
  return renderQ();
}
function renderQ() {
  if (!Q.items.length) return `<a class="back" href="${esc(Q.back)}">← 돌아가기</a><div class="empty">풀 문제가 없어요.</div>`;
  if (Q.i >= Q.items.length) return renderEnd();
  const cur = Q.items[Q.i], { u, q } = cur, n = Q.items.length;
  let ans;
  if (q.type === 'choice') {
    cur.order = cur.order || choiceOrder(q);
    // data-v는 원래 보기 번호(채점용), 화면의 ①~④는 섞인 순서
    ans = `<div class="choices">${cur.order.map((k, pos) => `<button type="button" class="ch" data-act="pick" data-v="${k + 1}"><span>${CIRC[pos]}</span><span style="color:inherit;font-weight:inherit">${rich(q.choices[k])}</span></button>`).join('')}</div>`;
  }
  else if (q.type === 'ox') ans = `<div class="ox"><button type="button" class="ch" data-act="pick" data-v="O">O</button><button type="button" class="ch" data-act="pick" data-v="X">X</button></div>`;
  else ans = `<form class="short"><input id="ans" inputmode="${q.numeric ? 'decimal' : 'text'}" autocomplete="off" autocapitalize="off" enterkeyhint="done" placeholder="답을 입력하세요" aria-label="답"><button class="btn">확인</button></form>`;
  const from = Q.mock ? `${subjLabel(u.subject)}` : esc(u.title);
  return `<div class="qtop"><a class="back" href="${esc(Q.back)}">← 그만 풀기</a>${Q.deadline ? '<span id="timer" class="timer"></span>' : ''}<span>${Q.i + 1} / ${n}</span></div>
  <div class="bar"><i style="width:${Math.round(Q.i * 100 / n)}%"></i></div>
  <section class="paper" id="paper">
    <p class="qfrom">${from}</p>
    <p class="qtext"><b>${Q.i + 1}.</b>${rich(q.q)}</p>
    ${q.table ? table(q.table) : ''}
    ${codeBlock(q.code)}
    ${figs(q.figure)}
    ${ans}
    <div id="result" aria-live="polite"></div>
  </section>`;
}
const norm = s => String(s).replace(/\s+/g, '').replace(/[()（）\-_·.,]/g, '').toLowerCase();
const numOf = s => { const m = String(s).replace(/\s+/g, '').match(/^(-?\d+(?:\.\d+)?)[^\d./]*$/); return m ? Number(m[1]) : null; };
const sameShort = (q, a, given) => norm(a) === norm(given) || (q.numeric && numOf(given) !== null && numOf(given) === numOf(a));
// 보기 순서 섞기: 정답이 특정 번호에 몰리지 않게 풀 때마다 섞음.
// '모두 ~', '없다' 같은 보기는 원래 자리에 고정. 문제에 "fixedOrder": true가 있으면 섞지 않음.
const PIN = /^(모두 |없다$|없음$)/;
function choiceOrder(q) {
  const idx = q.choices.map((_, k) => k);
  if (q.fixedOrder) return idx;
  const free = shuffle(idx.filter(k => !PIN.test(q.choices[k])));
  return idx.map(k => PIN.test(q.choices[k]) ? k : free.shift());
}
const answerText = (q, order) => {
  if (q.type !== 'choice') return [].concat(q.answer)[0];
  const k = q.answer - 1, pos = order ? order.indexOf(k) : k;
  return CIRC[pos] + ' ' + q.choices[k];
};
function grade(given) {
  const cur = Q.items[Q.i], { u, q } = cur;
  if (cur.done) return;
  cur.done = true;
  const ok = q.type === 'short' ? [].concat(q.answer).some(a => sameShort(q, a, given)) : String(q.answer) === String(given);
  cur.ok = ok;
  record(qkey(u, q), ok);
  if (ok) Q.score++; else Q.wrong.push({ u, q });
  const paper = $('#paper');
  paper.querySelectorAll('.ch').forEach(b => {
    b.disabled = true;
    if (b.dataset.v === String(q.answer)) b.classList.add('right');
    else if (b.dataset.v === String(given)) b.classList.add('picked');
  });
  paper.querySelectorAll('.short input, .short button').forEach(x => { x.disabled = true; });
  paper.insertAdjacentHTML('afterbegin', `<div class="mark ${ok ? 'o' : 'x'}" aria-hidden="true"></div>`);
  $('#result').innerHTML = `<div class="res"><b>${ok ? '맞았어요' : '틀렸어요'}</b>${ok ? '' : '정답: ' + esc(answerText(q, cur.order))}</div>
    ${q.explain ? `<div class="explain"><b>풀이</b>${linkTerms(rich(q.explain), glossNow(u.subject), u.id)}${figs(q.explainFigure)}</div>` : ''}
    <button type="button" class="btn" data-act="next">${Q.i + 1 < Q.items.length ? '다음 문제' : '결과 보기'}</button>`;
  hydrateFigs($('#result'));
  $('#result .btn').focus({ preventScroll: true });
  $('#result').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}
// 모의고사 채점: 과목마다 100점 환산, 과락(cut 미만), 평균(pass 이상) 합격
function mockResult() {
  const subs = {};
  Q.items.forEach(x => { const s = subs[x.u.subject] || (subs[x.u.subject] = [0, 0]); s[1]++; if (x.ok) s[0]++; });
  const scores = Object.entries(subs).map(([s, [ok, n]]) => ({ s, ok, n, score: Math.round(ok * 100 / n) }));
  const avg = Math.round(scores.reduce((t, x) => t + x.score, 0) / scores.length * 10) / 10;
  const cuts = scores.filter(x => x.score < C.exam.cut).map(x => x.s);
  const full = scores.length === SUBJ().length; // 4과목을 다 본 모의고사만 '합격/불합격'
  const pass = !cuts.length && avg >= C.exam.pass;
  const label = full ? (pass ? '합격' : '불합격') : pass ? '합격선 넘음' : cuts.length ? '과락' : '합격선 미달';
  return { subs, scores, avg, cuts, pass, label };
}
function renderEnd() {
  const n = Q.items.length, s = Q.score;
  let mock = '';
  if (Q.mock) {
    const r = Q.result || (Q.result = mockResult());
    if (!Q.saved) { // 끝까지 푼 모의고사만 기록 (최근 20개)
      Q.saved = true;
      store.set('mocks', [{ t: Date.now(), title: Q.title, avg: r.avg, pass: r.pass, label: r.label, cuts: r.cuts, subs: r.subs }, ...store.get('mocks', [])].slice(0, 20));
    }
    const used = Q.start ? clock((Q.ended || (Q.ended = Date.now())) - Q.start) : '';
    mock = `<div class="verdict ${r.pass ? 'ok' : 'ng'}">${r.label}<small>평균 ${r.avg}점${r.cuts.length ? ` · 과락 ${r.cuts.map(x => esc(subj(x).short)).join(', ')}` : ''}</small></div>
      <div class="scroll"><table class="scores"><thead><tr><th>과목</th><th>맞힘</th><th>점수</th><th></th></tr></thead><tbody>
      ${r.scores.map(x => `<tr class="${x.score < C.exam.cut ? 'cut' : ''}"><td>${esc(subj(x.s).short)}</td><td>${x.ok}/${x.n}</td><td><b>${x.score}</b></td><td>${x.score < C.exam.cut ? '과락' : ''}</td></tr>`).join('')}
      </tbody></table></div>
      ${used ? `<p class="sub">걸린 시간 ${used}</p>` : ''}`;
  }
  return `<section class="paper end">
    <p class="sub">${esc(Q.title)}</p>
    <div class="score"><span class="pen">${s}</span> / ${n}</div>
    ${mock}
    <p>${s === n ? '모두 맞았어요!' : `${n - s}문제를 틀렸어요. 틀린 문제는 오답노트에 모였어요.`}</p>
    <div class="row">${Q.wrong.length ? '<button type="button" class="btn" data-act="again">틀린 문제만 다시</button>' : ''}
    <a class="btn ghost" href="${esc(Q.back)}">돌아가기</a></div></section>`;
}
const paint = html => {
  view.innerHTML = html; hydrateFigs(); window.scrollTo(0, 0);
  if ($('#timer') && !timer) { timer = setInterval(tick, 1000); } tick();
};

view.addEventListener('click', e => {
  const b = e.target.closest('button[data-act]');
  if (!b || !Q) return;
  const a = b.dataset.act;
  if (a === 'pick') grade(b.dataset.v);
  else if (a === 'next') { Q.i++; paint(renderQ()); }
  else if (a === 'again') { Object.assign(Q, { title: Q.title + ' (틀린 문제)', items: Q.wrong.map(x => ({ u: x.u, q: x.q })), wrong: [], i: 0, score: 0, mock: false, deadline: null }); paint(renderQ()); }
});
view.addEventListener('submit', e => {
  e.preventDefault();
  const v = $('#ans')?.value.trim();
  if (v) grade(v);
});
view.addEventListener('change', e => {
  if (e.target.id !== 'myDate') return;
  if (e.target.value) prefs.examDate = e.target.value; else delete prefs.examDate;
  store.set('prefs', prefs); route();
});

// ───────── 라우터 (#home, #study-과목, #unit-ID, #quiz-ID, #exams, #mock-all|과목, #wrong, #retry, #terms-과목) ─────────
const TAB = { unit: 'study', quiz: 'study', terms: 'study', mock: 'exams', retry: 'wrong' };
const VIEWS = { home: vHome, study: vStudy, exams: vExams, unit: vUnit, wrong: vWrong, terms: vTerms };
let ticket = 0;
async function route() {
  const my = ++ticket;
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const m = h.match(/^(home|study|exams|unit|quiz|mock|retry|wrong|terms)(?:-(.+))?$/) || [h, 'home'];
  const [, r, arg] = m;
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.t === (TAB[r] || r)));
  const t = target();
  $('#who').textContent = t ? `${t.mine ? '내 시험' : '다음 시험'} ${ddayOf(t)}` : '';
  try {
    const html = (r === 'quiz' || r === 'mock' || r === 'retry') ? await startQuiz(r, arg) : await VIEWS[r](arg);
    if (my === ticket) paint(html);
  } catch (err) {
    console.error(err);
    if (my === ticket) paint(`<div class="empty">불러오지 못했어요.<br><small>${esc(err.message)}</small></div>`);
  }
}

(async () => {
  try { C = await load('data/catalog.json'); }
  catch (err) { paint(`<div class="empty">자료 목록을 불러오지 못했어요.<br><small>${esc(err.message)}</small></div>`); return; }
  prefs = store.get('prefs', {});
  addEventListener('hashchange', route);
  route();
  // 오프라인 지원: 직접 연 https 사이트에서만
  if ('serviceWorker' in navigator && window.top === window && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
}
