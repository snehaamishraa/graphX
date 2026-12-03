/**
 * Full page load instead of client-side navigation. Used after signing in or
 * out, so no page state from the previous session stays in memory.
 */
export function hardNavigate(path: string): void {
  window.location.assign(path);
}
