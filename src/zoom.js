export const ZOOM_MIN = 0.6
export const ZOOM_MAX = 1.5
// Free-form (pinch) zoom factors, kept to whole percents so the HUD label matches.
export const clampZoom = (factor) => Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, Math.round(factor * 100) / 100))
// Mouse wheel: 100 px is one notch, about 8%; scrolling up zooms in.
export const wheelZoom = (factor, delta) => clampZoom(factor * Math.exp(-delta * 0.0008))
