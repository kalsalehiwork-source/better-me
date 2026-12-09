// Better Me — Fasting: timer, ring, start/edit/end
function fmtWhen(ms) {
  let d = new Date(ms),
    p = (n) => String(n).padStart(2, "0"),
    h = d.getHours();
  return (
    new Intl.DateTimeFormat("ar-OM-u-nu-latn", { weekday: "long", day: "numeric", month: "long" }).format(d) +
    "، " +
    p(h % 12 || 12) +
    ":" +
    p(d.getMinutes()) +
    " " +
    (h < 12 ? "ص" : "م")
  );
}
function fastDuration(ms) {
  let m = Math.max(0, Math.floor(ms / 60000));
  return Math.floor(m / 60) + " س و" + (m % 60) + " د";
}
function timer() {
  if (locked) return;
  let active = db.fastStart !== null,
    goal = db.settings.fastTarget * 3600000,
    elapsed = active ? Math.max(0, Date.now() - db.fastStart) : 0,
    remaining = Math.max(0, goal - elapsed),
    pct = Math.min(100, (elapsed / goal) * 100);
  $("timer").textContent = active
    ? remaining > 0
      ? "صائم الآن · متبقٍ " + fastDuration(remaining)
      : elapsed - goal >= 60000
        ? "صائم الآن · تجاوزت الهدف بـ " + fastDuration(elapsed - goal)
        : "صائم الآن · اكتمل الهدف"
    : "جاهز لبدء الصيام";
  $("fastEnd").textContent = active ? fmtWhen(db.fastStart + goal) : "—";
  $("fastMilestone").textContent = active
    ? remaining === 0
      ? "أحسنت! مدة صيامك الكلية " + fastDuration(elapsed)
      : pct >= 50
        ? "تجاوزت النصف 💪"
        : "مضى " + fastDuration(elapsed)
    : "";
  $("fastFill").style.width = pct + "%";
  $("fastRing").setAttribute("stroke-dasharray", pct + " 100");
  $("fastRing").style.opacity = pct > 0 ? 1 : 0;
  let em = Math.floor(elapsed / 60000);
  $("fastElapsed").textContent = Math.floor(em / 60) + ":" + String(em % 60).padStart(2, "0");
  $("fastGoalLbl").textContent = "من " + db.settings.fastTarget + " ساعة";
  $("fastStartText").textContent = active ? fmtWhen(db.fastStart) : "—";
  $("fastEnd").parentElement.querySelector("b").textContent =
    active && remaining === 0 ? "اكتمل" : "الانتهاء";
  updateProgress();
  $("fastTrack").setAttribute("aria-valuenow", String(Math.round(pct)));
  $("fastCard").classList.toggle("finished", active && remaining === 0);
  $("startFast").hidden = active;
  $("editFast").hidden = !active;
  $("endFast").hidden = !active;
}
function localDateTime(t) {
  let d = new Date(t);
  return (
    localDay(d) + "T" + String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0")
  );
}
$("editFast").onclick = () => {
  if (locked || db.fastStart === null) return;
  $("fastStartInput").value = localDateTime(db.fastStart);
  $("fastStartInput").max = localDateTime(Date.now());
  $("fastGoalInput").value = db.settings.fastTarget;
  $("fastDialog").showModal();
};
$("applyManualStart").onclick = async () => {
  if (locked) return;
  let v = $("manualStart").value;
  if (!/^\d\d:\d\d$/.test(v)) {
    notify("أدخل ساعة بدء الصيام");
    return;
  }
  let [h, m] = v.split(":").map(Number),
    d = new Date();
  d.setHours(h, m, 0, 0);
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1);
  let start = d.getTime(),
    old = db.fastStart;
  db.fastStart = start;
  if (await save("بدأ العداد من " + v + " · مضى " + fastDuration(Date.now() - start))) {
    $("manualStart").value = "";
    document.querySelector(".fast-manual").open = false;
  } else db.fastStart = old;
  timer();
};
$("cancelFastEdit").onclick = () => $("fastDialog").close();
$("fastEditForm").onsubmit = async (e) => {
  e.preventDefault();
  if (locked || db.fastStart === null) return;
  let start = new Date($("fastStartInput").value).getTime(),
    goal = Number($("fastGoalInput").value);
  if (
    !Number.isFinite(start) ||
    start <= 0 ||
    start > Date.now() ||
    !Number.isFinite(goal) ||
    goal < 1 ||
    goal > 24
  ) {
    notify("تحقق من وقت البداية والهدف");
    return;
  }
  let oldStart = db.fastStart,
    oldGoal = db.settings.fastTarget;
  db.fastStart = start;
  db.settings.fastTarget = goal;
  if (await save("تم تعديل الصيام")) {
    $("fastDialog").close();
  } else {
    db.fastStart = oldStart;
    db.settings.fastTarget = oldGoal;
  }
  timer();
};
$("startFast").onclick = async () => {
  if (db.fastStart !== null || locked) return;
  db.fastStart = Date.now();
  timer();
  if (!(await save("بدأ الصيام"))) {
    db.fastStart = null;
    timer();
  }
};
$("endFast").onclick = () => {
  if (db.fastStart === null || locked) return;
  $("fastEndInput").min = localDateTime(db.fastStart);
  $("fastEndInput").max = localDateTime(Date.now());
  $("fastEndInput").value = localDateTime(Date.now());
  endPreview();
  $("endFastDialog").showModal();
};
function endPreview() {
  let t = new Date($("fastEndInput").value).getTime();
  $("endFastPreview").textContent =
    Number.isFinite(t) && db.fastStart !== null && t > db.fastStart
      ? "مدة الصيام: " + fastDuration(t - db.fastStart)
      : "";
}
$("fastEndInput").oninput = endPreview;
$("fastEndNow").onclick = () => {
  $("fastEndInput").value = localDateTime(Date.now());
  endPreview();
};
$("cancelEndFast").onclick = () => $("endFastDialog").close();
$("endFastForm").onsubmit = async (e) => {
  e.preventDefault();
  if (db.fastStart === null || locked) return;
  let end = new Date($("fastEndInput").value).getTime();
  if (!Number.isFinite(end) || end > Date.now() + 60000 || end <= db.fastStart) {
    notify("وقت القطع يجب أن يكون بعد بداية الصيام وليس في المستقبل");
    return;
  }
  end = Math.min(end, Date.now());
  let hrs = Math.round((end - db.fastStart) / 60000) / 60;
  hrs = Math.round(hrs * 100) / 100;
  let today = localDay(new Date(end)),
    oldStart = db.fastStart,
    oldRecord = db.records[today];
  if (hrs > 168) {
    notify("المدة تتجاوز الحد؛ عدّل وقت البداية أولًا.");
    return;
  }
  db.records[today] = { ...(oldRecord || blank()), fast: hrs };
  db.fastStart = null;
  timer();
  if (await save("انتهى الصيام وحُفظت المدة")) {
    $("endFastDialog").close();
    if ($("day").value === today) {
      $("fast").value = hrs;
      draft.fast = hrs;
    }
  } else {
    db.fastStart = oldStart;
    if (oldRecord) db.records[today] = oldRecord;
    else delete db.records[today];
    timer();
  }
};
