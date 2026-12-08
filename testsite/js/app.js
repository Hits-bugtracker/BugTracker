const API_BASE = "";

const STATUS_LABELS = {
  Created: "Создан",
  Assigned: "Назначен",
  InProgress: "В работе",
  OnReview: "На проверке",
  Rework: "На доработке",
  Closed: "Закрыт",
};
const STATUS_CLASS = {
  Created: "created",
  Assigned: "assigned",
  InProgress: "assigned",
  OnReview: "review",
  Rework: "rework",
  Closed: "closed",
};
const PRIORITY_LABELS = {
  Low: "Низкий",
  Normal: "Обычный",
  Medium: "Обычный",
  High: "Высокий",
  Urgent: "Срочный",
};
const PRIORITY_CLASS = {
  Low: "low",
  Normal: "medium",
  Medium: "medium",
  High: "high",
  Urgent: "high",
};
const SEVERITY_LABELS = { Low: "Низкая", Medium: "Средняя", High: "Высокая" };
const AUDIT_LABELS = {
  Created: "Создан",
  Assigned: "Назначен",
  Started: "В работе",
  SolutionSubmitted: "Решение отправлено",
  Closed: "Закрыт",
  Reworked: "На доработку",
};

try { localStorage.removeItem("bt_mock_v2"); } catch {}

const state = {
  token: localStorage.getItem("bt_token") || null,
  user: (() => { try { const r = localStorage.getItem("bt_user"); return r ? JSON.parse(r) : null; } catch { return null; } })(),
};

function isLoggedIn() { return !!state.token && !!state.user; }
function saveSession(token, user) {
  state.token = token;
  state.user = user;
  localStorage.setItem("bt_token", token);
  localStorage.setItem("bt_user", JSON.stringify(user));
}
function clearSession() {
  state.token = null;
  state.user = null;
  localStorage.removeItem("bt_token");
  localStorage.removeItem("bt_user");
}

const esc = s => String(s ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

const fmtDate = iso => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d) ? "—" : d.toLocaleString("ru-RU", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
};

const fmtId = id => `BUG-${String(id).padStart(3, "0")}`;

const statusEl = s =>
  `<span class="st ${STATUS_CLASS[s] || ""}">${esc(STATUS_LABELS[s] || s)}</span>`;

const prioEl = p =>
  p ? `<span class="prio ${PRIORITY_CLASS[p] || ""}">${esc(PRIORITY_LABELS[p] || p)}</span>` : `<span class="muted" style="color:var(--ink-4);">—</span>`;

function networkErrorMessage(err) {
  const msg = String(err?.message || err || "");
  if (err?.name === "AbortError" || /aborted|timeout|timed out/i.test(msg)) {
    return "Превышено время ожидания. Сервер не отвечает, проверьте соединение.";
  }
  if (err?.name === "TypeError" || /Failed to fetch|NetworkError|Load failed|network/i.test(msg)) {
    return "Нет связи с API или базой данных. Убедитесь, что сервер запущен и Azure Postgres доступен.";
  }
  return msg || "Ошибка сети";
}

async function api(path, opts = {}) {
  const { skipAuth, ...rest } = opts;
  const headers = { ...(rest.headers || {}) };
  if (!skipAuth && state.token) headers["Authorization"] = `Bearer ${state.token}`;
  // FormData сам ставит multipart boundary — Content-Type вручную не задаём
  if (rest.body && !(rest.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...rest, headers });
  } catch (err) {
    throw new Error(networkErrorMessage(err));
  }

  if (res.status === 401 && !skipAuth) {
    clearSession();
    showLogin();
    throw new Error("Сессия истекла — войдите снова");
  }

  if (res.status === 403) {
    throw new Error("Недостаточно прав для этого действия");
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error("Сервер временно недоступен (возможно, база данных не отвечает). Попробуйте позже.");
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    let msg = (data && typeof data === "object" && (data.message || data.title))
      || (typeof data === "string" ? data : "") || `HTTP ${res.status}`;
    // ASP.NET validation: { errors: { Field: ["..."] } }
    if (data && typeof data === "object" && data.errors) {
      const parts = Object.entries(data.errors).flatMap(([k, v]) =>
        (Array.isArray(v) ? v : [v]).map(x => `${k}: ${x}`)
      );
      if (parts.length) msg = parts.join("; ");
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}

const $loginPage = document.getElementById("login-page");
const $appPage = document.getElementById("app-page");
const $main = document.getElementById("main");
const $sidebar = document.getElementById("sidebar");
const $crumb = document.getElementById("crumb");
const $userPill = document.getElementById("user-pill");
const $logoutBtn = document.getElementById("logout-btn");

const $loginSection = document.getElementById("login-section");
const $registerSection = document.getElementById("register-section");
const $loginForm = document.getElementById("login-form");
const $loginError = document.getElementById("login-error");
const $registerForm = document.getElementById("register-form");
const $registerError = document.getElementById("register-error");
const $registerSuccess = document.getElementById("register-success");
const $showRegister = document.getElementById("show-register");
const $showLogin = document.getElementById("show-login");

function navItems() {
  const role = state.user?.role;
  if (role === "Тестировщик") return [
    { href: "#/new", label: "Создать тикет", tag: "Основной" },
    { href: "#/review", label: "Проверить решение", tag: "Основной" },
    { href: "#/closed", label: "Реестр закрытых", tag: "Искл." },
  ];
  if (role === "Менеджер") return [
    { href: "#/planning", label: "Планирование", tag: "Основной" },
    { href: "#/tickets", label: "Все тикеты", tag: null },
  ];
  if (role === "Разработчик") return [
    { href: "#/work", label: "В работе", tag: "Основной" },
    { href: "#/rework", label: "Доработка", tag: "Искл." },
    { href: "#/tickets", label: "Все тикеты", tag: null },
  ];
  return [{ href: "#/tickets", label: "Все тикеты", tag: null }];
}

function renderNav() {
  const current = location.hash || "";
  $sidebar.innerHTML =
    `<div class="side-label">Варианты использования</div>` +
    navItems().map(it => {
      const active = current === it.href;
      return `<a class="side-item${active ? " active" : ""}" href="${it.href}">
        <span class="dot"></span>
        <span>${esc(it.label)}</span>
        ${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ""}
      </a>`;
    }).join("");
}

function showLogin() {
  $appPage.hidden = true;
  $loginPage.hidden = false;
  $registerSection.hidden = true;
  $loginSection.hidden = false;
  $loginForm.reset();
  $loginError.hidden = true;
}

function showApp() {
  $loginPage.hidden = true;
  $appPage.hidden = false;
  $userPill.textContent = `${state.user.name} · ${state.user.role}`;
  renderNav();
  if (!location.hash) {
    const role = state.user.role;
    location.hash = role === "Тестировщик" ? "#/new"
      : role === "Менеджер" ? "#/planning"
      : "#/work";
  }
  renderRoute();
}

function parseHash() {
  const raw = (location.hash || "").slice(1);
  const [path, query] = raw.split("?");
  return { path: path || "/", params: new URLSearchParams(query || "") };
}

async function renderRoute() {
  if (!isLoggedIn()) { showLogin(); return; }
  const { path, params } = parseHash();

  if (path === "/new") return renderCreate();
  if (path === "/review") return renderList({ status: "OnReview", title: "Проверить решение бага", crumb: "Проверить решение" });
  if (path === "/closed") return renderList({ status: "Closed", title: "Реестр закрытых", crumb: "Реестр закрытых" });
  if (path === "/planning") return renderList({ status: "Created", title: "Планирование", crumb: "Планирование" });
  if (path === "/work") return renderList({ status: "Assigned,InProgress", title: "В работе", crumb: "В работе" });
  if (path === "/rework") return renderList({ status: "Rework", title: "На доработке", crumb: "Доработка" });
  if (path === "/tickets") return renderList({ status: params.get("status") || "", title: "Все тикеты", crumb: "Тикеты" });

  const m = path.match(/^\/tickets\/(\d+)$/);
  if (m) return renderDetail(Number(m[1]));

  $main.innerHTML = `<section class="screen"><div class="note">Страница не найдена.</div></section>`;
}

async function renderList({ status, title, crumb }) {
  $crumb.textContent = crumb;
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const q = status ? `?status=${status}` : "";
    const tickets = await api(`/api/Tickets${q}`) || [];

    let columns;
    if (status === "OnReview") {
      columns = [
        { label: "ID", width: 90, render: t => `<span class="mono">${fmtId(t.id)}</span>` },
        { label: "Название", render: t => `<span class="title">${esc(t.title)}</span>` },
        { label: "Коммит", width: 110, render: t => `<span class="mono">${esc(t.solutions?.[0]?.commitLink || "—")}</span>` },
        { label: "Релиз", width: 100, render: t => `<span class="mono">${esc(t.solutions?.[0]?.release || "—")}</span>` },
        { label: "Статус", width: 140, render: t => statusEl(t.status) },
        { label: "", width: 140, align: "right", render: t => `<a class="btn btn-sm" href="#/tickets/${t.id}">Проверить →</a>` },
      ];
    } else if (status === "Closed") {
      columns = [
        { label: "ID", width: 90, render: t => `<span class="mono">${fmtId(t.id)}</span>` },
        { label: "Название", render: t => `<span class="title">${esc(t.title)}</span>` },
        { label: "Разработчик", width: 160, render: t => esc(t.assignee?.name || "—") },
        { label: "Статус", width: 120, render: t => statusEl(t.status) },
        { label: "", width: 140, align: "right", render: t => `<a class="btn btn-sm" href="#/tickets/${t.id}">Открыть →</a>` },
      ];
    } else {
      columns = [
        { label: "ID", width: 90, render: t => `<span class="mono">${fmtId(t.id)}</span>` },
        { label: "Название", render: t => `<span class="title">${esc(t.title)}</span>` },
        { label: "Приоритет", width: 110, render: t => prioEl(t.priority) },
        { label: "Статус", width: 140, render: t => statusEl(t.status) },
        { label: "Создан", width: 140, render: t => `<span style="color:var(--ink-3);">${fmtDate(t.createdAt)}</span>` },
        { label: "", width: 120, align: "right", render: t => `<a class="btn btn-sm" href="#/tickets/${t.id}">Открыть →</a>` },
      ];
    }

    const head = columns.map(c =>
      `<th style="${c.width ? "width:" + c.width + "px;" : ""}${c.align === "right" ? "text-align:right;" : ""}">${c.label}</th>`
    ).join("");

    const rows = tickets.length
      ? tickets.map(t => {
          const cells = columns.map(c =>
            `<td${c.align === "right" ? ' style="text-align:right;"' : ""}>${c.render(t)}</td>`
          ).join("");
          return `<tr class="clickable" data-id="${t.id}">${cells}</tr>`;
        }).join("")
      : `<tr class="empty-row"><td colspan="${columns.length}">Пока пусто</td></tr>`;

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">${status === "Closed" ? "Исключительный сценарий" : "Основной сценарий"}</div>
              <h1>${esc(title)}</h1>
              <div class="sub">Найдено: ${tickets.length}</div>
            </div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead><tr>${head}</tr></thead>
            <tbody>${rows}</tbody>
          </table>
        </div>
      </section>`;

    $main.querySelectorAll("tr.clickable").forEach(tr => {
      tr.addEventListener("click", e => {
        if (e.target.closest("a")) return;
        location.hash = `#/tickets/${tr.dataset.id}`;
      });
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не удалось загрузить: ${esc(err.message)}</div></section>`;
  }
}

async function renderCreate() {
  if (state.user.role !== "Тестировщик") {
    $main.innerHTML = `<section class="screen"><div class="note err">Только тестировщик может создавать тикеты.</div></section>`;
    return;
  }
  $crumb.textContent = "Создать тикет";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const projects = await api("/api/Projects") || [];
    const options = projects.length
      ? projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")
      : `<option value="">Нет проектов</option>`;

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Основной сценарий</div>
              <h1>Создать тикет</h1>
              <div class="sub">Актор: Тестировщик</div>
            </div>
          </div>
        </div>
        <form id="create-form">
          <div class="grid-2">
            <div class="card">
              <div class="card-head"><h3>Что случилось</h3><span class="meta">BUG-new</span></div>
              <div class="field">
                <label>Проект <span class="req">*</span></label>
                <select name="projectId" required>${options}</select>
              </div>
              <div class="field">
                <label>Описание проблемы <span class="req">*</span></label>
                <textarea name="description" required placeholder="Что пошло не так"></textarea>
              </div>
              <div class="field">
                <label>Приоритет</label>
                <div class="prio-pick">
                  <label><input type="radio" name="priority" value="Low"><span>Низкий</span></label>
                  <label><input type="radio" name="priority" value="Normal" checked><span>Обычный</span></label>
                  <label><input type="radio" name="priority" value="High"><span>Высокий</span></label>
                  <label><input type="radio" name="priority" value="Urgent"><span>Срочный</span></label>
                </div>
              </div>
            </div>
            <div class="card">
              <div class="card-head"><h3>Дополнительно</h3><span class="meta">альтернативные потоки</span></div>
              <div class="field">
                <label>Шаги воспроизведения <span class="opt">опц.</span></label>
                <textarea name="stepsToReproduce" placeholder="1. …&#10;2. …&#10;3. …"></textarea>
              </div>
              <div class="field">
                <label>Ожидаемый результат <span class="opt">опц.</span></label>
                <input type="text" name="expectedResult" placeholder="Что должно было произойти">
              </div>
              <div class="field">
                <label>Критичность</label>
                <div class="prio-pick">
                  <label><input type="radio" name="severity" value="Low"><span>Низкая</span></label>
                  <label><input type="radio" name="severity" value="Medium" checked><span>Средняя</span></label>
                  <label><input type="radio" name="severity" value="High"><span>Высокая</span></label>
                </div>
              </div>
              <div class="field">
                <label>Фото / скриншот <span class="opt">опц.</span></label>
                <div class="file-pick">
                  <input class="file-pick__input" type="file" name="photo" accept="image/jpeg,image/png,image/gif,image/webp" hidden style="display:none">
                  <button class="btn btn-sm file-pick__btn" type="button">Выбрать файл</button>
                  <span class="file-pick__name">Файл не выбран</span>
                </div>
                <div id="photo-preview" class="media-preview" hidden>
                  <img alt="Превью">
                </div>
              </div>
            </div>
          </div>
          <div class="form-actions" style="border:none;padding-top:18px;margin-top:0;">
            <button class="btn btn-primary" type="submit" ${projects.length ? "" : "disabled"}>Создать тикет</button>
            <div style="flex:1;"></div>
            <span style="font-size:11px;color:var(--ink-3);">Статус: <b>Создан</b></span>
          </div>
          <div id="create-status" class="note" hidden style="margin-top:14px;"></div>
        </form>
      </section>`;

    const form = $main.querySelector("#create-form");
    const statusBox = $main.querySelector("#create-status");
    const photoInput = form.querySelector('input[name="photo"]');
    const pickBtn = form.querySelector(".file-pick__btn");
    const pickName = form.querySelector(".file-pick__name");
    const previewBox = $main.querySelector("#photo-preview");
    const previewImg = previewBox.querySelector("img");

    pickBtn.addEventListener("click", () => photoInput.click());
    photoInput.addEventListener("change", () => {
      const file = photoInput.files?.[0];
      if (!file) {
        pickName.textContent = "Файл не выбран";
        pickName.classList.remove("is-set");
        previewBox.hidden = true;
        previewImg.removeAttribute("src");
        return;
      }
      if (file.size > 4 * 1024 * 1024) {
        statusBox.hidden = false;
        statusBox.className = "note err";
        statusBox.textContent = "Фото больше 4 МБ — выберите файл поменьше.";
        photoInput.value = "";
        pickName.textContent = "Файл не выбран";
        pickName.classList.remove("is-set");
        previewBox.hidden = true;
        return;
      }
      pickName.textContent = file.name;
      pickName.classList.add("is-set");
      previewImg.src = URL.createObjectURL(file);
      previewBox.hidden = false;
      statusBox.hidden = true;
    });

    form.addEventListener("submit", async e => {
      e.preventDefault();
      statusBox.hidden = true;
      const fd = new FormData(form);
      const description = (fd.get("description") || "").toString().trim();
      if (!description) return;

      const body = new FormData();
      body.append("title", description.split(/\r?\n/).map(s => s.trim()).find(Boolean)?.slice(0, 80) || "Без заголовка");
      body.append("description", description);
      body.append("stepsToReproduce", (fd.get("stepsToReproduce") || "").toString().trim());
      body.append("expectedResult", (fd.get("expectedResult") || "").toString().trim());
      body.append("actualResult", "");
      body.append("environment", navigator.userAgent);
      body.append("severity", (fd.get("severity") || "Low").toString());
      body.append("priority", (fd.get("priority") || "").toString());
      body.append("projectId", String(Number(fd.get("projectId"))));
      const photo = photoInput.files?.[0];
      // безопасное ASCII-имя: кириллица в имени файла ломает multipart-валидацию ASP.NET
      if (photo) {
        const ext = (photo.name.match(/\.[a-zA-Z0-9]+$/) || [".png"])[0].toLowerCase();
        body.append("photo", photo, `screenshot${ext}`);
      }

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        const created = await api("/api/Tickets", { method: "POST", body });
        statusBox.hidden = false;
        statusBox.className = "note ok";
        statusBox.textContent = `Тикет ${fmtId(created.id)} создан в статусе «Создан».`;
        form.reset();
        pickName.textContent = "Файл не выбран";
        pickName.classList.remove("is-set");
        previewBox.hidden = true;
        previewImg.removeAttribute("src");
      } catch (err) {
        statusBox.hidden = false;
        statusBox.className = "note err";
        statusBox.textContent = "Ошибка: " + err.message;
      } finally {
        btn.disabled = false; btn.textContent = "Создать тикет";
      }
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не удалось загрузить проекты: ${esc(err.message)}</div></section>`;
  }
}

async function renderDetail(id) {
  $crumb.textContent = fmtId(id);
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  let t;
  try { t = await api(`/api/Tickets/${id}`); }
  catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не найдено: ${esc(err.message)}</div></section>`;
    return;
  }

  const role = state.user.role;
  const solutions = t.solutions || [];

  const infoCard = `
    <div class="card">
      <div class="card-head"><h3>Информация о тикете</h3><span class="meta">${fmtId(t.id)}</span></div>
      <div class="kv">
        <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
        <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
        <div class="k">Приоритет</div><div class="v">${prioEl(t.priority)}</div>
        <div class="k">Критичность</div><div class="v">${esc(SEVERITY_LABELS[t.severity] || t.severity || "—")}</div>
        <div class="k">Автор</div><div class="v">${esc(t.author?.name || "—")}</div>
        <div class="k">Назначил</div><div class="v">${esc(t.assigner?.name || "—")}</div>
        <div class="k">Исполнитель</div><div class="v">${esc(t.assignee?.name || "—")}</div>
        <div class="k">Дедлайн</div><div class="v">${fmtDate(t.deadline)}</div>
        <div class="k">Создан</div><div class="v">${fmtDate(t.createdAt)}</div>
      </div>
    </div>`;

  const descCard = t.description ? `
    <div class="card">
      <div class="card-head"><h3>Описание</h3></div>
      <div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;color:var(--ink);">${esc(t.description)}</div>
      ${t.stepsToReproduce ? `<div class="divider"></div><div class="kv"><div class="k">Шаги</div><div class="v" style="white-space:pre-wrap;">${esc(t.stepsToReproduce)}</div></div>` : ""}
      ${t.expectedResult ? `<div class="kv" style="margin-top:8px;"><div class="k">Ожидаемо</div><div class="v">${esc(t.expectedResult)}</div></div>` : ""}
      ${t.priorityReason ? `<div class="kv" style="margin-top:8px;"><div class="k">Основание</div><div class="v">${esc(t.priorityReason)}</div></div>` : ""}
    </div>` : "";

  const photoCard = t.attachments && t.attachments !== "embedded"
    ? `<div class="card">
        <div class="card-head"><h3>Вложение</h3><span class="meta">фото</span></div>
        <a class="media-frame" href="${esc(t.attachments)}" target="_blank" rel="noopener">
          <img src="${esc(t.attachments)}" alt="Вложение тикета">
        </a>
      </div>`
    : "";

  const solutionsCard = solutions.length ? `
    <div class="card">
      <div class="card-head"><h3>Решения (${solutions.length})</h3></div>
      ${solutions.map(s => `
        <div style="padding:12px;background:var(--bg-sunken);border-radius:var(--radius-sm);margin-bottom:10px;">
          <div class="meta-row" style="font-size:11.5px;color:var(--ink-3);margin-bottom:6px;">
            <span>${esc(s.author?.name || "—")}</span>
            <span>·</span>
            <span>${fmtDate(s.createdAt)}</span>
          </div>
          <div style="font-size:12.5px;color:var(--ink);margin-bottom:6px;white-space:pre-wrap;">${esc(s.description || "Без описания")}</div>
          <div class="meta-row">
            <span class="mono">${esc(s.commitLink)}</span>
            <span class="mono">${esc(s.release)}</span>
          </div>
        </div>`).join("")}
    </div>` : "";

  const audits = t.auditLogs || [];
  const auditCard = `
    <div class="card">
      <div class="card-head"><h3>История действий</h3><span class="meta">${audits.length}</span></div>
      ${audits.length
        ? audits.map(a => `
          <div style="padding:10px 0;border-bottom:1px solid var(--line, #e5e5e5);">
            <div class="meta-row" style="font-size:11.5px;color:var(--ink-3);margin-bottom:4px;">
              <b style="color:var(--ink);">${esc(AUDIT_LABELS[a.action] || a.action)}</b>
              <span>·</span>
              <span>${esc(a.actor?.name || "—")}</span>
              <span>·</span>
              <span>${fmtDate(a.createdAt)}</span>
            </div>
            ${a.details ? `<div style="font-size:12.5px;color:var(--ink-2, var(--ink-3));">${esc(a.details)}</div>` : ""}
          </div>`).join("")
        : `<div class="note">Пока нет записей</div>`}
    </div>`;

  let actionHtml = "";
  if (role === "Менеджер" && t.status === "Created") {
    actionHtml = `<div id="action-slot">${planCard(t)}</div>`;
  } else if (role === "Разработчик" && (t.status === "Assigned" || t.status === "InProgress" || t.status === "Rework")) {
    actionHtml = `<div id="action-slot">${t.status === "Assigned" ? startWorkCard(t) : ""}${solutionCard(t)}</div>`;
  } else if (role === "Тестировщик" && t.status === "OnReview") {
    actionHtml = `<div id="action-slot" class="grid-2">${reviewCards(t)}</div>`;
  }

  $main.innerHTML = `
    <section class="screen">
      <div class="screen-head">
        <div class="screen-head-row">
          <div>
            <div class="eyebrow">${role === "Тестировщик" && t.status === "OnReview" ? "Проверка" : "Тикет"} · ${fmtId(t.id)}</div>
            <h1>${esc(t.title)}</h1>
            <div class="sub">${statusEl(t.status)} · создан ${fmtDate(t.createdAt)}</div>
          </div>
          <a class="btn" href="javascript:history.back()">← Назад</a>
        </div>
      </div>
      ${infoCard}
      <div style="height:14px;"></div>
      ${descCard}
      ${descCard ? '<div style="height:14px;"></div>' : ""}
      ${photoCard}
      ${photoCard ? '<div style="height:14px;"></div>' : ""}
      ${solutionsCard}
      ${solutionsCard ? '<div style="height:14px;"></div>' : ""}
      ${auditCard}
      <div style="height:14px;"></div>
      ${actionHtml}
    </section>`;

  const slot = $main.querySelector("#action-slot");
  if (slot) {
    if (role === "Менеджер") attachPlan(slot, t);
    else if (role === "Разработчик") {
      attachStartWork(slot, t);
      attachSolution(slot, t);
    }
    else if (role === "Тестировщик") attachReview(slot, t);
  }
}

function planCard(t) {
  return `
    <div class="card">
      <div class="card-head"><h3>Планирование</h3></div>
      <form id="plan-form">
        <div class="field">
          <label>Приоритет <span class="req">*</span></label>
          <select name="priority" required>
            <option value="Low">Низкий</option>
            <option value="Normal" selected>Обычный</option>
            <option value="High">Высокий</option>
            <option value="Urgent">Срочный</option>
          </select>
        </div>
        <div class="field">
          <label>Обоснование приоритета <span class="req">*</span></label>
          <textarea name="priorityReason" required placeholder="Почему такой приоритет"></textarea>
        </div>
        <div class="field">
          <label>Дедлайн <span class="req">*</span></label>
          <input type="datetime-local" name="deadline" required>
        </div>
        <div class="field">
          <label>Исполнитель <span class="req">*</span></label>
          <select name="assigneeId" id="assignee-select" required>
            <option value="">Загрузка…</option>
          </select>
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">Назначить</button>
        </div>
        <div id="plan-status" class="note" hidden style="margin-top:12px;"></div>
      </form>
    </div>`;
}

async function attachPlan(slot, t) {
  const form = slot.querySelector("#plan-form");
  const statusBox = slot.querySelector("#plan-status");
  const sel = slot.querySelector("#assignee-select");

  try {
    const devs = await api("/api/Users?role=" + encodeURIComponent("Разработчик")) || [];
    sel.innerHTML = devs.length
      ? `<option value="">— выберите —</option>` + devs.map(u => `<option value="${u.id}">${esc(u.name)}</option>`).join("")
      : `<option value="">Нет разработчиков</option>`;
  } catch { sel.innerHTML = `<option value="">Ошибка загрузки</option>`; }

  const tomorrow = new Date(Date.now() + 86400000);
  form.deadline.value = new Date(tomorrow.getTime() - tomorrow.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

  form.addEventListener("submit", async e => {
    e.preventDefault();
    statusBox.hidden = true;
    const fd = new FormData(form);
    const payload = {
      priority: fd.get("priority"),
      priorityReason: (fd.get("priorityReason") || "").toString().trim(),
      deadline: new Date(fd.get("deadline")).toISOString(),
      assigneeId: Number(fd.get("assigneeId")),
    };
    if (!payload.priorityReason || !payload.assigneeId) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Заполните все обязательные поля.";
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Сохранение…";
    try {
      await api(`/api/Tickets/${t.id}/plan`, { method: "PUT", body: JSON.stringify(payload) });
      await renderDetail(t.id);
    } catch (err) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Ошибка: " + err.message;
      btn.disabled = false; btn.textContent = "Назначить";
    }
  });
}

function startWorkCard(t) {
  return `
    <div class="card" style="margin-bottom:14px;">
      <div class="card-head"><h3>Взять в работу</h3><span class="meta">${fmtId(t.id)}</span></div>
      <p class="sub" style="margin:0 0 12px;">Статус сменится: Назначен → В работе</p>
      <button class="btn btn-primary" type="button" id="start-work-btn">Начать работу</button>
      <div id="start-status" class="note" hidden style="margin-top:12px;"></div>
    </div>`;
}

function attachStartWork(slot, t) {
  const btn = slot.querySelector("#start-work-btn");
  const statusBox = slot.querySelector("#start-status");
  if (!btn) return;
  btn.addEventListener("click", async () => {
    btn.disabled = true; btn.textContent = "Сохранение…";
    try {
      await api(`/api/Tickets/${t.id}/start`, { method: "POST" });
      await renderDetail(t.id);
    } catch (err) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Ошибка: " + err.message;
      btn.disabled = false; btn.textContent = "Начать работу";
    }
  });
}

function solutionCard(t) {
  return `
    <div class="card">
      <div class="card-head"><h3>Добавить решение</h3><span class="meta">BUG-${String(t.id).padStart(3, "0")}</span></div>
      <form id="solution-form">
        <div class="field">
          <label>Описание решения <span class="opt">опц.</span></label>
          <textarea name="description" placeholder="Что сделано"></textarea>
        </div>
        <div class="field">
          <label>Ссылка на коммит <span class="req">*</span></label>
          <input type="text" name="commitLink" required placeholder="abc1234">
        </div>
        <div class="field">
          <label>Релиз <span class="req">*</span></label>
          <input type="text" name="release" required placeholder="v0.9.2">
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">Отправить на проверку</button>
        </div>
        <div id="solution-status" class="note" hidden style="margin-top:12px;"></div>
      </form>
    </div>`;
}

function attachSolution(slot, t) {
  const form = slot.querySelector("#solution-form");
  const statusBox = slot.querySelector("#solution-status");

  form.addEventListener("submit", async e => {
    e.preventDefault();
    statusBox.hidden = true;
    const fd = new FormData(form);
    const payload = {
      description: (fd.get("description") || "").toString().trim(),
      commitLink: (fd.get("commitLink") || "").toString().trim(),
      release: (fd.get("release") || "").toString().trim(),
    };
    if (!payload.commitLink || !payload.release) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Коммит и релиз обязательны.";
      return;
    }
    const btn = form.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Отправка…";
    try {
      await api(`/api/Tickets/${t.id}/solution`, { method: "POST", body: JSON.stringify(payload) });
      await renderDetail(t.id);
    } catch (err) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Ошибка: " + err.message;
      btn.disabled = false; btn.textContent = "Отправить на проверку";
    }
  });
}

function reviewCards(t) {
  const s = t.solutions?.[0] || {};
  return `
    <div class="card">
      <div class="card-head"><h3>Решение разработчика</h3><span class="meta">read-only</span></div>
      <div class="kv">
        <div class="k">Коммит</div><div class="v"><span class="mono">${esc(s.commitLink || "—")}</span></div>
        <div class="k">Релиз</div><div class="v"><span class="mono">${esc(s.release || "—")}</span></div>
        <div class="k">Решение</div><div class="v">${esc(s.description || "—")}</div>
        <div class="k">Разработчик</div><div class="v">${esc(s.author?.name || "—")}</div>
      </div>
      <div class="divider"></div>
      <form id="review-accept-form">
        <div class="field">
          <label>Результат проверки <span class="opt">опц.</span></label>
          <textarea name="comment" placeholder="Что вы наблюдаете"></textarea>
        </div>
        <div class="form-actions">
          <button class="btn btn-primary" type="submit">Баг исправлен</button>
        </div>
      </form>
    </div>
    <div class="card">
      <div class="card-head"><h3>Отправка на доработку</h3></div>
      <form id="review-rework-form">
        <div class="field">
          <label>Причина <span class="req">*</span></label>
          <textarea name="comment" required placeholder="Что именно не исправлено"></textarea>
        </div>
        <div class="form-actions">
          <button class="btn btn-danger" type="submit">Отправить на доработку</button>
        </div>
        <div id="review-status" class="note" hidden style="margin-top:12px;"></div>
      </form>
    </div>`;
}

function attachReview(slot, t) {
  const acceptForm = slot.querySelector("#review-accept-form");
  const reworkForm = slot.querySelector("#review-rework-form");
  const statusBox = slot.querySelector("#review-status");

  acceptForm.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(acceptForm);
    const btn = acceptForm.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Сохранение…";
    try {
      await api(`/api/Tickets/${t.id}/review`, {
        method: "POST",
        body: JSON.stringify({ isAccepted: true, comment: (fd.get("comment") || "").toString().trim() }),
      });
      await renderDetail(t.id);
    } catch (err) {
      btn.disabled = false; btn.textContent = "Баг исправлен";
      alert("Ошибка: " + err.message);
    }
  });

  reworkForm.addEventListener("submit", async e => {
    e.preventDefault();
    statusBox.hidden = true;
    const fd = new FormData(reworkForm);
    const comment = (fd.get("comment") || "").toString().trim();
    if (!comment) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Укажите причину возврата.";
      return;
    }
    const btn = reworkForm.querySelector('button[type="submit"]');
    btn.disabled = true; btn.textContent = "Отправка…";
    try {
      await api(`/api/Tickets/${t.id}/review`, {
        method: "POST",
        body: JSON.stringify({ isAccepted: false, comment }),
      });
      await renderDetail(t.id);
    } catch (err) {
      statusBox.hidden = false;
      statusBox.className = "note err";
      statusBox.textContent = "Ошибка: " + err.message;
      btn.disabled = false; btn.textContent = "Отправить на доработку";
    }
  });
}

$showRegister.addEventListener("click", (e) => {
  e.preventDefault();
  $loginSection.hidden = true;
  $registerSection.hidden = false;
  $registerForm.reset();
  $registerError.hidden = true;
  $registerSuccess.hidden = true;
});

$showLogin.addEventListener("click", (e) => {
  e.preventDefault();
  $registerSection.hidden = true;
  $loginSection.hidden = false;
  $loginError.hidden = true;
});

$loginForm.addEventListener("submit", async e => {
  e.preventDefault();
  $loginError.hidden = true;
  const fd = new FormData($loginForm);
  const btn = $loginForm.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = "Вход…";
  try {
    const res = await api("/api/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({
        email: (fd.get("email") || "").toString().trim(),
        password: (fd.get("password") || "").toString(),
      }),
    });
    saveSession(res.token, {
      userId: res.userId, name: res.name, email: res.email, role: res.role,
    });
    location.hash = "";
    showApp();
  } catch (err) {
    $loginError.hidden = false;
    $loginError.textContent = err.message || "Не удалось войти";
  } finally {
    btn.disabled = false; btn.textContent = "Войти";
  }
});

$registerForm.addEventListener("submit", async e => {
  e.preventDefault();
  $registerError.hidden = true;
  $registerSuccess.hidden = true;
  
  const fd = new FormData($registerForm);
  const btn = $registerForm.querySelector('button[type="submit"]');
  
  const payload = {
    name: (fd.get("name") || "").toString().trim(),
    email: (fd.get("email") || "").toString().trim(),
    password: (fd.get("password") || "").toString(),
    role: (fd.get("role") || "").toString(),
  };

  btn.disabled = true;
  btn.textContent = "Создание…";

  try {
    await api("/api/auth/register", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(payload)
    });

    $registerSuccess.hidden = false;
    $registerSuccess.textContent = "Аккаунт успешно создан! Теперь можно войти.";
    $registerForm.reset();

    setTimeout(() => {
      $registerSection.hidden = true;
      $loginSection.hidden = false;
      $loginForm.querySelector('[name="email"]').value = payload.email;
      $loginForm.querySelector('[name="password"]').focus();
    }, 2000);

  } catch (err) {
    $registerError.hidden = false;
    $registerError.textContent = err.message || "Ошибка регистрации";
  } finally {
    btn.disabled = false;
    btn.textContent = "Создать аккаунт";
  }
});

$logoutBtn.addEventListener("click", () => {
  clearSession();
  location.hash = "";
  showLogin();
});

window.addEventListener("hashchange", () => {
  if (!isLoggedIn()) return;
  renderNav();
  renderRoute();
});

if (isLoggedIn()) showApp();
else showLogin();