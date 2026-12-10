import { api } from "../api.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtDate, fmtId, statusEl, prioEl } from "../utils.js";

export async function renderList({ status, title, crumb }) {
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