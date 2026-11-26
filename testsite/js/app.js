const USE_MOCK = true;
const API_BASE = "";

const STATUS_LABELS = {
  Created: "Создан",
  Assigned: "Назначен",
  OnReview: "На проверке",
  Rework: "На доработке",
  Closed: "Закрыт",
};
const STATUS_CLASS = {
  Created: "created",
  Assigned: "assigned",
  OnReview: "review",
  Rework: "rework",
  Closed: "closed",
};
const PRIORITY_LABELS = { Low: "Низкий", Medium: "Средний", High: "Высокий" };
const PRIORITY_CLASS = { Low: "low", Medium: "medium", High: "high" };
const SEVERITY_LABELS = { Low: "Низкая", Medium: "Средняя", High: "Высокая" };

const DEMO_USERS = {
  "tester@demo.local":  { id: 1, name: "Анна Тестировщик",  role: "Тестировщик",  password: "1234" },
  "dev@demo.local":     { id: 2, name: "Игорь Разработчик", role: "Разработчик", password: "1234" },
  "manager@demo.local": { id: 3, name: "Мария Менеджер",    role: "Менеджер",    password: "1234" },
};

function loadMockDb() {
  try {
    const raw = localStorage.getItem("bt_mock_v2");
    if (raw) return JSON.parse(raw);
  } catch {}
  const now = Date.now();
  const day = 86400000;
  return {
    nextTicketId: 109,
    nextSolutionId: 4,
    users: [
      { id: 1, name: "Анна Тестировщик", email: "tester@demo.local", role: "Тестировщик" },
      { id: 2, name: "Игорь Разработчик", email: "dev@demo.local", role: "Разработчик" },
      { id: 3, name: "Мария Менеджер", email: "manager@demo.local", role: "Менеджер" },
      { id: 4, name: "Пётр Петров", email: "petr@demo.local", role: "Разработчик" },
    ],
    projects: [
      { id: 1, name: "Проект Альфа", description: "Основной продукт", isArchived: false, createdAt: new Date(now - 30 * day).toISOString() },
    ],
    tickets: [
      {
        id: 99,
        title: "Ошибка при экспорте отчёта",
        description: "При экспорте в PDF теряются последние строки таблицы.",
        stepsToReproduce: "1. Открыть отчёт\n2. Нажать Экспорт\n3. Выбрать PDF",
        expectedResult: "Полный отчёт в PDF",
        actualResult: "Обрезанный отчёт",
        environment: "Chrome 120, Windows 11",
        attachments: "",
        severity: "High",
        priority: "High",
        priorityReason: "Критично для бухгалтерии",
        deadline: new Date(now - 5 * day).toISOString(),
        status: "Closed",
        createdAt: new Date(now - 20 * day).toISOString(),
        projectId: 1, authorId: 2, reporterId: 1, assigneeId: 2,
      },
      {
        id: 105,
        title: "Опечатка в меню «Настройки»",
        description: "В меню написано «Настроки» вместо «Настройки».",
        stepsToReproduce: "1. Открыть меню\n2. Посмотреть пункт",
        expectedResult: "«Настройки»",
        actualResult: "«Настроки»",
        environment: "Chrome 120",
        attachments: "",
        severity: "Low",
        priority: "Medium",
        priorityReason: "Косметика, но заметно",
        deadline: new Date(now + 2 * day).toISOString(),
        status: "OnReview",
        createdAt: new Date(now - 3 * day).toISOString(),
        projectId: 1, authorId: 2, reporterId: 1, assigneeId: 2,
      },
      {
        id: 106,
        title: "Не работает drag-and-drop в списке задач",
        description: "Нельзя перетащить задачу между колонками.",
        stepsToReproduce: "1. Открыть Kanban\n2. Попробовать перетащить",
        expectedResult: "Задача перемещается",
        actualResult: "Ничего не происходит",
        environment: "Firefox 121",
        attachments: "",
        severity: "High",
        priority: "High",
        priorityReason: "Блокирует работу команды",
        deadline: new Date(now + 1 * day).toISOString(),
        status: "Assigned",
        createdAt: new Date(now - 2 * day).toISOString(),
        projectId: 1, authorId: null, reporterId: 1, assigneeId: 2,
      },
      {
        id: 107,
        title: "Медленная загрузка главной страницы",
        description: "Главная грузится больше 5 секунд.",
        stepsToReproduce: "1. Открыть /\n2. Замерить",
        expectedResult: "Меньше 2 сек",
        actualResult: "5+ сек",
        environment: "Все браузеры",
        attachments: "",
        severity: "Medium",
        priority: "",
        priorityReason: "",
        deadline: null,
        status: "Created",
        createdAt: new Date(now - 1 * day).toISOString(),
        projectId: 1, authorId: null, reporterId: 1, assigneeId: null,
      },
      {
        id: 108,
        title: "Кракозябры в PDF-экспорте",
        description: "Кириллица отображается как ромбики.",
        stepsToReproduce: "1. Экспорт\n2. Открыть PDF",
        expectedResult: "Кириллица читается",
        actualResult: "Кракозябры",
        environment: "Adobe Reader",
        attachments: "",
        severity: "Medium",
        priority: "Medium",
        priorityReason: "Влияет на пользователей",
        deadline: new Date(now + 3 * day).toISOString(),
        status: "Rework",
        createdAt: new Date(now - 4 * day).toISOString(),
        projectId: 1, authorId: 2, reporterId: 1, assigneeId: 2,
      },
    ],
    solutions: [
      {
        id: 1, ticketId: 99,
        description: "Добавил пагинацию при рендере таблицы.",
        commitLink: "abc1234", release: "v0.9.0",
        createdAt: new Date(now - 10 * day).toISOString(),
        authorId: 2,
      },
      {
        id: 2, ticketId: 105,
        description: "Исправил написание в меню.",
        commitLink: "def5678", release: "v0.9.2",
        createdAt: new Date(now - 1 * day).toISOString(),
        authorId: 2,
      },
      {
        id: 3, ticketId: 108,
        description: "Встроил шрифт с кириллицей.",
        commitLink: "ghi9012", release: "v0.9.1",
        createdAt: new Date(now - 2 * day).toISOString(),
        authorId: 4,
      },
    ],
  };
}

let mockDb = loadMockDb();
function saveMockDb() { localStorage.setItem("bt_mock_v2", JSON.stringify(mockDb)); }

function enrichTicket(t) {
  const byId = id => mockDb.users.find(u => u.id === id) || null;
  return {
    ...t,
    project: mockDb.projects.find(p => p.id === t.projectId) || null,
    author: t.authorId ? byId(t.authorId) : null,
    reporter: t.reporterId ? byId(t.reporterId) : null,
    assignee: t.assigneeId ? byId(t.assigneeId) : null,
    solutions: mockDb.solutions.filter(s => s.ticketId === t.id).map(s => ({
      ...s, author: s.authorId ? byId(s.authorId) : null,
    })),
  };
}

function jsonResp(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function mockFetch(input, init = {}) {
  const url = typeof input === "string" ? input : input.url;
  const method = (init.method || "GET").toUpperCase();
  const body = init.body ? JSON.parse(init.body) : null;
  const u = new URL(url, location.origin);
  const path = u.pathname;

  if (path === "/api/auth/login" && method === "POST") {
    const d = DEMO_USERS[body.email];
    if (!d || d.password !== body.password) {
      return jsonResp({ message: "Неверный email или пароль" }, 401);
    }
    return jsonResp({
      token: "mock-token-" + d.id,
      userId: d.id, name: d.name, email: body.email, role: d.role,
    });
  }

  if (path === "/api/Projects" && method === "GET") return jsonResp(mockDb.projects);
  if (path === "/api/Projects" && method === "POST") {
    const p = { id: mockDb.projects.length + 1, name: body.name, description: body.description || "", isArchived: false, createdAt: new Date().toISOString() };
    mockDb.projects.push(p);
    saveMockDb();
    return jsonResp(p, 201);
  }

  if (path === "/api/Users" && method === "GET") {
    const role = u.searchParams.get("role");
    return jsonResp(mockDb.users.filter(x => !role || x.role === role));
  }

  if (path === "/api/Tickets" && method === "GET") {
    const status = u.searchParams.get("status");
    let list = mockDb.tickets;
    if (status) list = list.filter(t => t.status === status);
    return jsonResp(list.slice().sort((a, b) => b.id - a.id).map(enrichTicket));
  }

  let m = path.match(/^\/api\/Tickets\/(\d+)$/);
  if (m && method === "GET") {
    const t = mockDb.tickets.find(x => x.id === Number(m[1]));
    return t ? jsonResp(enrichTicket(t)) : jsonResp({ message: "Не найден" }, 404);
  }

  if (path === "/api/Tickets" && method === "POST") {
    const t = {
      id: mockDb.nextTicketId++,
      title: body.title,
      description: body.description,
      stepsToReproduce: body.stepsToReproduce || "",
      expectedResult: body.expectedResult || "",
      actualResult: body.actualResult || "",
      environment: body.environment || "",
      attachments: "",
      severity: body.severity || "Low",
      priority: body.priority || "",
      priorityReason: "",
      deadline: null,
      status: "Created",
      createdAt: new Date().toISOString(),
      projectId: body.projectId,
      authorId: null,
      reporterId: state.user?.userId || null,
      assigneeId: null,
    };
    mockDb.tickets.push(t);
    saveMockDb();
    return jsonResp(t);
  }

  m = path.match(/^\/api\/Tickets\/(\d+)\/plan$/);
  if (m && method === "PUT") {
    const t = mockDb.tickets.find(x => x.id === Number(m[1]));
    if (!t) return jsonResp({ message: "Не найден" }, 404);
    Object.assign(t, {
      priority: body.priority,
      priorityReason: body.priorityReason,
      deadline: body.deadline,
      assigneeId: body.assigneeId,
      status: "Assigned",
    });
    saveMockDb();
    return jsonResp(t);
  }

  m = path.match(/^\/api\/Tickets\/(\d+)\/solution$/);
  if (m && method === "POST") {
    const t = mockDb.tickets.find(x => x.id === Number(m[1]));
    if (!t) return jsonResp({ message: "Не найден" }, 404);
    const s = {
      id: mockDb.nextSolutionId++,
      ticketId: t.id,
      description: body.description || "",
      commitLink: body.commitLink,
      release: body.release,
      createdAt: new Date().toISOString(),
      authorId: state.user?.userId || null,
    };
    mockDb.solutions.push(s);
    t.status = "OnReview";
    saveMockDb();
    return jsonResp(s);
  }

  m = path.match(/^\/api\/Tickets\/(\d+)\/review$/);
  if (m && method === "POST") {
    const t = mockDb.tickets.find(x => x.id === Number(m[1]));
    if (!t) return jsonResp({ message: "Не найден" }, 404);
    t.status = body.isAccepted ? "Closed" : "Rework";
    saveMockDb();
    return jsonResp(t);
  }

  return new Response("Not found", { status: 404 });
}

if (USE_MOCK) window.fetch = mockFetch;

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

async function api(path, opts = {}) {
  const { skipAuth, ...rest } = opts;
  const headers = { ...(rest.headers || {}) };
  if (!skipAuth && state.token) headers["Authorization"] = `Bearer ${state.token}`;
  if (rest.body && !headers["Content-Type"]) headers["Content-Type"] = "application/json";

  const res = await fetch(`${API_BASE}${path}`, { ...rest, headers });

  if (res.status === 401 && !skipAuth) {
    clearSession();
    showLogin();
    throw new Error("Сессия истекла");
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    const msg = (data && typeof data === "object" && (data.message || data.title))
      || (typeof data === "string" ? data : "") || `HTTP ${res.status}`;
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
const $roleSwitcher = document.getElementById("role-switcher");
const $loginForm = document.getElementById("login-form");
const $loginError = document.getElementById("login-error");
const $logoutBtn = document.getElementById("logout-btn");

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

function renderRoleSwitcher() {
  if (!USE_MOCK) return;
  $roleSwitcher.hidden = false;
  const roles = ["Тестировщик", "Разработчик", "Менеджер"];
  $roleSwitcher.innerHTML = roles.map(r =>
    `<button data-role="${r}" class="${state.user?.role === r ? "active" : ""}">${r}</button>`
  ).join("");
  $roleSwitcher.querySelectorAll("button").forEach(btn => {
    btn.addEventListener("click", () => {
      const role = btn.dataset.role;
      const demo = Object.values(DEMO_USERS).find(d => d.role === role);
      if (!demo) return;
      saveSession("mock-token-" + demo.id, {
        userId: demo.id, name: demo.name, email: "demo@" + role + ".local", role,
      });
      location.hash = "";
      showApp();
    });
  });
}

function showLogin() {
  $appPage.hidden = true;
  $loginPage.hidden = false;
  $loginForm.reset();
  $loginError.hidden = true;
}

function showApp() {
  $loginPage.hidden = true;
  $appPage.hidden = false;
  $userPill.textContent = `${state.user.name} · ${state.user.role}`;
  renderNav();
  renderRoleSwitcher();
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
  if (path === "/work") return renderList({ status: "Assigned", title: "В работе", crumb: "В работе" });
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
                  <label><input type="radio" name="priority" value="Medium" checked><span>Средний</span></label>
                  <label><input type="radio" name="priority" value="High"><span>Высокий</span></label>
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

    form.addEventListener("submit", async e => {
      e.preventDefault();
      statusBox.hidden = true;
      const fd = new FormData(form);
      const description = (fd.get("description") || "").toString().trim();
      if (!description) return;

      const payload = {
        title: description.split(/\r?\n/).map(s => s.trim()).find(Boolean)?.slice(0, 80) || "Без заголовка",
        description,
        stepsToReproduce: (fd.get("stepsToReproduce") || "").toString().trim(),
        expectedResult: (fd.get("expectedResult") || "").toString().trim(),
        actualResult: "",
        environment: navigator.userAgent,
        severity: (fd.get("severity") || "Low").toString(),
        priority: (fd.get("priority") || "").toString(),
        projectId: Number(fd.get("projectId")),
      };

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        const created = await api("/api/Tickets", { method: "POST", body: JSON.stringify(payload) });
        statusBox.hidden = false;
        statusBox.className = "note ok";
        statusBox.textContent = `Тикет ${fmtId(created.id)} создан в статусе «Создан».`;
        form.reset();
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
        <div class="k">Репортёр</div><div class="v">${esc(t.reporter?.name || "—")}</div>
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

  let actionHtml = "";
  if (role === "Менеджер" && t.status === "Created") {
    actionHtml = `<div id="action-slot">${planCard(t)}</div>`;
  } else if (role === "Разработчик" && (t.status === "Assigned" || t.status === "Rework")) {
    actionHtml = `<div id="action-slot">${solutionCard(t)}</div>`;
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
      ${solutionsCard}
      ${solutionsCard ? '<div style="height:14px;"></div>' : ""}
      ${actionHtml}
    </section>`;

  const slot = $main.querySelector("#action-slot");
  if (slot) {
    if (role === "Менеджер") attachPlan(slot, t);
    else if (role === "Разработчик") attachSolution(slot, t);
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
            <option value="Medium" selected>Средний</option>
            <option value="High">Высокий</option>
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