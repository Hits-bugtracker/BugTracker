import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtDate, fmtId, statusEl, prioEl, formatMembers, ticketWord, groupTicketsByProject } from "../utils.js";
import { SEVERITY_LABELS } from "../config.js";

const severityEl = s => s
  ? `<span class="prio ${s === "High" ? "high" : s === "Medium" ? "medium" : "low"}">${esc(SEVERITY_LABELS[s] || s)}</span>`
  : `<span style="color:var(--ink-4);">—</span>`;

export async function renderList({ status, title, crumb, isManager, isProjects }) {
  $crumb.textContent = crumb;
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    if (isProjects) {
      const renderProjectsTable = async () => {
        const projects = await api("/api/Projects") || [];
        $main.innerHTML = `
          <section class="screen">
            <div class="screen-head">
              <div class="screen-head-row">
                <div>
                  <div class="eyebrow">Основной сценарий</div>
                  <h1>Вести проекты</h1>
                  <div class="sub">Актор: Менеджер</div>
                </div>
                <a class="btn btn-primary" href="#/projects/new">+ Создать проект</a>
              </div>
            </div>
            <div class="table-wrap">
              <table class="table">
                <thead>
                  <tr>
                    <th style="width:90px;">ID</th>
                    <th>Название</th>
                    <th style="width:120px;">Статус</th>
                    <th>Репозиторий</th>
                    <th>Участники</th>
                    <th style="width:190px;text-align:right;"></th>
                  </tr>
                </thead>
                <tbody>
                  ${projects.length ? projects.map(p => {
                    const isArchived = p.status === "В архиве" || p.isArchived;
                    const members = formatMembers(p.members);
                    return `
                      <tr class="clickable" data-id="${p.id}">
                        <td class="id">PRJ-${String(p.id).padStart(2, "0")}</td>
                        <td class="title">${esc(p.name)}</td>
                        <td><span class="st ${isArchived ? "rework" : "closed"}">${isArchived ? "В архиве" : "Активен"}</span></td>
                        <td>${p.repo ? `<span class="mono">${esc(p.repo)}</span>` : "—"}</td>
                        <td>${esc(members)}</td>
                        <td style="text-align:right;white-space:nowrap;">
                          <a class="btn btn-sm" href="#/projects/${p.id}" style="margin-right:6px;">Открыть</a>
                          <button class="btn btn-sm ${isArchived ? "" : "btn-danger"} js-archive" data-id="${p.id}">
                            ${isArchived ? "Вернуть" : "Архивировать"}
                          </button>
                        </td>
                      </tr>`;
                  }).join("") : `<tr class="empty-row"><td colspan="6">Проектов пока нет</td></tr>`}
                </tbody>
              </table>
            </div>
            <div class="note" style="margin-top:16px;">
              <span>ⓘ <b>Альтернативный поток «Архивирование».</b> Проект с тикетами не удаляется — только архивируется.</span>
            </div>
          </section>`;

        $main.querySelectorAll("tr.clickable").forEach(tr => {
          tr.addEventListener("click", e => {
            if (e.target.closest("a, button")) return;
            location.hash = `#/projects/${tr.dataset.id}`;
          });
        });

        $main.querySelectorAll(".js-archive").forEach(btn => {
          btn.addEventListener("click", async () => {
            btn.disabled = true;
            try {
              await api(`/api/Projects/${btn.dataset.id}/archive`, { method: "PUT" });
              await renderProjectsTable();
            } catch (err) {
              alert("Не удалось изменить статус проекта: " + err.message);
              btn.disabled = false;
            }
          });
        });
      };

      await renderProjectsTable();
      return;
    }
    if (isManager) {
      const tickets = await api("/api/Tickets") || [];
      let activeTab = "to_plan";

      const ticketRow = (t) => `
        <tr class="clickable" data-id="${t.id}">
          <td class="id">${fmtId(t.id)}</td>
          <td class="title">${esc(t.title)}</td>
          <td>${prioEl(t.priority)}</td>
          <td>${severityEl(t.severity)}</td>
          <td>${esc(t.assignee?.name || "—")}</td>
          <td>${statusEl(t.status)}</td>
          <td style="text-align:right;">
            <a class="btn btn-sm" href="#/tickets/${t.id}">${t.status === "Created" ? "Спланировать →" : "Открыть →"}</a>
          </td>
        </tr>`;

      const renderManagerView = () => {
        const toPlan = tickets.filter(t => t.status === "Created");
        const assigned = tickets.filter(t => t.status !== "Created" && t.status !== "Closed");
        const list = activeTab === "to_plan" ? toPlan : activeTab === "assigned" ? assigned : tickets;
        const groups = groupTicketsByProject(list);

        const blocks = list.length
          ? groups.map(g => `
              <div class="project-block">
                <div class="project-block__head">
                  <div>
                    <div class="project-block__label">Проект</div>
                    <h3>${esc(g.name)}</h3>
                  </div>
                  <div class="project-block__meta">
                    <span class="mono">PRJ-${String(g.id).padStart(2, "0")}</span>
                    <span class="project-block__count">${g.tickets.length} ${ticketWord(g.tickets.length)}</span>
                  </div>
                </div>
                <div class="table-wrap project-block__table">
                  <table class="table">
                    <thead>
                      <tr>
                        <th style="width:90px;">ID</th>
                        <th>Название</th>
                        <th style="width:110px;">Приоритет</th>
                        <th style="width:120px;">Критичность</th>
                        <th style="width:150px;">Ответственный</th>
                        <th style="width:130px;">Статус</th>
                        <th style="width:150px;text-align:right;"></th>
                      </tr>
                    </thead>
                    <tbody>
                      ${g.tickets.map(ticketRow).join("")}
                    </tbody>
                  </table>
                </div>
              </div>`)
            .join("")
          : `<div class="table-wrap"><table class="table"><tbody><tr class="empty-row"><td>В этой вкладке нет тикетов</td></tr></tbody></table></div>`;

        $main.innerHTML = `
          <section class="screen">
            <div class="screen-head">
              <div class="screen-head-row">
                <div>
                  <div class="eyebrow">Основной сценарий</div>
                  <h1>Спланировать тикет</h1>
                  <div class="sub">Актор: Менеджер · Тикеты сгруппированы по проектам</div>
                </div>
              </div>
            </div>

            <div class="tabs">
              <a class="tab ${activeTab === "to_plan" ? "is-active" : ""}" href="#" data-tab="to_plan">
                К планированию <span class="tab-count">${toPlan.length}</span>
              </a>
              <a class="tab ${activeTab === "assigned" ? "is-active" : ""}" href="#" data-tab="assigned">
                Назначенные <span class="tab-count">${assigned.length}</span>
              </a>
              <a class="tab ${activeTab === "all" ? "is-active" : ""}" href="#" data-tab="all">
                Все <span class="tab-count">${tickets.length}</span>
              </a>
            </div>

            <div class="project-blocks">${blocks}</div>
          </section>`;

        $main.querySelectorAll(".tab").forEach(el => {
          el.addEventListener("click", e => {
            e.preventDefault();
            activeTab = el.dataset.tab;
            renderManagerView();
          });
        });

        $main.querySelectorAll("tr.clickable").forEach(tr => {
          tr.addEventListener("click", e => {
            if (e.target.closest("a")) return;
            location.hash = `#/tickets/${tr.dataset.id}`;
          });
        });
      };

      renderManagerView();
      return;
    }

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
        { label: "Проект", width: 140, render: t => esc(t.project?.name || "—") },
        { label: "Приоритет", width: 110, render: t => prioEl(t.priority) },
        { label: "Статус", width: 140, render: t => statusEl(t.status) },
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
              <div class="eyebrow">${status === "Closed" || status === "Rework" ? "Исключительный сценарий" : "Основной сценарий"}</div>
              <h1>${esc(title)}</h1>
              <div class="sub">${status === "OnReview" ? "Тикеты в статусе «На проверке»" : `Найдено: ${tickets.length}`}</div>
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
export async function renderDevDashboard() {
  $crumb.textContent = "Мои тикеты";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const all = await api("/api/Tickets") || [];
    const uid = Number(state.user?.userId);
    const myTickets = uid
      ? all.filter(t => Number(t.assigneeId ?? t.assignee?.id) === uid)
      : all;
    let filter = "active";

    const ticketRow = (t) => `
      <tr class="clickable" data-id="${t.id}">
        <td class="id">${fmtId(t.id)}</td>
        <td class="title">${esc(t.title)}</td>
        <td>${prioEl(t.priority)}</td>
        <td>${statusEl(t.status)}</td>
        <td style="text-align:right;"><a class="btn btn-sm" href="#/tickets/${t.id}">Открыть →</a></td>
      </tr>`;

    const renderView = () => {
      const rework = myTickets.filter(t => t.status === "Rework");
      const assigned = myTickets.filter(t => t.status === "Assigned");
      const inProgress = myTickets.filter(t => t.status === "InProgress");
      const onReview = myTickets.filter(t => t.status === "OnReview");
      const active = myTickets.filter(t => ["Rework", "Assigned", "InProgress", "OnReview"].includes(t.status));

      const map = { active, Rework: rework, Assigned: assigned, InProgress: inProgress, OnReview: onReview };
      const shown = map[filter] || active;
      const groups = groupTicketsByProject(shown);

      const blocks = shown.length
        ? groups.map(g => `
            <div class="project-block">
              <div class="project-block__head">
                <div>
                  <div class="project-block__label">Проект</div>
                  <h3>${esc(g.name)}</h3>
                </div>
                <div class="project-block__meta">
                  <span class="mono">PRJ-${String(g.id).padStart(2, "0")}</span>
                  <span class="project-block__count">${g.tickets.length} ${ticketWord(g.tickets.length)}</span>
                </div>
              </div>
              <div class="table-wrap project-block__table">
                <table class="table">
                  <thead>
                    <tr>
                      <th style="width:90px;">ID</th>
                      <th>Название</th>
                      <th style="width:110px;">Приоритет</th>
                      <th style="width:140px;">Статус</th>
                      <th style="width:120px;text-align:right;"></th>
                    </tr>
                  </thead>
                  <tbody>${g.tickets.map(ticketRow).join("")}</tbody>
                </table>
              </div>
            </div>`)
          .join("")
        : `<div class="table-wrap"><table class="table"><tbody><tr class="empty-row"><td>Нет тикетов в выбранной категории</td></tr></tbody></table></div>`;

      $main.innerHTML = `
        <section class="screen">
          <div class="screen-head">
            <div class="eyebrow">Основной сценарий</div>
            <h1>Мои тикеты</h1>
            <div class="sub">Актор: Разработчик · Тикеты сгруппированы по проектам</div>
          </div>

          <div class="stat-grid">
            <div class="stat-card">
              <div class="stat-card__label">На доработке</div>
              <div class="stat-card__val">${rework.length}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">Назначено</div>
              <div class="stat-card__val">${assigned.length}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">В работе</div>
              <div class="stat-card__val">${inProgress.length}</div>
            </div>
            <div class="stat-card">
              <div class="stat-card__label">На проверке</div>
              <div class="stat-card__val">${onReview.length}</div>
            </div>
          </div>

          <div class="tabs">
            <a class="tab ${filter === "active" ? "is-active" : ""}" href="#" data-filter="active">Все активные <span class="tab-count">${active.length}</span></a>
            <a class="tab ${filter === "Rework" ? "is-active" : ""}" href="#" data-filter="Rework">На доработке <span class="tab-count">${rework.length}</span></a>
            <a class="tab ${filter === "Assigned" ? "is-active" : ""}" href="#" data-filter="Assigned">Назначен <span class="tab-count">${assigned.length}</span></a>
            <a class="tab ${filter === "InProgress" ? "is-active" : ""}" href="#" data-filter="InProgress">В работе <span class="tab-count">${inProgress.length}</span></a>
            <a class="tab ${filter === "OnReview" ? "is-active" : ""}" href="#" data-filter="OnReview">На проверке <span class="tab-count">${onReview.length}</span></a>
          </div>

          <div class="project-blocks">${blocks}</div>
        </section>`;

      $main.querySelectorAll("[data-filter]").forEach(el => {
        el.addEventListener("click", e => {
          e.preventDefault();
          filter = el.dataset.filter;
          renderView();
        });
      });

      $main.querySelectorAll("tr.clickable").forEach(tr => {
        tr.addEventListener("click", e => {
          if (e.target.closest("a")) return;
          location.hash = `#/tickets/${tr.dataset.id}`;
        });
      });
    };

    renderView();
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не удалось загрузить: ${esc(err.message)}</div></section>`;
  }
}

export async function renderOverdueList() {
  $crumb.textContent = "Контроль дедлайнов";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;
  try {
    const tickets = await api("/api/Tickets") || [];
    const now = new Date();
    const overdue = tickets.filter(t => t.deadline && t.status !== "Closed" && new Date(t.deadline) < now);

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="eyebrow">Реактивный сценарий</div>
          <h1>Контроль просроченного дедлайна</h1>
          <div class="sub">Периодическая проверка · признак «Просрочен» вычисляется автоматически</div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th style="width:90px;">ID</th>
                <th>Название</th>
                <th style="width:160px;">Ответственный</th>
                <th style="width:150px;">Дедлайн</th>
                <th style="width:130px;">Признак</th>
                <th style="width:160px;text-align:right;"></th>
              </tr>
            </thead>
            <tbody>
              ${overdue.length ? overdue.map(t => `
                <tr class="clickable" data-id="${t.id}">
                  <td class="id">${fmtId(t.id)}</td>
                  <td class="title">${esc(t.title)}</td>
                  <td>${esc(t.assignee?.name || "—")}</td>
                  <td style="color:var(--rose);font-weight:500;">${fmtDate(t.deadline)}</td>
                  <td><span class="st overdue">Просрочен</span></td>
                  <td style="text-align:right;"><a class="btn btn-primary btn-sm" href="#/replan/${t.id}">Перепланировать</a></td>
                </tr>
              `).join("") : `<tr class="empty-row"><td colspan="6">Нет просроченных тикетов</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`;

    $main.querySelectorAll("tr.clickable").forEach(tr => {
      tr.addEventListener("click", e => {
        if (e.target.closest("a")) return;
        location.hash = `#/replan/${tr.dataset.id}`;
      });
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не удалось загрузить: ${esc(err.message)}</div></section>`;
  }
}

export async function renderClosedBugsList() {
  $crumb.textContent = "Повторно открыть баг";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;
  try {
    const tickets = await api("/api/Tickets?status=Closed") || [];
    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="eyebrow">Исключительный сценарий</div>
          <h1>Повторно открыть закрытый баг</h1>
          <div class="sub">Переход «Закрыт → В работе»</div>
        </div>
        <div class="table-wrap">
          <table class="table">
            <thead>
              <tr>
                <th style="width:90px;">ID</th>
                <th>Название</th>
                <th style="width:160px;">Разработчик</th>
                <th style="width:130px;">Статус</th>
                <th style="width:160px;text-align:right;"></th>
              </tr>
            </thead>
            <tbody>
              ${tickets.length ? tickets.map(t => `
                <tr class="clickable" data-id="${t.id}">
                  <td class="id">${fmtId(t.id)}</td>
                  <td class="title">${esc(t.title)}</td>
                  <td>${esc(t.assignee?.name || "—")}</td>
                  <td>${statusEl(t.status)}</td>
                  <td style="text-align:right;"><a class="btn btn-sm" href="#/reopen/${t.id}">Открыть заново →</a></td>
                </tr>
              `).join("") : `<tr class="empty-row"><td colspan="5">Нет закрытых багов</td></tr>`}
            </tbody>
          </table>
        </div>
      </section>`;

    $main.querySelectorAll("tr.clickable").forEach(tr => {
      tr.addEventListener("click", e => {
        if (e.target.closest("a")) return;
        location.hash = `#/reopen/${tr.dataset.id}`;
      });
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не удалось загрузить: ${esc(err.message)}</div></section>`;
  }
}
