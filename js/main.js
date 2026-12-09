// Better Me — Startup
try {
  let raw = localStorage.getItem(KEY);
  if (raw) {
    envelope = JSON.parse(raw);
    if (envelope.format === "better-me-encrypted-v1") lock();
    else {
      db = validate(envelope.data);
      init();
    }
  } else init();
} catch {
  init();
  notify("تعذر قراءة البيانات المحلية؛ لا تحفظ فوقها قبل استعادة نسخة احتياطية.");
}
setInterval(timer, 1000);
if ("serviceWorker" in navigator && location.protocol !== "file:")
  navigator.serviceWorker
    .register("./sw.js")
    .then((r) => r.update())
    .catch(() => notify("تعذر تجهيز العمل دون إنترنت."));
