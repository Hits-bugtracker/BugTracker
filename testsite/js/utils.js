import { STATUS_LABELS, STATUS_CLASS, PRIORITY_LABELS, PRIORITY_CLASS, ROLE_LABELS } from "./config.js";

export const esc = s => String(s ?? "")
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  .replaceAll('"', "&quot;").replaceAll("'", "&#39;");

export const fmtDate = iso => {
  if (!iso) return "—";
  const d = new Date(iso);
  return isNaN(d) ? "—" : d.toLocaleString("ru-RU", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
};

export const fmtId = id => `BUG-${String(id).padStart(3, "0")}`;

/** Текст бага в карточке: только description. title — для списков/поиска (часто = первая строка description). */
export function ticketBugBodyHtml(t) {
  const desc = String(t?.description || "").trim();
  return desc
    ? `<div style="font-size:12.5px;line-height:1.6;white-space:pre-wrap;">${esc(desc)}</div>`
    : `<div style="font-size:12.5px;color:var(--ink-4);">—</div>`;
}

function ticketBlock(label, body, pre = false) {
  const text = String(body || "").trim();
  if (!text) return "";
  return `<div class="divider"></div>
    <div style="font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--ink-4);margin-bottom:6px;">${esc(label)}</div>
    <div style="font-size:12.5px;line-height:1.6;color:var(--ink-2);${pre ? "white-space:pre-wrap;" : ""}">${esc(text)}</div>`;
}

export function attachmentListHtml(files) {
  if (!Array.isArray(files) || files.length === 0) return "";
  return `<div class="attachment-list">${files.map(file => {
    const isImage = String(file.contentType || "").startsWith("image/");
    return `<div class="attachment-list__item">
      <a href="${esc(file.downloadUrl)}" data-attachment-url="${esc(file.downloadUrl)}" data-file-name="${esc(file.fileName)}">${esc(file.fileName)}</a>
      ${isImage ? `<img data-attachment-url="${esc(file.downloadUrl)}" alt="${esc(file.fileName)}" hidden>` : ""}
    </div>`;
  }).join("")}</div>`;
}

/** Полное содержимое бага: описание, шаги, ожидание/факт, окружение, вложения. */
export function ticketBugDetailsHtml(t) {
  const att = String(t?.attachments || "").trim();
  const photo = att && att !== "embedded"
    ? `<div class="divider"></div>
      <div style="font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--ink-4);margin-bottom:6px;">Фото</div>
      <a class="media-frame" href="${esc(att)}" target="_blank" rel="noopener"><img src="${esc(att)}" alt="Вложение"></a>`
    : (att === "embedded"
      ? `<div class="divider"></div><div class="note">К тикету приложено фото.</div>`
      : "");
  const files = Array.isArray(t?.files) && t.files.length
    ? `<div class="divider"></div>
      <div style="font-size:11px;font-weight:600;letter-spacing:.02em;text-transform:uppercase;color:var(--ink-4);margin-bottom:6px;">Файлы</div>
      ${attachmentListHtml(t.files)}`
    : "";

  return [
    ticketBugBodyHtml(t),
    ticketBlock("Шаги воспроизведения", t?.stepsToReproduce, true),
    ticketBlock("Ожидаемый результат", t?.expectedResult),
    ticketBlock("Фактический результат", t?.actualResult),
    ticketBlock("Окружение", t?.environment),
    photo,
    files,
  ].join("");
}

export const statusEl = s =>
  `<span class="st ${STATUS_CLASS[s] || ""}">${esc(STATUS_LABELS[s] || s)}</span>`;

export const prioEl = p =>
  p ? `<span class="prio ${PRIORITY_CLASS[p] || ""}">${esc(PRIORITY_LABELS[p] || p)}</span>` : `<span class="muted" style="color:var(--ink-4);">—</span>`;

export function ticketWord(n) {
  const abs = Math.abs(n) % 100;
  const d = abs % 10;
  if (abs > 10 && abs < 20) return "тикетов";
  if (d === 1) return "тикет";
  if (d >= 2 && d <= 4) return "тикета";
  return "тикетов";
}

export function groupTicketsByProject(items) {
  const map = new Map();
  for (const t of items) {
    const id = t.project?.id ?? t.projectId ?? 0;
    const name = t.project?.name || "Без проекта";
    if (!map.has(id)) map.set(id, { id, name, tickets: [] });
    map.get(id).tickets.push(t);
  }
  return [...map.values()];
}

export function isProjectMember(project, userId) {
  if (!userId || !Array.isArray(project?.members)) return false;
  return project.members.some(m => Number(m.userId ?? m.user?.id ?? m.userId) === Number(userId));
}

export function hasRole(project, role) {
  return project?.myRoles?.includes(role) ?? false;
}

/** Участники проекта: "Анна · Тестировщик; Игорь · Лид, Разработчик" */
export function formatMembers(members) {
  if (!Array.isArray(members) || members.length === 0) return "—";
  return members.map(m => {
    const roles = (m.roles || []).map(r => ROLE_LABELS[r] || r).join(", ");
    return roles ? `${m.name} · ${roles}` : m.name;
  }).join("; ");
}

/** HTML для карточки «Параметры»: 3 колонки ролей, как выбор участников */
export function formatMembersHtml(members) {
  if (!Array.isArray(members) || members.length === 0) return "—";

  const groups = [
    { role: "lead", title: "Лид" },
    { role: "tester", title: "Тестировщики" },
    { role: "developer", title: "Разработчики" },
  ];

  return `<div class="member-pick members-readonly">${groups.map(({ role, title }) => {
    const list = members.filter(m => m.roles?.includes(role));
    const items = list.length
      ? list.map((p, i) => `<div class="member-pick__item members-readonly__item"><span>${esc(p.name)}${i < list.length - 1 ? "," : "."}</span></div>`).join("")
      : `<div class="member-pick__empty">Нет</div>`;
    return `<div class="member-pick__group">
      <div class="member-pick__title">
        <span>${title}</span>
        <span class="member-pick__count" title="Участников: ${list.length}">
          <svg class="member-pick__count-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/>
            <circle cx="9" cy="7" r="4"/>
            <path d="M23 21v-2a4 4 0 0 0-3-3.87"/>
            <path d="M16 3.13a4 4 0 0 1 0 7.75"/>
          </svg>
          ${list.length}
        </span>
      </div>
      <div class="member-pick__list">${items}</div>
    </div>`;
  }).join("")}</div>`;
}

export function networkErrorMessage(err) {
  const msg = String(err?.message || err || "");
  if (err?.name === "AbortError" || /aborted|timeout|timed out/i.test(msg)) {
    return "Превышено время ожидания. Сервер не отвечает, проверьте соединение.";
  }
  if (err?.name === "TypeError" || /Failed to fetch|NetworkError|Load failed|network/i.test(msg)) {
    return "Нет связи с API или базой данных. Убедитесь, что сервер запущен и Azure Postgres доступен.";
  }
  return msg || "Ошибка сети";
}