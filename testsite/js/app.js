import { state, isLoggedIn, saveSession, clearSession } from "./state.js";
import { 
  $loginForm, $loginError, $registerForm, $registerError, $registerSuccess, 
  $showRegister, $showLogin, $loginSection, $registerSection, $logoutBtn 
} from "./dom.js";
import { showApp, showLogin, renderNav, renderRoute } from "./router.js";
import { api } from "./api.js";
import { initSearch } from "./search.js";

$showRegister.addEventListener("click", (e) => {
  e.preventDefault();
  $loginSection.hidden = true;
  $registerSection.hidden = false;
  $registerForm.reset();
  $registerError.hidden = true;
  $registerSuccess.hidden = true;
});

$showLogin.addEventListener("click", (e) => {
  e.preventDefault();
  $registerSection.hidden = true;
  $loginSection.hidden = false;
  $loginError.hidden = true;
});

$loginForm.addEventListener("submit", async e => {
  e.preventDefault();
  $loginError.hidden = true;
  const fd = new FormData($loginForm);
  const btn = $loginForm.querySelector('button[type="submit"]');
  btn.disabled = true; btn.textContent = "Вход…";
  try {
    const res = await api("/api/auth/login", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify({
        email: (fd.get("email") || "").toString().trim(),
        password: (fd.get("password") || "").toString(),
      }),
    });
    saveSession(res.token, {
      userId: res.userId, name: res.name, email: res.email, role: res.role,
    });
    location.hash = "";
    showApp();
    initSearch();
  } catch (err) {
    $loginError.hidden = false;
    $loginError.textContent = err.message || "Не удалось войти";
  } finally {
    btn.disabled = false; btn.textContent = "Войти";
  }
});

$registerForm.addEventListener("submit", async e => {
  e.preventDefault();
  $registerError.hidden = true;
  $registerSuccess.hidden = true;
  
  const fd = new FormData($registerForm);
  const btn = $registerForm.querySelector('button[type="submit"]');
  
  const payload = {
    name: (fd.get("name") || "").toString().trim(),
    email: (fd.get("email") || "").toString().trim(),
    password: (fd.get("password") || "").toString(),
    role: (fd.get("role") || "").toString(),
  };

  btn.disabled = true;
  btn.textContent = "Создание…";

  try {
    await api("/api/auth/register", {
      method: "POST",
      skipAuth: true,
      body: JSON.stringify(payload)
    });

    $registerSuccess.hidden = false;
    $registerSuccess.textContent = "Аккаунт успешно создан! Теперь можно войти.";
    $registerForm.reset();

    setTimeout(() => {
      $registerSection.hidden = true;
      $loginSection.hidden = false;
      $loginForm.querySelector('[name="email"]').value = payload.email;
      $loginForm.querySelector('[name="password"]').focus();
    }, 2000);

  } catch (err) {
    $registerError.hidden = false;
    $registerError.textContent = err.message || "Ошибка регистрации";
  } finally {
    btn.disabled = false;
    btn.textContent = "Создать аккаунт";
  }
});

$logoutBtn.addEventListener("click", () => {
  clearSession();
  location.hash = "";
  showLogin();
});

window.addEventListener("hashchange", () => {
  if (!isLoggedIn()) return;
  renderNav();
  renderRoute();
});

if (isLoggedIn()) {
  showApp();
  initSearch();
} else showLogin();
