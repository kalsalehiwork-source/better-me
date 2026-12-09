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
  if (pts.length < 2) {
    el.append(element("p", "سجّل وزنك في جمعتين على الأقل لعرض الرسم."));
    el.lastChild.className = "muted chart-empty";
    return;
  }
  let ws = pts.map((p) => p[1]),
    lo = Math.min(...ws, target) - 1,
    hi = Math.max(...ws) + 1,
    W = 330,
    H = 160,
    L = 30,
    R = 10,
    T = 14,
    B = 134,
    t0 = new Date(pts[0][0] + "T12:00").getTime(),
    t1 = new Date(pts.at(-1)[0] + "T12:00").getTime(),
    X = (d) => L + ((new Date(d + "T12:00").getTime() - t0) / Math.max(1, t1 - t0)) * (W - L - R),
    Y = (w) => B - ((w - lo) / (hi - lo)) * (B - T),
    svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      class: "chart-svg",
      role: "img",
      "aria-label": "رسم الوزن",
    });
  for (const g of [lo + 1, (lo + hi) / 2, hi - 1]) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: Y(g), y2: Y(g), class: "grid" }));
    let t = svgEl("text", { x: L - 5, y: Y(g) + 4, class: "axis", "text-anchor": "end" });
    t.textContent = g.toFixed(0);
    svg.append(t);
  }
  if (target > lo && target < hi) {
    svg.append(svgEl("line", { x1: L, x2: W - R, y1: Y(target), y2: Y(target), class: "goal" }));
    let t = svgEl("text", { x: W - R, y: Y(target) - 4, class: "axis goal-label", "text-anchor": "end" });
    t.textContent = "الهدف " + target;
    svg.append(t);
  }
  let line = pts.map(([d, w]) => X(d) + "," + Y(w)).join(" ");
  svg.append(
    svgEl("polygon", { points: `${X(pts[0][0])},${B} ${line} ${X(pts.at(-1)[0])},${B}`, class: "area" }),
    svgEl("polyline", { points: line, class: "line" }),
  );
  pts.forEach(([d, w], i) => {
    let c = svgEl("circle", { cx: X(d), cy: Y(w), r: i === pts.length - 1 ? 4.5 : 3, class: "dot" });
    let tt = svgEl("title", {});
    tt.textContent = dm(d) + ": " + w + " كجم";
    c.append(tt);
    svg.append(c);
  });
  for (const d of [pts[0][0], pts.at(-1)[0]]) {
    let t = svgEl("text", {
      x: X(d),
      y: H - 4,
      class: "axis",
      "text-anchor": d === pts[0][0] ? "start" : "end",
    });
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
function stats() {
  let n = Number($("period").value),
    all = records(),
    today = localDay(),
    start = n ? shift(today, 1 - n) : "0000-00-00",
    rows = all.filter(([d]) => d >= start && d <= today),
    vals = (k) => rows.map(([, r]) => r[k]).filter((v) => v !== null && v !== undefined),
    w = vals("weight"),
    walk = vals("walk"),
    run = vals("run"),
    f = vals("fast"),
    acid = vals("acid"),
    goal = db.settings.fastTarget;
  $("stats").classList.toggle("is-empty", !all.length);
  $("statsEmpty").hidden = !!all.length;
  document.querySelectorAll("#periodSeg button").forEach((b) => {
    b.classList.toggle("on", b.dataset.v === $("period").value);
    b.setAttribute("aria-pressed", String(b.dataset.v === $("period").value));
  });
  let sportDays = rows.filter(([, r]) => (r.walk || 0) + (r.run || 0) > 0).length,
    met = f.filter((x) => x >= goal).length,
    wd = w.length > 1 ? w.at(-1) - w[0] : null;
  $("metrics").replaceChildren(
    kpi(
      "⚖️",
      "تغير الوزن",
      wd == null ? "—" : (wd > 0 ? "+" : "") + wd.toFixed(1) + " كجم",
      w.length ? "آخر وزن " + w.at(-1) + " كجم" : "",
    ),
    kpi(
      "⏱️",
      "متوسط الصيام",
      f.length ? avg(f) + " س" : "—",
      f.length ? "حققت الهدف في " + met + " من " + f.length + " يومًا" : "",
    ),
    kpi("🏆", "أطول صيام", f.length ? Math.max(...f).toFixed(1) + " س" : "—"),
    kpi(
      "🏃",
      "أيام الرياضة",
      String(sportDays),
      sum(walk) + sum(run) ? "المجموع " + (sum(walk) + sum(run)) + " دقيقة" : "",
    ),
    kpi(
      "🔥",
      "متوسط الحموضة",
      acid.length ? avg(acid) + " / 5" : "—",
      acid.length ? "أيام بدون حموضة: " + acid.filter((x) => x === 0).length : "",
    ),
    kpi("📅", "الأيام المسجلة", String(rows.length)),
  );
  weightChart(
    $("chart"),
    rows.filter(([, r]) => r.weight != null).map(([d, r]) => [d, r.weight]),
    db.settings.target,
  );
  let days = dayList(n, all, today),
    byDay = Object.fromEntries(all);
  $("fastLegend").textContent =
    "الخط المتقطع = هدفك " +
    goal +
    " ساعة" +
    (days.length < (n || 999) ? " · آخر " + days.length + " يومًا" : "");
  barChart(
    $("fastChart"),
    days,
    days.map((d) => byDay[d]?.fast ?? null),
    {
      max: Math.max(24, goal + 2, ...f.map((x) => Math.min(x, 72))),
      goal,
      cls: (v) => (v >= goal ? "ok" : ""),
      unit: " س",
      fmt: (v) => Math.round(v * 10) / 10,
    },
  );
  barChart(
    $("acidChart"),
    days,
    days.map((d) => byDay[d]?.acid ?? null),
    { max: 5, cls: (v) => (v === 0 ? "zero" : v >= 4 ? "high" : v >= 2 ? "mid" : "low"), unit: " / 5" },
  );
  $("habitStats").replaceChildren();
  let week = [...Array(7)].map((_, i) => shift(today, i - 6));
  let head = element("div", "");
  head.className = "week-head";
  head.append(element("span", ""));
  week.forEach((d) =>
    head.append(
      element(
        "span",
        new Intl.DateTimeFormat("ar-OM-u-nu-latn", { weekday: "narrow" }).format(new Date(d + "T12:00:00")),
      ),
    ),
  );
  $("habitStats").append(head);
  [...activeHabits, ...[1, 2].filter((i) => all.some(([, r]) => r.habits[i] !== null))].forEach((i) => {
    let known = rows.filter(([, r]) => r.habits[i] !== null),
      ok = known.filter(([, r]) => r.habits[i] === true).length,
      p = known.length ? Math.round((ok / known.length) * 100) : null;
    let streak = 0,
      best = 0,
      last = null;
    for (const [d, r] of all.filter(([d]) => d <= today)) {
      if (r.habits[i] === true) {
        streak = last && shift(last, 1) === d ? streak + 1 : 1;
        best = Math.max(best, streak);
        last = d;
      } else {
        streak = 0;
        last = null;
      }
    }
    if (last !== today && last !== shift(today, -1)) streak = 0;
    let row = element("div", "");
    row.className = "habit-row";
    let nm = element("div", "");
    nm.className = "habit-name";
    nm.append(
      element("strong", names[i]),
      element("small", (p == null ? "—" : p + "%") + " · سلسلة " + streak + " · الأفضل " + best),
    );
    row.append(nm);
    week.forEach((d) => {
      let v = byDay[d]?.habits[i],
        c = element("span", v === true ? "✓" : v === false ? "✕" : "");
      c.className = "hd " + (v === true ? "good" : v === false ? "bad" : "");
      c.title = dm(d);
      row.append(c);
    });
    $("habitStats").append(row);
  });
  let mood = vals("mood"),
    en = vals("energy");
  $("wellbeing").replaceChildren(
    kpi(
      moodFace(mood.length ? mood.reduce((a, b) => a + b) / mood.length : null),
      "متوسط المزاج",
      mood.length ? avg(mood) + " / 5" : "—",
    ),
    kpi("⚡", "متوسط الطاقة", en.length ? avg(en) + " / 5" : "—"),
  );
  let cnt = (k, v) => vals(k).filter((x) => x === v).length,
    chips = [
      ["هادي", cnt("belly", "calm"), "good"],
      ["غازات", cnt("belly", "gas"), "bad"],
      ["براز طبيعي", cnt("stool", "normal"), "good"],
      ["يحتاج مساعدة", cnt("stool", "help"), "bad"],
    ];
  $("digestStats").replaceChildren(
    ...chips.map(([t, c, k]) => {
      let s = element("span", "");
      s.className = "chip " + k;
      s.append(element("b", String(c)), element("span", t));
      return s;
    }),
  );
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
    if (r.walk === 0 && r.run === 0) add("🏃 لا شيء");
    else {
      if (r.walk) add("🚶 " + r.walk + " د");
      if (r.run) add("🏃 " + r.run + " د");
    }
    if (r.acid != null) add("🔥 " + r.acid, r.acid === 0 ? "good" : r.acid >= 3 ? "bad" : "");
    let hk = activeHabits.filter((i) => r.habits[i] != null).length;
    if (hk) add("🥗 " + activeHabits.filter((i) => r.habits[i] === true).length + "/" + activeHabits.length);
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
