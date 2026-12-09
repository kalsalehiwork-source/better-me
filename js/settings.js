// Better Me — Lock/unlock, settings, backup and wipe
function init() {
  locked = false;
  document.querySelector("main").hidden = false;
  document.querySelector("nav").hidden = false;
  $("lock").hidden = !password;
  document.documentElement.dataset.theme = db.settings.theme;
  $("day").max = localDay();
  $("day").value = localDay();
  loadDay();
  timer();
  show("daily");
  setTimeout(fridayCheck, 600, true);
}
function lock() {
  if ($("savedDialog").open) $("savedDialog").close();
  if ($("fastDialog").open) $("fastDialog").close();
  if ($("durationDialog").open) $("durationDialog").close();
  if ($("endFastDialog").open) $("endFastDialog").close();
  if ($("weighDialog").open) $("weighDialog").close();
  if ($("viewer").open) $("viewer").close();
  clearPhotoURLs();
  photoKeyCache = null;
  photoList = [];
  $("photoGrid").replaceChildren();
  locked = true;
  db = defaults();
  draft = {};
  password = null;
  for (const k of ["weight", "fast", "notes", "belly", "stool", "unlockPassword"]) $(k).value = "";
  for (const k of [
    "habits",
    "sport",
    "mood",
    "energy",
    "acid",
    "metrics",
    "chart",
    "fastChart",
    "acidChart",
    "habitStats",
    "wellbeing",
    "history",
    "digestStats",
  ])
    $(k).replaceChildren();
  document.querySelector("main").hidden = true;
  document.querySelector("nav").hidden = true;
  $("unlockError").textContent = "";
  if (!$("unlockDialog").open) $("unlockDialog").showModal();
}
$("unlockDialog").addEventListener("cancel", (e) => e.preventDefault());
$("unlockForm").onsubmit = async (e) => {
  e.preventDefault();
  let p = $("unlockPassword").value;
  try {
    db = validate(await unseal(envelope, p));
    password = p;
    $("unlockPassword").value = "";
    $("unlockDialog").close();
    init();
  } catch {
    $("unlockError").textContent = "كلمة المرور غير صحيحة أو البيانات تالفة.";
  }
};
$("lock").onclick = async () => {
  try {
    await queue;
    lock();
  } catch {
    notify("تعذر الحفظ قبل القفل");
  }
};
$("saveSettings").onclick = async () => {
  if (
    !$("target").reportValidity() ||
    !$("fastTarget").reportValidity() ||
    !$("target").value ||
    !$("fastTarget").value
  )
    return;
  db.settings.target = Number($("target").value);
  db.settings.fastTarget = Number($("fastTarget").value);
  await save();
  hero();
  timer();
};
$("theme").onchange = async () => {
  db.settings.theme = $("theme").value;
  document.documentElement.dataset.theme = db.settings.theme;
  await save();
};
$("period").onchange = stats;
document.querySelectorAll("#periodSeg button").forEach(
  (b) =>
    (b.onclick = () => {
      $("period").value = b.dataset.v;
      stats();
    }),
);
function askPassword(message) {
  let p = prompt(message + " (8 أحرف على الأقل)");
  if (p === null) return null;
  if (p.length < 8) {
    notify("كلمة المرور قصيرة");
    return null;
  }
  if (prompt("أعد إدخال كلمة المرور") !== p) {
    notify("كلمتا المرور غير متطابقتين");
    return null;
  }
  return p;
}
$("setPin").onclick = async () => {
  if (password && prompt("كلمة المرور الحالية") !== password) return;
  let p = askPassword("كلمة مرور القفل");
  if (!p) return;
  let old = password;
  password = p;
  if (await save("تم تفعيل التشفير والقفل")) {
    await reencryptPhotos(old, p);
    $("lock").hidden = false;
    $("removePin").disabled = false;
  } else password = old;
};
$("removePin").onclick = async () => {
  if (
    !password ||
    prompt("كلمة المرور الحالية") !== password ||
    !confirm("ستصبح البيانات المحلية غير مشفرة. هل تريد المتابعة؟")
  )
    return;
  let old = password;
  password = null;
  if (await save("تم إلغاء القفل")) {
    await reencryptPhotos(old, null);
    $("lock").hidden = true;
    $("removePin").disabled = true;
  } else password = old;
};
$("export").onclick = async () => {
  let p = askPassword("كلمة مرور النسخة الاحتياطية");
  if (!p) return;
  try {
    let e = await seal(db, p),
      url = URL.createObjectURL(new Blob([JSON.stringify(e)], { type: "application/json" })),
      a = document.createElement("a");
    a.href = url;
    a.download = "better-me-backup-" + localDay() + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    notify("تم تجهيز النسخة المشفرة");
  } catch {
    notify("تعذر إنشاء النسخة");
  }
};
$("import").onclick = () => $("backupFile").click();
$("backupFile").onchange = async () => {
  let file = $("backupFile").files[0];
  $("backupFile").value = "";
  if (!file) return;
  let p = prompt("كلمة مرور النسخة الاحتياطية");
  if (p === null) return;
  try {
    if (file.size > 20000000) throw Error();
    let imported = validate(await unseal(JSON.parse(await file.text()), p));
    if (!confirm("سيتم استبدال البيانات الحالية. هل أنت متأكد؟")) return;
    let old = db;
    db = imported;
    if (await save("تمت الاستعادة")) init();
    else db = old;
  } catch {
    notify("تعذر الاستعادة: الملف أو كلمة المرور غير صحيحين");
  }
};
$("wipe").onclick = async () => {
  if (!confirm("حذف جميع السجلات نهائيًا؟") || !confirm("هل أنت متأكد؟")) return;
  try {
    await queue;
    localStorage.removeItem(KEY);
    clearPhotoURLs();
    photoKeyCache = null;
    await new Promise((r) => {
      let q = indexedDB.deleteDatabase(PHOTO_DB);
      q.onsuccess = q.onerror = q.onblocked = r;
    });
    db = defaults();
    password = null;
    envelope = null;
    init();
    notify("تم حذف البيانات");
  } catch {
    notify("تعذر حذف البيانات");
  }
};
