/**
 * Overlay layer bounding box calculation.
 * Calculates the normalized position and size of an overlay layer
 * relative to the canvas.
 *
 * @param overlay - The overlay layer configuration
 * @param width - Canvas width in CSS pixels
 * @param height - Canvas height in CSS pixels
 * @param padding - Composition padding (0-1 range)
 * @returns Object with center position (cx, cy) and dimensions (w, h)
 */
export function overlayLayerBox(
  overlay: { on: boolean; anchor: string; depth: string; x: number; y: number; scale: number; opacity: number },
  width: number,
  height: number,
  padding: number
): { cx: number; cy: number; w: number; h: number } {
  const inset = Math.max(0, Math.min(0.45, padding));
  const scale = 1 - inset * 2;
  const contentWidth = width * scale;
  const contentHeight = height * scale;
  const contentX = width * inset;
  const contentY = height * inset;

  const anchor = overlay.anchor;
  let cx = contentX;
  let cy = contentY;
  let w = contentWidth;
  let h = contentHeight;

  switch (anchor) {
    case 'tl':
      cx = contentX;
      cy = contentY;
      break;
    case 'tc':
      cx = contentX + (width - contentWidth) / 2;
      cy = contentY;
      break;
    case 'tr':
      cx = contentX + width - contentWidth;
      cy = contentY;
      break;
    case 'ml':
      cx = contentX;
      cy = contentY + (height - contentHeight) / 2;
      break;
    case 'mc':
      cx = contentX + (width - contentWidth) / 2;
      cy = contentY + (height - contentHeight) / 2;
      break;
    case 'mr':
      cx = contentX + width - contentWidth;
      cy = contentY + (height - contentHeight) / 2;
      break;
    case 'bl':
      cx = contentX;
      cy = contentY + height - contentHeight;
      break;
    case 'bc':
      cx = contentX + (width - contentWidth) / 2;
      cy = contentY + height - contentHeight;
      break;
    case 'br':
      cx = contentX + width - contentWidth;
      cy = contentY + height - contentHeight;
      break;
  }

  return { cx, cy, w, h };
}
