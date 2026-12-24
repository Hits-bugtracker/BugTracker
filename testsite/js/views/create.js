import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtId, hasRole } from "../utils.js";
import { invalidateMyProjects } from "../my-projects.js";
import { filePickerHtml, initFilePicker } from "../attachments.js";

const ROLE_GROUPS = [
  { role: "lead", title: "Лид" },
  { role: "tester", title: "Тестировщики" },
  { role: "developer", title: "Разработчики" },
];

export function memberPickHtml(users, rolesById, { meId, leadLocked = false, selectAll = false }) {
  return ROLE_GROUPS.map(({ role, title }) => {
    const isLead = role === "lead";
    const list = isLead && leadLocked
      ? users.filter(u => rolesById.get(u.id)?.includes("lead"))
      : users;
    const items = list.length
      ? list.map(u => {
          const checked = rolesById.get(u.id)?.includes(role) ? "checked" : "";
          const locked = isLead && leadLocked ? "disabled" : "";
          return `<label class="member-pick__item">
            <input type="${isLead ? "radio" : "checkbox"}" name="role-${role}" value="${u.id}" ${checked} ${locked}>
            <span>${esc(u.name)}${u.id === meId ? " (вы)" : ""}</span>
          </label>`;
        }).join("")
      : `<div class="member-pick__empty">Нет пользователей</div>`;
    const all = selectAll && !isLead && list.length
      ? `<label class="member-pick__item member-pick__item--all">
          <input type="checkbox" class="member-pick__all" data-role="${role}" aria-label="Выбрать всех: ${title}">
          <span>Выбрать всех</span>
        </label>`
      : "";
    return `<div class="member-pick__group">
      <div class="member-pick__title">
        <span>${title}</span>
        <span class="member-pick__count">${list.length}</span>
      </div>
      <div class="member-pick__list">${all}${items}</div>
    </div>`;
  }).join("");
}

export function readMembers(form) {
  const roles = new Map();
  form.querySelectorAll('input[name^="role-"]:checked').forEach(el => {
    const userId = Number(el.value);
    if (!roles.has(userId)) roles.set(userId, []);
    roles.get(userId).push(el.name.slice("role-".length));
  });
  return [...roles].map(([userId, list]) => ({ userId, roles: list }));
}

export async function renderCreateProject() {
  $crumb.textContent = "Новый проект";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  let users = [];
  let usersNote = "";
  try {
    users = await api("/api/Users") || [];
  } catch (err) {
    usersNote = "Не удалось загрузить список пользователей: " + (err.message || "ошибка");
  }

  const meId = Number(state.user?.userId);
  const groupHtml = memberPickHtml(users, new Map([[meId, ["lead"]]]), { meId, leadLocked: true, selectAll: true });

  $main.innerHTML = `
    <section class="screen">
      <div class="screen-head">
        <div class="screen-head-row">
          <div>
            <div class="eyebrow">Основной сценарий · Создание</div>
            <h1>Новый проект</h1>
          </div>
          <a class="btn" href="#/projects">← К проектам</a>
        </div>
      </div>
      <div class="card member-pick-card">
        <div class="card-head"><h3>Новый проект</h3><span class="meta">PRJ-new</span></div>
        <form id="create-project-form">
          <div class="field">
            <label>Название проекта <span class="req">*</span></label>
            <input type="text" name="name" placeholder="Например: Deck Mobile" required>
          </div>
          <div class="field">
            <label>Описание <span class="opt">опционально</span></label>
            <textarea name="description" placeholder="Коротко о проекте"></textarea>
          </div>
          <div class="field">
            <label>Репозиторий <span class="opt">опционально</span></label>
            <input type="text" name="repo" placeholder="https://github.com/...">
          </div>
          <div class="field">
            <label>Ссылка <span class="opt">опционально</span></label>
            <input type="text" name="link" placeholder="https://…">
          </div>
          <div class="field">
            <label>Участники</label>
            <div class="member-pick">${groupHtml}</div>
            <div class="hint" id="member-hint"></div>
          </div>
          <div class="form-actions" style="border:none;padding-top:4px;margin-top:8px;">
            <button class="btn btn-primary" type="submit">Сохранить проект</button>
            <a class="btn" href="#/projects">Отмена</a>
          </div>
          <div id="proj-status" class="note err" hidden style="margin-top:12px;"></div>
        </form>
      </div>
    </section>`;

  const form = $main.querySelector("#create-project-form");
  const hint = $main.querySelector("#member-hint");

  const membersInRole = (role) =>
    [...form.querySelectorAll(`input[name="role-${role}"]`)];

  const syncSelectAll = (role) => {
    const allBtn = form.querySelector(`.member-pick__all[data-role="${role}"]`);
    if (!allBtn) return;
    const boxes = membersInRole(role);
    const checked = boxes.filter(el => el.checked).length;
    allBtn.checked = boxes.length > 0 && checked === boxes.length;
    allBtn.indeterminate = checked > 0 && checked < boxes.length;
  };

  const updateHint = () => {
    const n = readMembers(form).length;
    hint.textContent = usersNote || `Вы — лид проекта. Участников: ${n}`;
    ROLE_GROUPS.forEach(({ role }) => syncSelectAll(role));
  };

  form.querySelectorAll(".member-pick__all").forEach(allBtn => {
    allBtn.addEventListener("change", () => {
      const role = allBtn.dataset.role;
      membersInRole(role).forEach(el => { el.checked = allBtn.checked; });
      allBtn.indeterminate = false;
      updateHint();
    });
  });

  form.querySelectorAll('input[name^="role-"]').forEach(el =>
    el.addEventListener("change", updateHint)
  );
  updateHint();

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const btn = form.querySelector('button[type="submit"]');
    const errBox = $main.querySelector("#proj-status");
    errBox.hidden = true;
    btn.disabled = true; btn.textContent = "Сохранение…";

    try {
      await api("/api/Projects", {
        method: "POST",
        body: JSON.stringify({
          name: (fd.get("name") || "").toString().trim(),
          description: (fd.get("description") || "").toString().trim(),
          repo: (fd.get("repo") || "").toString().trim(),
          link: (fd.get("link") || "").toString().trim(),
          members: readMembers(form),
        })
      });
      invalidateMyProjects();
      location.hash = "#/projects";
    } catch (err) {
      errBox.hidden = false;
      errBox.textContent = "Ошибка: " + err.message;
      btn.disabled = false; btn.textContent = "Сохранить проект";
    }
  });
}
export async function renderCreate() {
  $crumb.textContent = "Создать тикет";
  $main.innerHTML = `<section class="screen"><div class="note">Загрузка…</div></section>`;

  try {
    const projects = (await api("/api/Projects") || []).filter(p => !p.isArchived && hasRole(p, "tester"));
    const options = projects.length
      ? projects.map(p => `<option value="${p.id}">${esc(p.name)}</option>`).join("")
      : `<option value="">Нет проектов, где вы тестировщик</option>`;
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
                <label>Репозиторий GitHub</label>
                <input type="text" id="ticket-project-repo" readonly tabindex="-1" value="—">
              </div>
              <div class="field">
                <label>Ссылка</label>
                <input type="text" id="ticket-project-link" readonly tabindex="-1" value="—">
              </div>
              <div class="field">
                <label>Название <span class="req">*</span></label>
                <input type="text" name="title" required maxlength="80" placeholder="Коротко, в чём баг">
              </div>
              <div class="field">
                <label>Описание проблемы <span class="req">*</span></label>
                <textarea name="description" required placeholder="Что пошло не так"></textarea>
              </div>
              <div class="field">
                <label>Приоритет</label>
                <div class="prio-pick">
                  <label><input type="radio" name="priority" value="Low"><span>Низкий</span></label>
                  <label><input type="radio" name="priority" value="Normal" checked><span>Средний</span></label>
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
                <textarea name="expectedResult" placeholder="Что должно было произойти"></textarea>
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
                <label>Скриншоты и логи <span class="opt">опц., до 10 файлов</span></label>
                ${filePickerHtml()}
                <div class="hint">JPG, PNG, GIF, WEBP, TXT, LOG; до 4 МБ каждый, до 20 МБ суммарно.</div>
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
    const projectSelect = form.querySelector('select[name="projectId"]');
    const repoBox = $main.querySelector("#ticket-project-repo");
    const linkBox = $main.querySelector("#ticket-project-link");
    const filePicker = initFilePicker(form.querySelector(".js-file-picker"));

    const renderProjectLinks = () => {
      const p = projects.find(x => String(x.id) === String(projectSelect.value));
      const repo = String(p?.repo ?? p?.Repo ?? "").trim();
      const link = String(p?.link ?? p?.Link ?? "").trim();
      repoBox.value = repo || "—";
      linkBox.value = link || "—";
    };
    projectSelect.addEventListener("change", renderProjectLinks);
    projectSelect.addEventListener("input", renderProjectLinks);
    renderProjectLinks();

    form.addEventListener("submit", async e => {
      e.preventDefault();
      statusBox.hidden = true;
      const fd = new FormData(form);
      const title = (fd.get("title") || "").toString().trim();
      const description = (fd.get("description") || "").toString().trim();
      if (!title || !description) return;

      const body = new FormData();
      body.append("title", title);
      body.append("description", description);
      body.append("stepsToReproduce", (fd.get("stepsToReproduce") || "").toString().trim());
      body.append("expectedResult", (fd.get("expectedResult") || "").toString().trim());
      body.append("actualResult", "");
      body.append("environment", navigator.userAgent);
      body.append("severity", (fd.get("severity") || "Low").toString());
      body.append("priority", (fd.get("priority") || "").toString());
      body.append("projectId", String(Number(fd.get("projectId"))));
      filePicker.getFiles().forEach(file => body.append("files", file, file.name));

      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.textContent = "Сохранение…";
      try {
        const created = await api("/api/Tickets", { method: "POST", body });
        statusBox.hidden = false;
        statusBox.className = "note ok";
        statusBox.textContent = `Тикет ${fmtId(created.id)} создан в статусе «Создан».`;
        form.reset();
        filePicker.reset();
        renderProjectLinks();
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

