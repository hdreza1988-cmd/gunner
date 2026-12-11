export function computeAdaptiveZoom(width: number, height: number, userZoom = 1): number {
  const safeW = Math.max(320, width || 1280);
  const safeH = Math.max(240, height || 720);
  // Target a consistent tactical field-of-view (~1180x680 virtual combat arena baseline)
  // while keeping wide desktops crisp and short mobile landscape viewports readable.
  const baseScale = Math.min(safeW / 1180, safeH / 680);
  const adaptive = Math.max(0.56, Math.min(1.18, baseScale));
  const clampedUser = Math.max(0.75, Math.min(1.3, userZoom || 1));
  return Number((adaptive * clampedUser).toFixed(3));
}
