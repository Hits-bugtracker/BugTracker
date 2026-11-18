(() => {
  // Open via Kestrel: http://localhost:5137/create-ticket/
  // Relative "" only works on the same origin as the API.
  function resolveApiBase() {
    if (window.BUGTRACKER_API) return window.BUGTRACKER_API;
    const { protocol, port } = window.location;
    if (protocol === "http:" || protocol === "https:") {
      if (port === "5137" || port === "7060") return "";
    }
    return "http://localhost:5137";
  }

  const API_BASE = resolveApiBase();
  const PAGE_URL = "http://localhost:5137/create-ticket/"; // folder testsite = web root

  const form = document.querySelector(".create-form");
  const projectSelect = document.getElementById("project");
  const statusEl = document.getElementById("form-status");
  const submitBtn = form?.querySelector('button[type="submit"]');

  if (!form || !projectSelect || !statusEl || !submitBtn) return;

  function setStatus(message, type) {
    statusEl.hidden = !message;
    statusEl.textContent = message || "";
    statusEl.className = "form-status" + (type ? ` form-status--${type}` : "");
  }

  function titleFromDescription(description) {
    const line = String(description || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .find(Boolean);
    if (!line) return "Без заголовка";
    return line.length > 80 ? `${line.slice(0, 77)}…` : line;
  }

  function selectedRadio(name) {
    const el = form.querySelector(`input[name="${name}"]:checked`);
    return el ? el.value : "";
  }

  async function loadProjects() {
    try {
      const res = await fetch(`${API_BASE}/api/Projects`);
      if (!res.ok) throw new Error(`Проекты: HTTP ${res.status}`);
      const projects = await res.json();
      if (!Array.isArray(projects) || projects.length === 0) {
        setStatus("В БД нет проектов. Создайте проект через API /api/Projects.", "error");
        return;
      }
      projectSelect.innerHTML = projects
        .map(
          (p) =>
            `<option value="${p.id}">${escapeHtml(p.name || `Проект #${p.id}`)}</option>`
        )
        .join("");
    } catch (err) {
      const wrongHost =
        window.location.port &&
        window.location.port !== "5137" &&
        window.location.port !== "7060";
      const hint = wrongHost
        ? ` Страница открыта не с API. Открой ${PAGE_URL}`
        : ` Проверь, что API запущен (dotnet run).`;
      setStatus(
        `Не удалось загрузить проекты (${API_BASE || window.location.origin}). ${err.message}.${hint}`,
        "error"
      );
    }
  }

  function escapeHtml(text) {
    return String(text)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;");
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    setStatus("", "");

    const description = form.Description.value.trim();
    if (!description) {
      setStatus("Заполните описание проблемы.", "error");
      return;
    }

    const payload = {
      title: titleFromDescription(description),
      description,
      stepsToReproduce: form.StepsToReproduce.value.trim(),
      expectedResult: form.ExpectedResult.value.trim(),
      actualResult: "",
      environment: navigator.userAgent || "",
      severity: selectedRadio("Severity") || "Low",
      projectId: Number(form.ProjectId.value)
    };

    // Priority в CreateTicketDto нет — его выставляет менеджер через /plan.
    // Оставляем радио только как UX макета.

    submitBtn.disabled = true;
    const prevText = submitBtn.textContent;
    submitBtn.textContent = "Сохранение…";

    try {
      const res = await fetch(`${API_BASE}/api/Tickets`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(payload)
      });

      const raw = await res.text();
      let data = null;
      try {
        data = raw ? JSON.parse(raw) : null;
      } catch {
        data = raw;
      }

      if (!res.ok) {
        let msg =
          typeof data === "string"
            ? data
            : data?.message || data?.title || raw || `Ошибка HTTP ${res.status}`;
        if (data && typeof data === "object" && data.errors) {
          const parts = Object.entries(data.errors).flatMap(([key, val]) =>
            Array.isArray(val) ? val.map((v) => `${key}: ${v}`) : [`${key}: ${val}`]
          );
          if (parts.length) msg = parts.join("; ");
        }
        throw new Error(msg);
      }

      const id = data?.id ?? data?.Id;
      setStatus(
        id
          ? `Тикет #${id} сохранён в БД (статус Created).`
          : "Тикет сохранён в БД.",
        "success"
      );
      form.reset();
      const medium = form.querySelector('input[name="Priority"][value="Medium"]');
      const lowSev = form.querySelector('input[name="Severity"][value="Low"]');
      if (medium) medium.checked = true;
      if (lowSev) lowSev.checked = true;
      await loadProjects();
    } catch (err) {
      const corsHint =
        /Failed to fetch|NetworkError|CORS|Load failed/i.test(String(err.message))
          ? " Браузер блокирует запрос (CORS). Нужны UseCors + (желательно) UseStaticFiles в Program.cs — эти файлы менять здесь нельзя."
          : "";
      setStatus(`Не удалось создать тикет: ${err.message}.${corsHint}`, "error");
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = prevText;
    }
  });

  loadProjects();
})();
