let cache = null;

export function invalidateMyProjects() {
  cache = null;
}

export function getMyProjectsCache() {
  return cache;
}

export function setMyProjectsCache(projects) {
  cache = projects;
}
