import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtDate, fmtId, statusEl, prioEl, formatMembers } from "../utils.js";
import { STATUS_LABELS, SEVERITY_LABELS, AUDIT_LABELS } from "../config.js";

const severityBadge = s => s
  ? `<span class="prio ${s === "High" ? "high" : s === "Medium" ? "medium" : "low"}">${esc(SEVERITY_LABELS[s] || s)}</span>`
  : "—";

export async function renderProjectDetail(id) {
  $crumb.textContent = `PRJ-${String(id).padStart(2, "0")}`;
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const [projects, tickets] = await Promise.all([api("/api/Projects"), api("/api/Tickets")]);
    const project = (projects || []).find(p => p.id === id);
    if (!project) {
      $main.innerHTML = `<section class="screen"><div class="note err">Проект не найден</div></section>`;
      return;
    }

    const projectTickets = (tickets || []).filter(t => t.projectId === id);
    const members = formatMembers(project.members);
    const isArchived = project.status === "В архиве" || project.isArchived;

    $main.innerHTML = `
      <section class="screen">
        <div class="screen-head">
          <div class="screen-head-row">
            <div>
              <div class="eyebrow">Проект · PRJ-${String(project.id).padStart(2, "0")}</div>
              <h1>${esc(project.name)}</h1>
            </div>
            <a class="btn" href="#/projects">← К списку проектов</a>
          </div>
        </div>
        <div class="detail-grid">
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
          </div>
          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>Параметры проекта</h3></div>
              <div class="kv">
                <div class="k">Статус</div><div class="v"><span class="st ${isArchived ? "rework" : "closed"}">${isArchived ? "В архиве" : "Активен"}</span></div>
                <div class="k">Репозиторий</div><div class="v">${project.repo ? `<span class="mono">${esc(project.repo)}</span>` : "—"}</div>
                <div class="k">Ссылка</div><div class="v">${project.link ? `<a class="mono" href="${esc(project.link)}" target="_blank" rel="noopener">${esc(project.link)}</a>` : "—"}</div>
                <div class="k">Описание</div><div class="v">${project.description ? esc(project.description) : "—"}</div>
                <div class="k">Участники</div><div class="v">${esc(members)}</div>
              </div>
            </div>
          </div>
        </div>
      </section>`;
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Ошибка: ${esc(err.message)}</div></section>`;
  }
}
export async function renderReplan(id) {
  $crumb.textContent = "Перепланирование";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const [t, users] = await Promise.all([
      api(`/api/Tickets/${id}`),
      api("/api/Users?role=" + encodeURIComponent("Разработчик")).catch(() => [])
    ]);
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
            <a class="btn" href="#/deadlines">← Назад</a>
          </div>
        </div>

        <div class="detail-grid">
          <div class="detail-left">
            <div class="card">
              <div class="card-head"><h3>Что меняем</h3></div>
              <form id="replan-form">
                <div class="field">
                  <label>Дедлайн <span class="req">*</span></label>
                  <input type="date" name="deadline" value="${t.deadline ? t.deadline.split("T")[0] : ""}" required>
                </div>
                <div class="field">
                  <label>Приоритет</label>
                  <div class="segmented">
                    <label><input type="radio" name="priority" value="Low" ${t.priority === "Low" ? "checked" : ""}><span>Низкий</span></label>
                    <label><input type="radio" name="priority" value="Normal" ${!t.priority || t.priority === "Normal" ? "checked" : ""}><span>Обычный</span></label>
                    <label><input type="radio" name="priority" value="High" ${t.priority === "High" ? "checked" : ""}><span>Высокий</span></label>
                    <label><input type="radio" name="priority" value="Urgent" ${t.priority === "Urgent" ? "checked" : ""}><span>Срочный</span></label>
                  </div>
                </div>
                <div class="field">
                  <label>Ответственный</label>
                  <select name="assigneeId" required>
                    <option value="">— Выберите разработчика —</option>
                    ${(users || []).map(u => `<option value="${u.id}" ${t.assigneeId === u.id ? "selected" : ""}>${esc(u.name)}</option>`).join("")}
                  </select>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit">Сохранить</button>
                  <a class="btn" href="#/deadlines">Отмена</a>
                </div>
              </form>
            </div>
          </div>

          <div class="detail-right">
            <div class="card">
              <div class="card-head"><h3>История</h3><span class="meta">${audits.length}</span></div>
              ${audits.length ? audits.map(a => `
                <div style="padding:8px 0;border-bottom:1px solid var(--line);">
                  <div style="font-size:11.5px;color:var(--ink-3);">
                    <b style="color:var(--ink);">${esc(AUDIT_LABELS[a.action] || a.action)}</b> · ${esc(a.actor?.name || "—")} · ${fmtDate(a.createdAt)}
                  </div>
                  ${a.details ? `<div style="font-size:12px;margin-top:3px;">${esc(a.details)}</div>` : ""}
                </div>
              `).join("") : `<div class="note">Записей в истории пока нет</div>`}
            </div>
          </div>
        </div>
      </section>`;

    $main.querySelector("#replan-form").addEventListener("submit", async e => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const btn = e.target.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        await api(`/api/Tickets/${t.id}/plan`, {
          method: "PUT",
          body: JSON.stringify({
            priority: fd.get("priority"),
            priorityReason: t.priorityReason || "Перепланирование дедлайна",
            deadline: new Date(fd.get("deadline")).toISOString(),
            assigneeId: Number(fd.get("assigneeId") || t.assigneeId)
          })
        });
        location.hash = "#/deadlines";
      } catch (err) {
        alert("Ошибка: " + err.message);
        btn.disabled = false; btn.textContent = "Сохранить";
      }
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Ошибка: ${esc(err.message)}</div></section>`;
  }
}

export async function renderReopen(id) {
  $crumb.textContent = "Открыть заново";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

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
            <a class="btn" href="#/closed-bugs">← Назад</a>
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
                  <a class="btn" href="#/closed-bugs">Отмена</a>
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
          body: JSON.stringify({ reason, comment: reason })
        });
        location.hash = "#/closed-bugs";
      } catch (err) {
        alert("Ошибка: " + err.message);
        btn.disabled = false; btn.textContent = "Повторно открыть";
      }
    });
  } catch (err) {
    $main.innerHTML = `<section class="screen"><div class="note err">Ошибка: ${esc(err.message)}</div></section>`;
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

  // МЕНЕДЖЕР: Назначение и параметры
  if (role === "Менеджер") {
    const devs = await api("/api/Users?role=" + encodeURIComponent("Разработчик")).catch(() => []);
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
              <div class="card-head"><h3>Баг-репорт</h3><span class="meta">от тестировщика</span></div>
              <div class="kv">
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Критичность</div><div class="v">${severityBadge(t.severity)}</div>
                <div class="k">Приоритет</div><div class="v">${prioEl(t.priority)}</div>
                <div class="k">Статус</div><div class="v">${statusEl(t.status)}</div>
              </div>
              <div class="divider"></div>
              <div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;">${esc(t.description)}</div>
              ${t.stepsToReproduce ? `<div class="divider"></div><div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;color:var(--ink-2);">${esc(t.stepsToReproduce)}</div>` : ""}
              ${t.attachments && t.attachments !== "embedded" ? `<div class="divider"></div><a class="media-frame" href="${esc(t.attachments)}" target="_blank" rel="noopener"><img src="${esc(t.attachments)}" alt="Вложение"></a>` : ""}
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
                    ${(devs || []).map(u => `<option value="${u.id}" ${t.assigneeId === u.id ? "selected" : ""}>${esc(u.name)}</option>`).join("")}
                  </select>
                </div>
                <div class="field">
                  <label>Получатели <span class="opt">опц.</span></label>
                  <input type="text" name="recipients" placeholder="Кому отправить уведомление">
                  <div class="hint">· ВИ «Указать получателей»</div>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-primary" type="submit">${isPlanned ? "Сохранить" : "Назначить"}</button>
                  <a class="btn" href="#/planning">Отмена</a>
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
    // РАЗРАБОТЧИК: Работа над багом
  if (role === "Разработчик") {
    const canWork = t.status === "InProgress" || t.status === "Rework";
    const isAssigned = t.status === "Assigned";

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
              <div style="font-weight:600;margin-bottom:8px;">${esc(t.title)}</div>
              <div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;">${esc(t.description)}</div>
              ${t.stepsToReproduce ? `<div class="divider"></div><div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;color:var(--ink-2);">${esc(t.stepsToReproduce)}</div>` : ""}
              ${t.attachments && t.attachments !== "embedded" ? `<div class="divider"></div><a class="media-frame" href="${esc(t.attachments)}" target="_blank" rel="noopener"><img src="${esc(t.attachments)}" alt="Вложение"></a>` : ""}
              ${isAssigned ? `<div class="divider"></div><button class="btn btn-primary" id="start-work-btn" type="button">Принять в работу</button>` : ""}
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
          })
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
    // ТЕСТИРОВЩИК И ОБЩИЙ ПРОСМОТР: Проверка
  const s = t.solutions?.[0] || {};
  const canReview = role === "Тестировщик" && t.status === "OnReview";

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
              <div class="k">Коммит</div><div class="v"><span class="mono">${esc(s.commitLink || "—")}</span></div>
              <div class="k">Релиз</div><div class="v"><span class="mono">${esc(s.release || "—")}</span></div>
              <div class="k">Описание</div><div class="v">${esc(s.description || "—")}</div>
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3>Описание бага</h3></div>
            <div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;">${esc(t.description)}</div>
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
                  <label>Причина <span class="req">*</span></label>
                  <textarea name="comment" required placeholder="Опишите, что именно не исправлено"></textarea>
                </div>
                <div class="form-actions" style="border:none;padding-top:4px;">
                  <button class="btn btn-danger" type="submit">Отправить на доработку</button>
                </div>
              </form>
            </div>
          ` : `
            <div class="card">
              <div class="card-head"><h3>Детали</h3></div>
              <div class="kv">
                <div class="k">Проект</div><div class="v">${esc(t.project?.name || "—")}</div>
                <div class="k">Приоритет</div><div class="v">${prioEl(t.priority)}</div>
                <div class="k">Исполнитель</div><div class="v">${esc(t.assignee?.name || "—")}</div>
                <div class="k">Дедлайн</div><div class="v">${fmtDate(t.deadline)}</div>
              </div>
            </div>
          `}
        </div>
      </div>
    </section>`;

  if (canReview) {
    const acceptForm = $main.querySelector("#review-accept-form");
    const reworkForm = $main.querySelector("#review-rework-form");

    $main.querySelectorAll('input[name="verdict"]').forEach(radio => {
      radio.addEventListener("change", () => {
        const isAccept = radio.value === "accept";
        acceptForm.hidden = !isAccept;
        reworkForm.hidden = isAccept;
      });
    });

    acceptForm.addEventListener("submit", async e => {
      e.preventDefault();
      const btn = acceptForm.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        await api(`/api/Tickets/${t.id}/review`, {
          method: "POST",
          body: JSON.stringify({ isAccepted: true, comment: (new FormData(acceptForm).get("comment") || "").toString().trim() })
        });
        location.hash = "#/review";
      } catch (err) {
        alert("Ошибка: " + err.message);
        btn.disabled = false; btn.textContent = "Баг исправлен";
      }
    });

    reworkForm.addEventListener("submit", async e => {
      e.preventDefault();
      const comment = (new FormData(reworkForm).get("comment") || "").toString().trim();
      if (!comment) return;
      const btn = reworkForm.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Отправка…";
      try {
        await api(`/api/Tickets/${t.id}/review`, {
          method: "POST",
          body: JSON.stringify({ isAccepted: false, comment })
        });
        location.hash = "#/review";
      } catch (err) {
        alert("Ошибка: " + err.message);
        btn.disabled = false; btn.textContent = "Отправить на доработку";
      }
    });
  }
}




