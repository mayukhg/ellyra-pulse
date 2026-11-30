// No-op stand-in for @/lib/hotjar in the standalone build (aliased in vite.standalone.config.ts),
// so the Hotjar SDK is not bundled into the single HTML file.
export function initHotjar(): boolean {
  return false;
}
export function isHotjarActive(): boolean {
  return false;
}
export function trackHotjarEvent(_eventName: string): boolean {
  return false;
}
export function trackHotjarStateChange(_path: string): boolean {
  return false;
}
