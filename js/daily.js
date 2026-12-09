// Better Me — Daily page: habits, choices, sport, weight card and section cards
function choice(el, options, value, cb) {
  el.replaceChildren();
  for (const [v, t] of options) {
    let b = document.createElement("button");
    b.type = "button";
    b.textContent = t;
    b.className = v === value ? "selected" : "";
    b.setAttribute("aria-pressed", String(v === value));
    b.onclick = () => cb(v === value ? null : v);
    el.append(b);
  }
}
function drawChoices() {
  let el = $("habits");
  el.replaceChildren();
  activeHabits.forEach((i) => {
    let v = draft.habits[i],
      b = element("button", "");
    b.type = "button";
    b.className = "habit-tile " + (v === true ? "good" : v === false ? "bad" : "unset");
    b.append(element("span", names[i]), element("strong", v === true ? "✓" : v === false ? "✕" : "—"));
    b.setAttribute(
      "aria-label",
      names[i] + ": " + (v === true ? "ملتزم" : v === false ? "غير ملتزم" : "غير مسجل"),
    );
    b.onclick = () => {
      draft.habits[i] = v === null ? true : v === true ? false : null;
      drawChoices();
      autoSave();
    };
    el.append(b);
  });
  $("habitCount").textContent = activeHabits.filter((i) => draft.habits[i] === true).length + " / 6";
  $("mood").classList.add("emoji");
  choice(
    $("mood"),
    [
      [1, "😞"],
      [2, "🙁"],
      [3, "😐"],
      [4, "🙂"],
      [5, "😄"],
    ],
    draft.mood,
    (v) => {
      draft.mood = v;
      drawChoices();
      autoSave();
    },
  );
  choice(
    $("energy"),
    [1, 2, 3, 4, 5].map((v) => [v, String(v)]),
    draft.energy,
    (v) => {
      draft.energy = v;
      drawChoices();
      autoSave();
    },
  );
  updateProgress();
  choice(
    $("acid"),
    [0, 1, 2, 3, 4, 5].map((v) => [v, String(v)]),
    draft.acid,
    (v) => {
      draft.acid = v;
      drawChoices();
      autoSave();
    },
  );
}
let sportKey = "walk";
const wheelRow = 40;
let durationKey = "walk";
function wheel(id, max) {
  let el = $(id);
  el.replaceChildren();
  for (let i = 0; i <= max; i++) {
    let b = element("button", String(i).padStart(2, "0"));
    b.type = "button";
    b.setAttribute("role", "option");
    b.onclick = () => {
      el.scrollTop = i * wheelRow;
      wheelHighlight(el);
    };
    el.append(b);
  }
  el.onscroll = () => wheelHighlight(el);
  el.onkeydown = (e) => {
    if (["ArrowUp", "ArrowDown"].includes(e.key)) {
      e.preventDefault();
      el.scrollTop += e.key === "ArrowDown" ? wheelRow : -wheelRow;
      wheelHighlight(el);
    }
  };
}
function wheelValue(el) {
  return Math.max(0, Math.min(el.children.length - 1, Math.round(el.scrollTop / wheelRow)));
}
function wheelHighlight(el) {
  let v = wheelValue(el);
  Array.from(el.children).forEach((b, i) => {
    b.classList.toggle("chosen", v === i);
    b.setAttribute("aria-selected", String(v === i));
  });
}
wheel("hoursWheel", 24);
wheel("minutesWheel", 59);
function openDuration() {
  durationKey = sportKey;
  let v = Math.round(draft[durationKey] ?? 0);
  $("durationDialog").showModal();
  $("hoursWheel").scrollTop = Math.floor(v / 60) * wheelRow;
  $("minutesWheel").scrollTop = (v % 60) * wheelRow;
  wheelHighlight($("hoursWheel"));
  wheelHighlight($("minutesWheel"));
}
$("durationForm").onsubmit = (e) => {
  e.preventDefault();
  let v = wheelValue($("hoursWheel")) * 60 + wheelValue($("minutesWheel"));
  if (v > 1440) {
    notify("الحد الأقصى 24 ساعة");
    return;
  }
  draft[durationKey] = v;
  $("durationDialog").close();
  drawSport();
  autoSave();
};
$("cancelDuration").onclick = () => $("durationDialog").close();
function drawSport() {
  let el = $("sport");
  el.replaceChildren();
  let grid = element("div", "");
  grid.className = "field-grid";
  let l = element("label", "النشاط"),
    sel = element("select", "");
  for (const [k, n] of [
    ["walk", "مشي"],
    ["run", "ركض"],
    ["none", "لا شيء"],
  ]) {
    let o = element("option", n);
    o.value = k;
    sel.append(o);
  }
  sel.value = sportKey;
  sel.onchange = () => {
    sportKey = sel.value;
    if (sportKey === "none") {
      draft.walk = 0;
      draft.run = 0;
      autoSave();
    } else if (draft.walk === 0 && draft.run === 0) {
      draft.walk = null;
      draft.run = null;
      autoSave();
    }
    drawSport();
  };
  l.append(sel);
  if (sportKey === "none") {
    let nd = element("div", "لم أمارس الرياضة اليوم");
    nd.className = "duration-field sport-none";
    grid.append(l, nd);
    el.append(grid);
    return;
  }
  let dl = element("div", "");
  dl.className = "duration-field";
  dl.append(element("label", "المدة"));
  let b = element("button", draft[sportKey] === null ? "حدد المدة" : fastDuration(draft[sportKey] * 60000));
  b.type = "button";
  b.className = "duration-button";
  b.onclick = openDuration;
  dl.append(b);
  grid.append(l, dl);
  el.append(grid);
  let summary = element("div", "");
  summary.className = "sport-summary";
  if (draft.walk === 0 && draft.run === 0) {
    let chip = element("button", "لا شيء ×");
    chip.type = "button";
    chip.setAttribute("aria-label", "حذف تسجيل لا شيء");
    chip.onclick = () => {
      draft.walk = null;
      draft.run = null;
      sportKey = "walk";
      drawSport();
      autoSave();
    };
    summary.append(chip);
  } else
    for (const [k, n] of [
      ["walk", "مشي"],
      ["run", "ركض"],
    ]) {
      if (!draft[k]) continue;
      let chip = element("button", n + " · " + draft[k] + " د ×");
      chip.type = "button";
      chip.setAttribute("aria-label", "حذف تسجيل " + n);
      chip.onclick = () => {
        draft[k] = null;
        drawSport();
        autoSave();
      };
      summary.append(chip);
    }
  el.append(summary);
}
function loadDay() {
  draft = { ...blank(), ...structuredClone(db.records[$("day").value] || {}) };
  for (const k of ["weight", "fast", "notes", "belly", "stool"]) $(k).value = draft[k] ?? "";
  sportKey =
    draft.walk === 0 && draft.run === 0 ? "none" : draft.walk === null && draft.run !== null ? "run" : "walk";
  drawSport();
  drawChoices();
  hero();
  $("dateCaption").textContent = new Intl.DateTimeFormat("ar-OM-u-nu-latn", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date($("day").value + "T12:00:00"));
  $("nextDay").disabled = $("day").value >= localDay();
  $("savedStamp").textContent = "";
  updateProgress(true);
}
function capture() {
  for (const k of ["weight", "fast"]) {
    if (!$(k).checkValidity()) return false;
    draft[k] = $(k).value === "" ? null : Number($(k).value);
  }
  draft.notes = $("notes").value;
  for (const k of ["belly", "stool"]) draft[k] = $(k).value || null;
  return true;
}
async function autoSave() {
  if (locked || !capture() || !$("day").value) return false;
  db.records[$("day").value] = structuredClone(draft);
  const ok = await save("");
  if (ok && !locked) {
    hero();
    let t = new Date();
    $("savedStamp").textContent =
      "✓ حُفظ " +
      String(t.getHours() % 12 || 12).padStart(2, "0") +
      ":" +
      String(t.getMinutes()).padStart(2, "0") +
      (t.getHours() < 12 ? " ص" : " م") +
      " · على هذا الجهاز";
  }
  return ok;
}
function records() {
  return Object.entries(db.records).sort(([a], [b]) => a.localeCompare(b));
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
  $("weightDate").textContent = last == null ? "لم يُسجل وزن بعد" : "آخر قياس: " + ws.at(-1)[0];
  const sel = new Date($("day").value + "T12:00:00"),
    isFri = sel.getDay() === 5,
    showW = isFri || draft.weight != null;
  $("weightEntry").hidden = !showW;
  $("weighNext").hidden = showW;
  if (!showW) {
    let n = new Date(sel);
    n.setDate(n.getDate() + ((5 - n.getDay() + 7) % 7));
    $("weighNext").textContent =
      "الوزن يُسجَّل كل جمعة · الجمعة القادمة: " +
      new Intl.DateTimeFormat("ar-OM-u-nu-latn", { day: "numeric", month: "long" }).format(n);
  }
  $("weightEntryLabel").textContent = !isFri
    ? "وزن مسجل لهذا اليوم (كجم)"
    : $("day").value === localDay()
      ? "اليوم الجمعة · سجّل وزنك (كجم)"
      : "وزن الجمعة المحددة (كجم)";
  updateProgress();
  $("progress").value =
    last == null
      ? 0
      : last <= target
        ? 100
        : first <= target
          ? 0
          : Math.max(0, Math.min(100, ((first - last) / (first - target)) * 100));
}
function chooseDay(d) {
  $("day").value = d;
  loadDay();
}
$("day").onchange = () => {
  if (!$("day").value || $("day").value > localDay()) chooseDay(localDay());
  else loadDay();
};
$("todayBtn").onclick = () => chooseDay(localDay());
$("prevDay").onclick = () => chooseDay(shift($("day").value, -1));
$("nextDay").onclick = () => {
  if ($("day").value < localDay()) chooseDay(shift($("day").value, 1));
};
for (const k of ["weight", "fast", "notes", "belly", "stool"]) $(k).onchange = autoSave;
document.querySelectorAll("nav button").forEach((b) => (b.onclick = () => show(b.dataset.page)));
$("closeSaved").onclick = () => $("savedDialog").close();
$("dailyForm").onsubmit = async (e) => {
  e.preventDefault();
  const button = $("saveDaily");
  if (button.disabled) return;
  button.disabled = true;
  try {
    if ((await autoSave()) && !locked && !$("savedDialog").open) {
      $("notice").textContent = "";
      $("savedDialog").showModal();
    }
  } finally {
    button.disabled = false;
  }
};
function updateProgress(collapse) {
  if (!draft || !Array.isArray(draft.habits) || !$("day").value) return;
  let today = $("day").value === localDay(),
    fri = new Date($("day").value + "T12:00:00").getDay() === 5,
    hb = activeHabits.filter((i) => draft.habits[i] !== null && draft.habits[i] !== undefined).length,
    bd = [draft.belly, draft.stool, draft.acid, draft.mood, draft.energy].filter(
      (v) => v !== null && v !== undefined,
    ).length,
    secs = [
      ["الصيام", draft.fast != null, null, null],
      ["الوزن", draft.weight != null, "secWeight", "stWeight", !fri],
      [
        "العادات",
        hb === activeHabits.length,
        "secHabits",
        "stHabits",
        false,
        hb ? hb + "/" + activeHabits.length : "",
      ],
      ["الرياضة", draft.walk != null || draft.run != null, "secSport", "stSport"],
      ["البطن والحالة", bd === 5, "secBody", "stBody", false, bd ? bd + "/5" : ""],
    ],
    counted = secs.filter((s) => !s[4]),
    done = counted.filter((s) => s[1]).length,
    left = counted.filter((s) => !s[1]).map((s) => s[0]);
  if (today && db.fastStart !== null && !secs[0][1]) left[left.indexOf("الصيام")] = "الصيام (جارٍ)";
  for (const [, ok, sec, st, skip, part] of secs) {
    if (!sec) continue;
    let el = $(st);
    el.textContent = skip ? (draft.weight != null ? "✓" : "الجمعة") : ok ? "✓" : part || "";
    el.className = "track-status" + (ok ? " done" : skip ? " info" : "");
    if (collapse === true) setCollapsed(sec, ok && !skip);
  }
}
function setCollapsed(sec, c) {
  let a = $(sec);
  a.classList.toggle("collapsed", c);
  a.querySelector(".track-head button").setAttribute("aria-expanded", String(!c));
}
document.querySelectorAll(".track-head button").forEach(
  (b) =>
    (b.onclick = () => {
      let a = b.closest(".track");
      setCollapsed(a.id, !a.classList.contains("collapsed"));
    }),
);
