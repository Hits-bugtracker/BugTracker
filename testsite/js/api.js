import { API_BASE } from "./config.js";
import { state, clearSession } from "./state.js";
import { networkErrorMessage } from "./utils.js";
import { showLogin } from "./router.js";

export async function api(path, opts = {}) {
  const { skipAuth, ...rest } = opts;
  const headers = { ...(rest.headers || {}) };
  if (!skipAuth && state.token) headers["Authorization"] = `Bearer ${state.token}`;
  if (rest.body && !(rest.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...rest, headers });
  } catch (err) {
    throw new Error(networkErrorMessage(err));
  }

  if (res.status === 401 && !skipAuth) {
    clearSession();
    showLogin();
    throw new Error("Сессия истекла — войдите снова");
  }

  if (res.status === 403) {
    throw new Error("Недостаточно прав для этого действия");
  }

  if (res.status === 502 || res.status === 503 || res.status === 504) {
    throw new Error("Сервер временно недоступен (возможно, база данных не отвечает). Попробуйте позже.");
  }

  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }

  if (!res.ok) {
    let msg = (data && typeof data === "object" && (data.message || data.title))
      || (typeof data === "string" ? data : "") || `HTTP ${res.status}`;
    if (data && typeof data === "object" && data.errors) {
      const parts = Object.entries(data.errors).flatMap(([k, v]) =>
        (Array.isArray(v) ? v : [v]).map(x => `${k}: ${x}`)
      );
      if (parts.length) msg = parts.join("; ");
    }
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return data;
}