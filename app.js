const DB_NAME = "vp_qa_db";
const STORE = "queue";
let db = null;
let drawing = false;
let hasSignature = false;

const canvas = document.getElementById("sigPad");
const ctx = canvas.getContext("2d");

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };
    req.onerror = (e) => reject(e.target.error);
  });
}

function updateNet() {
  const online = navigator.onLine;
  const badge = document.getElementById("netBadge");
  badge.textContent = online ? "ONLINE" : "OFFLINE (Cola activa)";
  badge.className = "badge " + (online ? "ok" : "warn");
}

function validateAll() {
  const [oit, eq, gage, exp] = document.getElementById("equipSelect").value.split("|");
  const hb = Number(document.getElementById("hardness").value);
  const a = Number(document.getElementById("dimA").value);
  const so1 = Number(document.getElementById("standOff1").value);
  const p0 = Number(document.getElementById("pStart").value);
  const p1 = Number(document.getElementById("pEnd").value);
  const holdMin = Number(document.getElementById("holdMin").value);

  const mtrAlert = document.getElementById("mtrAlert");
  const gageExpired = exp && new Date().toISOString().slice(0, 10) > exp;
  if (oit === "OIT-2026-20") {
    mtrAlert.className = "alert warn";
    mtrAlert.textContent =
      `Manómetro ${gage} (venc. ${exp}${gageExpired ? " — VENCIDO" : ""}). ` +
      "Coladas sin MTR adjunto en lote: 2513867, 2410511577, 24218022019, XG24092-29.";
  } else {
    mtrAlert.className = "alert ok";
    mtrAlert.textContent = `Equipo ${eq} (${oit}) listo para captura dimensional.`;
  }

  const dimOk =
    Number.isFinite(hb) && hb >= 255 && hb <= 311 &&
    Number.isFinite(a) && a >= 2.995 && a <= 3.005 &&
    Number.isFinite(so1) && so1 >= 0.192 && so1 <= 0.442;

  const dimEl = document.getElementById("dimStatus");
  dimEl.className = "status " + (dimOk ? "ok" : "err");
  dimEl.textContent = dimOk
    ? "Dimensional y dureza: ACEPTADO"
    : "Alerta: cota o dureza fuera de tolerancia (requiere NCR).";

  const dropPct = p0 > 0 ? ((p0 - p1) / p0) * 100 : 0;
  const hEl = document.getElementById("hydroStatus");
  hEl.className = "status " + (dropPct <= 2 ? "ok" : "warn");
  hEl.textContent = `Caída de presión: ${dropPct.toFixed(2)}% (${p0} -> ${p1} PSI, ${holdMin} min).`;

  return { oit, eq, gage, exp, gageExpired, hb, a, so1, p0, p1, holdMin, dropPct, dimOk };
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) * (canvas.width / rect.width),
    y: (e.clientY - rect.top) * (canvas.height / rect.height)
  };
}

canvas.addEventListener("pointerdown", (e) => {
  drawing = true;
  hasSignature = true;
  canvas.setPointerCapture(e.pointerId);
  const p = getPos(e);
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
});

canvas.addEventListener("pointermove", (e) => {
  if (!drawing) return;
  const p = getPos(e);
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#0f172a";
  ctx.lineTo(p.x, p.y);
  ctx.stroke();
});

function stopDraw() {
  drawing = false;
}
canvas.addEventListener("pointerup", stopDraw);
canvas.addEventListener("pointercancel", stopDraw);

document.getElementById("btnClearSig").addEventListener("click", () => {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  hasSignature = false;
});

function getAllQueue() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function renderQueue() {
  if (!db) return [];
  const items = await getAllQueue();
  document.getElementById("queueLog").textContent = JSON.stringify(items, null, 2);
  return items;
}

document.getElementById("btnSaveOffline").addEventListener("click", async () => {
  const data = validateAll();
  const inspector = document.getElementById("inspector").value.trim() || "Sin asignar";
  const record = {
    created_at: new Date().toISOString(),
    inspector,
    sync_state: "OFFLINE_QUEUED",
    has_signature: hasSignature,
    signature_png: hasSignature ? canvas.toDataURL("image/png") : null,
    ...data
  };
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).add(record);
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  await renderQueue();
});

document.getElementById("btnSync").addEventListener("click", async () => {
  if (!navigator.onLine) {
    alert("Estás en modo OFFLINE. Activa la red para sincronizar.");
    return;
  }
  const items = await getAllQueue();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    items.forEach((it) => {
      if (it.sync_state === "OFFLINE_QUEUED") {
        it.sync_state = "MOCK_SYNCED";
        it.synced_at = new Date().toISOString();
        store.put(it);
      }
    });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  await renderQueue();
});

document.getElementById("btnExportJson").addEventListener("click", async () => {
  const items = await renderQueue();
  const payload = {
    company: "Válvulas del Pacífico S.A.",
    source_mode: "MOCK_SAP_SERVICE_LAYER",
    exported_at: new Date().toISOString(),
    records: items
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "QualityPack_Mock_SAP.json";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
});

["equipSelect", "hardness", "dimA", "standOff1", "pStart", "pEnd", "holdMin"].forEach((id) => {
  document.getElementById(id).addEventListener("input", validateAll);
  document.getElementById(id).addEventListener("change", validateAll);
});

window.addEventListener("online", updateNet);
window.addEventListener("offline", updateNet);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch((err) => console.error("SW error:", err));
  });
}

openDB()
  .then(() => {
    updateNet();
    validateAll();
    return renderQueue();
  })
  .catch((err) => console.error("IndexedDB error:", err));
