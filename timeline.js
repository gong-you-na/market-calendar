/* AI 반도체 수출통제 기록부 (#sec-timeline) — data/timeline.json(수동)과 data/market.json(하루 2회)을 읽어 그린다.
   구성: 숫자 한 줄 → 가로 스윔레인 타임라인(점을 누르면 아래 상자가 열림) → 접힌 패널 4개(연결 지도·남은 일정·주가 비교·결론 안 난 것).
   app.js와 독립. 화면에는 출처를 표시하지 않는다(런북 2-1). timeline.json의 src는 기록용. */
(async function () {
  const box = document.getElementById("timeline");
  if (!box) return;
  const get = async (u) => { try { const r = await fetch(u + "?v=" + Date.now()); return r.ok ? await r.json() : null; } catch (e) { return null; } };
  const [T, M] = await Promise.all([get("data/timeline.json"), get("data/market.json")]);
  if (!T || !T.events) { box.innerHTML = `<div class="tl-card">기록부 데이터를 불러오지 못했습니다.</div>`; return; }

  const $ = (s, el = box) => el.querySelector(s);
  const $$ = (s, el = box) => Array.from(el.querySelectorAll(s));
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const NS = "http://www.w3.org/2000/svg";
  const el = (tag, attrs, parent) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const md = (d) => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
  const ymd = (d) => `${d.slice(0, 4)}.${+d.slice(5, 7)}.${+d.slice(8, 10)}`;
  const mo = () => document.documentElement.classList.contains("mo");
  const LANES = T.lanes, LK = Object.keys(LANES), EV = T.events, UP = T.upcoming || [], PEND = T.pending || [];
  const now = new Date(); const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
  const today = kst.toISOString().slice(0, 10);
  const dday = (d) => Math.round((new Date(d + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
  const ddTxt = (d) => { const n = dday(d); return n === 0 ? "오늘" : n > 0 ? `D-${n}` : `D+${-n}`; };

  /* 레인 글리프: ● 워싱턴 · ◆ 엔비디아 · ■ 한국 · ▲ 시장 */
  const glyph = (lane) => ({
    us: `<svg viewBox="0 0 12 12"><circle class="f" cx="6" cy="6" r="5.2"/></svg>`,
    nv: `<svg viewBox="0 0 12 12"><path class="o" d="M6 .8 L11.2 6 L6 11.2 L.8 6Z"/></svg>`,
    kr: `<svg viewBox="0 0 12 12"><rect class="f" x="1" y="1" width="10" height="10" rx="1.5"/></svg>`,
    mk: `<svg viewBox="0 0 12 12"><path class="o" d="M6 1 L11.2 10.6 L.8 10.6Z"/></svg>`,
  }[lane] || "");
  const gi = (lane) => `<span class="gi">${glyph(lane)}</span>`;

  const keyEv = EV.filter((e) => e.key);

  /* ── 차트 데이터 (market.json spark 지수화) ── */
  const SER = T.chart.series; const ON = new Set(SER.map((s) => s[0]));
  function seriesData() {
    if (!M) return null; const map = {};
    const ks = (M.items || []).find((x) => x.key === "kospi"); if (ks?.spark) map.kospi = ks.spark;
    (M.companies || []).forEach((c) => { if (c.spark) map[c.ticker] = c.spark; });
    const have = SER.filter((s) => map[s[0]]?.length > 2); if (!have.length) return null;
    const start = have.map((s) => map[s[0]][0].d).sort().slice(-1)[0];
    const dates = Array.from(new Set(have.flatMap((s) => map[s[0]].map((p) => p.d)))).filter((d) => d >= start).sort();
    const out = have.map((s) => { const pts = map[s[0]].filter((p) => p.d >= start); const base = pts[0].v; return { k: s[0], name: s[1], i: SER.findIndex((x) => x[0] === s[0]), pts: pts.map((p, j) => ({ d: p.d, v: p.v, idx: p.v / base * 100, ch: j ? (p.v / pts[j - 1].v - 1) * 100 : 0 })) }; });
    return { dates, series: out, start };
  }
  const DATA = seriesData();
  const CH = DATA ? keyEv.filter((e) => DATA.dates.includes(e.d)) : [];
  CH.forEach((e, i) => { e.no = i + 1; });
  /* 타임라인 항목 = 지난 사건 + 오늘 + 예정 */
  const items = [
    ...EV.map((e, i) => ({ ...e, kind: "ev", i })),
    { kind: "today", d: today, lane: null },
    ...UP.map((u, i) => ({ ...u, kind: "up", i, d: u.kd || u.d })),
  ];

  /* ── 뼈대 ── */
  box.innerHTML = `
    <div class="tl-facts tl-rv">${(T.facts || []).map((f) => `<div class="tl-fact"><b>${esc(f.v)}</b><span>${esc(f.l)}</span><small>${esc(f.sub)}</small></div>`).join("")}</div>

    <div class="tl-card tl-board tl-rv">
      <div class="tl-tools">
        <div class="seg sm" id="tlSeg" role="group" aria-label="자리 선택">
          <button type="button" data-f="all" class="on" aria-pressed="true">전체</button>
          ${LK.map((k) => `<button type="button" data-f="${k}" aria-pressed="false">${gi(k)}${esc(LANES[k].label)}</button>`).join("")}
        </div>
        <span class="tl-hint" id="tlHint">점을 누르면 아래에 내용이 열립니다 · 가로로 밀어 넘기기</span>
        <div class="tl-nav"><button type="button" class="tl-guide-btn" id="tlGuideBtn" aria-haspopup="dialog"><i></i>사용 가이드</button><button type="button" id="tlPrev" aria-label="이전 사건">‹</button><button type="button" id="tlNext" aria-label="다음 사건">›</button></div>
      </div>
      <div class="tl-strip" id="tlStrip" tabindex="0" aria-label="가로 타임라인"></div>
      <div class="tl-detail" id="tlDetail" aria-live="polite"></div>
    </div>

    <div class="tl-tabs tl-rv" id="tlTabs" role="tablist">
      <button type="button" role="tab" data-p="chain" aria-expanded="false">연결 지도<small>워싱턴 → 코스피</small></button>
      <button type="button" role="tab" data-p="up" aria-expanded="false">남은 일정<small>${UP.length}건 · 가장 가까운 ${UP[0] ? ddTxt(UP[0].kd || UP[0].d) : "—"}</small></button>
      <button type="button" role="tab" data-p="chart" aria-expanded="false">주가 비교<small>엔비디아·삼성·하이닉스·코스피</small></button>
      <button type="button" role="tab" data-p="pend" aria-expanded="false">결론 안 난 것<small>${PEND.length}건</small></button>
    </div>
    <div class="tl-panels">
      <div class="tl-panel" data-p="chain"><div class="tl-pin tl-card tl-chain" id="tlChain">
        <div class="tl-h"><b>워싱턴의 결정이 코스피까지 오는 길</b><small>칸을 누르면 타임라인이 그 자리로 걸러집니다</small></div>
        <div class="tl-nodes" id="tlNodes">${T.chain.map((c, i) => `<div class="tl-node" data-lane="${c.id}" role="button" tabindex="0" aria-label="${esc(c.k)} 기록만 보기"><div class="k"><span class="n">${i + 1}</span>${esc(c.k)}</div><h4>${esc(c.t)}</h4><ul>${c.f.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}</div>
        <svg class="tl-edges" id="tlEdges" aria-hidden="true"></svg><div id="tlEdgeLbls"></div>
        <p class="tl-chain-note">점선 화살표는 영향이 전달되는 방향, 회색 선은 미국 규칙이 한국 공장과 고객에 <b>직접</b> 적용되는 길입니다. 어느 칸도 다른 칸의 결과를 보장하지 않습니다.</p>
      </div></div>
      <div class="tl-panel" data-p="up"><div class="tl-pin tl-card">
        <div class="tl-h"><b>남은 일정</b><small>한국시간 · 현지 날짜는 괄호 · 점을 누르면 타임라인에서도 열립니다</small></div>
        <ul class="tl-ul" id="tlUp">${UP.map((u, i) => `<li class="tl-up" data-up="${i}" tabindex="0"><div class="dd ${dday(u.kd || u.d) === 0 ? "now" : ""}"><b>${ddTxt(u.kd || u.d)}</b><small>${esc(u.kst)}<br>(현지 ${md(u.d)})</small></div>
          <div><div class="t">${esc(u.t)}${u.open === true ? `<span class="tl-pill open">공개</span>` : u.open === false ? `<span class="tl-pill">비공개</span>` : ""}${u.est ? `<span class="tl-pill est">확정 전</span>` : ""}</div><div class="s">${esc(u.s)}</div></div></li>`).join("")}</ul>
      </div></div>
      <div class="tl-panel" data-p="chart"><div class="tl-pin tl-card">
        <div class="tl-h"><b>같은 날 움직인 네 개의 선</b><small id="tlChartSub"></small></div>
        <div class="tl-leg" id="tlLeg"></div>
        <div class="tl-chartbox" id="tlChartBox"><svg id="tlChart" role="img" aria-label="엔비디아·삼성전자·SK하이닉스·코스피 종가 지수화 비교"></svg><div class="tl-tip" id="tlTip"></div></div>
        <p class="tl-note">첫 날 종가를 100으로 놓고 흐름만 비교합니다. 숫자 달린 점은 타임라인의 주요 사건(누르면 열림). 미국 종가와 한국 종가는 시차로 하루 어긋나 보일 수 있습니다.</p>
      </div></div>
      <div class="tl-panel" data-p="pend"><div class="tl-pin tl-card tl-pend">
        <div class="tl-h"><b>결론이 안 난 것</b><small>진행 중 · 미공개 — 결론이 나면 기록으로 옮깁니다</small></div>
        <ul class="tl-ul">${PEND.map((p) => `<li><b>${esc(p.t)}</b>${esc(p.s)}</li>`).join("")}</ul>
      </div></div>
    </div>
    <p class="tl-method">사건은 각 나라의 현지 날짜, 숫자는 그 거래일 종가 기준(미국 사건의 한국시간은 다음 날 새벽). '의혹·미확인'은 수사·조사 중이거나 당사자 확인이 없는 내용입니다. 공개된 일정·공시·발표 수치를 날짜순으로 정리한 학습 자료이며 어떤 종목의 매수·매도도 권하지 않습니다.</p>`;

  /* ── 가로 스윔레인 ── */
  let FILTER = "all", SEL = -1;
  const vis = (it) => it.kind === "today" || FILTER === "all" || it.lane === FILTER;
  function drawStrip() {
    const strip = $("#tlStrip"); strip.innerHTML = "";
    const list = items.map((it, idx) => ({ it, idx })).filter(({ it }) => vis(it));
    // 월 묶음
    const groups = []; list.forEach((x) => { const it = x.it; const g = it.kind === "today" ? "오늘" : it.d < "2026-01-01" ? "2024~25 배경" : it.kind === "up" ? "예정" : `${+it.d.slice(5, 7)}월`; if (!groups.length || groups[groups.length - 1].g !== g) groups.push({ g, n: 0 }); groups[groups.length - 1].n++; });
    const W = (it) => it.kind === "today" ? 30 : (it.tag === "배경" ? 38 : 44);
    const wrap = document.createElement("div"); wrap.className = "tl-grid"; wrap.style.setProperty("--lanes", LK.length);
    // 월 행
    const mrow = document.createElement("div"); mrow.className = "tl-mrow"; mrow.innerHTML = `<span class="tl-lh"></span>`;
    let k = 0; groups.forEach((g) => { const w = list.slice(k, k + g.n).reduce((a, x) => a + W(x.it), 0); k += g.n; const s = document.createElement("span"); s.className = "tl-m" + (g.g === "예정" ? " fut" : "") + (g.g === "오늘" ? " now" : ""); s.style.width = w + "px"; s.innerHTML = `<i>${g.g}</i>`; mrow.appendChild(s); });
    wrap.appendChild(mrow);
    // 레인 행
    LK.forEach((lane) => {
      const row = document.createElement("div"); row.className = "tl-row" + (FILTER !== "all" && lane !== FILTER ? " dim" : ""); row.dataset.lane = lane;
      row.innerHTML = `<span class="tl-lh">${gi(lane)}${esc(LANES[lane].label)}</span>`;
      list.forEach(({ it, idx }) => {
        const c = document.createElement("span"); c.className = "tl-cell" + (it.kind === "today" ? " tdy" : ""); c.style.width = W(it) + "px";
        if (it.kind === "today") c.innerHTML = `<i class="tl-tline"></i>`;
        else if (it.lane === lane) {
          const b = document.createElement("button"); b.type = "button"; b.dataset.idx = idx;
          b.className = "tl-pt" + (it.key ? " key" : "") + (it.tag === "배경" ? " bg" : "") + (it.kind === "up" ? " fut" : "") + (idx === SEL ? " on" : "");
          b.setAttribute("aria-pressed", idx === SEL); b.title = `${md(it.d)} ${it.t}`;
          b.innerHTML = it.no ? `<em>${it.no}</em>` : glyph(lane);
          b.addEventListener("click", () => select(idx)); b.addEventListener("mouseenter", () => hlDate(it.d, true)); b.addEventListener("mouseleave", () => hlDate(it.d, false));
          c.appendChild(b);
        }
        row.appendChild(c);
      });
      wrap.appendChild(row);
    });
    // 날짜 행
    const drow = document.createElement("div"); drow.className = "tl-drow"; drow.innerHTML = `<span class="tl-lh"></span>`;
    list.forEach(({ it, idx }) => { const s = document.createElement("span"); s.className = "tl-d" + (idx === SEL ? " on" : "") + (it.kind === "today" ? " tdy" : ""); s.style.width = W(it) + "px"; s.textContent = it.kind === "today" ? "" : (it.tag === "배경" ? `${it.d.slice(2, 4)}.${+it.d.slice(5, 7)}` : md(it.d)); drow.appendChild(s); });
    wrap.appendChild(drow);
    strip.appendChild(wrap);
    revealDots();
  }
  function revealDots() {
    const pts = $$(".tl-pt"); if (!mo()) { pts.forEach((p) => p.classList.add("in")); return; }
    const strip = $("#tlStrip"), sl = strip.scrollLeft, sw = strip.clientWidth;
    pts.forEach((p) => { const x = p.parentElement.offsetLeft - sl; const t = x < 0 || x > sw ? 0 : Math.min(x / sw, 1) * 0.6; p.style.transitionDelay = t.toFixed(2) + "s"; });
    requestAnimationFrame(() => requestAnimationFrame(() => pts.forEach((p) => p.classList.add("in"))));
  }
  function select(idx, scroll = true) {
    SEL = idx; const it = items[idx];
    $$(".tl-pt").forEach((p) => { const on = +p.dataset.idx === idx; p.classList.toggle("on", on); p.setAttribute("aria-pressed", on); });
    $$(".tl-d").forEach((s, j) => s.classList.remove("on"));
    const onPt = $(`.tl-pt[data-idx="${idx}"]`); if (onPt) { const cell = onPt.parentElement, col = Array.from(cell.parentElement.children).indexOf(cell); const d = $(".tl-drow")?.children[col]; if (d) d.classList.add("on"); if (scroll) cell.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" }); }
    drawDetail(it);
    hlDate(it.d, true, true);
  }
  function drawDetail(it) {
    const d = $("#tlDetail"); d.classList.remove("in");
    if (!it) { d.innerHTML = `<div class="tl-dbox empty">타임라인의 점을 누르면 그날 무슨 일이 있었는지 여기에 열립니다.</div>`; requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("in"))); return; }
    const lane = `<span class="ln">${gi(it.lane)}${esc(LANES[it.lane]?.label || "")}</span>`;
    if (it.kind === "up") {
      d.innerHTML = `<div class="tl-dbox fut"><div class="m"><span class="dd">${ddTxt(it.d)}</span><span class="d">${esc(it.kst)} <small>(현지 ${md(it.d)})</small></span>${lane}${it.open === true ? `<span class="tl-pill open">공개</span>` : it.open === false ? `<span class="tl-pill">비공개</span>` : ""}${it.est ? `<span class="tl-pill est">확정 전</span>` : ""}</div>
        <h5>${esc(it.t)}</h5><p>${esc(it.s)}</p><i class="sheen"></i></div>`;
    } else {
      const tag = it.tag ? `<span class="tag ${/의혹|미확인/.test(it.tag) ? "warn" : ""}">${esc(it.tag)}</span>` : "";
      d.innerHTML = `<div class="tl-dbox ${it.key ? "key" : ""}"><div class="m"><span class="d">${ymd(it.d)}</span>${lane}${tag}${it.no ? `<span class="tag">차트 ${it.no}</span>` : ""}</div>
        <h5>${esc(it.t)}</h5><p>${esc(it.s)}</p>${it.n ? `<div class="nums">${it.n.map(([l, v]) => `<span>${esc(l)}<b>${esc(v)}</b></span>`).join("")}</div>` : ""}<i class="sheen"></i></div>`;
    }
    requestAnimationFrame(() => requestAnimationFrame(() => d.classList.add("in")));
  }
  function step(dir) {
    const order = items.map((it, idx) => idx).filter((idx) => items[idx].kind !== "today" && vis(items[idx]));
    if (!order.length) return; let k = order.indexOf(SEL); k = k < 0 ? (dir > 0 ? 0 : order.length - 1) : Math.min(order.length - 1, Math.max(0, k + dir)); select(order[k]);
  }
  $("#tlPrev").addEventListener("click", () => step(-1)); $("#tlNext").addEventListener("click", () => step(1));
  $("#tlStrip").addEventListener("keydown", (e) => { if (e.key === "ArrowRight") { e.preventDefault(); step(1); } if (e.key === "ArrowLeft") { e.preventDefault(); step(-1); } });
  // 세로 휠 → 가로 스크롤
  $("#tlStrip").addEventListener("wheel", (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { const s = e.currentTarget; const before = s.scrollLeft; s.scrollLeft += e.deltaY; if (s.scrollLeft !== before) e.preventDefault(); } }, { passive: false });
  function setFilter(f) {
    FILTER = f;
    $$("#tlSeg button").forEach((b) => { const on = b.dataset.f === f; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    $$(".tl-node").forEach((n) => n.classList.toggle("on", n.dataset.lane === f));
    $$(".tl-row").forEach((r) => r.classList.toggle("dim", f !== "all" && r.dataset.lane !== f));
    if (SEL >= 0 && !vis(items[SEL])) { const past = items.map((it, idx) => idx).filter((idx) => items[idx].kind === "ev" && vis(items[idx])); SEL = past.length ? past[past.length - 1] : -1; }
    drawStrip(); if (SEL >= 0) select(SEL, false); else { drawDetail(null); parkToday(); }
  }
  $("#tlSeg").addEventListener("click", (ev) => { const b = ev.target.closest("button[data-f]"); if (b) setFilter(b.dataset.f); });

  /* ── 접힌 패널 ── */
  let OPEN = null;
  function openPanel(p) {
    OPEN = OPEN === p ? null : p;
    $$("#tlTabs button").forEach((b) => b.setAttribute("aria-expanded", b.dataset.p === OPEN));
    $$(".tl-panel").forEach((x) => x.classList.toggle("open", x.dataset.p === OPEN));
    const after = (fn) => { const pn = $(`.tl-panel[data-p="${OPEN}"]`); let done = false; const run = () => { if (done) return; done = true; fn(); }; pn.addEventListener("transitionend", run, { once: true }); setTimeout(run, mo() ? 620 : 30); };
    if (OPEN === "chain") after(() => { drawEdges(); const c = $("#tlChain"); c.classList.add("in"); setTimeout(() => c.classList.add("flow"), 1800); });
    if (OPEN === "chart") after(() => { drawChart(); const c = $("#tlChartBox"); c.classList.add("in"); setTimeout(() => c.classList.add("drawn"), 1800); });
    if (OPEN === "up") $("#tlUp").closest(".tl-panel").classList.add("in");
  }
  $("#tlTabs").addEventListener("click", (e) => { const b = e.target.closest("button[data-p]"); if (b) openPanel(b.dataset.p); });
  $$(".tl-node").forEach((n) => { const go = () => { setFilter(n.classList.contains("on") ? "all" : n.dataset.lane); $("#tlStrip").scrollIntoView({ behavior: "smooth", block: "center" }); }; n.addEventListener("click", go); n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } }); });
  $("#tlUp").addEventListener("click", (e) => { const li = e.target.closest("li[data-up]"); if (!li) return; const idx = items.findIndex((it) => it.kind === "up" && it.i === +li.dataset.up); if (idx >= 0) { select(idx); $("#tlStrip").scrollIntoView({ behavior: "smooth", block: "center" }); } });

  /* ── 연결 지도 화살표 ── */
  function drawEdges() {
    const wrap = $("#tlChain"), svg = $("#tlEdges"), lbls = $("#tlEdgeLbls"); if (!wrap.offsetParent) return; svg.innerHTML = ""; lbls.innerHTML = "";
    const vertical = innerWidth <= 900;
    $("#tlNodes").style.marginTop = vertical ? "" : "118px";
    const W = wrap.clientWidth, H = wrap.clientHeight; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const R = wrap.getBoundingClientRect();
    const nodes = $$(".tl-node").map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.lane, x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }; });
    const by = (id) => nodes.find((n) => n.id === id);
    const path = (d, cls) => { const p = el("path", { d, class: "e " + cls }, svg); p.style.setProperty("--len", p.getTotalLength().toFixed(0)); return p; };
    const head = (x, y, ang, cls) => el("path", { d: `M0 0 L-7 -3.5 L-7 3.5Z`, transform: `translate(${x} ${y}) rotate(${ang})`, class: "ah " + cls }, svg);
    const lbl = (x, y, t, cls = "") => { const d = document.createElement("div"); d.className = "tl-edge-lbl " + cls; d.textContent = t; d.style.left = x + "px"; d.style.top = y + "px"; lbls.appendChild(d); };
    if (!vertical) {
      const yRow = nodes[0].y - 62, r = 11;
      nodes.forEach((n, i) => { const cx = n.x + n.w / 2; el("line", { x1: cx, x2: cx, y1: yRow + r, y2: n.y, class: "tick" }, svg); const g = el("g", { class: "dot" }, svg); el("circle", { cx, cy: yRow, r }, g); const t = el("text", { x: cx, y: yRow + 3.6 }, g); t.textContent = i + 1; });
      T.chain.forEach((c, i) => { if (!c.edge) return; const a = by(c.id), b = by(c.edge.to); if (!a || !b) return; const x1 = a.x + a.w / 2 + r + 4, x2 = b.x + b.w / 2 - r - 4; path(`M${x1} ${yRow} L${x2 - 8} ${yRow}`, "e" + (i + 1)); head(x2 - 1, yRow, 0, ""); lbl((x1 + x2) / 2, yRow + 24, c.edge.l); });
      if (T.bypass) { const a = by(T.bypass.from), b = by(T.bypass.to); if (a && b) { const x1 = a.x + a.w / 2, x2 = b.x + b.w / 2, lift = 44; path(`M${x1 + 4} ${yRow - r - 2} C ${x1 + 40} ${yRow - lift}, ${x2 - 40} ${yRow - lift}, ${x2 - 4} ${yRow - r - 8}`, "by"); head(x2 - 3, yRow - r - 2, 80, "by"); lbl((x1 + x2) / 2, yRow - lift + 2, T.bypass.l, "by"); } }
    } else {
      T.chain.forEach((c, i) => { if (!c.edge) return; const a = by(c.id), b = by(c.edge.to); if (!a || !b) return; const x = a.x + 28, y1 = a.y + a.h, y2 = b.y; path(`M${x} ${y1} L${x} ${y2 - 8}`, "e" + (i + 1)); head(x, y2 - 1, 90, ""); lbl(x + 16, y1 + 14, c.edge.l, "lft"); });
      if (T.bypass) { const a = by(T.bypass.from), b = by(T.bypass.to); if (a && b) { const xr = a.x + a.w - 14, y1 = a.y + a.h, y2 = b.y, bend = 12; path(`M${xr} ${y1} C ${xr + bend} ${y1 + 30}, ${xr + bend} ${y2 - 30}, ${xr} ${y2 - 8}`, "by"); head(xr, y2 - 1, 90, "by"); lbl(a.x + a.w, y1 + 14, "직접 적용(VEU · 파운드리 규칙) ↓", "by rgt"); } }
    }
  }

  /* ── 가격 연동 차트 ── */
  const styleOf = (i) => ({ stroke: i === 3 ? css("--grey2") : css("--ink"), width: i === 0 ? 2 : 1.4, dash: i === 1 ? "6 4" : i === 2 ? "1.5 3.5" : "" });
  $("#tlLeg").innerHTML = DATA ? DATA.series.map((s) => `<button type="button" data-k="${s.k}" aria-pressed="true"><i class="${["", "s1", "s2", "s3"][s.i]}"></i>${esc(s.name)}</button>`).join("") : "";
  $("#tlLeg").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (!b) return; const k = b.dataset.k; if (ON.has(k)) { if (ON.size === 1) return; ON.delete(k); } else ON.add(k); b.setAttribute("aria-pressed", ON.has(k)); drawChart(); });
  $("#tlChartSub").textContent = DATA ? `${md(DATA.start)} 종가 = 100 · ${M.updated || ""} 갱신` : "체온계 데이터 없음";
  function drawChart() {
    const wrap = $("#tlChartBox"), svg = $("#tlChart"); if (!wrap.offsetParent) return; svg.innerHTML = "";
    if (!DATA) { svg.setAttribute("height", 0); return; }
    const W = wrap.clientWidth, narrow = W < 420, H = narrow ? 240 : 300, m = { l: 34, r: 12, t: 46, b: 24 };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const D = DATA.dates, n = D.length, pw = W - m.l - m.r, ph = H - m.t - m.b, xi = (i) => m.l + pw * i / (n - 1), X = (d) => xi(D.indexOf(d));
    const vals = DATA.series.filter((s) => ON.has(s.k)).flatMap((s) => s.pts.map((p) => p.idx));
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.1 || 5; lo -= pad; hi += pad;
    const Y = (v) => m.t + ph * (1 - (v - lo) / (hi - lo));
    const ax = el("g", { class: "ax" }, svg); const stp = (hi - lo) > 60 ? 20 : 10;
    for (let v = Math.ceil(lo / stp) * stp; v <= hi; v += stp) { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), "stroke-dasharray": v === 100 ? "" : "2 4" }, ax); const t = el("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end" }, ax); t.textContent = v; }
    const every = Math.max(1, Math.round(n / (narrow ? 4 : 7)));
    D.forEach((d, i) => { if (i % every === 0 || i === n - 1) { const t = el("text", { x: xi(i), y: H - 6, "text-anchor": "middle" }, ax); t.textContent = md(d); } });
    DATA.series.forEach((s) => { if (!ON.has(s.k)) return; const st = styleOf(s.i); let p = ""; s.pts.forEach((pt, j) => { p += (j ? "L" : "M") + X(pt.d).toFixed(1) + " " + Y(pt.idx).toFixed(1); });
      const path = el("path", { d: p, class: "ln l" + (s.i + 1), stroke: st.stroke, "stroke-width": st.width }, svg); if (st.dash) path.setAttribute("stroke-dasharray", st.dash); path.style.setProperty("--len", Math.ceil(path.getTotalLength() + 10));
      const last = s.pts[s.pts.length - 1]; el("circle", { cx: X(last.d), cy: Y(last.idx), r: 2.8, fill: st.stroke }, svg); });
    let px = -99, row = 0;
    CH.forEach((e) => { const x = X(e.d); row = (x - px < 20) ? (row ? 0 : 1) : 0; px = x;
      const g = el("g", { class: "mk", "data-d": e.d, role: "button", tabindex: 0, "aria-label": `${md(e.d)} ${e.t}` }, svg);
      el("line", { x1: x, x2: x, y1: m.t - 6, y2: H - m.b, "stroke-dasharray": "2 3" }, g);
      const cy = m.t - 14 - row * 17; el("circle", { cx: x, cy, r: 7.5 }, g); const t = el("text", { x, y: cy + 3.3 }, g); t.textContent = e.no;
      const go = () => { const idx = items.findIndex((it) => it.kind === "ev" && it.i === EV.indexOf(e)); if (!vis(items[idx])) setFilter("all"); select(idx); $("#tlStrip").scrollIntoView({ behavior: "smooth", block: "center" }); };
      g.addEventListener("click", go); g.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); });
    });
    const hov = el("g", { style: "pointer-events:none" }, svg);
    const vl = el("line", { y1: m.t, y2: H - m.b, stroke: css("--grey2"), opacity: 0 }, hov);
    svg.onpointermove = (ev) => { const r = svg.getBoundingClientRect(), pxx = ev.clientX - r.left; if (pxx < m.l || pxx > W - m.r) { hideTip(); return; } const i = Math.round((pxx - m.l) / pw * (n - 1)); vl.setAttribute("x1", xi(i)); vl.setAttribute("x2", xi(i)); vl.setAttribute("opacity", 1);
      const mk = ev.target.closest && ev.target.closest(".mk"); const me = mk ? CH.find((e) => e.d === mk.dataset.d) : null; showTip(me ? me.d : D[i], me ? X(me.d) : xi(i), me); };
    svg.onpointerleave = () => { vl.setAttribute("opacity", 0); hideTip(); };
    wrap._geo = { W };
    if (SEL >= 0 && items[SEL]) hlDate(items[SEL].d, true, true);
  }
  const tip = () => $("#tlTip");
  function showTip(d, x, e) {
    const rows = DATA.series.filter((s) => ON.has(s.k)).map((s) => { const p = s.pts.find((q) => q.d === d); if (!p) return ""; const c = p.ch > 0 ? "+" : p.ch < 0 ? "−" : ""; return `<div><i style="border-top-style:${["solid", "dashed", "dotted", "solid"][s.i]};opacity:${s.i === 3 ? .6 : 1}"></i>${esc(s.name)} <b>${p.idx.toFixed(1)}</b> <span style="opacity:.75">${c}${Math.abs(p.ch).toFixed(2)}%</span></div>`; }).join("");
    tip().innerHTML = `<b>${ymd(d)}</b>${e ? ` · ${esc(e.t)}` : ""}${rows}`;
    const g = $("#tlChartBox")._geo || { W: 300 }; tip().style.left = Math.min(Math.max(x, 90), g.W - 90) + "px"; tip().style.top = "40px"; tip().classList.add("on");
  }
  function hideTip() { tip().classList.remove("on"); }
  function hlDate(d, on, sel) { $$(`.tl-chartbox .mk`).forEach((g) => { if (sel) g.classList.toggle("sel", g.dataset.d === d); else if (g.dataset.d === d) g.classList.toggle("hl", on); }); }

  /* ── 등장 ── */
  function reveal() {
    const els = $$(".tl-rv");
    if (!mo() || !("IntersectionObserver" in window)) { els.forEach((x) => x.classList.add("in")); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("in"); if (en.target.classList.contains("tl-board")) { revealDots(); $("#tlTabs").classList.add("in"); } io.unobserve(en.target); } }), { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    els.forEach((x) => io.observe(x));
  }

  const asof = document.getElementById("tlAsof");
  if (asof) asof.textContent = `${ymd(EV[0].d)}~${ymd(EV[EV.length - 1].d)} 기록 · 예정 ${UP.length}건 · ${T.updated || ""} 갱신`;
  drawStrip();
  const parkToday = () => { const strip = $("#tlStrip"), t = $(".tl-cell.tdy"); strip.scrollLeft = t ? Math.max(0, t.offsetLeft - strip.clientWidth * 0.68) : strip.scrollWidth; };
  parkToday();
  const last = keyEv[keyEv.length - 1]; const li0 = items.findIndex((it) => it.kind === "ev" && EV[it.i] === last); if (li0 >= 0) select(li0, false);
  reveal();
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { drawEdges(); drawChart(); }, 150); });
  new MutationObserver(() => drawChart()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => drawChart());
  document.fonts?.ready.then(() => drawEdges());

  /* ── 사용 가이드(빨간 상자 + 화살표로 순서 안내) ── */
  (function guide() {
    const btn = $("#tlGuideBtn"); if (!btn) return;
    const GRED = "#E03131";
    const steps = [
      { el: () => $(".tl-facts"), t: "① 숫자 네 개부터", s: "이 이슈의 크기를 먼저 잡습니다. 이번 주 의회 출석일, 사임→복귀까지 걸린 날수, 엔비디아 매출에서 중국이 차지하는 비중(2%), 한국 수출에서 반도체가 차지하는 비중(48.9%)." },
      { el: () => $("#tlStrip"), t: "② 가로 타임라인 — 네 줄을 세로로 읽기", s: "워싱턴·엔비디아·한국 반도체·시장, 네 줄이 날짜 순으로 놓여 있습니다. 같은 날짜를 위아래로 읽으면 '그날 동시에 무슨 일이 있었나'가 보입니다. 검은 번호 점이 주요 사건, 오른쪽 점선 점은 아직 오지 않은 일정입니다." },
      { el: () => $(".tl-pt.on") || $(".tl-pt.key"), t: "③ 점을 누르면", s: "그날의 사실이 아래 상자에 열립니다. 손가락으로 밀거나 마우스 휠, 키보드 ← →, 오른쪽 위 ‹ › 버튼으로 시간축을 넘길 수 있습니다.", pad: 14 },
      { el: () => $("#tlDetail"), t: "④ 그날의 상자", s: "날짜·자리·태그·제목·사실·숫자. '의혹·미확인' 태그가 붙은 것은 아직 조사 중인 내용입니다. 예정 일정을 누르면 D-day와 한국시간, 공개 여부가 나옵니다." },
      { el: () => $("#tlSeg"), t: "⑤ 한 줄만 보고 싶을 때", s: "자리 필터를 누르면 그 줄만 남고 나머지는 흐려집니다. '한국 반도체'를 누르면 삼성전자·SK하이닉스에 실제로 있었던 일만 순서대로 볼 수 있습니다." },
      { el: () => (OPEN === "chain" ? $('.tl-panel[data-p="chain"] .tl-h') : $('#tlTabs button[data-p="chain"]')), t: "⑥ 연결 지도", s: "워싱턴의 결정이 엔비디아 → 한국 메모리 → 코스피로 내려오는 길과, 미국 규칙이 한국 공장·고객에 직접 닿는 회색 길을 한 장으로 봅니다. 칸을 누르면 타임라인이 그 자리로 걸러집니다.", open: "chain", pos: "up" },
      { el: () => (OPEN === "chart" ? $('.tl-panel[data-p="chart"] .tl-chartbox') : $('#tlTabs button[data-p="chart"]')), t: "⑦ 주가 비교", s: "엔비디아·삼성전자·SK하이닉스·코스피를 같은 출발선(100)에 놓은 선입니다. 선 위의 번호 점은 타임라인의 번호와 같고, 누르면 그 사건이 열립니다. 하루 두 번 자동 갱신.", open: "chart", pos: "up" },
      { el: () => (OPEN === "up" ? $('.tl-panel[data-p="up"] .tl-h') : $('#tlTabs button[data-p="up"]')), t: "⑧ 남은 일정과 결론 안 난 것", s: "앞으로의 일정은 D-day로, 아직 끝나지 않은 조사·심사는 '결론 안 난 것'에 따로 둡니다. 결과가 나오면 타임라인의 점으로 옮겨 적습니다. 이상입니다 — 이 기록은 사실과 일정만 적으며 어떤 종목의 매수·매도도 권하지 않습니다.", open: "up", pos: "up" },
    ];
    let k = -1, ov = null, raf = 0;
    const build = () => {
      ov = document.createElement("div"); ov.className = "tl-ov"; ov.setAttribute("role", "dialog"); ov.setAttribute("aria-label", "사용 가이드");
      ov.innerHTML = `<div class="tl-ov-box"></div><svg class="tl-ov-arrow" aria-hidden="true"><defs><marker id="tlArrowHead" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10Z" fill="${GRED}"/></marker></defs><path class="p" /></svg>
        <div class="tl-ov-card"><div class="n"></div><h6></h6><p></p><div class="b"><button type="button" class="prev">이전</button><span class="pos"></span><button type="button" class="next">다음</button><button type="button" class="skip" aria-label="가이드 닫기">닫기 ✕</button></div></div>`;
      document.body.appendChild(ov);
      ov.querySelector(".prev").onclick = () => go(k - 1); ov.querySelector(".next").onclick = () => (k >= steps.length - 1 ? close() : go(k + 1)); ov.querySelector(".skip").onclick = close;
      ov.addEventListener("click", (e) => { if (e.target === ov) close(); });
    };
    const place = () => {
      if (!ov || k < 0) return; const st = steps[k], el = st.el(); if (!el) return;
      const r = el.getBoundingClientRect(), pad = st.pad ?? 8, sx = scrollX, sy = scrollY;
      const box = ov.querySelector(".tl-ov-box"), card = ov.querySelector(".tl-ov-card"), svg = ov.querySelector(".tl-ov-arrow"), path = svg.querySelector(".p");
      const bx = r.left + sx - pad, by = r.top + sy - pad, bw = r.width + pad * 2, bh = r.height + pad * 2;
      Object.assign(box.style, { left: bx + "px", top: by + "px", width: bw + "px", height: bh + "px" });
      // 카드: 상자 아래, 자리 없으면 위
      const cw = Math.min(380, innerWidth - 24); card.style.width = cw + "px";
      const ch = card.offsetHeight || 180; const below = st.pos === "up" ? false : (r.bottom + 86 + ch < innerHeight || r.top - 86 - ch < 0);
      const cx = Math.min(Math.max(r.left + r.width / 2 - cw / 2, 12), innerWidth - cw - 12) + sx;
      const cy = below ? by + bh + 74 : by - 74 - ch;
      Object.assign(card.style, { left: cx + "px", top: cy + "px" }); card.classList.toggle("up", !below);
      // 화살표: 카드 → 상자
      const ax1 = cx + cw / 2, ay1 = below ? cy : cy + ch, ax2 = Math.min(Math.max(ax1, bx + 24), bx + bw - 24), ay2 = below ? by + bh : by;
      const L = Math.min(ax1, ax2) - 20, T = Math.min(ay1, ay2) - 20, W = Math.abs(ax1 - ax2) + 40, H = Math.abs(ay1 - ay2) + 40;
      Object.assign(svg.style, { left: L + "px", top: T + "px", width: W + "px", height: H + "px" }); svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
      const x1 = ax1 - L, y1 = ay1 - T, x2 = ax2 - L, y2 = ay2 - T, my = (y1 + y2) / 2;
      path.setAttribute("d", `M${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`); path.setAttribute("marker-end", "url(#tlArrowHead)");
      const len = path.getTotalLength(); path.style.setProperty("--len", len.toFixed(0));
      path.classList.remove("draw"); void path.getBoundingClientRect(); path.classList.add("draw");
    };
    const go = (n) => {
      k = Math.max(0, Math.min(steps.length - 1, n)); const st = steps[k];
      if (st.open && OPEN !== st.open) { openPanel(st.open); setTimeout(() => go(n), mo() ? 650 : 60); return; }
      const el = st.el(); if (!el) return;
      ov.classList.add("on"); document.documentElement.classList.add("tl-guiding");
      const c = ov.querySelector(".tl-ov-card"); c.querySelector(".n").textContent = `사용 가이드 ${k + 1} / ${steps.length}`; c.querySelector("h6").textContent = st.t; c.querySelector("p").textContent = st.s;
      c.querySelector(".pos").textContent = ""; c.querySelector(".prev").disabled = k === 0; c.querySelector(".next").textContent = k === steps.length - 1 ? "끝내기" : "다음 →";
      c.classList.remove("pop"); void c.offsetWidth; c.classList.add("pop");
      { const rr = el.getBoundingClientRect(); const want = st.pos === "up" ? innerHeight * 0.42 : Math.max(innerHeight * 0.5 - rr.height / 2, 120); scrollTo({ top: Math.max(0, rr.top + scrollY - want), behavior: mo() ? "smooth" : "auto" }); const par = el.closest(".tl-strip"); if (par) el.scrollIntoView({ behavior: mo() ? "smooth" : "auto", block: "nearest", inline: "center" }); }
      // 스크롤이 끝난 뒤 위치 계산(여러 번)
      let t = 0; const tick = () => { place(); if ((t += 1) < 36) raf = requestAnimationFrame(tick); }; cancelAnimationFrame(raf); raf = requestAnimationFrame(tick);
      try { localStorage.setItem("wv-tl-guide", "1"); } catch (e) { } btn.classList.remove("new");
    };
    const close = () => { if (!ov) return; ov.classList.remove("on"); document.documentElement.classList.remove("tl-guiding"); k = -1; cancelAnimationFrame(raf); btn.focus(); };
    const onKey = (e) => { if (k < 0) return; if (e.key === "Escape") close(); if (e.key === "ArrowRight") go(k + 1); if (e.key === "ArrowLeft") go(k - 1); };
    btn.addEventListener("click", () => { if (!ov) build(); go(0); });
    addEventListener("keydown", onKey); addEventListener("resize", place); addEventListener("scroll", () => { if (k >= 0) place(); }, { passive: true });
    try { if (!localStorage.getItem("wv-tl-guide")) btn.classList.add("new"); } catch (e) { btn.classList.add("new"); }
  })();
})();
