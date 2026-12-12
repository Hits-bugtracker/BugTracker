import { api } from "./api.js";
import { esc, fmtId } from "./utils.js";
import { STATUS_LABELS } from "./config.js";

const $wrap = () => document.getElementById("global-search");
const $input = () => document.getElementById("global-search-input");
const $drop = () => document.getElementById("global-search-drop");

let cache = null;
let activeIdx = -1;
let currentItems = [];
let debounceTimer = null;

async function loadIndex() {
  if (cache) return cache;
  const [tickets, projects] = await Promise.all([
    api("/api/Tickets").catch(() => []),
    api("/api/Projects").catch(() => []),
  ]);
  cache = {
    tickets: Array.isArray(tickets) ? tickets : [],
    projects: Array.isArray(projects) ? projects : [],
  };
  return cache;
}

export function invalidateSearchCache() {
  cache = null;
}

function match(q, ...parts) {
  const hay = parts.filter(Boolean).join(" ").toLowerCase();
  return hay.includes(q);
}

function search(q) {
  const query = q.trim().toLowerCase();
  if (query.length < 1) return [];

  const { tickets, projects } = cache || { tickets: [], projects: [] };
  const items = [];

  for (const p of projects) {
    const idLabel = `PRJ-${String(p.id).padStart(2, "0")}`;
    if (match(query, p.name, p.description, p.repo, p.link, idLabel, String(p.id))) {
      items.push({
        type: "project",
        href: `#/projects/${p.id}`,
        idLabel,
        title: p.name,
        meta: p.isArchived ? "Архив" : "Проект",
      });
    }
  }

  for (const t of tickets) {
    const idLabel = fmtId(t.id);
    if (match(query, t.title, t.description, idLabel, String(t.id), t.project?.name, t.assignee?.name, STATUS_LABELS[t.status])) {
      items.push({
        type: "ticket",
        href: `#/tickets/${t.id}`,
        idLabel,
        title: t.title,
        meta: STATUS_LABELS[t.status] || t.status || "Тикет",
      });
    }
  }

  return items.slice(0, 12);
}

function renderDrop(items, q) {
  const drop = $drop();
  if (!drop) return;
  currentItems = items;
  activeIdx = items.length ? 0 : -1;

  if (!q.trim()) {
    drop.hidden = true;
    drop.innerHTML = "";
    return;
  }

  if (!items.length) {
    drop.hidden = false;
    drop.innerHTML = `<div class="search-drop__empty">Ничего не найдено по «${esc(q.trim())}»</div>`;
    return;
  }

  const projects = items.filter(i => i.type === "project");
  const tickets = items.filter(i => i.type === "ticket");
  let html = "";
  let idx = 0;

  const block = (label, list) => {
    if (!list.length) return "";
    let out = `<div class="search-drop__section">${label}</div>`;
    for (const it of list) {
      const active = idx === activeIdx ? " is-active" : "";
      out += `<button type="button" class="search-drop__item${active}" data-idx="${idx}" data-href="${esc(it.href)}">
        <span class="search-drop__id">${esc(it.idLabel)}</span>
        <span class="search-drop__title">${esc(it.title)}</span>
        <span class="search-drop__meta">${esc(it.meta)}</span>
      </button>`;
      idx++;
      }
    return out;
  };

  html += block("Проекты", projects);
  html += block("Тикеты", tickets);
  drop.hidden = false;
  drop.innerHTML = html;
}

function closeDrop() {
  const drop = $drop();
  if (drop) {
    drop.hidden = true;
    drop.innerHTML = "";
  }
  activeIdx = -1;
  currentItems = [];
}

function highlight(delta) {
  if (!currentItems.length) return;
  activeIdx = (activeIdx + delta + currentItems.length) % currentItems.length;
  const drop = $drop();
  drop?.querySelectorAll(".search-drop__item").forEach((el, i) => {
    el.classList.toggle("is-active", i === activeIdx);
  });
  drop?.querySelector(".search-drop__item.is-active")?.scrollIntoView({ block: "nearest" });
}

async function onInput() {
  const input = $input();
  const q = input?.value || "";
  try {
    await loadIndex();
  } catch {
    cache = { tickets: [], projects: [] };
  }
  renderDrop(search(q), q);
}

export function initSearch() {
  const input = $input();
  const wrap = $wrap();
  const drop = $drop();
  if (!input || !wrap || !drop || wrap.dataset.ready) return;
  wrap.dataset.ready = "1";

  input.addEventListener("input", () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(onInput, 120);
  });

  input.addEventListener("focus", () => {
    if (input.value.trim()) onInput();
  });

  input.addEventListener("keydown", e => {
    if (e.key === "ArrowDown") { e.preventDefault(); highlight(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); highlight(-1); }
    else if (e.key === "Enter") {
      e.preventDefault();
      const item = currentItems[activeIdx];
      if (item) {
        closeDrop();
        location.hash = item.href;
        input.value = "";
      }
    } else if (e.key === "Escape") {
      closeDrop();
      input.blur();
    }
  });

  drop.addEventListener("mousedown", e => {
    const btn = e.target.closest(".search-drop__item");
    if (!btn) return;
    e.preventDefault();
    location.hash = btn.dataset.href;
    input.value = "";
    closeDrop();
  });

  document.addEventListener("mousedown", e => {
    if (!wrap.contains(e.target)) closeDrop();
  });

  document.addEventListener("keydown", e => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      input.focus();
      input.select();
    }
  });
}
