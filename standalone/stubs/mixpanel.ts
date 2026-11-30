// No-op stand-in for @/lib/mixpanel in the standalone build (aliased in vite.standalone.config.ts),
// so mixpanel-browser and its session-recording code are not bundled into the single HTML file.
export function initMixpanel(): boolean {
  return false;
}
export function isMixpanelActive(): boolean {
  return false;
}
export function track(..._args: unknown[]): boolean {
  return false;
}
export function trackMixpanelEvent(..._args: unknown[]): boolean {
  return false;
}
export function identify(..._args: unknown[]): boolean {
  return false;
}
export function reset(): boolean {
  return false;
}
