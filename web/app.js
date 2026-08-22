"use strict";

const H = 3600 * 1000;
const REC_LIGHT = 12 * H;  // разминка
const REC_NORMAL = 36 * H; // обычная: 24 + 12
const REC_HARD = 60 * H;   // тяжёлая: 48 + 12

// ---- Modes ------------------------------------------------------------
// Порядок задаёт порядок пунктов в выпадашке. Высота .dd-menu в style.css
// рассчитана на это количество — добавите режим, проверьте max-height.
const MODES = [
  { id: "light",  name: "Разминка", short: "разминка", rec: REC_LIGHT  },
  { id: "normal", name: "Обычная",  short: "обычная",  rec: REC_NORMAL },
  { id: "hard",   name: "Тяжёлая",  short: "тяжёлая",  rec: REC_HARD   },
];

// Сохранённая длительность может не совпасть ни с одним режимом (данные от
// прошлой версии, другой набор режимов) — тогда просто показываем часы.
function modeLabel(rec) {
  const md = MODES.find(x => x.rec === rec);
  return md ? md.short : `${Math.round(rec / H)} ч`;
}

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
// state[id] = { t: trainedAt (virtual ms), rec: recovery duration ms } or null = never trained.
// Recovering: now < t + rec. Ready: otherwise (rest counts up since t + rec).
//
// Хранится только момент тренировки: таймер нигде не «тикает» и ничего не считается
// в фоне — остаток всегда вычисляется из часов при открытии. Поэтому свёрнутое приложение,
// перезагрузка телефона и простой в неделю обрабатываются одинаково и бесплатно.
let timeOffset = 0; // fast-forward accumulator
const vnow = () => Date.now() + timeOffset;

const state = {};
MUSCLES.forEach(m => (state[m.id] = null));

// ---- Persistence ------------------------------------------------------
const STORE_KEY = "muscle-rest.v1";
const MUSCLE_IDS = new Set(MUSCLES.map(m => m.id));

let storageWarned = false;

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify({ v: 1, timeOffset, state }));
  } catch (e) {
    // Приватный режим, исчерпанная квота, отключённый DOM storage в WebView.
    // Работать можно и так, но молча терять отметки — хуже всего.
    if (!storageWarned) {
      storageWarned = true;
      snack("Сохранение недоступно — отметки пропадут при перезапуске");
    }
  }
}

// Битые или чужие данные молча игнорируются: потерять отметки неприятно,
// но упасть на старте и не показать ничего — хуже.
function load() {
  let data;
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    data = JSON.parse(raw);
  } catch (e) {
    return;
  }
  if (!data || data.v !== 1 || typeof data.state !== "object" || !data.state) return;

  if (Number.isFinite(data.timeOffset)) timeOffset = data.timeOffset;

  const now = vnow();
  Object.entries(data.state).forEach(([id, e]) => {
    if (!MUSCLE_IDS.has(id) || e == null) return;              // мышцу переименовали или убрали
    if (!Number.isFinite(e.t) || !Number.isFinite(e.rec) || e.rec <= 0) return;
    // Часы могли перевести назад — иначе мышца бы восстанавливалась дольше своего срока.
    state[id] = { t: Math.min(e.t, now), rec: e.rec };
  });
}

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
            ${MODES.map(md => `<button class="dd-item" data-train="${m.id}" data-mode="${md.id}"><span>${md.name}</span><span class="dur">${md.rec / H} ч</span></button>`).join("")}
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
          <div class="sub">Готова через <span data-t="${m.id}">${fmt(ms)}</span> · ${modeLabel(state[m.id].rec)}</div>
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
}

// ---- Snackbar ---------------------------------------------------------
let snackTimer = null;
function snack(text, undoFn) {
  const el = $("#snackbar");
  el.innerHTML = `<span>${text}</span>` + (undoFn ? `<button id="undoBtn">Отменить</button>` : "");
  el.classList.add("show");
  if (undoFn) $("#undoBtn").onclick = () => { undoFn(); save(); hideSnack(); render(); };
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
    const md = MODES.find(x => x.id === train.dataset.mode);
    if (!md) return;
    const prev = state[id];
    state[id] = { t: vnow(), rec: md.rec };
    save();
    closeDD();
    render();
    const m = MUSCLES.find(x => x.id === id);
    snack(`${m.name}: ${md.short}, восстановление ${md.rec / H} ч`, () => { state[id] = prev; });
  } else if (reset) {
    const id = reset.dataset.reset;
    const prev = state[id];
    state[id] = { t: vnow() - prev.rec, rec: prev.rec }; // готова прямо сейчас
    save();
    render();
    const m = MUSCLES.find(x => x.id === id);
    snack(`${m.name}: снова готова`, () => { state[id] = prev; });
  } else if (!e.target.closest(".dd")) {
    closeDD();
  }
});

$("#ffBtn").addEventListener("click", () => {
  timeOffset += 6 * H;
  save();
  render();
  tick();
  snack("Демо: время +6 часов");
});

// ---- Boot -------------------------------------------------------------
load();
render();
tick();
setInterval(tick, 1000);

// Свёрнутое приложение усыпляет setInterval, так что таймеры на экране отстают
// от реального времени. Возвращаемся на передний план — пересчитываем сразу,
// не дожидаясь очередного тика.
//
// Именно tick(), а не render(): он правит таймеры на месте и перерисовывает
// список только если мышца сменила секцию. Полный render() здесь пересобирал бы
// innerHTML и заново проигрывал анимацию появления карточек при каждом возврате.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) tick();
});
