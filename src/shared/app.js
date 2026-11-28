/* Culinary Quest shared app. Reads window.CQ_CONFIG (one per city).
   Data: db collection "scores", one document per person at scores/<their id>:
     { ratings: { <restaurantId>: { food, vibe, value, at } }, updatedAt }
   Everyone reads all documents; each person writes only their own (rules declared at publish).
   With no db (signed out, local preview) scores are kept on this device only. */
(() => {
  const C = window.CQ_CONFIG;
  const CATS = C.scoring;
  const R = C.restaurants;
  const LOCAL_KEY = "cq-" + C.id + "-mine-v1";
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const clamp = n => Math.max(0, Math.min(100, Math.round(Number(n))));
  const fmt1 = n => (Math.round(n * 10) / 10).toFixed(1);
  const PALETTE = ["var(--c1)", "var(--c2)", "var(--c3)", "var(--c4)"];
  const numColor = i => PALETTE[i % PALETTE.length];

  const S = {
    uid: null, db: null, user: null, canWrite: false, mode: "local",
    // shared = scores go to a shared store and friends' scores show. Off = personal mode (this device only).
    shared: !!(window.claude && typeof window.claude.use === "function"),
    mine: loadLocal(), others: {},          // others: uid -> ratings
    tab: "scores", mapMode: "all", open: new Set(), editing: new Set(), selected: null, me: null,
    dirty: false, renderPending: false, migrated: false,
  };

  function loadLocal() { try { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}") || {}; } catch (e) { return {}; } }
  function saveLocal() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(S.mine)); } catch (e) {} }

  /* ---------- scoring ---------- */
  const valid = r => r && CATS.every(c => typeof r[c.key] === "number");
  const overall = r => CATS.reduce((t, c) => t + r[c.key] * c.weight, 0);
  const othersFor = id => Object.entries(S.others).filter(([, rs]) => valid(rs[id])).map(([uid, rs]) => ({ uid, r: rs[id] }));
  const mean = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  function stats(id) {
    const fr = othersFor(id);
    const mine = valid(S.mine[id]) ? S.mine[id] : null;
    const all = fr.map(f => f.r).concat(mine ? [mine] : []);
    const catAvg = list => Object.fromEntries(CATS.map(c => [c.key, mean(list.map(r => r[c.key]))]));
    return {
      mine, friends: fr,
      friendsOverall: mean(fr.map(f => overall(f.r))), friendsCats: catAvg(fr.map(f => f.r)),
      allOverall: mean(all.map(overall)), allCats: catAvg(all), count: all.length,
    };
  }
  function verdict(st) {
    if (!st.mine) return { cls: "none", text: "Not scored yet" };
    if (st.friendsOverall == null) return { cls: "none", text: "No friends' scores yet" };
    const d = overall(st.mine) - st.friendsOverall;
    if (Math.abs(d) <= 5) return { cls: "even", text: `In line with friends (${d >= 0 ? "+" : ""}${fmt1(d)})` };
    return d > 0 ? { cls: "up", text: `You rate it ${fmt1(d)} higher` } : { cls: "down", text: `You rate it ${fmt1(-d)} lower` };
  }

  /* ---------- sync status ---------- */
  const SYNC_TEXT = {
    local: "Personal mode: your scores are saved on this device only, and only you can see them.",
    connecting: "Connecting to shared scores…",
    slow: "Shared scores can't be reached yet. Your scores are kept on this device for now.",
    live: "Live: your scores are shared with everyone who opens this page.",
    readonly: "You can see everyone's scores, but your access doesn't allow adding your own. Ask the owner for Contributor access.",
    signedout: "Sign in to claude.ai to add your scores. You're seeing everyone else's.",
    error: "Your last change didn't save. It's kept on this device; change a slider to try again.",
  };
  function setSync(mode) { S.mode = mode; const p = $("sync"); p.dataset.state = mode; p.textContent = SYNC_TEXT[mode]; }

  /* ---------- saving ---------- */
  let saveTimer = null, saving = false, again = false;
  function queueSave() {
    saveLocal();
    if (!S.db || !S.uid || !S.canWrite) return;
    S.dirty = true;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(flush, 700);
  }
  async function flush() {
    if (saving) { again = true; return; }
    saving = true; again = false;
    try {
      await S.db.doc("scores/" + S.uid).set({ ratings: S.mine, updatedAt: new Date().toISOString() });
      setSync("live");
    } catch (e) {
      if (e && e.code === "invalid_argument") { S.canWrite = false; setSync("readonly"); }
      else if (e && e.code === "quota_exceeded") { $("sync").dataset.state = "error"; $("sync").textContent = "The shared score store is full, so this change wasn't saved."; }
      else setSync("error");
    }
    saving = false;
    if (again) flush(); else S.dirty = false;
  }

  /* ---------- names ---------- */
  async function resolveNames() {
    const spans = document.querySelectorAll("[data-uid]");
    if (!spans.length || !S.user) return;
    const ids = [...new Set([...spans].map(s => s.dataset.uid))];
    const ps = await S.user.profiles(ids);
    for (const s of document.querySelectorAll("[data-uid]")) {
      const p = ps[s.dataset.uid]; if (!p) continue;
      if (s.classList.contains("dot")) s.style.background = p.color;
      else s.textContent = p.name || "A friend";
    }
  }

  /* ---------- score cards ---------- */
  function renderScores() {
    const list = $("list"); list.replaceChildren();
    R.forEach((r, i) => list.append(card(r, i)));
    const rated = R.filter(r => valid(S.mine[r.id]));
    $("s-rated").textContent = `${rated.length}/${R.length}`;
    $("s-avg").textContent = rated.length ? fmt1(mean(rated.map(r => overall(S.mine[r.id])))) : "–";
    if (S.shared) {
      const people = new Set(Object.keys(S.others).filter(u => R.some(r => valid(S.others[u][r.id]))));
      $("s-people").textContent = String(people.size + (rated.length ? 1 : 0));
      $("s-people-label").textContent = "People scoring";
    } else {
      const best = [...rated].sort((a, b) => overall(S.mine[b.id]) - overall(S.mine[a.id]))[0];
      $("s-people").textContent = best ? best.name.split(" ")[0] : "–";
      $("s-people-label").textContent = "Your top";
    }
  }

  function card(r, i) {
    const st = stats(r.id);
    const c = el("article", "card"); c.id = "card-" + r.id;
    const top = el("div", "card-top");
    const n = el("span", "num", String(i + 1)); n.style.background = numColor(i);
    const left = el("div"); left.style.minWidth = "0";
    left.append(el("h2", null, r.name), el("div", "meta", `${r.cuisine} · ${r.price} · ${r.address}`));
    if (S.me) left.append(el("div", "dist", distText(r)));
    top.append(n, left);

    const head = el("div", "headline");
    const you = el("div", "box you");
    const youB = el("b", null, st.mine ? String(Math.round(overall(st.mine))) : "–");
    you.append(el("span", null, "Your overall"), youB, el("small", null, " /100"));
    const fr = el("div", "box");
    fr.append(el("span", null, st.friends.length ? `Friends' avg (${st.friends.length})` : "Friends' avg"),
      el("b", null, st.friendsOverall == null ? "–" : fmt1(st.friendsOverall)), el("small", null, " /100"));
    if (S.shared) head.append(you, fr); else { head.classList.add("solo"); head.append(you); }
    c.append(top, head);

    const editing = S.editing.has(r.id) || !!st.mine;
    if (editing) {
      const cats = el("div", "cats");
      const draft = st.mine ? { ...st.mine } : Object.fromEntries(CATS.map(k => [k.key, 70]));
      for (const cat of CATS) {
        const wrap = el("div");
        const h = el("div", "cat-head");
        const lbl = el("span", "lbl"); const d = el("span", "dot"); d.style.background = cat.color;
        lbl.append(d, document.createTextNode(cat.label), el("em", null, `${Math.round(cat.weight * 100)}%`));
        const vals = el("span", "vals");
        const fa = st.friendsCats[cat.key];
        vals.textContent = fa == null ? "" : `friends ${fmt1(fa)}`;
        h.append(lbl, vals);
        const row = el("div", "slider-row");
        const rng = document.createElement("input");
        rng.type = "range"; rng.min = 0; rng.max = 100; rng.step = 1; rng.value = draft[cat.key];
        rng.id = `r-${r.id}-${cat.key}`; rng.style.accentColor = cat.color;
        rng.setAttribute("aria-label", `${cat.label} score for ${r.name}`);
        const out = el("output", null, String(draft[cat.key])); out.htmlFor = rng.id;
        rng.addEventListener("input", () => {
          draft[cat.key] = clamp(rng.value); out.textContent = String(draft[cat.key]);
          youB.textContent = String(Math.round(overall(draft)));
        });
        rng.addEventListener("change", () => {
          draft[cat.key] = clamp(rng.value);
          S.mine[r.id] = { ...draft, at: new Date().toISOString() };
          queueSave(); renderAll();
        });
        row.append(rng, out);
        wrap.append(h, row);
        if (fa != null) { const t = el("div", "track"); const m = el("i", "fr"); m.style.left = fa + "%"; m.title = "Friends' average"; t.append(m); wrap.append(t); }
        cats.append(wrap);
      }
      c.append(cats);
      if (!st.mine) {
        // Opening the sliders counts as a first score only once a slider is moved; offer a quick save of the defaults too.
        const save = el("button", "cta", "Save these scores");
        save.addEventListener("click", () => { S.mine[r.id] = { ...draft, at: new Date().toISOString() }; queueSave(); renderAll(); });
        c.append(save);
      }
    } else {
      const go = el("button", "cta", "Score this place");
      go.addEventListener("click", () => { S.editing.add(r.id); renderAll(); const f = $(`r-${r.id}-${CATS[0].key}`); if (f) f.focus(); });
      c.append(go);
    }

    const v = verdict(st);
    if (st.mine && S.shared) c.append(el("span", "verdict " + v.cls, v.text));

    const actions = el("div", "row-actions");
    const tog = el("button", null, S.open.has(r.id) ? "Hide friends' scores" : `Friends' scores (${st.friends.length})`);
    tog.addEventListener("click", () => { S.open.has(r.id) ? S.open.delete(r.id) : S.open.add(r.id); renderAll(); });
    const onMap = el("button", null, "Show on map");
    onMap.addEventListener("click", () => { S.selected = r.id; showTab("map"); });
    const dir = el("a", null, "Directions ↗");
    dir.href = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${r.name}, ${r.address}`);
    dir.target = "_blank"; dir.rel = "noopener";
    if (S.shared) actions.append(tog);
    actions.append(onMap, dir);
    if (st.mine) {
      const clr = el("button", "danger", "Clear my score");
      clr.addEventListener("click", () => { delete S.mine[r.id]; S.editing.delete(r.id); queueSave(); renderAll(); });
      actions.append(clr);
    }
    c.append(actions);

    if (S.shared && S.open.has(r.id)) {
      const ppl = el("div", "people");
      if (!st.friends.length) ppl.append(el("p", "empty", "No friends have scored this yet. Share the page so they can add theirs."));
      for (const f of st.friends.sort((a, b) => overall(b.r) - overall(a.r))) {
        const row = el("div", "person");
        const who = el("span", "who");
        const d = el("span", "dot"); d.dataset.uid = f.uid; d.style.background = "var(--map-land)";
        const nm = el("span", null, "A friend"); nm.dataset.uid = f.uid;
        who.append(d, nm);
        row.append(who, el("span", "ov", String(Math.round(overall(f.r)))),
          el("span", "split", CATS.map(c => `${c.label} ${f.r[c.key]}`).join(" · ")));
        ppl.append(row);
      }
      c.append(ppl);
    }
    return c;
  }

  /* ---------- ranking ---------- */
  function renderRanking() {
    const ol = $("ranking"); ol.replaceChildren();
    $("rank-note").textContent = S.shared ? "Ranked by everyone's average overall score, you included." : "Ranked by your own overall scores. Places you haven't scored are at the bottom.";
    const rows = R.map((r, i) => ({ r, i, st: stats(r.id) }))
      .sort((a, b) => (b.st.allOverall ?? -1) - (a.st.allOverall ?? -1));
    for (const { r, st } of rows) {
      const li = el("li");
      const scored = st.allOverall != null;
      li.append(el("span", "pos", scored ? String(rows.filter(x => x.st.allOverall != null && x.st.allOverall > st.allOverall).length + 1) : "–"));
      const nm = el("span", "nm", r.name); nm.append(el("small", null, `${r.cuisine} · ${r.price}`));
      const sc = el("span", "sc", scored ? fmt1(st.allOverall) : "–");
      sc.append(el("small", null, scored ? `${st.count} ${st.count === 1 ? "score" : "scores"}` : "no scores"));
      li.append(nm, sc);
      if (scored) {
        const bars = el("span", "bars");
        for (const c of CATS) { const s = el("span"); const d = el("span", "dot"); d.style.background = c.color; s.append(d, document.createTextNode(`${c.label} ${fmt1(st.allCats[c.key])}`)); bars.append(s); }
        li.append(bars);
      }
      ol.append(li);
    }
  }

  /* ---------- map ---------- */
  const B = C.map.bounds, W = 600;
  const k = Math.cos(((B.latMin + B.latMax) / 2) * Math.PI / 180);
  const scale = W / ((B.lngMax - B.lngMin) * k);
  const H = Math.round((B.latMax - B.latMin) * scale);
  const proj = p => ({ x: (p.lng - B.lngMin) * k * scale, y: (B.latMax - p.lat) * scale });
  const unproj = (x, y) => ({ lng: B.lngMin + x / (k * scale), lat: B.latMax - y / scale });
  const NS = "http://www.w3.org/2000/svg";
  const sv = (tag, attrs, text) => { const e = document.createElementNS(NS, tag); for (const a in attrs) e.setAttribute(a, attrs[a]); if (text != null) e.textContent = text; return e; };
  const pt = ([lat, lng]) => proj({ lat, lng });
  function km(a, b) {
    const t = x => x * Math.PI / 180, dLat = t(b.lat - a.lat), dLng = t(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(t(a.lat)) * Math.cos(t(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.sqrt(h));
  }
  const distText = r => { if (!S.me) return ""; const d = km(S.me, r); return d < 1 ? `${Math.round(d * 1000)} m · ~${Math.max(1, Math.round(d / 0.08))} min walk` : `${d.toFixed(1)} km`; };
  const pinColor = st => !S.shared ? (st.mine ? "var(--c2)" : "var(--map-land)") : ({ up: "var(--up)", down: "var(--down)", even: "var(--even)", none: "var(--map-land)" })[verdict(st).cls === "none" ? "none" : verdict(st).cls];

  // Circle value: everyone's average (you included) or just your own overall.
  function pinValue(st) {
    const v = (S.mapMode === "mine" || !S.shared) ? (st.mine ? overall(st.mine) : null) : st.allOverall;
    return v == null ? "–" : String(Math.round(v));
  }
  for (const m of ["all", "mine"]) $("mode-" + m).addEventListener("click", () => {
    S.mapMode = m;
    for (const x of ["all", "mine"]) $("mode-" + x).setAttribute("aria-pressed", String(x === m));
    renderMap();
  });

  function renderMap() {
    $("seg").hidden = !S.shared;
    $("map-foot").textContent = "Map drawn to scale from approximate coordinates; main roads are simplified. " + (S.shared
      ? "Each circle shows the average overall score from everyone, you included, or just your own score if you pick My scores. A tick means you've scored it. Tap a circle to see its name. Circle colour compares your score with your friends' average: blue higher, orange lower, amber within 5 points, grey not yet rated."
      : "Each circle shows your overall score, with a tick once you've scored it. Tap a circle to see its name.");
    const svg = $("map"); svg.setAttribute("viewBox", `0 0 ${W} ${H}`); svg.replaceChildren();
    svg.append(sv("rect", { x: 0, y: 0, width: W, height: H, fill: "var(--map-bg)" }));
    const step = 0.25 / 111.32;   // 250 m grid
    for (let lat = B.latMin; lat <= B.latMax; lat += step) { const y = proj({ lat, lng: B.lngMin }).y; svg.append(sv("line", { x1: 0, x2: W, y1: y, y2: y, stroke: "var(--map-grid)", "stroke-width": 1 })); }
    for (let lng = B.lngMin; lng <= B.lngMax; lng += step / k) { const x = proj({ lat: B.latMin, lng }).x; svg.append(sv("line", { y1: 0, y2: H, x1: x, x2: x, stroke: "var(--map-grid)", "stroke-width": 1 })); }
    for (const p of C.map.parks || []) {
      const pts = p.points.map(pt);
      svg.append(sv("polygon", { points: pts.map(q => `${q.x},${q.y}`).join(" "), fill: "var(--map-park)" }));
      const cx = mean(pts.map(q => q.x)), cy = mean(pts.map(q => q.y));
      svg.append(sv("text", { x: cx, y: cy, "text-anchor": "middle", fill: "var(--muted)", "font-size": 15, "font-style": "italic", "font-family": "Inter, sans-serif" }, p.name));
    }
    for (const rd of C.map.roads || []) {
      const d = rd.points.map(pt).map((q, i) => `${i ? "L" : "M"}${q.x},${q.y}`).join(" ");
      svg.append(sv("path", { d, fill: "none", stroke: "var(--map-road-edge)", "stroke-width": 11, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      svg.append(sv("path", { d, fill: "none", stroke: "var(--map-road)", "stroke-width": 7, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    }
    for (const rd of C.map.roads || []) {
      const [a, b] = rd.points.slice(-2).map(pt);
      let ang = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; if (ang > 90) ang -= 180; if (ang < -90) ang += 180;
      const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      svg.append(sv("text", { x: m.x, y: m.y - 9, "text-anchor": "middle", transform: `rotate(${ang} ${m.x} ${m.y})`, fill: "var(--muted)", "font-size": 13, "font-family": "Inter, sans-serif", "font-weight": 600 }, rd.name));
    }
    for (const l of C.map.landmarks || []) {
      const p = proj(l);
      svg.append(sv("rect", { x: p.x - 6, y: p.y - 6, width: 12, height: 12, fill: "var(--surface)", stroke: "var(--fg)", "stroke-width": 2.5, transform: `rotate(45 ${p.x} ${p.y})` }));
      svg.append(sv("text", { x: p.x + 11, y: p.y - 9, fill: "var(--fg)", "font-size": 14, "font-weight": 700, "font-family": "Inter, sans-serif", "paint-order": "stroke", stroke: "var(--map-bg)", "stroke-width": 4 }, l.name));
    }
    // scale bar + north
    const px500 = 0.5 / 111.32 * scale;
    svg.append(sv("line", { x1: 20, x2: 20 + px500, y1: H - 20, y2: H - 20, stroke: "var(--muted)", "stroke-width": 4 }));
    svg.append(sv("text", { x: 20, y: H - 30, fill: "var(--muted)", "font-size": 14, "font-family": "JetBrains Mono, monospace" }, "500 m"));
    svg.append(sv("text", { x: W - 18, y: 30, fill: "var(--muted)", "font-size": 16, "text-anchor": "end", "font-family": "JetBrains Mono, monospace" }, "N ↑"));

    if (S.me && S.selected) {
      const r = R.find(x => x.id === S.selected), a = proj(S.me), b = proj(r);
      svg.append(sv("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, stroke: "var(--brand)", "stroke-width": 3, "stroke-dasharray": "8 6" }));
    }
    // pins, nudged apart where they would overlap, with a leader line to the true spot
    const placed = [];
    const pins = R.map((r, i) => ({ r, i, p: proj(r) }));
    for (const pin of pins) {
      let q = { ...pin.p }, tries = 0;
      while (placed.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 30) && tries < 24) {
        const ang = tries * 1.1, rad = 30 + tries * 2;
        q = { x: pin.p.x + Math.cos(ang) * rad, y: pin.p.y + Math.sin(ang) * rad }; tries++;
      }
      placed.push(q); pin.q = q;
    }
    for (const pin of pins) if (pin.q.x !== pin.p.x || pin.q.y !== pin.p.y) {
      svg.append(sv("line", { x1: pin.p.x, y1: pin.p.y, x2: pin.q.x, y2: pin.q.y, stroke: "var(--fg)", "stroke-width": 2, opacity: .5 }));
      svg.append(sv("circle", { cx: pin.p.x, cy: pin.p.y, r: 3, fill: "var(--fg)" }));
    }
    for (const { r, i, q } of pins) {
      const st = stats(r.id), sel = r.id === S.selected;
      const fa = pinValue(st);
      const g = sv("g", { tabindex: 0, role: "button", "aria-label": `${r.name}: ${S.mapMode === "mine" ? "your score" : "average score"} ${fa}${st.mine ? ", you've scored it" : ""}`, style: "cursor:pointer" });
      const rad = sel ? 19 : 16;
      g.append(sv("circle", { cx: q.x, cy: q.y, r: rad, fill: pinColor(st), stroke: sel ? "var(--fg)" : "var(--surface)", "stroke-width": 3 }));
      g.append(sv("text", { x: q.x, y: q.y + 5, "text-anchor": "middle", fill: "var(--pin-ink)", "font-size": fa.length > 2 ? 12 : 14, "font-weight": 700, "font-family": "JetBrains Mono, monospace" }, fa));
      if (st.mine) {
        const tx = q.x + rad * .72, ty = q.y - rad * .72;
        g.append(sv("circle", { cx: tx, cy: ty, r: 7.5, fill: "var(--up)", stroke: "var(--pin-ink)", "stroke-width": 1.5 }));
        g.append(sv("path", { d: `M${tx - 3.5},${ty + .2} L${tx - 1},${ty + 2.8} L${tx + 3.8},${ty - 2.6}`, fill: "none", stroke: "var(--pin-ink)", "stroke-width": 2.2, "stroke-linecap": "round", "stroke-linejoin": "round" }));
      }
      const pick = ev => { ev.stopPropagation(); S.selected = S.selected === r.id ? null : r.id; renderMap(); };
      g.addEventListener("click", pick);
      g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pick(ev); } });
      svg.append(g);
    }
    const selPin = pins.find(x => x.r.id === S.selected);
    if (selPin) {
      const { q } = selPin, anchor = q.x > W - 150 ? "end" : q.x < 150 ? "start" : "middle";
      svg.append(sv("text", { x: q.x, y: q.y - 24, "text-anchor": anchor, fill: "var(--fg)", "font-size": 19, "font-weight": 700, "font-family": "Inter, sans-serif", "paint-order": "stroke", stroke: "var(--map-bg)", "stroke-width": 5 }, selPin.r.name));
    }
    if (S.me) {
      const raw = proj(S.me), inside = raw.x >= 0 && raw.x <= W && raw.y >= 0 && raw.y <= H;
      const p = { x: Math.max(20, Math.min(W - 20, raw.x)), y: Math.max(20, Math.min(H - 20, raw.y)) };
      svg.append(sv("circle", { cx: p.x, cy: p.y, r: 18, fill: "var(--brand)", opacity: .2 }));
      svg.append(sv("circle", { cx: p.x, cy: p.y, r: 7, fill: "var(--brand)", stroke: "var(--surface)", "stroke-width": 3 }));
      svg.append(sv("text", { x: p.x + 12, y: p.y + 20, fill: "var(--brand)", "font-size": 16, "font-weight": 700, "font-family": "Inter, sans-serif", "paint-order": "stroke", stroke: "var(--map-bg)", "stroke-width": 4 }, inside ? "You" : "You (off map)"));
    }
    // list under the map
    const pl = $("pinlist"); pl.replaceChildren();
    const sorted = [...pins].sort((a, b) => S.me ? km(S.me, a.r) - km(S.me, b.r) : a.i - b.i);
    for (const { r, i } of sorted) {
      const st = stats(r.id);
      const b = el("button", r.id === S.selected ? "sel" : null);
      const left = el("span", "left");
      const n = el("span", "num", pinValue(st)); n.style.background = pinColor(st);
      n.title = S.mapMode === "mine" ? "Your score" : "Average score, you included";
      left.append(n, el("span", null, r.name));
      if (st.mine) left.append(el("span", "tick", "✓"));
      b.append(left, el("span", "dist", S.me ? distText(r) : (st.mine ? `You ${Math.round(overall(st.mine))}` : r.cuisine)));
      b.addEventListener("click", () => { S.selected = S.selected === r.id ? null : r.id; renderMap(); });
      pl.append(b);
    }
  }

  function setMe(p, msg) { S.me = p; $("loc-status").textContent = msg; renderAll(); }
  $("map").addEventListener("click", ev => {
    const svg = ev.currentTarget, q = svg.createSVGPoint(); q.x = ev.clientX; q.y = ev.clientY;
    const m = q.matrixTransform(svg.getScreenCTM().inverse());
    setMe(unproj(m.x, m.y), "Location set by tapping the map. Distances are straight-line.");
  });
  for (const sp of C.map.startPoints || []) {
    const b = el("button", "btn", `Start at ${sp.label}`);
    b.addEventListener("click", () => setMe({ lat: sp.lat, lng: sp.lng }, `You're at ${sp.label}. Distances are straight-line.`));
    $("maptools").append(b);
  }

  /* ---------- tabs & render ---------- */
  function showTab(which) {
    S.tab = which;
    for (const t of ["scores", "ranking", "map"]) {
      $("view-" + t).hidden = t !== which;
      $("tab-" + t).setAttribute("aria-selected", String(t === which));
    }
    renderAll(); window.scrollTo(0, 0);
  }
  for (const t of ["scores", "ranking", "map"]) $("tab-" + t).addEventListener("click", () => showTab(t));

  function renderAll() {
    const a = document.activeElement;
    const activeId = a && a.id;
    renderScores(); renderRanking(); renderMap();
    if (activeId) { const e = document.getElementById(activeId); if (e) e.focus({ preventScroll: true }); }
    resolveNames();
  }
  // Snapshots from friends arrive while someone may be dragging a slider: hold the re-render until they let go.
  function renderSoon() {
    const a = document.activeElement;
    if (a && a.type === "range" && a.matches(":active")) { S.renderPending = true; return; }
    renderAll();
  }
  document.addEventListener("pointerup", () => { if (S.renderPending) { S.renderPending = false; setTimeout(renderAll, 0); } });

  {
    const box = $("weights"); box.replaceChildren();
    box.append(el("div", "w-title", "How your overall score is worked out"));
    const bar = el("div", "w-bar"); bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", "Overall score weighting: " + CATS.map(c => `${c.label} ${Math.round(c.weight * 100)}%`).join(", "));
    const key = el("div", "w-key");
    for (const c of CATS) {
      const pct = Math.round(c.weight * 100);
      const seg = el("span", "w-seg", pct + "%"); seg.style.flexGrow = String(c.weight); seg.style.background = c.color;
      bar.append(seg);
      const k = el("span", "w-k"); const d = el("span", "dot"); d.style.background = c.color;
      k.append(d, el("b", null, c.label)); key.append(k);
    }
    box.append(bar, key);
  }

  setSync("connecting");
  renderAll();

  /* ---------- connect to shared scores ---------- */
  (async () => {
    const personal = () => { S.shared = false; setSync("local"); renderAll(); };
    if (!window.claude || typeof window.claude.use !== "function") { personal(); return; }
    const [db, user] = await Promise.all([window.claude.use("db"), window.claude.use("user")]);
    S.user = user;
    if (!db) { personal(); return; }
    S.db = db;
    S.uid = user ? await user.id() : null;
    const can = user ? await user.can("data.write") : null;
    S.canWrite = !!S.uid && can !== false;
    let loaded = false;
    const timer = setTimeout(() => { if (!loaded) setSync("slow"); }, 10000);
    db.collection("scores").onSnapshot(snap => {
      const others = {}; let mineRemote = null;
      for (const d of snap.docs) {
        const data = d.data(); const ratings = (data && typeof data.ratings === "object" && data.ratings) || {};
        if (d.id === S.uid) mineRemote = ratings; else others[d.id] = ratings;
      }
      S.others = others;
      if (mineRemote && !S.dirty) { S.mine = JSON.parse(JSON.stringify(mineRemote)); saveLocal(); }
      if (!snap.metadata.fromCache && !loaded) {
        loaded = true; clearTimeout(timer);
        setSync(!S.uid ? "signedout" : S.canWrite ? "live" : "readonly");
        // One-time: carry scores made on this device before sharing was available into the shared store.
        if (!mineRemote && !S.migrated && S.canWrite && Object.keys(S.mine).length) { S.migrated = true; setTimeout(queueSave, 0); }
      }
      renderSoon();
    }, err => {
      loaded = true; clearTimeout(timer);
      setSync(err && err.code === "revoked" ? "local" : "slow");
    });
  })();
})();
