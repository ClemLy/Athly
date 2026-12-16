export const MISSING_API_URL_MESSAGE =
  "Configuration incomplète : la variable API_URL n'est pas définie. L'application ne peut pas démarrer.";

// Construit la baseURL d'Axios, avec le préfixe /api. En production, aucune
// adresse de repli : un build sans API_URL ne doit pas écrire dans une autre base.
export function resolveApiConfig({ envUrl, isProduction }) {
  const url = (envUrl || '').trim().replace(/\/+$/, '');
  if (!url) {
    return { baseURL: '', error: isProduction ? MISSING_API_URL_MESSAGE : null };
  }
  return { baseURL: url.endsWith('/api') ? url : `${url}/api`, error: null };
}
