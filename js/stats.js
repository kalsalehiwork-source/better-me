// Better Me — Navigation, statistics charts and day log
function show(p) {
  page = p;
  for (const k of ["daily", "stats", "log", "photos", "settings"]) $(k).hidden = k !== p;
  document.querySelectorAll("nav button").forEach((b) => b.classList.toggle("active", b.dataset.page === p));
  if (p === "stats" || p === "log") stats();
  if (p === "photos") renderPhotos();
  if (p === "settings") {
    $("target").value = db.settings.target;
    $("fastTarget").value = db.settings.fastTarget;
    $("theme").value = db.settings.theme;
    $("removePin").disabled = !password;
  }
  window.scrollTo(0, 0);
}
function svgEl(t, a) {
  let e = document.createElementNS("http://www.w3.org/2000/svg", t);
  for (const k in a) e.setAttribute(k, a[k]);
  return e;
}
const dm = (d) => {
  let x = new Date(d + "T12:00:00");
  return x.getDate() + "/" + (x.getMonth() + 1);
};
function dayList(n, all, today) {
  let first = n ? shift(today, 1 - n) : all[0]?.[0] || today,
    cap = shift(today, -59);
  if (first < cap) first = cap;
  let out = [];
  for (let d = first; d <= today; d = shift(d, 1)) out.push(d);
  return out;
}
function barChart(el, days, vals, { max, goal, cls, unit, fmt }) {
  el.replaceChildren();
  if (!vals.some((v) => v != null)) {
    el.append(element("p", "لا توجد بيانات في هذه الفترة."));
    el.lastChild.className = "muted chart-empty";
    return;
  }
  let W = 330,
    H = 150,
    L = 26,
    B = 128,
    T = 12,
    bw = (W - L - 6) / days.length,
    svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img" });
  for (const g of [0, max / 2, max]) {
    let y = B - (g / max) * (B - T);
    svg.append(svgEl("line", { x1: L, x2: W - 4, y1: y, y2: y, class: "grid" }));
    let t = svgEl("text", { x: L - 5, y: y + 4, class: "axis", "text-anchor": "end" });
    t.textContent = fmt ? fmt(g) : Math.round(g);
    svg.append(t);
  }
  days.forEach((d, i) => {
    let v = vals[i];
    if (v == null) return;
    let h = Math.max(2, (Math.min(v, max) / max) * (B - T)),
      x = L + i * bw + bw * 0.15;
    let r = svgEl("rect", {
      x,
      y: B - h,
      width: Math.max(2, bw * 0.7),
      height: h,
      rx: Math.min(3, bw * 0.3),
      class: "bx " + (cls ? cls(v) : ""),
    });
    let tt = svgEl("title", {});
    tt.textContent = dm(d) + ": " + (fmt ? fmt(v) : v) + (unit || "");
    r.append(tt);
    svg.append(r);
  });
  if (goal != null) {
    let y = B - (Math.min(goal, max) / max) * (B - T);
    svg.append(svgEl("line", { x1: L, x2: W - 4, y1: y, y2: y, class: "goal" }));
  }
  for (const i of [0, Math.floor((days.length - 1) / 2), days.length - 1]) {
    let t = svgEl("text", { x: L + i * bw + bw / 2, y: H - 4, class: "axis", "text-anchor": "middle" });
    t.textContent = dm(days[i]);
    svg.append(t);
  }
  svg.setAttribute("aria-label", "رسم بياني");
  el.append(svg);
}
function weightChart(el, pts, target) {
  el.replaceChildren();
  if (!pts.length) {
    el.append(element("p", "لا يوجد وزن مسجل في هذه الفترة."));
    el.lastChild.className = "muted chart-empty";
    return;
  }
  let ws = pts.map((p) => p[1]),
    lo = Math.floor(Math.min(...ws) - 1),
    hi = Math.ceil(Math.max(...ws) + 1),
    W = 340, H = 210, L = 30, R = 24, T = 30, B = 176,
    t0 = new Date(pts[0][0] + "T12:00").getTime(),
    t1 = new Date(pts.at(-1)[0] + "T12:00").getTime(),
    X = (d) => (t1 === t0 ? (L + W - R) / 2 : L + ((new Date(d + "T12:00").getTime() - t0) / (t1 - t0)) * (W - L - R)),
    Y = (w) => B - ((w - lo) / (hi - lo)) * (B - T),
    svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, class: "chart-svg", role: "img", "aria-label": "رسم الوزن" });
  for (const g of [lo, (lo + hi) / 2, hi]) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: Y(g), y2: Y(g), class: "grid" }));
    let t = svgEl("text", { x: L - 5, y: Y(g) + 4, class: "axis", "text-anchor": "end" });
    t.textContent = Math.round(g);
    svg.append(t);
  }
  if (target >= lo && target <= hi) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: Y(target), y2: Y(target), class: "goal" }));
    let t = svgEl("text", { x: L + 4, y: Y(target) - 5, class: "axis goal-label", "text-anchor": "start" });
    t.textContent = "الهدف " + target;
    svg.append(t);
  }
  let line = pts.map(([d, w]) => X(d) + "," + Y(w)).join(" ");
  if (pts.length > 1)
    svg.append(
      svgEl("polygon", { points: `${X(pts[0][0])},${B} ${line} ${X(pts.at(-1)[0])},${B}`, class: "area" }),
      svgEl("polyline", { points: line, class: "line" }),
    );
  let lastX = -99, up = true;
  pts.forEach(([d, w], i) => {
    let x = X(d), y = Y(w), isLast = i === pts.length - 1;
    up = x - lastX < 30 ? !up : true;
    lastX = x;
    let c = svgEl("circle", { cx: x, cy: y, r: isLast ? 5 : 3.8, class: "dot" + (isLast ? " last" : "") });
    let tt = svgEl("title", {});
    tt.textContent = dm(d) + ": " + w + " كجم";
    c.append(tt);
    let lb = svgEl("text", {
      x: Math.min(W - 4, Math.max(L + 4, x)),
      y: up ? y - 10 : y + 18,
      class: "pt-label" + (isLast ? " last" : ""),
      "text-anchor": "middle",
    });
    lb.textContent = Number(w).toFixed(1);
    svg.append(c, lb);
  });
  let ticks = pts.length <= 6 ? pts.map((p) => p[0]) : [pts[0][0], pts[Math.floor(pts.length / 2)][0], pts.at(-1)[0]];
  for (const d of ticks) {
    let t = svgEl("text", { x: X(d), y: H - 6, class: "axis", "text-anchor": "middle" });
    t.textContent = dm(d);
    svg.append(t);
  }
  el.append(svg);
}
function kpi(icon, label, val, sub) {
  let a = element("article", "");
  a.className = "kpi";
  let i = element("span", icon);
  i.className = "kpi-icon";
  a.append(i, element("small", label), element("strong", val));
  if (sub) {
    let s = element("small", sub);
    s.className = "kpi-sub";
    a.append(s);
  }
  return a;
}
const moodFace = (v) => (v == null ? "—" : ["😞", "🙁", "😐", "🙂", "😄"][Math.round(v) - 1] || "—");
function lastFridays(n) {
  let d = new Date(localDay() + "T12:00:00");
  d.setDate(d.getDate() - ((d.getDay() - 5 + 7) % 7));
  let out = [];
  for (let k = 0; k < n; k++) {
    out.push(localDay(d));
    d.setDate(d.getDate() - 7);
  }
  return out;
}
function fillWeightForm(sel) {
  let fr = lastFridays(8),
    cur = sel && fr.includes(sel) ? sel : $("wDate").value && fr.includes($("wDate").value) ? $("wDate").value : fr[0];
  $("wDate").replaceChildren(
    ...fr.map((d, k) => {
      let o = element(
        "option",
        new Intl.DateTimeFormat("ar-OM-u-nu-latn", { day: "numeric", month: "long" }).format(new Date(d + "T12:00:00")) +
          (d === localDay() ? " (اليوم)" : "") +
          (db.records[d]?.weight != null ? " ✓" : ""),
      );
      o.value = d;
      return o;
    }),
  );
  $("wDate").value = cur;
  $("wWeight").value = db.records[cur]?.weight ?? "";
}
function hero() {
  let ws = records().filter(([, r]) => r.weight !== null),
    first = ws[0]?.[1].weight,
    last = ws.at(-1)?.[1].weight,
    target = db.settings.target;
  const fmt = (n) => n.toFixed(1).replace(/\.0$/, "");
  $("latest").textContent = last == null ? "—" : last.toFixed(1);
  $("goalText").textContent = fmt(target);
  $("remainingWeight").textContent = last == null ? "—" : fmt(Math.max(0, last - target));
  $("weightDate").textContent =
    last == null
      ? "لم يُسجل وزن بعد"
      : "آخر قياس: " +
        new Intl.DateTimeFormat("ar-OM-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(
          new Date(ws.at(-1)[0] + "T12:00:00"),
        );
  $("progress").value =
    last == null ? 0 : last <= target ? 100 : first <= target ? 0 : Math.max(0, Math.min(100, ((first - last) / (first - target)) * 100));
  let t = new Date(localDay() + "T12:00:00"),
    n = new Date(t);
  n.setDate(n.getDate() + ((5 - n.getDay() + 7) % 7 || (t.getDay() === 5 ? 0 : 7)));
  $("weighNext").textContent =
    t.getDay() === 5
      ? db.records[localDay()]?.weight != null
        ? "✓ سجّلت وزن اليوم"
        : "اليوم الجمعة ⚖️ سجّل وزنك"
      : "الوزن يُسجَّل كل جمعة · الجمعة القادمة: " +
        new Intl.DateTimeFormat("ar-OM-u-nu-latn", { day: "numeric", month: "long" }).format(n);
}
$("wDate").onchange = () => ($("wWeight").value = db.records[$("wDate").value]?.weight ?? "");
$("weightForm").onsubmit = async (e) => {
  e.preventDefault();
  if (locked) return;
  let d = $("wDate").value,
    raw = $("wWeight").value;
  if (!$("wWeight").checkValidity()) {
    notify("أدخل وزنًا بين 20 و400 كجم");
    return;
  }
  let v = raw === "" ? null : Math.round(Number(raw) * 10) / 10,
    had = !!db.records[d],
    old = db.records[d]?.weight ?? null;
  if (!had && v === null) return;
  if (!had) db.records[d] = blank();
  db.records[d].weight = v;
  if (await save(v === null ? "تم حذف وزن هذه الجمعة" : "تم حفظ الوزن")) {
    if ($("day").value === d && draft && Array.isArray(draft.habits)) draft.weight = v;
    stats();
    if ($("weighDialog").open) fridayCheck();
  } else {
    if (had) db.records[d].weight = old;
    else delete db.records[d];
  }
};
function stats() {
  let n = Number($("period").value),
    all = records(),
    today = localDay(),
    start = n ? shift(today, 1 - n) : "0000-00-00",
    pts = all.filter(([d, r]) => d >= start && d <= today && r.weight != null).map(([d, r]) => [d, r.weight]);
  document.querySelectorAll("#periodSeg button").forEach((b) => {
    b.classList.toggle("on", b.dataset.v === $("period").value);
    b.setAttribute("aria-pressed", String(b.dataset.v === $("period").value));
  });
  hero();
  fillWeightForm();
  weightChart($("chart"), pts, db.settings.target);
  let ch = pts.length > 1 ? pts.at(-1)[1] - pts[0][1] : null;
  $("wChange").textContent =
    (db.settings.target < Math.min(...pts.map((p) => p[1])) - 1 ? "الهدف " + db.settings.target + " كجم أسفل الرسم · " : "") +
    (ch == null ? "" : "التغير في الفترة: " + (ch > 0 ? "+" : "") + ch.toFixed(1) + " كجم · " + pts.length + " قياسات");
  renderLog(all);
}
function renderLog(all) {
  let h = $("history");
  h.replaceChildren();
  if (!all.length) {
    let e = element("div", "");
    e.className = "empty-state";
    e.innerHTML = '<span aria-hidden="true">🗓️</span><strong>السجل فارغ</strong><small>كل يوم تسجله سيظهر هنا كبطاقة.</small><button type="button" class="primary" data-go="daily">سجّل اليوم</button>';
    h.append(e);
    return;
  }
  if (false) {
    h.append(element("p", "لا توجد سجلات بعد."));
    h.lastChild.className = "muted chart-empty";
    return;
  }
  let month = "";
  for (const [d, r] of [...all].reverse()) {
    let dt = new Date(d + "T12:00:00"),
      m = new Intl.DateTimeFormat("ar-OM-u-nu-latn", { month: "long", year: "numeric" }).format(dt);
    if (m !== month) {
      month = m;
      let mh = element("h3", m);
      mh.className = "month-head";
      h.append(mh);
    }
    let b = element("button", "");
    b.type = "button";
    b.className = "day-card";
    let dateBox = element("div", "");
    dateBox.className = "day-date";
    dateBox.append(
      element("strong", String(dt.getDate())),
      element("small", new Intl.DateTimeFormat("ar-OM-u-nu-latn", { weekday: "short" }).format(dt)),
    );
    let chips = element("div", "");
    chips.className = "day-chips";
    let add = (t, k) => {
      let s = element("span", t);
      s.className = "chip " + (k || "");
      chips.append(s);
    };
    if (r.weight != null) add("⚖️ " + r.weight);
    if (r.fast != null)
      add("⏱️ " + Math.round(r.fast * 10) / 10 + " س", r.fast >= db.settings.fastTarget ? "good" : "");
    if (r.acid != null) add("🔥 " + r.acid, r.acid === 0 ? "good" : r.acid >= 3 ? "bad" : "");
    let pv = privVal(r);
    if (pv !== null) add(pv ? "🎯 ✓" : "🎯 ✕", pv ? "good" : "bad");
    if (r.mood) add(moodFace(r.mood));
    if (!chips.children.length) add("لا بيانات");
    b.append(dateBox, chips);
    let go = element("span", "");
    go.className = "day-go";
    b.append(go);
    b.onclick = () => {
      $("day").value = d;
      loadDay();
      show("daily");
      scrollTo(0, 0);
    };
    h.append(b);
  }
}
document.addEventListener("click", (e) => {
  let g = e.target.closest("[data-go]");
  if (g) show(g.dataset.go);
});
