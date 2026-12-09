// Better Me — Body photos (IndexedDB, optional encryption) and Friday tasks
var PHOTO_DB = "better-me-photos",
  photoKeyCache = null,
  photoURLs = [],
  photoList = [],
  viewIdx = 0,
  viewURL = null,
  touchX = null;
function idb() {
  return new Promise((res, rej) => {
    let r = indexedDB.open(PHOTO_DB, 1);
    r.onupgradeneeded = () => {
      let d = r.result;
      d.createObjectStore("photos", { keyPath: "id" }).createIndex("date", "date");
      d.createObjectStore("meta");
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
function tx(store, mode, fn) {
  return idb().then(
    (d) =>
      new Promise((res, rej) => {
        let t = d.transaction(store, mode),
          r = fn(t.objectStore(store));
        t.oncomplete = () => {
          d.close();
          res(r && r.result);
        };
        t.onerror = t.onabort = () => {
          d.close();
          rej(t.error);
        };
      }),
  );
}
async function keyFor(pw) {
  if (!pw) return null;
  let salt = await tx("meta", "readonly", (s) => s.get("salt"));
  if (!salt) {
    salt = crypto.getRandomValues(new Uint8Array(16));
    await tx("meta", "readwrite", (s) => s.put(salt, "salt"));
  }
  return derive(pw, salt);
}
async function photoKey() {
  if (!password) return null;
  if (photoKeyCache && photoKeyCache.pw === password) return photoKeyCache.key;
  let key = await keyFor(password);
  photoKeyCache = { pw: password, key };
  return key;
}
async function packBuf(buf, key) {
  if (!key) return { enc: false, data: buf };
  let iv = crypto.getRandomValues(new Uint8Array(12));
  return { enc: true, iv, data: await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, buf) };
}
async function unpackBuf(p, key) {
  if (!p.enc) return p.data;
  if (!key) throw Error("key");
  return crypto.subtle.decrypt({ name: "AES-GCM", iv: p.iv }, key, p.data);
}
function loadImg(file) {
  return new Promise((res, rej) => {
    let u = URL.createObjectURL(file),
      i = new Image();
    i.onload = () => {
      URL.revokeObjectURL(u);
      res(i);
    };
    i.onerror = () => {
      URL.revokeObjectURL(u);
      rej(Error("img"));
    };
    i.src = u;
  });
}
function toJpeg(img, max, q) {
  let s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)),
    c = document.createElement("canvas");
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
  return new Promise((res, rej) =>
    c.toBlob((b) => (b ? b.arrayBuffer().then(res, rej) : rej(Error("blob"))), "image/jpeg", q),
  );
}
async function addPhoto(file) {
  let img = await loadImg(file),
    key = await photoKey(),
    full = await toJpeg(img, 1600, 0.85),
    thumb = await toJpeg(img, 420, 0.75);
  let rec = {
    id: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
    date: localDay(),
    created: Date.now(),
    full: await packBuf(full, key),
    thumb: await packBuf(thumb, key),
  };
  await tx("photos", "readwrite", (s) => s.put(rec));
  try {
    navigator.storage && navigator.storage.persist && navigator.storage.persist();
  } catch {}
}
async function reencryptPhotos(oldPw, newPw) {
  try {
    let ok = await keyFor(oldPw),
      nk = await keyFor(newPw),
      all = await tx("photos", "readonly", (s) => s.getAll()),
      out = [];
    for (const p of all)
      out.push({
        ...p,
        full: await packBuf(await unpackBuf(p.full, ok), nk),
        thumb: await packBuf(await unpackBuf(p.thumb, ok), nk),
      });
    if (out.length)
      await tx("photos", "readwrite", (s) => {
        out.forEach((p) => s.put(p));
      });
    photoKeyCache = newPw ? { pw: newPw, key: nk } : null;
  } catch {
    notify("تعذر تحديث تشفير الصور");
  }
}
const fmtPhotoDate = (d) =>
  new Intl.DateTimeFormat("ar-OM-u-nu-latn", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(d + "T12:00:00"));
function clearPhotoURLs() {
  photoURLs.forEach((u) => URL.revokeObjectURL(u));
  photoURLs = [];
  if (viewURL) {
    URL.revokeObjectURL(viewURL);
    viewURL = null;
  }
}
async function renderPhotos() {
  let g = $("photoGrid");
  try {
    let key = await photoKey(),
      list = (await tx("photos", "readonly", (s) => s.getAll())).sort((a, b) => b.created - a.created);
    photoURLs.forEach((u) => URL.revokeObjectURL(u));
    photoURLs = [];
    photoList = list;
    g.replaceChildren();
    $("photoEmpty").hidden = list.length > 0;
    $("photoCount").textContent = list.length ? list.length + " صورة" : "";
    for (const [i, p] of list.entries()) {
      let b = document.createElement("button");
      b.type = "button";
      b.className = "photo-tile";
      let im = document.createElement("img");
      im.alt = "صورة " + p.date;
      try {
        let u = URL.createObjectURL(new Blob([await unpackBuf(p.thumb, key)], { type: "image/jpeg" }));
        photoURLs.push(u);
        im.src = u;
      } catch {
        im.alt = "تعذر فتح الصورة";
      }
      b.append(
        im,
        element(
          "span",
          new Intl.DateTimeFormat("ar-OM-u-nu-latn", { day: "numeric", month: "short" }).format(
            new Date(p.date + "T12:00:00"),
          ),
        ),
      );
      b.onclick = () => openViewer(i);
      g.append(b);
    }
  } catch {
    notify("تعذر عرض الصور");
  }
}
async function openViewer(i) {
  viewIdx = i;
  if (!$("viewer").open) $("viewer").showModal();
  await showView();
}
async function showView() {
  let p = photoList[viewIdx];
  if (!p) {
    $("viewer").close();
    return;
  }
  $("viewerDate").textContent = fmtPhotoDate(p.date);
  $("viewerPos").textContent = viewIdx + 1 + " / " + photoList.length;
  $("viewerOlder").disabled = viewIdx >= photoList.length - 1;
  $("viewerNewer").disabled = viewIdx <= 0;
  try {
    let u = URL.createObjectURL(
      new Blob([await unpackBuf(p.full, await photoKey())], { type: "image/jpeg" }),
    );
    if (viewURL) URL.revokeObjectURL(viewURL);
    viewURL = u;
    $("viewerImg").src = u;
  } catch {
    notify("تعذر فتح الصورة");
  }
}
function stepView(d) {
  let n = viewIdx + d;
  if (n >= 0 && n < photoList.length) {
    viewIdx = n;
    showView();
  }
}
$("viewerClose").onclick = () => $("viewer").close();
$("viewer").addEventListener("close", () => {
  $("viewerImg").removeAttribute("src");
  if (viewURL) {
    URL.revokeObjectURL(viewURL);
    viewURL = null;
  }
});
$("viewerOlder").onclick = () => stepView(1);
$("viewerNewer").onclick = () => stepView(-1);
$("viewer").addEventListener(
  "touchstart",
  (e) => {
    touchX = e.touches[0].clientX;
  },
  { passive: true },
);
$("viewer").addEventListener("touchend", (e) => {
  if (touchX === null) return;
  let dx = e.changedTouches[0].clientX - touchX;
  touchX = null;
  if (Math.abs(dx) > 50) stepView(dx > 0 ? 1 : -1);
});
$("viewerDelete").onclick = async () => {
  let p = photoList[viewIdx];
  if (!p || !confirm("حذف هذه الصورة نهائيًا؟")) return;
  try {
    await tx("photos", "readwrite", (s) => s.delete(p.id));
    photoList.splice(viewIdx, 1);
    if (!photoList.length) $("viewer").close();
    else {
      viewIdx = Math.min(viewIdx, photoList.length - 1);
      showView();
    }
    renderPhotos();
    notify("تم حذف الصورة");
  } catch {
    notify("تعذر حذف الصورة");
  }
};
$("addPhoto").onclick = () => $("photoInput").click();
$("photoInput").onchange = async () => {
  let files = [...$("photoInput").files];
  $("photoInput").value = "";
  if (!files.length || locked) return;
  notify("جارٍ حفظ الصورة…");
  try {
    for (const f of files) await addPhoto(f);
    notify(files.length > 1 ? "تم حفظ الصور" : "تم حفظ الصورة");
    if (page === "photos") renderPhotos();
    if ($("weighDialog").open) fridayCheck();
  } catch {
    notify("تعذر حفظ الصورة");
  }
};
async function fridayCheck(fromInit) {
  if (locked || new Date().getDay() !== 5) return;
  let t = localDay(),
    w = db.records[t]?.weight != null,
    ph = false;
  try {
    ph = (await tx("photos", "readonly", (s) => s.index("date").count(t))) > 0;
  } catch {}
  $("taskWeight").classList.toggle("done", w);
  $("taskPhoto").classList.toggle("done", ph);
  $("taskWeight").setAttribute("aria-pressed", String(w));
  $("taskPhoto").setAttribute("aria-pressed", String(ph));
  if (w && ph) {
    if ($("weighDialog").open) {
      $("weighDialog").close();
      notify("أحسنت! اكتملت مهام الجمعة ✓");
    }
    return;
  }
  if (fromInit === true && !$("weighDialog").open) $("weighDialog").showModal();
}
$("weighLater").onclick = () => $("weighDialog").close();
$("taskWeight").onclick = () => {
  $("weighDialog").close();
  $("day").value = localDay();
  loadDay();
  show("daily");
  $("weight").scrollIntoView({ block: "center" });
  $("weight").focus();
};
$("taskPhoto").onclick = () => $("photoInput").click();
