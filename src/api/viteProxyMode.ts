/**
 * Whether the app should call Affine/Taostats via same-origin proxy paths (`/affine-*`, `/taostats-api`).
 * Still driven by Vite so `npm run preview` can opt in with `VITE_USE_API_PROXY=true` in `.env`.
 */
export function useRelativeApiProxyPaths(): boolean {
  return import.meta.env.DEV || import.meta.env.VITE_USE_API_PROXY === "true";
}
