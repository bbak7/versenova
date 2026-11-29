// Données locales de l'appareil pour le flux de découverte. Toutes les opérations sont protégées :
// le stockage peut être indisponible (navigation privée, quota, politique du navigateur).
export const KEYS = {
  favorites: "versenova:favorites:v1",
  seen: "versenova:deck-seen:v1",
  resume: "versenova:deck-resume:v1",
  state: "versenova:deck-state:v1",
  mode: "versenova:theme-mode:v1",
} as const;

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeJson(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* stockage indisponible : l'application reste utilisable sans mémoire locale */
  }
}
