import type { CSSProperties } from "react";

export const colorLabelStyle: CSSProperties = { display: "flex", width: "100%", textAlign: "left", alignItems: "center", justifyContent: "flex-start", gap: 8 };
export function swatchStyle(color: string): CSSProperties {
  return { display: "inline-block", width: 18, height: 18, flexShrink: 0, background: color, border: "1px solid #aaa", borderRadius: 3 };
}

// Steam does not expose these component styles through Decky's public props.
export const panelStyles = `.size-viewer-panel > div > div:first-child > div { color: #8b929a; }
.size-viewer-selectors button[role="combobox"] { width: 100%; min-width: 0; box-sizing: border-box; }`;
export function pickerStyles(track: string, tracks: { hue: string; saturation: string; lightness: string; alpha: string }): string {
  return `.size-viewer-footer button { width: auto; min-width: 0; flex: 1 1 0; }
.size-viewer-color-picker .${track} { --left-track-color: transparent; --colored-toggles-main-color: transparent; }
.size-viewer-hue .${track} { background: ${tracks.hue}; }
.size-viewer-saturation .${track} { background: ${tracks.saturation}; }
.size-viewer-lightness .${track} { background: ${tracks.lightness}; }
.size-viewer-alpha .${track} { background-image: ${tracks.alpha}; background-size: 100% 100%, 12px 12px; background-color: #d0d0d0; }`;
}
