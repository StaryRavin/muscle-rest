"use strict";

const H = 3600 * 1000;
const REC_NORMAL = 36 * H; // обычная: 24 + 12
const REC_HARD = 60 * H;   // тяжёлая: 48 + 12

// ---- Muscles ----------------------------------------------------------
const MUSCLES = [
  { id: "chest",  name: "Грудь",        view: "front" },
  { id: "traps",  name: "Трапеции",     view: "back"  },
  { id: "lats",   name: "Широчайшие",   view: "back"  },
  { id: "erectors", name: "Разгибатели спины", view: "back" },
  { id: "delts",  name: "Плечи",        view: "front" },
  { id: "biceps", name: "Бицепс",       view: "front" },
  { id: "triceps",name: "Трицепс",      view: "back"  },
  { id: "abs",    name: "Пресс",        view: "front" },
  { id: "quads",  name: "Квадрицепсы",  view: "front" },
  { id: "hams",   name: "Бицепс бедра", view: "back"  },
  { id: "glutes", name: "Ягодицы",      view: "back"  },
  { id: "calves", name: "Икры",         view: "back"  },
];

// Crop windows [x, y, w, h] on the 724x1448 body-highlighter canvas
const CROPS = {
  chest:  [235, 280, 258, 368],
  traps:  [264, 262, 191, 273],
  lats:   [217, 270, 285, 407],
  erectors: [240, 392, 239, 342],
  delts:  [166, 275, 140, 200],
  biceps: [146, 370, 112, 160],
  triceps:[135, 357, 142, 203],
  abs:    [250, 408, 229, 327],
  quads:  [226, 610, 276, 394],
  hams:   [222, 671, 283, 404],
  glutes: [237, 516, 254, 363],
  calves: [235, 947, 257, 367],
};

// Cropped flat diagram: body silhouette + red muscle overlay, windowed to the zone
function bodyIcon(id) {
  const m = MUSCLES.find(x => x.id === id);
  const [x, y, w, h] = CROPS[id];
  return `<svg class="body-icon" viewBox="${x} ${y} ${w} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <image href="img2/body_${m.view}.svg" x="0" y="0" width="724" height="1448"/>
    <image class="ov" href="img2/${id}.svg" x="0" y="0" width="724" height="1448"/>
  </svg>`;
}

// ---- State ------------------------------------------------------------
// trainedAt per muscle id (virtual ms), null = ready. Pre-seeded demo data.
let timeOffset = 0; // fast-forward accumulator
const vnow = () => Date.now() + timeOffset;

// state[id] = { t: trainedAt (virtual ms), rec: recovery duration ms } or null = never trained.
// Recovering: now < t + rec. Ready: otherwise (rest counts up since t + rec).
const state = {};
MUSCLES.forEach(m => (state[m.id] = null));
state.lats = { t: vnow() - (REC_HARD - (14 * H + 32 * 60000)), rec: REC_HARD };   // 14h32m left
state.biceps = { t: vnow() - (REC_NORMAL - (8 * H + 15 * 60000)), rec: REC_NORMAL }; // 08h15m left
state.chest = { t: vnow() - (REC_NORMAL + 6 * H), rec: REC_NORMAL };   // отдыхает 6ч
state.abs = { t: vnow() - (REC_HARD + 2 * H + 20 * 60000), rec: REC_HARD }; // 2ч20м
state.quads = { t: vnow() - (REC_HARD + 30 * H + 5 * 60000), rec: REC_HARD }; // 30ч

// ---- Helpers ----------------------------------------------------------
const $ = sel => document.querySelector(sel);
const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

function remaining(id) {
  if (state[id] == null) return 0;
  return Math.max(0, state[id].t + state[id].rec - vnow());
}
function restedMs(id) {
  if (state[id] == null) return Infinity; // никогда не тренировалась
  return Math.max(0, vnow() - (state[id].t + state[id].rec));
}
const isResting = id => state[id] != null && remaining(id) > 0;
function fmt(ms) {
  const h = Math.floor(ms / H);
  const m = Math.floor((ms % H) / 60000);
  return `${String(h).padStart(2, "0")}ч ${String(m).padStart(2, "0")}м`;
}

// ---- Render -----------------------------------------------------------
function render() {
  const ready = MUSCLES.filter(m => !isResting(m.id))
    .sort((a, b) => restedMs(b.id) - restedMs(a.id));
  const rest = MUSCLES.filter(m => isResting(m.id))
    .sort((a, b) => remaining(a.id) - remaining(b.id));

  $("#readyLabel").textContent = `Готовы к тренировке · ${ready.length}`;
  $("#restLabel").textContent = `Восстанавливаются · ${rest.length}`;

  $("#readyList").innerHTML = ready.length
    ? ready.map(m => `
      <div class="card" data-id="${m.id}">
        ${bodyIcon(m.id)}
        <div class="info">
          <div class="name">${m.name}</div>
          <div class="sub ready-text">${state[m.id] == null
            ? "Ещё не тренировалась"
            : `Отдыхает уже <span data-rt="${m.id}">${fmt(restedMs(m.id))}</span>`}</div>
        </div>
        <div class="dd" data-dd="${m.id}">
          <button class="btn btn-tonal dd-btn" data-open="${m.id}">Потренировал <span class="chev">▾</span></button>
          <div class="dd-menu">
            <button class="dd-head" data-close="${m.id}">Потренировал <span class="chev">▴</span></button>
            <div class="dd-divider"></div>
            <button class="dd-item" data-train="${m.id}" data-mode="normal"><span>Обычная</span><span class="dur">36 ч</span></button>
            <button class="dd-item" data-train="${m.id}" data-mode="hard"><span>Тяжёлая</span><span class="dur">60 ч</span></button>
          </div>
        </div>
      </div>`).join("")
    : `<div class="empty">Все мышцы восстанавливаются. Отдых — тоже тренировка.</div>`;

  $("#restList").innerHTML = rest.length
    ? rest.map(m => {
        const ms = remaining(m.id);
        const frac = ms / state[m.id].rec;
        return `
      <div class="card rest-card" data-id="${m.id}">
        ${bodyIcon(m.id)}
        <div class="info">
          <div class="name">${m.name}</div>
          <div class="sub">Готова через <span data-t="${m.id}">${fmt(ms)}</span> · ${state[m.id].rec === REC_HARD ? "тяжёлая" : "обычная"}</div>
        </div>
        <div class="ring-wrap">
          <svg width="62" height="62" viewBox="0 0 62 62">
            <circle class="ring-track" cx="31" cy="31" r="${RING_R}" fill="none" stroke-width="4.5"/>
            <circle class="ring-value" cx="31" cy="31" r="${RING_R}" fill="none" stroke-width="4.5"
              stroke-linecap="round" stroke-dasharray="${RING_C}"
              stroke-dashoffset="${RING_C * (1 - frac)}" data-r="${m.id}"/>
          </svg>
          <div class="ring-label" data-l="${m.id}">${fmt(ms).replace(" ", "<br>")}</div>
        </div>
        <button class="btn btn-text" data-reset="${m.id}" title="Сбросить восстановление">Сброс</button>
      </div>`;
      }).join("")
    : `<div class="empty">Никто не восстанавливается — все мышцы свежие.</div>`;
}

// live tick: update timers in place, re-render only when a muscle flips state
function tick() {
  let flip = false;
  MUSCLES.forEach(m => {
    if (state[m.id] == null) return;
    if (isResting(m.id)) {
      const ms = remaining(m.id);
      const t = document.querySelector(`[data-t="${m.id}"]`);
      const l = document.querySelector(`[data-l="${m.id}"]`);
      const r = document.querySelector(`[data-r="${m.id}"]`);
      if (!t) { flip = true; return; } // была в готовых — перерисовать
      t.textContent = fmt(ms);
      if (l) l.innerHTML = fmt(ms).replace(" ", "<br>");
      if (r) r.setAttribute("stroke-dashoffset", String(RING_C * (1 - ms / state[m.id].rec)));
    } else {
      const rt = document.querySelector(`[data-rt="${m.id}"]`);
      if (!rt) { flip = true; return; } // только что восстановилась — перерисовать
      rt.textContent = fmt(restedMs(m.id));
    }
  });
  if (flip) render();
  const d = new Date(vnow());
  $("#clock").textContent =
    `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

// ---- Snackbar ---------------------------------------------------------
let snackTimer = null;
function snack(text, undoFn) {
  const el = $("#snackbar");
  el.innerHTML = `<span>${text}</span>` + (undoFn ? `<button id="undoBtn">Отменить</button>` : "");
  el.classList.add("show");
  if (undoFn) $("#undoBtn").onclick = () => { undoFn(); hideSnack(); render(); };
  clearTimeout(snackTimer);
  snackTimer = setTimeout(hideSnack, 4000);
}
function hideSnack() { $("#snackbar").classList.remove("show"); }

// ---- Events -----------------------------------------------------------
function closeDD() {
  document.querySelectorAll(".dd.open").forEach(d => d.classList.remove("open"));
}

document.addEventListener("click", e => {
  const open = e.target.closest("[data-open]");
  const closeBtn = e.target.closest("[data-close]");
  const train = e.target.closest("[data-train]");
  const reset = e.target.closest("[data-reset]");
  if (open) {
    const dd = open.closest(".dd");
    const was = dd.classList.contains("open");
    closeDD();
    if (!was) dd.classList.add("open");
    return;
  }
  if (closeBtn) { closeDD(); return; }
  if (train) {
    const id = train.dataset.train;
    const hard = train.dataset.mode === "hard";
    const prev = state[id];
    state[id] = { t: vnow(), rec: hard ? REC_HARD : REC_NORMAL };
    closeDD();
    render();
    const m = MUSCLES.find(x => x.id === id);
    snack(`${m.name}: ${hard ? "тяжёлая, восстановление 60 ч" : "обычная, восстановление 36 ч"}`, () => { state[id] = prev; });
  } else if (reset) {
    const id = reset.dataset.reset;
    const prev = state[id];
    state[id] = { t: vnow() - prev.rec, rec: prev.rec }; // готова прямо сейчас
    render();
    const m = MUSCLES.find(x => x.id === id);
    snack(`${m.name}: снова готова`, () => { state[id] = prev; });
  } else if (!e.target.closest(".dd")) {
    closeDD();
  }
});

$("#ffBtn").addEventListener("click", () => {
  timeOffset += 6 * H;
  render();
  tick();
  snack("Демо: время +6 часов");
});

// ---- Boot -------------------------------------------------------------
render();
tick();
setInterval(tick, 1000);
