import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtDate, fmtId, statusEl, prioEl } from "../utils.js";
import { SEVERITY_LABELS, AUDIT_LABELS } from "../config.js";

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