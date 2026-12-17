import { state, isLoggedIn } from "./state.js";
import { $main, $sidebar, $userPill, $appPage, $loginPage, $loginForm, $loginError, $registerSection, $loginSection } from "./dom.js";
import { esc } from "./utils.js";
import { api } from "./api.js";
import { getMyProjectsCache, setMyProjectsCache, invalidateMyProjects } from "./my-projects.js";
import { renderList, renderDevDashboard } from "./views/list.js";
import { renderCreate, renderCreateProject } from "./views/create.js";
import { renderDetail, renderReplan, renderReopen, renderProjectDetail } from "./views/detail.js";

export function navItems() {
  const role = state.user?.role;
  if (role === "Тестировщик") return [
    { href: "#/new", label: "Создать тикет", tag: "Основной" },
    { href: "#/review", label: "Проверить решение", tag: "Основной" },
    { href: "#/closed", label: "Реестр закрытых", tag: "Искл." },
  ];
  if (role === "Менеджер") return [
    { href: "#/projects", label: "Вести проекты", tag: "Основной" },
    { href: "#/new", label: "Создать тикет", tag: "Основной" },
    { href: "#/planning", label: "Спланировать тикет", tag: "Основной" },
    { href: "#/review", label: "Проверить решение", tag: "Основной" },
  ];
  if (role === "Разработчик") return [
    { href: "#/work", label: "Мои тикеты", tag: "Основной" },
  ];
  return [{ href: "#/tickets", label: "Все тикеты", tag: null }];
}

function renderProjectsSlot(projects) {
  const slot = $sidebar.querySelector("#side-projects");
  if (!slot) return;
  if (!projects.length) {
    slot.innerHTML = `
      <div class="side-label" style="margin-top:14px;">Мои проекты</div>
      <div class="side-empty">Пока нет проектов</div>`;
    return;
  }
  const current = location.hash || "";
  slot.innerHTML =
    `<div class="side-label" style="margin-top:14px;">Мои проекты</div>` +
    projects.map(p => {
      const archived = p.isArchived || p.status === "В архиве";
      const href = `#/projects/${p.id}`;
      const active = current === href || current.startsWith(href + "/");
      return `<a class="side-project${archived ? " is-archived" : ""}${active ? " is-active" : ""}" href="${href}" title="${esc(p.name)}">
        <span class="side-project__mark" aria-hidden="true"></span>
        <span class="side-project__name">${esc(p.name)}</span>
      </a>`;
    }).join("");
}

async function loadMyProjects() {
  const uid = Number(state.user?.userId);
  if (!uid) {
    invalidateMyProjects();
    renderProjectsSlot([]);
    return;
  }
  try {
    // Кэш только своего userId; API — только проекты, где пользователь участник
    let projects = getMyProjectsCache(uid);
    if (!projects) {
      projects = await api("/api/Projects") || [];
      setMyProjectsCache(uid, projects);
    }
    renderProjectsSlot(projects);
  } catch {
    renderProjectsSlot([]);
  }
}

export function renderNav() {
  const current = location.hash || "";
  $sidebar.innerHTML =
    `<div class="side-label">Варианты использования</div>` +
    navItems().map(it => {
      const active = current === it.href || (it.href !== "#/" && current.startsWith(it.href + "/"));
      return `<a class="side-item${active ? " active" : ""}" href="${it.href}">
        <span class="dot"></span>
        <span>${esc(it.label)}</span>
        ${it.tag ? `<span class="tag">${esc(it.tag)}</span>` : ""}
      </a>`;
    }).join("") +
    `<div id="side-projects"><div class="side-label" style="margin-top:14px;">Мои проекты</div><div class="side-empty">Загрузка…</div></div>`;
  loadMyProjects();
}

export function showLogin() {
  $appPage.hidden = true;
  $loginPage.hidden = false;
  $registerSection.hidden = true;
  $loginSection.hidden = false;
  $loginForm.reset();
  $loginError.hidden = true;
}

export function showApp() {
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

export function parseHash() {
  const raw = (location.hash || "").slice(1);
  const [path, query] = raw.split("?");
  return { path: path || "/", params: new URLSearchParams(query || "") };
}

export async function renderRoute() {
  if (!isLoggedIn()) { showLogin(); return; }
  const { path, params } = parseHash();
  const role = state.user.role;

  // Маршруты Менеджера
  if (role === "Менеджер") {
    if (path === "/planning") {
      return renderList({
        title: "Спланировать тикет",
        crumb: "Спланировать тикет",
        isManager: true,
        initialTab: params.get("tab") || "to_plan",
      });
    }
    if (path === "/projects") return renderList({ title: "Вести проекты", crumb: "Вести проекты", isProjects: true });
    if (path === "/projects/new") return renderCreateProject();
    if (path === "/deadlines") { location.hash = "#/planning?tab=overdue"; return; }
    if (path.startsWith("/replan/")) return renderReplan(Number(path.split("/")[2]));
    if (path === "/closed-bugs") { location.hash = "#/planning?tab=closed"; return; }
  }

  // Маршруты Разработчика
  if (path === "/work") return renderDevDashboard();
  if (path === "/rework") return renderList({ status: "Rework", title: "На доработке", crumb: "На доработке" });

  // Маршруты Тестировщика и общие
  if (path === "/new") return renderCreate();
  if (path === "/review") return renderList({ status: "OnReview", title: "Проверить решение бага", crumb: "Проверить решение" });
  if (path === "/closed") return renderList({ status: "Closed", title: "Реестр закрытых", crumb: "Реестр закрытых" });
  if (path.startsWith("/reopen/")) return renderReopen(Number(path.split("/")[2]));
  if (path === "/tickets") return renderList({ status: params.get("status") || "", title: "Все тикеты", crumb: "Все тикеты" });
  if (path.startsWith("/projects/") && path !== "/projects/new") {
    const pid = Number(path.split("/")[2]);
    if (Number.isFinite(pid) && pid > 0) {
      return renderProjectDetail(pid, { openEdit: params.get("edit") === "1" });
    }
  }

  const m = path.match(/^\/tickets\/(\d+)$/);
  if (m) return renderDetail(Number(m[1]));

  $main.innerHTML = `<section class="screen"><div class="note">Страница не найдена.</div></section>`;
}
