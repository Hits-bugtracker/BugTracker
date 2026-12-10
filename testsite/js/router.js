import { state, isLoggedIn } from "./state.js";
import { $main, $sidebar, $userPill, $appPage, $loginPage, $loginForm, $loginError, $registerSection, $loginSection } from "./dom.js";
import { esc } from "./utils.js";
import { renderList } from "./views/list.js";
import { renderCreate } from "./views/create.js";
import { renderDetail } from "./views/detail.js";

export function navItems() {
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

export function renderNav() {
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