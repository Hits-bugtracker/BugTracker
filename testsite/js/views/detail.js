import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtDate, fmtId, statusEl, prioEl, formatMembersHtml, ticketBugDetailsHtml } from "../utils.js";
import { STATUS_LABELS, SEVERITY_LABELS } from "../config.js";
import { invalidateMyProjects } from "../my-projects.js";

const severityBadge = s => s
  ? `<span class="prio ${s === "High" ? "high" : s === "Medium" ? "medium" : "low"}">${esc(SEVERITY_LABELS[s] || s)}</span>`
  : "—";

function memberUser(m) {
  return m?.user || m;
}

function projectDevs(project) {
  return (project?.members || [])
    .map(memberUser)
    .filter(u => u && u.role === "Разработчик");
}

export async function renderProjectDetail(id, { openEdit = false } = {}) {
  $crumb.textContent = `PRJ-${String(id).padStart(2, "0")}`;
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const [project, tickets, users] = await Promise.all([
      api(`/api/Projects/${id}`),
      api("/api/Tickets"),
      state.user?.role === "Менеджер" ? api("/api/Users").catch(() => []) : Promise.resolve([]),
    ]);
    if (!project) {
      $main.innerHTML = `<section class="screen"><div class="note err">Проект не найден</div></section>`;
      return;
    }

    const projectTickets = (tickets || []).filter(t => Number(t.projectId) === Number(id));
    const membersHtml = formatMembersHtml(project.members);
    const isArchived = project.status === "В архиве" || project.isArchived;
    const isManager = state.user?.role === "Менеджер";
    const isDeveloper = state.user?.role === "Разработчик";
    const meId = Number(state.user?.userId);
    const memberIds = new Set(
      (project.members || []).map(m => Number(m.userId ?? m.user?.id)).filter(Boolean)
    );

    const groups = [
      { role: "Менеджер", title: "Менеджеры" },
      { role: "Тестировщик", title: "Тестировщики" },
      { role: "Разработчик", title: "Разработчики" },
    ];

    const editMembersHtml = groups.map(({ role, title }) => {
      const list = (users || []).filter(u => u.role === role);
      const items = list.length
        ? list.map(u => {
            const isMe = Number(u.id) === meId;
            const checked = memberIds.has(Number(u.id)) || isMe ? "checked" : "";
            const locked = isMe ? "disabled" : "";
            return `<label class="member-pick__item">
              <input type="checkbox" name="memberIds" value="${u.id}" data-role="${esc(role)}" ${checked} ${locked}>
              <span>${esc(u.name)}${isMe ? " (вы)" : ""}</span>
            </label>`;
          }).join("")
        : `<div class="member-pick__empty">Нет пользователей</div>`;
      return `<div class="member-pick__group">
        <div class="member-pick__title"><span>${title}</span><span class="member-pick__count">${list.length}</span></div>
        <div class="member-pick__list">${items}</div>
      </div>`;
    }).join("");

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Проект · PRJ-${String(project.id).padStart(2, "0")}</div>
              <h1>${esc(project.name)}</h1>
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              ${isManager ? `<button class="btn btn-sm js-toggle-edit" type="button">Редактировать</button>
              <button class="btn btn-sm ${isArchived ? "" : "btn-danger"} js-archive" type="button">${isArchived ? "Вернуть из архива" : "Архивировать"}</button>
              <a class="btn" href="#/projects">← К списку проектов</a>` : `<a class="btn" href="javascript:history.back()">← Назад</a>`}
            </div>
          </div>
        </div>
        <div class="detail-grid${!isDeveloper ? "" : " detail-grid--single"}">
          ${!isDeveloper ? `
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Тикеты проекта</h3><span class="meta">${projectTickets.length}</span></div>
              <div class="table-wrap" style="border:none;box-shadow:none;">
                <table class="table">
                  <thead><tr><th>ID</th><th>Название</th><th>Статус</th><th></th></tr></thead>
                  <tbody>
                    ${projectTickets.length ? projectTickets.map(t => `
                      <tr class="clickable" onclick="location.hash='#/tickets/${t.id}'">
                        <td class="id">${fmtId(t.id)}</td>
                        <td class="title">${esc(t.title)}</td>
                        <td>${statusEl(t.status)}</td>
                        <td style="text-align:right;"><a class="btn btn-sm" href="#/tickets/${t.id}">Открыть →</a></td>
                      </tr>
                    `).join("") : `<tr class="empty-row"><td colspan="4">В проекте пока нет баг-репортов</td></tr>`}
                  </tbody>
                </table>
              </div>
            </div>
          </div>` : ""}
          <div class="detail-right">
            <div class="card" id="project-view">
              <div class="card-head"><h3>Параметры проекта</h3></div>
              <div class="kv">
                <div class="k">Статус</div><div class="v"><span class="st ${isArchived ? "rework" : "closed"}">${isArchived ? "В архиве" : "Активен"}</span></div>
                <div class="k">Репозиторий</div><div class="v">${project.repo ? `<a class="mono" href="${esc(project.repo)}" target="_blank" rel="noopener">${esc(project.repo)}</a>` : "—"}</div>
                <div class="k">Ссылка</div><div class="v">${project.link ? `<a class="mono" href="${esc(project.link)}" target="_blank" rel="noopener">${esc(project.link)}</a>` : "—"}</div>
                <div class="k">Описание</div><div class="v">${project.description ? esc(project.description) : "—"}</div>
                <div class="k members-k">
                  <span>Участники</span>
                  ${isManager ? `<button class="members-cell__btn members-cell__btn--add js-add-members" type="button" title="Добавить участников" aria-label="Добавить участников">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M12 5v14M5 12h14"/>
                    </svg>
                  </button>` : ""}
                </div>
                <div class="v members-v">${membersHtml}</div>
              </div>
            </div>
            ${isManager ? `
            <div class="card member-pick-card" id="project-edit" hidden>
              <div class="card-head"><h3>Редактирование</h3></div>
              <form id="edit-project-form">
                <div class="field">
                  <label>Название <span class="req">*</span></label>
                  <input type="text" name="name" required value="${esc(project.name)}">
                </div>
                <div class="field">
                  <label>Описание <span class="opt">опц.</span></label>
                  <textarea name="description">${esc(project.description || "")}</textarea>
                </div>
                <div class="field">
                  <label>Репозиторий <span class="opt">опц.</span></label>
                  <input type="text" name="repo" value="${esc(project.repo || "")}" placeholder="https://github.com/...">
                </div>
                <div class="field">
                  <label>Ссылка <span class="opt">опц.</span></label>
                  <input type="text" name="link" value="${esc(project.link || "")}" placeholder="https://…">
                </div>
                <div class="field">
                  <label>Участники</label>
                  <div class="member-pick">${editMembersHtml}</div>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit">Сохранить</button>
                  <button class="btn js-cancel-edit" type="button">Отмена</button>
                </div>
                <div id="edit-proj-status" class="note err" hidden style="margin-top:12px;"></div>
              </form>
            </div>` : ""}
          </div>
        </div>
      </section>`;

    const archiveBtn = $main.querySelector(".js-archive");
    if (archiveBtn) {
      archiveBtn.addEventListener("click", async () => {
        if (!confirm(isArchived ? "Вернуть проект из архива?" : "Архивировать проект?")) return;
        archiveBtn.disabled = true;
        try {
          await api(`/api/Projects/${id}/archive`, { method: "PUT" });
          invalidateMyProjects();
          await renderProjectDetail(id);
        } catch (err) {
          alert("Не удалось изменить статус: " + err.message);
          archiveBtn.disabled = false;
        }
      });
    }

    const viewCard = $main.querySelector("#project-view");
    const editCard = $main.querySelector("#project-edit");
    const toggleEdit = $main.querySelector(".js-toggle-edit");
    const cancelEdit = $main.querySelector(".js-cancel-edit");
    const showEdit = () => {
      if (!editCard || !viewCard) return;
      editCard.hidden = false;
      viewCard.hidden = true;
      if (toggleEdit) toggleEdit.hidden = true;
    };
    const hideEdit = () => {
      if (!editCard || !viewCard) return;
      editCard.hidden = true;
      viewCard.hidden = false;
      if (toggleEdit) toggleEdit.hidden = false;
    };
    if (toggleEdit && editCard && viewCard) {
      toggleEdit.addEventListener("click", showEdit);
    }
    $main.querySelector(".js-add-members")?.addEventListener("click", showEdit);
    if (cancelEdit && editCard && viewCard && toggleEdit) {
      cancelEdit.addEventListener("click", hideEdit);
    }
    if (openEdit && isManager) showEdit();

    const editForm = $main.querySelector("#edit-project-form");
    if (editForm) {
      editForm.addEventListener("submit", async e => {
        e.preventDefault();
        const fd = new FormData(editForm);
        const errBox = $main.querySelector("#edit-proj-status");
        const btn = editForm.querySelector('button[type="submit"]');
        errBox.hidden = true;
        btn.disabled = true; btn.textContent = "Сохранение…";

        const memberIds = [...new Set([
          meId,
          ...[...editForm.querySelectorAll('input[name="memberIds"]:checked')]
            .map(el => Number(el.value))
            .filter(n => Number.isFinite(n) && n > 0),
        ])].filter(n => n > 0);

        try {
          await api(`/api/Projects/${id}`, {
            method: "PUT",
            body: JSON.stringify({
              name: (fd.get("name") || "").toString().trim(),
              description: (fd.get("description") || "").toString().trim(),
              repo: (fd.get("repo") || "").toString().trim(),
              link: (fd.get("link") || "").toString().trim(),
              memberIds,
            }),
          });
          invalidateMyProjects();
          await renderProjectDetail(id);
        } catch (err) {
          errBox.hidden = false;
          errBox.textContent = "Ошибка: " + err.message;
          btn.disabled = false; btn.textContent = "Сохранить";
        }
      });
    }
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Ошибка: ${esc(err.message)}</div></section>`;
  }
}

export async function renderReplan(id) {
  $crumb.textContent = "Перепланирование";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const t = await api(`/api/Tickets/${id}`);
    const project = t.projectId
      ? await api(`/api/Projects/${t.projectId}`).catch(() => null)
      : null;
    const devs = projectDevs(project);
    const audits = t.auditLogs || [];

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Альтернативный поток · ${fmtId(t.id)}</div>
              <h1>Перепланирование</h1>
              <div class="sub">${esc(t.title)}</div>
            </div>
            <a class="btn" href="#/planning?tab=overdue">← Назад</a>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Тикет</h3></div>
              <div class="kv">
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Разработчик</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Дедлайн</div><div class="v">${fmtDate(t.deadline)}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
              </div>
            </div>
          </div>
          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Новые параметры</h3></div>
              <form id="replan-form">
                <div class="field">
                  <label>Приоритет <span class="req">*</span></label>
                  <div class="segmented">
                    <label><input type="radio" name="priority" value="Low" ${t.priority === "Low" ? "checked" : ""}><span>Низкий</span></label>
                    <label><input type="radio" name="priority" value="Normal" ${!t.priority || t.priority === "Normal" ? "checked" : ""}><span>Обычный</span></label>
                    <label><input type="radio" name="priority" value="High" ${t.priority === "High" ? "checked" : ""}><span>Высокий</span></label>
                    <label><input type="radio" name="priority" value="Urgent" ${t.priority === "Urgent" ? "checked" : ""}><span>Срочный</span></label>
                  </div>
                </div>
                <div class="field">
                  <label>Основание приоритета <span class="req">*</span></label>
                  <textarea name="priorityReason" required>${esc(t.priorityReason || "")}</textarea>
                </div>
                <div class="field">
                  <label>Дедлайн <span class="req">*</span></label>
                  <input type="date" name="deadline" value="${t.deadline ? t.deadline.split("T")[0] : ""}" required>
                </div>
                <div class="field">
                  <label>Ответственный <span class="req">*</span></label>
                  <select name="assigneeId" required>
                    <option value="">— Из участников проекта —</option>
                    ${devs.map(u => `<option value="${u.id}" ${t.assigneeId === u.id ? "selected" : ""}>${esc(u.name)}</option>`).join("")}
                  </select>
                  ${!devs.length ? `<div class="hint">В проекте нет разработчиков-участников</div>` : ""}
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit" ${devs.length ? "" : "disabled"}>Сохранить</button>
                </div>
                <div id="replan-status" class="note err" hidden style="margin-top:12px;"></div>
              </form>
            </div>
          </div>
        </div>
      </section>`;

    $main.querySelector("#replan-form").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const statusBox = $main.querySelector("#replan-status");
      statusBox.hidden = true;
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        await api(`/api/Tickets/${t.id}/plan`, {
          method: "PUT",
          body: JSON.stringify({
            priority: fd.get("priority"),
            priorityReason: (fd.get("priorityReason") || "").toString().trim(),
            deadline: new Date(fd.get("deadline")).toISOString(),
            assigneeId: Number(fd.get("assigneeId") || t.assigneeId),
          }),
        });
        location.hash = "#/planning?tab=overdue";
      } catch (err) {
        statusBox.hidden = false;
        statusBox.textContent = "Ошибка: " + err.message;
        btn.disabled = false; btn.textContent = "Сохранить";
      }
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не найдено: ${esc(err.message)}</div></section>`;
  }
}

export async function renderDetail(id) {
  $crumb.textContent = fmtId(id);
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  let t;
  try { t = await api(`/api/Tickets/${id}`); }
  catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Не найдено: ${esc(err.message)}</div></section>`;
    return;
  }

  const role = state.user.role;

  // OnReview — та же проверка решения, что у тестировщика (не экран планирования)
  if (role === "Менеджер" && t.status !== "OnReview") {
    const project = t.projectId
      ? await api(`/api/Projects/${t.projectId}`).catch(() => null)
      : null;
    const devs = projectDevs(project);
    const isPlanned = t.status !== "Created";

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Планирование · ${fmtId(t.id)}</div>
              <h1>Назначение и параметры</h1>
            </div>
            <a class="btn" href="#/planning">← К реестру</a>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Баг-репорт</h3><span class="meta">${esc(t.author?.name || "от тестировщика")}</span></div>
              <div class="kv">
                <div class="k">Тикет</div><div class="v"><b>${esc(t.title || fmtId(t.id))}</b></div>
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Критичность</div><div class="v">${severityBadge(t.severity)}</div>
                <div class="k">Приоритет</div><div class="v">${prioEl(t.priority)}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
                <div class="k">Автор</div><div class="v">${esc(t.author?.name || "—")}</div>
                <div class="k">Исполнитель</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Дедлайн</div><div class="v">${fmtDate(t.deadline)}</div>
                <div class="k">Создан</div><div class="v">${fmtDate(t.createdAt)}</div>
              </div>
              <div class="divider"></div>
              ${ticketBugDetailsHtml(t)}
            </div>
          </div>

          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Параметры</h3><span class="meta">${isPlanned ? "Перепланирование" : "Назначение"}</span></div>
              <form id="plan-form">
                <div class="field">
                  <label>Приоритет <span class="req">*</span></label>
                  <div class="segmented">
                    <label><input type="radio" name="priority" value="Low" ${t.priority === "Low" ? "checked" : ""}><span>Низкий</span></label>
                    <label><input type="radio" name="priority" value="Normal" ${!t.priority || t.priority === "Normal" ? "checked" : ""}><span>Обычный</span></label>
                    <label><input type="radio" name="priority" value="High" ${t.priority === "High" ? "checked" : ""}><span>Высокий</span></label>
                    <label><input type="radio" name="priority" value="Urgent" ${t.priority === "Urgent" ? "checked" : ""}><span>Срочный</span></label>
                  </div>
                </div>

                <div class="field">
                  <label>Основание приоритета <span class="req">*</span></label>
                  <textarea name="priorityReason" required placeholder="Обоснуйте выбор приоритета">${esc(t.priorityReason || "")}</textarea>
                </div>
                <div class="field">
                  <label>Плановый дедлайн <span class="req">*</span></label>
                  <input type="date" name="deadline" value="${t.deadline ? t.deadline.split("T")[0] : ""}" required>
                  <div class="hint">· ВИ «Указать дедлайн»</div>
                </div>
                <div class="field">
                  <label>Ответственный <span class="req">*</span></label>
                  <select name="assigneeId" required>
                    <option value="">— Из участников проекта —</option>
                    ${devs.map(u => `<option value="${u.id}" ${t.assigneeId === u.id ? "selected" : ""}>${esc(u.name)}</option>`).join("")}
                  </select>
                  ${!devs.length ? `<div class="hint">В проекте нет разработчиков-участников</div>` : ""}
                </div>
                <div class="field">
                  <label>Получатели <span class="opt">опц.</span></label>
                  <input type="text" name="recipients" placeholder="Кому отправить уведомление">
                  <div class="hint">· ВИ «Указать получателей»</div>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit" ${devs.length ? "" : "disabled"}>${isPlanned ? "Сохранить" : "Назначить"}</button>
                  <a class="btn" href="#/planning">Отмена</a>
                  <button class="btn btn-danger-solid" type="button" id="close-ticket-btn">Закрыть тикет</button>
                </div>
                <div id="plan-status" class="note err" hidden style="margin-top:12px;"></div>
              </form>
            </div>
            <div class="note">
              <span>ⓘ <b>Переход «Создан → Назначен»</b> возможен только при заполненных: проект, описание, критичность, приоритет, основание, ответственный.</span>
            </div>
          </div>
        </div>
      </section>`;

    $main.querySelector("#close-ticket-btn")?.addEventListener("click", async () => {
      const statusBox = $main.querySelector("#plan-status");
      const btn = $main.querySelector("#close-ticket-btn");
      statusBox.hidden = true;
      btn.disabled = true; btn.textContent = "Закрытие…";
      try {
        await api(`/api/Tickets/${t.id}/close`, { method: "POST" });
        location.hash = "#/planning";
      } catch (err) {
        statusBox.hidden = false;
        statusBox.textContent = "Ошибка: " + err.message;
        btn.disabled = false; btn.textContent = "Закрыть тикет";
      }
    });

    $main.querySelector("#plan-form").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const statusBox = $main.querySelector("#plan-status");
      statusBox.hidden = true;

      const payload = {
        priority: fd.get("priority"),
        priorityReason: (fd.get("priorityReason") || "").toString().trim(),
        deadline: new Date(fd.get("deadline")).toISOString(),
        assigneeId: Number(fd.get("assigneeId")),
      };

      if (!payload.priorityReason || !payload.assigneeId) {
        statusBox.hidden = false;
        statusBox.textContent = "Заполните основание приоритета и выберите ответственного.";
        return;
      }

      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        await api(`/api/Tickets/${t.id}/plan`, { method: "PUT", body: JSON.stringify(payload) });
        location.hash = "#/planning";
      } catch (err) {
        statusBox.hidden = false;
        statusBox.textContent = "Ошибка: " + err.message;
        btn.disabled = false; btn.textContent = isPlanned ? "Сохранить" : "Назначить";
      }
    });
    return;
  }

  if (role === "Разработчик") {
    const canWork = t.status === "InProgress" || t.status === "Rework";
    const isAssigned = t.status === "Assigned";
    const repo = t.project?.repo || "";
    const link = t.project?.link || "";

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Исправление · ${fmtId(t.id)}</div>
              <h1>Работа над багом</h1>
              <div class="sub">${esc(t.project?.name || "—")} · Дедлайн: ${fmtDate(t.deadline)} · ${statusEl(t.status)}</div>
            </div>
            <a class="btn" href="#/work">← К списку</a>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Баг</h3><span class="meta">${prioEl(t.priority)}</span></div>
              <div class="kv">
                <div class="k">Тикет</div><div class="v"><b>${esc(t.title || fmtId(t.id))}</b></div>
                <div class="k">Критичность</div><div class="v">${severityBadge(t.severity)}</div>
                <div class="k">Автор</div><div class="v">${esc(t.author?.name || "—")}</div>
                <div class="k">Создан</div><div class="v">${fmtDate(t.createdAt)}</div>
              </div>
              <div class="divider"></div>
              ${ticketBugDetailsHtml(t)}
              ${isAssigned ? `<div class="divider"></div><button class="btn btn-primary" id="start-work-btn" type="button">Принять в работу</button>` : ""}
            </div>
            <div class="card">
              <div class="card-head"><h3>Репозиторий проекта</h3></div>
              <div class="kv">
                <div class="k">Репозиторий</div>
                <div class="v">${repo ? `<a class="mono" href="${esc(repo)}" target="_blank" rel="noopener">${esc(repo)}</a>` : "—"}</div>
                <div class="k">Ссылка</div>
                <div class="v">${link ? `<a class="mono" href="${esc(link)}" target="_blank" rel="noopener">${esc(link)}</a>` : "—"}</div>
              </div>
            </div>
          </div>

          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Решение</h3><span class="meta">${STATUS_LABELS[t.status] || t.status}</span></div>
              <form id="solution-form">
                <div class="field">
                  <label>Описание решения <span class="req">*</span></label>
                  <textarea name="description" required ${!canWork ? "disabled" : ""} placeholder="Опишите внесённые исправления"></textarea>
                </div>
                <div class="field">
                  <label>Коммит <span class="req">*</span></label>
                  <input type="text" name="commitLink" required ${!canWork ? "disabled" : ""} placeholder="abc1234">
                </div>
                <div class="field">
                  <label>Релиз <span class="req">*</span></label>
                  <input type="text" name="release" required ${!canWork ? "disabled" : ""} placeholder="v1.0.5">
                </div>
                ${isAssigned ? `<div class="note" style="margin-bottom:12px;">Сначала примите тикет в работу.</div>` : ""}
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit" ${!canWork ? "disabled" : ""}>Передать на проверку</button>
                </div>
                <div id="sol-status" class="note err" hidden style="margin-top:12px;"></div>
              </form>
            </div>
          </div>
        </div>
      </section>`;

    const startBtn = $main.querySelector("#start-work-btn");
    if (startBtn) {
      startBtn.addEventListener("click", async () => {
        startBtn.disabled = true; startBtn.textContent = "Принятие…";
        try {
          await api(`/api/Tickets/${t.id}/start`, { method: "POST" });
          await renderDetail(t.id);
        } catch (err) {
          alert("Ошибка: " + err.message);
          startBtn.disabled = false; startBtn.textContent = "Принять в работу";
        }
      });
    }

    $main.querySelector("#solution-form").addEventListener("submit", async e => {
      e.preventDefault();
      if (!canWork) return;
      const fd = new FormData(e.target);
      const statusBox = $main.querySelector("#sol-status");
      statusBox.hidden = true;

      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Отправка…";
      try {
        await api(`/api/Tickets/${t.id}/solution`, {
          method: "POST",
          body: JSON.stringify({
            description: (fd.get("description") || "").toString().trim(),
            commitLink: (fd.get("commitLink") || "").toString().trim(),
            release: (fd.get("release") || "").toString().trim(),
          }),
        });
        await renderDetail(t.id);
      } catch (err) {
        statusBox.hidden = false;
        statusBox.textContent = "Ошибка: " + err.message;
        btn.disabled = false; btn.textContent = "Передать на проверку";
      }
    });
    return;
  }

  const s = t.solutions?.[0] || {};
  const canReview = (role === "Тестировщик" || role === "Менеджер") && t.status === "OnReview";

  // Тестировщик смотрит тикет не на проверке — полная карточка бага, без пустого «Решения»
  if (role === "Тестировщик" && !canReview) {
    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Тикет · ${fmtId(t.id)}</div>
              <h1>${esc(t.title)}</h1>
              <div class="sub">${esc(t.project?.name || "—")} · ${statusEl(t.status)}</div>
            </div>
            <a class="btn" href="javascript:history.back()">← Назад</a>
          </div>
        </div>
        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Баг</h3><span class="meta">${prioEl(t.priority)}</span></div>
              ${ticketBugDetailsHtml(t)}
            </div>
          </div>
          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Сводка</h3></div>
              <div class="kv">
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Критичность</div><div class="v">${severityBadge(t.severity)}</div>
                <div class="k">Приоритет</div><div class="v">${prioEl(t.priority)}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
                <div class="k">Исполнитель</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Дедлайн</div><div class="v">${fmtDate(t.deadline)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>`;
    return;
  }

  $main.innerHTML = `
    <section class="screen">
      <div class="screen-head">
        <div class="screen-head-row">
          <div>
            <div class="eyebrow">Проверка · ${fmtId(t.id)}</div>
            <h1>${canReview ? "Ветвление: исправлен / не исправлен" : esc(t.title)}</h1>
          </div>
          <a class="btn" href="javascript:history.back()">← Назад</a>
        </div>
      </div>

      <div class="detail-grid">
        <div class="detail-left">
          <div class="card">
            <div class="card-head"><h3>Решение разработчика</h3><span class="meta">read-only</span></div>
            <div class="kv">
              <div class="k">Тикет</div><div class="v"><b>${esc(t.title)}</b></div>
              <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
              <div class="k">Описание</div><div class="v">${esc(s.description || "—")}</div>
              <div class="k">Коммит</div><div class="v">${esc(s.commitLink || "—")}</div>
              <div class="k">Релиз</div><div class="v">${esc(s.release || "—")}</div>
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Описание бага</h3></div>
            ${ticketBugDetailsHtml(t)}
          </div>
        </div>

        <div class="detail-right">
          ${canReview ? `
            <div class="card">
              <div class="card-head"><h3>Результат проверки <span class="req">*</span></h3></div>
              <div class="segmented" style="margin-bottom:16px;">
                <label><input type="radio" name="verdict" value="accept" checked><span>Баг исправлен</span></label>
                <label><input type="radio" name="verdict" value="rework"><span>Баг не исправлен</span></label>
              </div>

              <form id="review-accept-form">
                <div class="field">
                  <label>Комментарий <span class="opt">опц.</span></label>
                  <textarea name="comment" placeholder="Подтверждение исправления"></textarea>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit">Баг исправлен</button>
                </div>
              </form>

              <form id="review-rework-form" hidden>
                <div class="card-head" style="margin-top:4px;"><h3>Отправка на доработку</h3></div>
                <div class="field">
                  <label>Комментарий <span class="req">*</span></label>
                  <textarea name="comment" required placeholder="Что не исправлено"></textarea>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-danger" type="submit">На доработку</button>
                </div>
              </form>
              <div id="review-status" class="note err" hidden style="margin-top:12px;"></div>
            </div>
          ` : `
            <div class="card">
              <div class="card-head"><h3>Сводка</h3></div>
              <div class="kv">
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Исполнитель</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
              </div>
            </div>
          `}
        </div>
      </div>
    </section>`;

  if (!canReview) return;

  const acceptForm = $main.querySelector("#review-accept-form");
  const reworkForm = $main.querySelector("#review-rework-form");
  const statusBox = $main.querySelector("#review-status");

  $main.querySelectorAll('input[name="verdict"]').forEach(el => {
    el.addEventListener("change", () => {
      const rework = el.value === "rework" && el.checked;
      acceptForm.hidden = rework;
      reworkForm.hidden = !rework;
    });
  });

  const sendReview = async (isAccepted, comment) => {
    statusBox.hidden = true;
    try {
      await api(`/api/Tickets/${t.id}/review`, {
        method: "POST",
        body: JSON.stringify({ isAccepted, comment }),
      });
      location.hash = "#/review";
    } catch (err) {
      statusBox.hidden = false;
      statusBox.textContent = "Ошибка: " + err.message;
    }
  };

  acceptForm.addEventListener("submit", async e => {
    e.preventDefault();
    const comment = (new FormData(acceptForm).get("comment") || "").toString().trim();
    await sendReview(true, comment);
  });

  reworkForm.addEventListener("submit", async e => {
    e.preventDefault();
    const comment = (new FormData(reworkForm).get("comment") || "").toString().trim();
    if (!comment) return;
    await sendReview(false, comment);
  });
}

export async function renderReopen(id) {
  $crumb.textContent = "Открыть заново";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  const backHref = state.user?.role === "Менеджер" ? "#/planning?tab=closed" : "#/closed";

  try {
    const t = await api(`/api/Tickets/${id}`);
    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Повторное открытие · ${fmtId(t.id)}</div>
              <h1>Открыть заново</h1>
            </div>
            <a class="btn" href="${backHref}">← Назад</a>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Информация</h3><span class="meta">${fmtId(t.id)}</span></div>
              <div class="kv">
                <div class="k">Название</div><div class="v"><b>${esc(t.title)}</b></div>
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Разработчик</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
              </div>
              ${t.description ? `<div class="divider"></div><div style="font-size:12.5px;line-height:1.6;">${esc(t.description)}</div>` : ""}
            </div>
          </div>

          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Причина повторного открытия</h3></div>
              <form id="reopen-form">
                <div class="field">
                  <label>Причина <span class="req">*</span></label>
                  <textarea name="reason" required placeholder="Укажите причину возврата бага в работу"></textarea>
                  <div class="hint">Причина обязательна.</div>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit">Повторно открыть</button>
                  <a class="btn" href="${backHref}">Отмена</a>
                </div>
              </form>
            </div>
          </div>
        </div>
      </section>`;

    $main.querySelector("#reopen-form").addEventListener("submit", async e => {
      e.preventDefault();
      const reason = (new FormData(e.target).get("reason") || "").toString().trim();
      if (!reason) return;
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        await api(`/api/Tickets/${t.id}/reopen`, {
          method: "POST",
          body: JSON.stringify({ reason, comment: reason }),
        });
        location.hash = backHref;
      } catch (err) {
        alert("Ошибка: " + err.message);
        btn.disabled = false; btn.textContent = "Повторно открыть";
      }
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Ошибка: ${esc(err.message)}</div></section>`;
  }
}
