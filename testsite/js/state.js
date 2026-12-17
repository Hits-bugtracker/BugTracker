import { invalidateMyProjects } from "./my-projects.js";

try { localStorage.removeItem("bt_mock_v2"); } catch {}

export const state = {
  token: localStorage.getItem("bt_token") || null,
  user: (() => { try { const r = localStorage.getItem("bt_user"); return r ? JSON.parse(r) : null; } catch { return null; } })(),
};

export function isLoggedIn() { return !!state.token && !!state.user; }

export function saveSession(token, user) {
  invalidateMyProjects();
  state.token = token;
  state.user = user;
  localStorage.setItem("bt_token", token);
  localStorage.setItem("bt_user", JSON.stringify(user));
}

export function clearSession() {
  invalidateMyProjects();
  state.token = null;
  state.user = null;
  localStorage.removeItem("bt_token");
  localStorage.removeItem("bt_user");
}