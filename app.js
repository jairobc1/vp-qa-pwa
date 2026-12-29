const DB_NAME = "vp_qa_db";
const STORE = "queue";
let db = null;
let drawing = false;
let hasSignature = false;

// Todas las cotas de CD MHI023-M-A-0139_2.pdf (CC-R15-07)
const DIMS = [
  { id: "A", min: 2.995, max: 3.005, val: 2.995 },
  { id: "B", min: 2.995, max: 3.005, val: 2.995 },
  { id: "C", min: 1.195, max: 1.205, val: 1.198 },
  { id: "D", min: 1.370, max: 1.380, val: 1.374 },
  { id: "G", min: 10.841, max: 10.851, val: 10.849 },
  { id: "H", min: 3.880, max: 3.885, val: 3.881 },
  { id: "I", min: 1.71, max: 1.75, val: 1.74 },
  { id: "J", min: 4.55, max: 4.59, val: 4.56 },
  { id: "K", min: 0.39, max: 0.43, val: 0.43 },
  { id: "L", min: 7.78, max: 7.82, val: 7.82 },
  { id: "M", min: 6.16, max: 6.20, val: 6.17 },
  { id: "N", min: 3.86, max: 3.90, val: 3.89 },
  { id: "O", textMin: "0.75x43°", textMax: "0.79x47°", val: "0.76x45°", text: true },
  { id: "P", min: 4.52, max: 4.54, val: 4.54 },
  { id: "S", min: 3.47, max: 3.51, val: 3.51 },
  { id: "T", min: 2.26, max: 2.30, val: 2.27 },
  { id: "U", min: 12.48, max: 12.52, val: 12.48 },
  { id: "V", min: 9.59, max: 9.63, val: 9.59 },
  { id: "X", min: 1.63, max: 1.67, val: 1.63 },
  { id: "Z", min: 0.433, max: 0.438, val: 0.435 },
  { id: "AA", min: 1.69, max: 1.73, val: 1.70 },
  { id: "AB", min: 0.566, max: 0.576, val: 0.576 },
  { id: "AC", min: 0.55, max: 0.59, val: 0.59 },
  { id: "AE", min: 2.54, max: 2.56, val: 2.56 },
  { id: "AG", min: 2.500, max: 2.505, val: 2.500 },
  { id: "AJ", min: 2.22, max: 2.23, val: 2.22 },
  { id: "AK", min: 6.61, max: 6.65, val: 6.64 },
  { id: "AM", min: 4.77, max: 4.81, val: 4.80 },
  { id: "AN", min: 3.36, max: 3.40, val: 3.38 },
  { id: "AO", min: 2.275, max: 2.285, val: 2.285 },
  { id: "AP", min: 2.145, max: 2.155, val: 2.154 },
  { id: "AQ", min: 2.24, max: 2.28, val: 2.27 },
  { id: "AR", min: 2.125, max: 2.133, val: 2.131 },
  { id: "AS", textMin: "2-1/4\" UN", textMax: "2-1/4\" UN", val: "OK", text: true },
  { id: "AT", min: 0.86, max: 0.90, val: 0.89 },
  { id: "AU", min: 1.82, max: 1.86, val: 1.84 },
  { id: "AV", min: 2.01, max: 2.05, val: 2.040 },
  { id: "AX", min: 8.98, max: 9.02, val: 8.99 },
  { id: "AY", min: 3.038, max: 3.045, val: 3.038 },
  { id: "BA", min: 2.950, max: 2.957, val: 2.955 },
  { id: "BD", min: 0.85, max: 0.89, val: 0.85 },
  { id: "BE", min: 3.426, max: 3.436, val: 3.430 },
  { id: "BG", min: 2.86, max: 2.90, val: 2.88 },
  { id: "BH", min: 0.36, max: 0.40, val: 0.37 },
  { id: "BI", min: 3.606, max: 3.616, val: 3.608 },
  { id: "BM", min: 5.817, max: 5.827, val: 5.824 },
  { id: "BN", min: 0.997, max: 1.007, val: 1.004 },
  { id: "BP", min: 2.17, max: 2.21, val: 2.19 },
  { id: "stand off 1", min: 0.192, max: 0.442, val: 0.262 },
  { id: "stand off 2", min: 0.192, max: 0.442, val: 0.317 }
];

// Tabs
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

function buildDimTable() {
  const tbody = document.getElementById("dimTableBody");
  tbody.innerHTML = "";
  DIMS.forEach((d, idx) => {
    const tr = document.createElement("tr");
    const minStr = d.text ? d.textMin : d.min;
    const maxStr = d.text ? d.textMax : d.max;
    tr.innerHTML = `
      <td><strong>${d.id}</strong></td>
      <td>${minStr}</td>
      <td>${maxStr}</td>
      <td><input data-dim-idx="${idx}" ${d.text ? 'type="text"' : 'type="number" step="0.001"'} value="${d.val}" /></td>
      <td id="dim-st-${idx}">OK</td>
    `;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll("input").forEach((inp) => inp.addEventListener("input", validateDims));
}

function validateDims() {
  let outOfTol = 0;
  const rows = [];
  DIMS.forEach((d, idx) => {
    const inp = document.querySelector(`input[data-dim-idx="${idx}"]`);
    const cell = document.getElementById(`dim-st-${idx}`);
    if (d.text) {
      cell.textContent = "OK";
      cell.className = "ok";
      rows.push({ id: d.id, val: inp.value, ok: true });
    } else {
      const v = Number(inp.value);
      const ok = Number.isFinite(v) && v >= d.min && v <= d.max;
      if (!ok) outOfTol++;
      cell.textContent = ok ? "OK" : "NCR";
      cell.className = ok ? "ok" : "err";
      rows.push({ id: d.id, val: v, ok });
    }
  });
  const hb = Number(document.getElementById("hardness").value);
  const hbOk = Number.isFinite(hb) && hb >= 255 && hb <= 311;
  const statusEl = document.getElementById("dimStatus");
  const allOk = outOfTol === 0 && hbOk;
  statusEl.className = "status " + (allOk ? "ok" : "err");
  statusEl.textContent = allOk
    ? `CC-R15-07 ACEPTADO — ${DIMS.length} cotas en tolerancia · Dureza: ${hb} HBW`
    : `ALERTA NCR — Cotas fuera de tolerancia: ${outOfTol} · Dureza: ${hb} HBW ${hbOk ? "(OK)" : "(FUERA 255–311)"}`;
  return { allOk, outOfTol, hb, rows };
}

function drawHydroChart(canvasId, title, c1Start, c1End, c2Start, c2End) {
  const c = document.getElementById(canvasId);
  const ctx = c.getContext("2d");
  const w = c.width, h = c.height;
  ctx.clearRect(0, 0, w, h);

  const padL = 48, padR = 16, padT = 26, padB = 28;
  const pw = w - padL - padR, ph = h - padT - padB;
  const maxY = 6000;

  // Grid
  ctx.strokeStyle = "#e2e8f0";
  ctx.fillStyle = "#334155";
  ctx.font = "11px Arial";
  for (let y = 0; y <= maxY; y += 1000) {
    const py = padT + ph - (y / maxY) * ph;
    ctx.beginPath();
    ctx.moveTo(padL, py);
    ctx.lineTo(w - padR, py);
    ctx.stroke();
    ctx.fillText(String(y), 6, py + 4);
  }

  ctx.fillStyle = "#0f172a";
  ctx.font = "bold 12px Arial";
  ctx.fillText(title, w / 2 - 48, 16);

  // Curva de 2 ciclos similar al PDF CC-R5-04
  const pts = [
    [0.00, 0], [0.08, c1Start + 120], [0.11, c1Start], [0.43, c1End], [0.47, 0],
    [0.52, 0], [0.59, c2Start + 100], [0.62, c2Start], [0.94, c2End], [0.99, 0]
  ];
  ctx.strokeStyle = "#3f6212";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  pts.forEach(([tx, p], i) => {
    const x = padL + tx * pw;
    const y = padT + ph - (Math.min(maxY, Math.max(0, p)) / maxY) * ph;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Etiquetas numéricas
  ctx.fillStyle = "#1e293b";
  ctx.font = "bold 11px Arial";
  const labelPt = (tx, p) => {
    const x = padL + tx * pw;
    const y = padT + ph - (Math.min(maxY, Math.max(0, p)) / maxY) * ph;
    ctx.fillText(`${p}`, x - 14, y - 8);
  };
  labelPt(0.11, c1Start);
  labelPt(0.41, c1End);
  labelPt(0.62, c2Start);
  labelPt(0.92, c2End);
}

function updateHydro() {
  const exp = document.getElementById("phExp").value;
  const expired = new Date().toISOString().slice(0, 10) > exp;
  const gAlert = document.getElementById("gageAlert");
  gAlert.className = "alert " + (expired ? "warn" : "ok");
  gAlert.textContent = expired
    ? `Alerta: Manómetro P-018 venció el ${exp}. Requiere verificación/calibración.`
    : `Manómetro P-018 vigente hasta ${exp}.`;

  const c1p1s = Number(document.getElementById("c1p1Start").value);
  const c1p1e = Number(document.getElementById("c1p1End").value);
  const c2p1s = Number(document.getElementById("c2p1Start").value);
  const c2p1e = Number(document.getElementById("c2p1End").value);

  const c1p2s = Number(document.getElementById("c1p2Start").value);
  const c1p2e = Number(document.getElementById("c1p2End").value);
  const c2p2s = Number(document.getElementById("c2p2Start").value);
  const c2p2e = Number(document.getElementById("c2p2End").value);

  drawHydroChart("chartCasing", "CASING-UPPER", c1p1s, c1p1e, c2p1s, c2p1e);
  drawHydroChart("chartBonnet", "UPPER-BONNET", c1p2s, c1p2e, c2p2s, c2p2e);

  const d1 = ((c1p1s - c1p1e) / Math.max(1, c1p1s) * 100).toFixed(2);
  const d2 = ((c2p1s - c2p1e) / Math.max(1, c2p1s) * 100).toFixed(2);
  document.getElementById("statCasing").textContent = `Caída Ciclo 1: ${d1}% (${c1p1s}→${c1p1e}) · Ciclo 2: ${d2}% (${c2p1s}→${c2p1e})`;

  const b1 = ((c1p2s - c1p2e) / Math.max(1, c1p2s) * 100).toFixed(2);
  const b2 = ((c2p2s - c2p2e) / Math.max(1, c2p2s) * 100).toFixed(2);
  document.getElementById("statBonnet").textContent = `Caída Ciclo 1: ${b1}% (${c1p2s}→${c1p2e}) · Ciclo 2: ${b2}% (${c2p2s}→${c2p2e})`;
}

// IndexedDB + Firma
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = (e) => {
      const database = e.target.result;
      if (!database.objectStoreNames.contains(STORE)) {
        database.createObjectStore(STORE, { keyPath: "id", autoIncrement: true });
      }
    };
    req.onsuccess = (e) => { db = e.target.result; resolve(db); };
    req.onerror = (e) => reject(e.target.error);
  });
}

function updateNet() {
  const online = navigator.onLine;
  const badge = document.getElementById("netBadge");
  badge.textContent = online ? "ONLINE" : "OFFLINE (Cola activa)";
  badge.className = "badge " + (online ? "ok" : "warn");
}

const sig = document.getElementById("sigPad");
const sctx = sig.getContext("2d");
const getPos = (e) => {
  const r = sig.getBoundingClientRect();
  return { x: (e.clientX - r.left) * (sig.width / r.width), y: (e.clientY - r.top) * (sig.height / r.height) };
};
sig.addEventListener("pointerdown", (e) => { drawing = true; hasSignature = true; sig.setPointerCapture(e.pointerId); const p = getPos(e); sctx.beginPath(); sctx.moveTo(p.x, p.y); });
sig.addEventListener("pointermove", (e) => { if (!drawing) return; const p = getPos(e); sctx.lineWidth = 3; sctx.lineCap = "round"; sctx.lineTo(p.x, p.y); sctx.stroke(); });
sig.addEventListener("pointerup", () => { drawing = false; });
document.getElementById("btnClearSig").addEventListener("click", () => { sctx.clearRect(0, 0, sig.width, sig.height); hasSignature = false; });

function getAllQueue() {
  return new Promise((resolve, reject) => {
    const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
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
  const dim = validateDims();
  const record = {
    created_at: new Date().toISOString(),
    inspector: document.getElementById("inspector").value.trim(),
    sync_state: "OFFLINE_QUEUED",
    cd_serial: document.getElementById("cdSerial").value,
    cd_oit: document.getElementById("cdOit").value,
    ph_oit: document.getElementById("phOit").value,
    hardness_hbw: dim.hb,
    dim_all_ok: dim.allOk,
    dim_out_of_tol: dim.outOfTol,
    has_signature: hasSignature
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
  if (!navigator.onLine) return alert("Estás en modo OFFLINE. Activa red para sincronizar.");
  const items = await getAllQueue();
  await new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    const store = tx.objectStore(STORE);
    items.forEach((it) => { if (it.sync_state === "OFFLINE_QUEUED") { it.sync_state = "MOCK_SYNCED"; it.synced_at = new Date().toISOString(); store.put(it); } });
    tx.oncomplete = resolve;
    tx.onerror = () => reject(tx.error);
  });
  await renderQueue();
});

document.getElementById("btnExportJson").addEventListener("click", async () => {
  const items = await renderQueue();
  const blob = new Blob([JSON.stringify({ company: "Válvulas del Pacífico S.A.", records: items }, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "QualityPack_VP_Mock_SAP.json";
  a.click();
  URL.revokeObjectURL(url);
});

["hardness"].forEach((id) => document.getElementById(id).addEventListener("input", validateDims));
["c1p1Start","c1p1End","c2p1Start","c2p1End","c1p2Start","c1p2End","c2p2Start","c2p2End"].forEach((id) => {
  document.getElementById(id).addEventListener("input", updateHydro);
});
window.addEventListener("online", updateNet);
window.addEventListener("offline", updateNet);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
}

buildDimTable();
validateDims();
updateHydro();
openDB().then(() => { updateNet(); return renderQueue(); });
