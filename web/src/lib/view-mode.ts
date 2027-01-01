/** Shared layout-scale helpers for the handheld mobile/desktop view toggle. */
export const VIEW_KEY = 'bronne.hrms.view';
export const VIEW_POS_KEY = 'bronne.hrms.viewPos';
export const DESKTOP_WIDTH = 1280;

export function isHandheld(): boolean {
  return window.matchMedia('(pointer: coarse)').matches && window.screen.width < 1024;
}

export function readDesktopChoice(): boolean {
  try {
    return localStorage.getItem(VIEW_KEY) === 'desktop';
  } catch {
    return false;
  }
}

/** CSS `zoom` keeps fixed controls finger-sized on the zoomed-out desktop layout. */
export function viewZoom(): number {
  return isHandheld() && readDesktopChoice() ? DESKTOP_WIDTH / window.screen.width : 1;
}

/** Visible viewport in the same visual pixels used for fixed-control positions. */
export function visualViewportSize(): { width: number; height: number } {
  const zoom = viewZoom();
  return {
    width: document.documentElement.clientWidth / zoom,
    height: document.documentElement.clientHeight / zoom,
  };
}
