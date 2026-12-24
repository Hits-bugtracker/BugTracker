import { API_BASE } from "./config.js";
import { state } from "./state.js";
import { esc } from "./utils.js";

const MAX_FILES = 10;
const MAX_FILE_SIZE = 4_000_000;
const MAX_TOTAL_SIZE = 20_000_000;
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".gif", ".webp", ".txt", ".log"]);

export const ATTACHMENT_ACCEPT = ".jpg,.jpeg,.png,.gif,.webp,.txt,.log";

export function filePickerHtml() {
  return `<div class="file-pick js-file-picker">
    <input class="file-pick__input js-file-input" type="file" accept="${ATTACHMENT_ACCEPT}" multiple hidden>
    <button class="btn btn-sm file-pick__btn js-file-add" type="button">Выбрать файлы</button>
    <span class="file-pick__name js-file-summary">Файлы не выбраны</span>
    <div class="file-pick__list js-file-list"></div>
    <div class="file-pick__error js-file-error" hidden></div>
  </div>`;
}

export function initFilePicker(picker) {
  const input = picker.querySelector(".js-file-input");
  const addButton = picker.querySelector(".js-file-add");
  const summary = picker.querySelector(".js-file-summary");
  const list = picker.querySelector(".js-file-list");
  const error = picker.querySelector(".js-file-error");
  let files = [];

  const formatSize = size => size < 1024 * 1024
    ? `${Math.max(1, Math.round(size / 1024))} КБ`
    : `${(size / 1024 / 1024).toFixed(1)} МБ`;

  const showError = message => {
    error.textContent = message || "";
    error.hidden = !message;
  };

  const render = () => {
    summary.textContent = files.length ? `Выбрано файлов: ${files.length}` : "Файлы не выбраны";
    summary.classList.toggle("is-set", files.length > 0);
    list.innerHTML = files.map((file, index) => `<div class="file-pick__item">
      <span class="file-pick__item-name" title="${esc(file.name)}">${esc(file.name)}</span>
      <span class="file-pick__item-size">${formatSize(file.size)}</span>
      <button class="file-pick__remove" type="button" data-index="${index}" aria-label="Удалить ${esc(file.name)}">×</button>
    </div>`).join("");
  };

  addButton.addEventListener("click", () => input.click());
  input.addEventListener("change", () => {
    showError("");
    for (const file of input.files || []) {
      const extension = file.name.includes(".") ? `.${file.name.split(".").pop().toLowerCase()}` : "";
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        showError(`Файл «${file.name}» имеет неподдерживаемый формат.`);
        continue;
      }
      if (file.size === 0 || file.size > MAX_FILE_SIZE) {
        showError(`Файл «${file.name}» пуст или больше 4 МБ.`);
        continue;
      }
      if (files.some(selected => selected.name === file.name && selected.size === file.size && selected.lastModified === file.lastModified)) {
        continue;
      }
      if (files.length >= MAX_FILES) {
        showError(`Можно прикрепить не больше ${MAX_FILES} файлов.`);
        break;
      }
      if (files.reduce((sum, selected) => sum + selected.size, 0) + file.size > MAX_TOTAL_SIZE) {
        showError("Общий размер вложений не должен превышать 20 МБ.");
        break;
      }
      files.push(file);
    }
    input.value = "";
    render();
  });

  list.addEventListener("click", event => {
    const button = event.target.closest(".file-pick__remove");
    if (!button) return;
    files.splice(Number(button.dataset.index), 1);
    showError("");
    render();
  });

  return {
    getFiles: () => [...files],
    reset: () => {
      files = [];
      input.value = "";
      showError("");
      render();
    },
  };
}

async function fetchAttachment(url) {
  const response = await fetch(`${API_BASE}${url}`, {
    headers: state.token ? { Authorization: `Bearer ${state.token}` } : {},
  });
  if (!response.ok) throw new Error(`Не удалось загрузить вложение (HTTP ${response.status})`);
  return response.blob();
}

export async function loadAttachmentImages(root) {
  await Promise.all([...root.querySelectorAll("img[data-attachment-url]")].map(async img => {
    try {
      const blob = await fetchAttachment(img.dataset.attachmentUrl);
      img.src = URL.createObjectURL(blob);
      img.hidden = false;
    } catch {
      img.hidden = true;
    }
  }));
}

export function bindAttachmentDownloads(root) {
  root.querySelectorAll("a[data-attachment-url]").forEach(link => {
    link.addEventListener("click", async event => {
      event.preventDefault();
      link.classList.add("is-loading");
      try {
        const blob = await fetchAttachment(link.dataset.attachmentUrl);
        const url = URL.createObjectURL(blob);
        const download = document.createElement("a");
        download.href = url;
        download.download = link.dataset.fileName || "attachment";
        document.body.appendChild(download);
        download.click();
        download.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } catch (error) {
        alert(error.message);
      } finally {
        link.classList.remove("is-loading");
      }
    });
  });
}
