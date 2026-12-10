import { STATUS_LABELS, STATUS_CLASS, PRIORITY_LABELS, PRIORITY_CLASS } from "./config.js";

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

export const statusEl = s =>
  `<span class="st ${STATUS_CLASS[s] || ""}">${esc(STATUS_LABELS[s] || s)}</span>`;

export const prioEl = p =>
  p ? `<span class="prio ${PRIORITY_CLASS[p] || ""}">${esc(PRIORITY_LABELS[p] || p)}</span>` : `<span class="muted" style="color:var(--ink-4);">—</span>`;

/** Участники проекта с API: [{ user: { name } }] → "Анна, Игорь" */
export function formatMembers(members) {
  if (!Array.isArray(members) || members.length === 0) return "—";
  const names = members
    .map(m => {
      if (typeof m === "string") return m;
      return m?.user?.name || m?.name || m?.email || "";
    })
    .map(s => String(s).trim())
    .filter(Boolean);
  return names.length ? names.join(", ") : "—";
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