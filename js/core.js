// Better Me — Core: state, helpers, encryption, validation and storage
"use strict";
const $ = (id) => document.getElementById(id),
  names = [
    "خبز",
    "سكر (سابقًا)",
    "المقليات (سابقًا)",
    "وجبات سريعة",
    "العادة السرية",
    "porn",
    "مشروبات غازية",
    "دجاج",
  ],
  activeHabits = [4, 5],
  privVal = (r) =>
    r.habits[4] === false || r.habits[5] === false ? false : r.habits[4] === true || r.habits[5] === true ? true : null,
  KEY = "better-me-data-v1";
const defaults = () => ({
  records: {},
  settings: { target: 70, fastTarget: 16, theme: "auto" },
  fastStart: null,
});
let db = defaults(),
  locked = false,
  password = null,
  envelope = null,
  draft = {},
  page = "daily",
  queue = Promise.resolve();
const localDay = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const shift = (s, n) => {
  let d = new Date(s + "T12:00:00");
  d.setDate(d.getDate() + n);
  return localDay(d);
};
const blank = () => ({
  weight: null,
  walk: null,
  run: null,
  fast: null,
  habits: Array(8).fill(null),
  belly: null,
  stool: null,
  acid: null,
  mood: null,
  energy: null,
  notes: "",
});
const notify = (s) => {
  $("notice").textContent = s;
  clearTimeout(notify.t);
  notify.t = setTimeout(() => ($("notice").textContent = ""), 4000);
};
const b64 = (a) => btoa(Array.from(new Uint8Array(a), (b) => String.fromCharCode(b)).join(""));
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
async function derive(p, salt) {
  let k = await crypto.subtle.importKey("raw", new TextEncoder().encode(p), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: 600000, hash: "SHA-256" },
    k,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}
async function seal(data, p) {
  let salt = crypto.getRandomValues(new Uint8Array(16)),
    iv = crypto.getRandomValues(new Uint8Array(12)),
    k = await derive(p, salt);
  let cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    k,
    new TextEncoder().encode(JSON.stringify(data)),
  );
  return { format: "better-me-encrypted-v1", salt: b64(salt), iv: b64(iv), cipher: b64(cipher) };
}
async function unseal(e, p) {
  if (e.format !== "better-me-encrypted-v1") throw Error("format");
  let k = await derive(p, un64(e.salt));
  return JSON.parse(
    new TextDecoder().decode(
      await crypto.subtle.decrypt({ name: "AES-GCM", iv: un64(e.iv) }, k, un64(e.cipher)),
    ),
  );
}
function validate(o) {
  if (!o || typeof o.records !== "object" || !o.records || Array.isArray(o.records) || !o.settings)
    throw Error("invalid");
  const num = (v, min, max) =>
    v === null || (typeof v === "number" && Number.isFinite(v) && v >= min && v <= max);
  if (
    !num(o.settings.target, 20, 400) ||
    o.settings.target === null ||
    !num(o.settings.fastTarget, 1, 24) ||
    o.settings.fastTarget === null ||
    !["auto", "light", "dark"].includes(o.settings.theme) ||
    !(
      o.fastStart === null ||
      (typeof o.fastStart === "number" &&
        Number.isFinite(o.fastStart) &&
        o.fastStart > 0 &&
        o.fastStart <= Date.now())
    )
  )
    throw Error("invalid");
  for (const [d, r] of Object.entries(o.records)) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(d) ||
      !r ||
      !num(r.weight, 20, 400) ||
      !num(r.walk, 0, 1440) ||
      !num(r.run, 0, 1440) ||
      !num(r.fast, 0, 168) ||
      !num(r.mood, 1, 5) ||
      !num(r.energy, 1, 5) ||
      !Array.isArray(r.habits) ||
      ![6, 7, 8].includes(r.habits.length) ||
      r.habits.some((v) => v !== null && typeof v !== "boolean") ||
      typeof r.notes !== "string" ||
      r.notes.length > 5000
    )
      throw Error("invalid");
    while (r.habits.length < 8) r.habits.push(null);
    r.belly = r.belly ?? null;
    r.stool = r.stool ?? null;
    r.acid = r.acid ?? null;
    if (!num(r.acid, 0, 5) || (r.acid !== null && !Number.isInteger(r.acid))) throw Error("invalid");
    if (![null, "calm", "gas"].includes(r.belly) || ![null, "normal", "help"].includes(r.stool))
      throw Error("invalid");
  }
  return o;
}
function persist() {
  let snap = structuredClone(db),
    p = password;
  let job = queue
    .catch(() => {})
    .then(async () => {
      let payload = p ? await seal(snap, p) : { format: "better-me-local-v1", data: snap };
      localStorage.setItem(KEY, JSON.stringify(payload));
      envelope = payload;
    });
  queue = job;
  return job;
}
async function save(msg = "تم الحفظ") {
  try {
    await persist();
    if (msg) notify(msg);
    return true;
  } catch (e) {
    notify("تعذر الحفظ. تحقق من مساحة التخزين.");
    return false;
  }
}
const avg = (a) => (a.length ? (a.reduce((s, x) => s + x, 0) / a.length).toFixed(1) : "—");
const sum = (a) => a.reduce((s, x) => s + x, 0);
function element(tag, txt) {
  let e = document.createElement(tag);
  e.textContent = txt;
  return e;
}
