/* AI 반도체 수출통제 기록부 (#sec-timeline) — data/timeline.json(수동)과 data/market.json(하루 2회)을 읽어 그린다.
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
  const LANES = T.lanes, EV = T.events, UP = T.upcoming || [], PEND = T.pending || [];
  // 오늘(KST)
  const now = new Date(); const kst = new Date(now.getTime() + (now.getTimezoneOffset() + 540) * 60000);
  const today = kst.toISOString().slice(0, 10);
  const dday = (d) => Math.round((new Date(d + "T00:00:00") - new Date(today + "T00:00:00")) / 86400000);
  let FILTER = "all", BG = true;

  /* 레인 글리프: ● 워싱턴 · ◆ 엔비디아 · ■ 한국 · ▲ 시장 */
  const glyph = (lane) => ({
    us: `<svg viewBox="0 0 12 12"><circle class="f" cx="6" cy="6" r="5.2"/></svg>`,
    nv: `<svg viewBox="0 0 12 12"><path class="o" d="M6 .8 L11.2 6 L6 11.2 L.8 6Z"/></svg>`,
    kr: `<svg viewBox="0 0 12 12"><rect class="f" x="1" y="1" width="10" height="10" rx="1.5"/></svg>`,
    mk: `<svg viewBox="0 0 12 12"><path class="o" d="M6 1 L11.2 10.6 L.8 10.6Z"/></svg>`,
  }[lane] || "");
  const glyphInline = (lane) => `<span class="g" style="position:static;display:inline-grid;width:12px;height:12px;vertical-align:-1px;margin-right:4px">${glyph(lane)}</span>`;

  /* ── 뼈대 ── */
  const keyEv = EV.filter((e) => e.key);
  box.innerHTML = `
    <div class="tl-facts">${(T.facts || []).map((f) => `<div class="tl-fact tl-rv"><div class="v">${esc(f.v)}</div><div class="l">${esc(f.l)}</div><div class="s">${esc(f.sub)}</div></div>`).join("")}</div>

    <div class="tl-card tl-chain" id="tlChain">
      <div class="tl-h"><b>연결 지도 — 워싱턴의 결정이 코스피까지 오는 길</b><small>칸을 누르면 아래 기록이 그 자리로 걸러집니다</small></div>
      <div class="tl-nodes" id="tlNodes">
        ${T.chain.map((c, i) => `<div class="tl-node" data-lane="${c.id}" role="button" tabindex="0" aria-label="${esc(c.k)} 기록만 보기">
          <div class="k"><span class="n">${i + 1}</span>${esc(c.k)}</div><h4>${esc(c.t)}</h4>
          <ul>${c.f.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("")}
      </div>
      <svg class="tl-edges" id="tlEdges" aria-hidden="true"></svg>
      <div id="tlEdgeLbls"></div>
      <p class="tl-chain-note">왼쪽에서 오른쪽으로 갈수록 결정이 숫자로 바뀝니다. 점선 화살표는 영향이 전달되는 방향이고, 회색 선은 미국 규칙이 한국 공장과 고객에 <b>직접</b> 적용되는 길입니다. 어느 칸도 다른 칸의 결과를 보장하지 않습니다.</p>
    </div>

    <div class="tl-card tl-next" id="tlNext">
      <div>
        <div class="tl-h"><b>남은 일정</b><small>한국시간 · 현지 날짜는 괄호</small></div>
        <ul class="tl-ul" id="tlUp"></ul>
      </div>
      <div class="tl-pend"><div class="tl-h"><b>결론이 안 난 것</b><small>진행 중 · 미공개</small></div><ul class="tl-ul" id="tlPend"></ul></div>
    </div>

    <div class="tl-main">
      <div class="tl-card">
        <div class="tl-h"><b>기록</b><small id="tlCount"></small></div>
        <div class="tl-tools">
          <div class="seg sm" id="tlSeg" role="group" aria-label="자리 선택">
            <button type="button" data-f="all" class="on" aria-pressed="true">전체</button>
            ${Object.keys(LANES).map((k) => `<button type="button" data-f="${k}" aria-pressed="false">${glyphInline(k)}${esc(LANES[k].label)}</button>`).join("")}
          </div>
          <button type="button" class="bg-btn" id="tlBg" aria-pressed="true">배경(2024~25) 보기</button>
        </div>
        <ol class="tl-list" id="tlList"></ol>
      </div>
      <aside class="tl-side">
        <div class="tl-card tl-chartcard">
          <div class="tl-h"><b>같은 날 움직인 네 개의 선</b><small id="tlChartSub"></small></div>
          <div class="tl-leg" id="tlLeg"></div>
          <div class="tl-chartbox" id="tlChartBox"><svg id="tlChart" role="img" aria-label="엔비디아·삼성전자·SK하이닉스·코스피 종가 지수화 비교"></svg><div class="tl-tip" id="tlTip"></div></div>
          <p class="tl-note">첫 날 종가를 100으로 놓고 각 선의 흐름만 비교합니다. 숫자 달린 점은 왼쪽 기록의 주요 사건이고, 미국 종가와 한국 종가는 하루 어긋나 보일 수 있습니다(시차). 기록 위에 마우스를 올리면 그날 점이 켜집니다.</p>
        </div>
        <ul class="tl-method">
          <li>사건은 각 나라의 현지 날짜, 숫자는 그 거래일 종가 기준입니다. 미국 사건의 한국시간은 다음 날 새벽입니다.</li>
          <li>'의혹·미확인' 표시는 수사·조사 중이거나 당사자 확인이 없는 내용입니다. 결론이 나면 기록을 고칩니다.</li>
          <li>이 기록은 공개된 일정·공시·발표 수치를 날짜순으로 정리한 학습 자료이며, 어떤 종목의 매수·매도를 권하지 않습니다.</li>
        </ul>
      </aside>
    </div>`;

  /* ── 남은 일정 ── */
  const laneLbl = (l) => `<span class="ln">${glyphInline(l)}${esc(LANES[l]?.label || "")}</span>`;
  $("#tlUp").innerHTML = UP.map((u) => {
    const dd = dday(u.kd || u.d), ddTxt = dd === 0 ? "오늘" : dd > 0 ? `D-${dd}` : `D+${-dd}`;
    const openPill = u.open === true ? `<span class="tl-pill open">공개</span>` : u.open === false ? `<span class="tl-pill">비공개</span>` : "";
    return `<li class="tl-up"><div class="dd ${dd === 0 ? "now" : ""}"><b>${ddTxt}</b><small>${esc(u.kst)}<br>(현지 ${md(u.d)})</small></div>
      <div><div class="t">${esc(u.t)}${openPill}${u.est ? `<span class="tl-pill est">확정 전</span>` : ""}</div><div class="s">${esc(u.s)}</div></div></li>`;
  }).join("") || `<li class="tl-empty">등록된 일정이 없습니다.</li>`;
  $("#tlPend").innerHTML = PEND.map((p) => `<li><b>${esc(p.t)}</b>${esc(p.s)}</li>`).join("");

  /* ── 기록(타임라인) ── */
  function drawList() {
    const list = $("#tlList"); list.innerHTML = "";
    let lastM = "", shown = 0;
    EV.forEach((e, i) => {
      const isBg = e.tag === "배경";
      if (FILTER !== "all" && e.lane !== FILTER) return;
      if (!BG && isBg) return;
      const m = e.d.slice(0, 7);
      if (m !== lastM) { lastM = m; const li = document.createElement("li"); li.className = "tl-mon"; li.innerHTML = `<span>${m.slice(0, 4)}년 ${+m.slice(5)}월</span>`; list.appendChild(li); }
      const li = document.createElement("li");
      li.className = "tl-it" + (e.key ? " key" : "") + (isBg ? " bgi" : "");
      li.dataset.d = e.d; li.dataset.i = i; li.tabIndex = 0;
      const tag = e.tag ? `<span class="tag ${/의혹|미확인/.test(e.tag) ? "warn" : ""}">${esc(e.tag)}</span>` : "";
      li.innerHTML = `<span class="g">${glyph(e.lane)}</span>
        <div class="m"><span class="d">${ymd(e.d)}</span>${laneLbl(e.lane)}${tag}${e.no ? `<span class="tag">차트 ${e.no}</span>` : ""}</div>
        <h5>${esc(e.t)}</h5><p>${esc(e.s)}</p>
        ${e.n ? `<div class="nums">${e.n.map(([l, v]) => `<span>${esc(l)}<b>${esc(v)}</b></span>`).join("")}</div>` : ""}`;
      if (isBg) li.addEventListener("click", () => li.classList.toggle("open"));
      li.addEventListener("mouseenter", () => hlDate(e.d, true)); li.addEventListener("mouseleave", () => hlDate(e.d, false));
      li.addEventListener("focus", () => hlDate(e.d, true)); li.addEventListener("blur", () => hlDate(e.d, false));
      list.appendChild(li); shown++;
    });
    const t = document.createElement("li"); t.className = "tl-today";
    t.innerHTML = `오늘 ${ymd(today)} <small>여기까지가 기록, 그 다음은 위의 '남은 일정'</small><a href="#tlNext">남은 일정 ↑</a>`;
    list.appendChild(t);
    $("#tlCount").textContent = `${shown}건 · ${FILTER === "all" ? "모든 자리" : LANES[FILTER].long}`;
    revealItems();
  }
  function revealItems() {
    const items = $$(".tl-it");
    if (!mo() || !("IntersectionObserver" in window)) { items.forEach((x) => x.classList.add("in")); return; }
    const io = new IntersectionObserver((ents) => { ents.forEach((en, k) => { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } }); }, { rootMargin: "0px 0px -8% 0px", threshold: 0.05 });
    items.forEach((x, k) => { x.style.transitionDelay = (Math.min(k, 6) * 0.04) + "s"; if (x.getBoundingClientRect().top < innerHeight * 0.95) requestAnimationFrame(() => requestAnimationFrame(() => x.classList.add("in"))); else io.observe(x); });
  }
  function setFilter(f) {
    FILTER = f;
    $$("#tlSeg button").forEach((b) => { const on = b.dataset.f === f; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); });
    $$(".tl-node").forEach((n) => n.classList.toggle("on", n.dataset.lane === f));
    drawList();
  }
  $("#tlSeg").addEventListener("click", (ev) => { const b = ev.target.closest("button[data-f]"); if (b) setFilter(b.dataset.f); });
  $("#tlBg").addEventListener("click", (ev) => { BG = !BG; ev.currentTarget.setAttribute("aria-pressed", BG); ev.currentTarget.textContent = BG ? "배경(2024~25) 보기" : "배경(2024~25) 접음"; drawList(); });
  $$(".tl-node").forEach((n) => {
    const go = () => { const f = n.classList.contains("on") ? "all" : n.dataset.lane; setFilter(f); if (f !== "all") $("#tlList").scrollIntoView({ behavior: "smooth", block: "start" }); };
    n.addEventListener("click", go); n.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(); } });
  });

  /* ── 연결 지도 화살표 ── */
  function drawEdges() {
    const wrap = $("#tlChain"), svg = $("#tlEdges"), lbls = $("#tlEdgeLbls"); svg.innerHTML = ""; lbls.innerHTML = "";
    const vertical = innerWidth <= 900;
    wrap.classList.toggle("vert", vertical);
    $("#tlNodes").style.marginTop = vertical ? "" : "118px"; // 제목 아래 스테퍼(점·화살표·우회 곡선) 자리
    const W = wrap.clientWidth, H = wrap.clientHeight; svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const R = wrap.getBoundingClientRect();
    const nodes = $$(".tl-node").map((n) => { const r = n.getBoundingClientRect(); return { id: n.dataset.lane, x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }; });
    const by = (id) => nodes.find((n) => n.id === id);
    const path = (d, cls) => { const p = el("path", { d, class: "e " + cls }, svg); p.style.setProperty("--len", p.getTotalLength().toFixed(0)); return p; };
    const head = (x, y, ang, cls) => el("path", { d: `M0 0 L-7 -3.5 L-7 3.5Z`, transform: `translate(${x} ${y}) rotate(${ang})`, class: "ah " + cls }, svg);
    const lbl = (x, y, t, cls = "") => { const d = document.createElement("div"); d.className = "tl-edge-lbl " + cls; d.textContent = t; d.style.left = x + "px"; d.style.top = y + "px"; lbls.appendChild(d); };
    if (!vertical) {
      const yRow = nodes[0].y - 62, r = 11;
      // 점(스테퍼)과 칸으로 내려가는 점선
      nodes.forEach((n, i) => {
        const cx = n.x + n.w / 2;
        el("line", { x1: cx, x2: cx, y1: yRow + r, y2: n.y, class: "tick" }, svg);
        const g = el("g", { class: "dot" }, svg); el("circle", { cx, cy: yRow, r }, g); const t = el("text", { x: cx, y: yRow + 3.6 }, g); t.textContent = i + 1;
      });
      T.chain.forEach((c, i) => {
        if (!c.edge) return; const a = by(c.id), b = by(c.edge.to); if (!a || !b) return;
        const x1 = a.x + a.w / 2 + r + 4, x2 = b.x + b.w / 2 - r - 4;
        path(`M${x1} ${yRow} L${x2 - 8} ${yRow}`, "e" + (i + 1)); head(x2 - 1, yRow, 0, "");
        lbl((x1 + x2) / 2, yRow + 24, c.edge.l);
      });
      if (T.bypass) {
        const a = by(T.bypass.from), b = by(T.bypass.to);
        if (a && b) { const x1 = a.x + a.w / 2, x2 = b.x + b.w / 2, lift = 44;
          path(`M${x1 + 4} ${yRow - r - 2} C ${x1 + 40} ${yRow - lift}, ${x2 - 40} ${yRow - lift}, ${x2 - 4} ${yRow - r - 8}`, "by"); head(x2 - 3, yRow - r - 2, 80, "by");
          lbl((x1 + x2) / 2, yRow - lift + 2, T.bypass.l, "by"); }
      }
    } else {
      T.chain.forEach((c, i) => {
        if (!c.edge) return; const a = by(c.id), b = by(c.edge.to); if (!a || !b) return;
        const x = a.x + 28, y1 = a.y + a.h, y2 = b.y;
        path(`M${x} ${y1} L${x} ${y2 - 8}`, "e" + (i + 1)); head(x, y2 - 1, 90, "");
        lbl(x + 16, y1 + 14, c.edge.l, "lft");
      });
      if (T.bypass) {
        const a = by(T.bypass.from), b = by(T.bypass.to);
        if (a && b) { const xr = a.x + a.w - 14, y1 = a.y + a.h, y2 = b.y, bend = 12;
          path(`M${xr} ${y1} C ${xr + bend} ${y1 + 30}, ${xr + bend} ${y2 - 30}, ${xr} ${y2 - 8}`, "by"); head(xr, y2 - 1, 90, "by");
          lbl(a.x + a.w, y1 + 14, "직접 적용(VEU · 파운드리 규칙) ↓", "by rgt"); }
      }
    }
  }

  /* ── 가격 연동 차트 ── */
  const SER = T.chart.series; const ON = new Set(SER.map((s) => s[0]));
  const styleOf = (k, i) => ({ stroke: i === 3 ? css("--grey2") : css("--ink"), width: i === 0 ? 2 : 1.4, dash: i === 1 ? "6 4" : i === 2 ? "1.5 3.5" : "" });
  function seriesData() {
    if (!M) return null;
    const map = {};
    const ks = (M.items || []).find((x) => x.key === "kospi"); if (ks?.spark) map.kospi = ks.spark;
    (M.companies || []).forEach((c) => { if (c.spark) map[c.ticker] = c.spark; });
    const have = SER.filter((s) => map[s[0]]?.length > 2); if (!have.length) return null;
    const start = have.map((s) => map[s[0]][0].d).sort().slice(-1)[0];
    const dates = Array.from(new Set(have.flatMap((s) => map[s[0]].map((p) => p.d)))).filter((d) => d >= start).sort();
    const out = have.map((s, i) => { const pts = map[s[0]].filter((p) => p.d >= start); const base = pts[0].v; return { k: s[0], name: s[1], i: SER.findIndex((x) => x[0] === s[0]), pts: pts.map((p, j) => ({ d: p.d, v: p.v, idx: p.v / base * 100, ch: j ? (p.v / pts[j - 1].v - 1) * 100 : 0 })) }; });
    return { dates, series: out, start };
  }
  const DATA = seriesData();
  // 차트 기간 안의 주요 사건에만 번호
  const CH = DATA ? keyEv.filter((e) => DATA.dates.includes(e.d)) : [];
  CH.forEach((e, i) => { e.no = i + 1; });
  $("#tlLeg").innerHTML = DATA ? DATA.series.map((s) => `<button type="button" data-k="${s.k}" aria-pressed="true"><i class="${["", "s1", "s2", "s3"][s.i]}"></i>${esc(s.name)}</button>`).join("") : "";
  $("#tlLeg").addEventListener("click", (e) => { const b = e.target.closest("button[data-k]"); if (!b) return; const k = b.dataset.k; if (ON.has(k)) { if (ON.size === 1) return; ON.delete(k); } else ON.add(k); b.setAttribute("aria-pressed", ON.has(k)); drawChart(true); });
  $("#tlChartSub").textContent = DATA ? `${md(DATA.start)} 종가 = 100 · ${M.updated || ""} 갱신` : "체온계 데이터 없음";
  let drawnOnce = false;
  function drawChart(redraw) {
    const wrap = $("#tlChartBox"), svg = $("#tlChart"); svg.innerHTML = "";
    if (!DATA) { svg.setAttribute("height", 0); return; }
    const W = wrap.clientWidth, narrow = W < 420, H = narrow ? 240 : 290, m = { l: 34, r: 12, t: 46, b: 24 };
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.setAttribute("height", H);
    const D = DATA.dates, n = D.length, pw = W - m.l - m.r, ph = H - m.t - m.b, xi = (i) => m.l + pw * i / (n - 1), X = (d) => xi(D.indexOf(d));
    const vals = DATA.series.filter((s) => ON.has(s.k)).flatMap((s) => s.pts.map((p) => p.idx));
    let lo = Math.min(...vals), hi = Math.max(...vals); const pad = (hi - lo) * 0.1 || 5; lo -= pad; hi += pad;
    const Y = (v) => m.t + ph * (1 - (v - lo) / (hi - lo));
    const ax = el("g", { class: "ax" }, svg);
    const step = (hi - lo) > 60 ? 20 : 10;
    for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) { el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v), "stroke-dasharray": v === 100 ? "" : "2 4", opacity: v === 100 ? 1 : .8 }, ax); const t = el("text", { x: m.l - 6, y: Y(v) + 4, "text-anchor": "end" }, ax); t.textContent = v; }
    const every = Math.max(1, Math.round(n / (narrow ? 4 : 6)));
    D.forEach((d, i) => { if (i % every === 0 || i === n - 1) { const t = el("text", { x: xi(i), y: H - 6, "text-anchor": "middle" }, ax); t.textContent = md(d); } });
    DATA.series.forEach((s) => {
      if (!ON.has(s.k)) return; const st = styleOf(s.k, s.i);
      let p = ""; s.pts.forEach((pt, j) => { p += (j ? "L" : "M") + X(pt.d).toFixed(1) + " " + Y(pt.idx).toFixed(1); });
      const path = el("path", { d: p, class: "ln l" + (s.i + 1), stroke: st.stroke, "stroke-width": st.width }, svg);
      if (st.dash) path.setAttribute("stroke-dasharray", st.dash);
      path.style.setProperty("--len", Math.ceil(path.getTotalLength() + 10));
      const last = s.pts[s.pts.length - 1]; el("circle", { cx: X(last.d), cy: Y(last.idx), r: 2.8, fill: st.stroke }, svg);
    });
    // 주요 사건 마커 (가까운 날짜는 위아래로 엇갈림)
    let px = -99, row = 0;
    CH.forEach((e) => { const x = X(e.d); row = (x - px < 20) ? (row ? 0 : 1) : 0; px = x;
      const g = el("g", { class: "mk", "data-d": e.d, role: "button", tabindex: 0, "aria-label": `${md(e.d)} ${e.t}` }, svg);
      el("line", { x1: x, x2: x, y1: m.t - 6, y2: H - m.b, "stroke-dasharray": "2 3" }, g);
      const cy = m.t - 14 - row * 17; el("circle", { cx: x, cy, r: 7.5 }, g); const t = el("text", { x, y: cy + 3.3 }, g); t.textContent = e.no;
      const go = () => { const li = $(`.tl-it[data-i="${EV.indexOf(e)}"]`); if (li) { li.scrollIntoView({ behavior: "smooth", block: "center" }); li.classList.add("hl"); setTimeout(() => li.classList.remove("hl"), 1800); } else { setFilter("all"); setTimeout(go, 50); } };
      g.addEventListener("click", go); g.addEventListener("keydown", (ev) => { if (ev.key === "Enter") go(); });
      g.addEventListener("mouseenter", () => showTip(e.d, x, e)); g.addEventListener("mouseleave", hideTip);
    });
    // 호버
    const hov = el("g", { style: "pointer-events:none" }, svg);
    const vl = el("line", { y1: m.t, y2: H - m.b, stroke: css("--grey2"), opacity: 0 }, hov);
    svg.onpointermove = (ev) => { const r = svg.getBoundingClientRect(), px = ev.clientX - r.left; if (px < m.l || px > W - m.r) { hideTip(); return; } const i = Math.round((px - m.l) / pw * (n - 1)); vl.setAttribute("x1", xi(i)); vl.setAttribute("x2", xi(i)); vl.setAttribute("opacity", 1);
      const mk = ev.target.closest && ev.target.closest(".mk"); const me = mk ? CH.find((e) => e.d === mk.dataset.d) : null; showTip(me ? me.d : D[i], me ? X(me.d) : xi(i), me); };
    svg.onpointerleave = () => { vl.setAttribute("opacity", 0); hideTip(); };
    if (mo()) { if (!drawnOnce && !redraw) { /* 처음 보일 때 선 그리기 */ } else { wrap.classList.add("drawn"); } }
    wrap._geo = { m, H, W };
  }
  const tip = () => $("#tlTip");
  function showTip(d, x, e) {
    const rows = DATA.series.filter((s) => ON.has(s.k)).map((s) => { const p = s.pts.find((q) => q.d === d); if (!p) return ""; const c = p.ch > 0 ? "+" : p.ch < 0 ? "−" : ""; return `<div><i style="border-top-style:${["solid", "dashed", "dotted", "solid"][s.i]};opacity:${s.i === 3 ? .6 : 1}"></i>${esc(s.name)} <b>${p.idx.toFixed(1)}</b> <span style="opacity:.75">${c}${Math.abs(p.ch).toFixed(2)}%</span></div>`; }).join("");
    tip().innerHTML = `<b>${ymd(d)}</b>${e ? ` · ${esc(e.t)}` : ""}${rows}`;
    const g = $("#tlChartBox")._geo || { W: 300 }; tip().style.left = Math.min(Math.max(x, 90), g.W - 90) + "px"; tip().style.top = "40px"; tip().classList.add("on");
  }
  function hideTip() { tip().classList.remove("on"); }
  function hlDate(d, on) { $$(`.tl-chartbox .mk[data-d="${d}"]`).forEach((g) => g.classList.toggle("hl", on)); }

  /* ── 등장 모션 ── */
  function reveal() {
    if (!mo() || !("IntersectionObserver" in window)) { $$(".tl-rv").forEach((x) => x.classList.add("in")); $("#tlChain").classList.add("in", "flow"); $("#tlNext").classList.add("in"); $("#tlChartBox").classList.add("in", "drawn"); return; }
    const io = new IntersectionObserver((ents) => ents.forEach((en) => { if (!en.isIntersecting) return; const t = en.target; t.classList.add("in");
      if (t.id === "tlChain") setTimeout(() => t.classList.add("flow"), 1900);
      if (t.id === "tlChartBox") setTimeout(() => { t.classList.add("drawn"); drawnOnce = true; }, 2000);
      io.unobserve(t); }), { rootMargin: "0px 0px -10% 0px", threshold: 0.08 });
    [...$$(".tl-rv"), $("#tlChain"), $("#tlNext"), $("#tlChartBox")].forEach((x) => io.observe(x));
  }

  const asof = document.getElementById("tlAsof");
  if (asof) asof.textContent = `${ymd(EV[0].d)}~${ymd(EV[EV.length - 1].d)} 기록 · ${T.updated || ""} 갱신`;
  drawList(); drawChart(false); requestAnimationFrame(() => { drawEdges(); reveal(); });
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => { drawEdges(); drawChart(true); }, 150); });
  new MutationObserver(() => drawChart(true)).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", () => drawChart(true));
  // 글꼴 로드 뒤 칸 높이가 바뀌면 화살표 다시
  document.fonts?.ready.then(() => drawEdges());
})();
