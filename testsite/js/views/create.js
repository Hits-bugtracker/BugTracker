import { api } from "../api.js";
import { state } from "../state.js";
import { $main, $crumb } from "../dom.js";
import { esc, fmtId } from "../utils.js";

export async function renderCreate() {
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