/** Кэш «Мои проекты» строго привязан к userId — чужой аккаунт его не увидит. */
let cacheUserId = null;
let cacheProjects = null;

export function invalidateMyProjects() {
  cacheUserId = null;
  cacheProjects = null;
}

export function getMyProjectsCache(userId) {
  const uid = Number(userId);
  if (!uid || cacheUserId !== uid || !Array.isArray(cacheProjects)) return null;
  return cacheProjects;
}

export function setMyProjectsCache(userId, projects) {
  const uid = Number(userId);
  if (!uid) {
    invalidateMyProjects();
    return;
  }
  cacheUserId = uid;
  cacheProjects = Array.isArray(projects) ? projects : [];
}
