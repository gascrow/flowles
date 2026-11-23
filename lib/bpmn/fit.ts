/**
 * Fit a diagram in the canvas with room for the overlays: the tool palette on the left and the zoom
 * controls at the top right. bpmn-js's own "fit-viewport" uses the full container, so the start event
 * ends up under the palette and the top right under the zoom controls.
 */
export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface FitPadding {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export const CANVAS_PADDING: FitPadding = { left: 84, right: 32, top: 68, bottom: 32 };

/**
 * Viewbox (in diagram coordinates) that shows `inner` centred in the free area of a container of
 * `outer` pixels. Never zooms in past 100% and never below 20%.
 */
export function fitViewbox(inner: Box, outer: { width: number; height: number }, padding: FitPadding = CANVAS_PADDING): Box | null {
  if (!inner.width || !inner.height || outer.width <= 0 || outer.height <= 0) return null;
  const availW = Math.max(40, outer.width - padding.left - padding.right);
  const availH = Math.max(40, outer.height - padding.top - padding.bottom);
  const scale = Math.max(0.2, Math.min(1, availW / inner.width, availH / inner.height));
  const offsetX = padding.left + Math.max(0, (availW - inner.width * scale) / 2);
  const offsetY = padding.top + Math.max(0, (availH - inner.height * scale) / 2);
  return {
    x: inner.x - offsetX / scale,
    y: inner.y - offsetY / scale,
    width: outer.width / scale,
    height: outer.height / scale,
  };
}
