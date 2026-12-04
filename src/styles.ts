export type OverlayStyle = "classic" | "material" | "glass" | "text" | "solid";
export type Placement = "top" | "bottom" | "left" | "right";
export const placementOptions: Placement[] = ["top", "bottom", "left", "right"];

export type ColorRole = "background" | "text" | "accent";
export type StyleColors = Partial<Record<OverlayStyle, Partial<Record<ColorRole, string>>>>;

export const styleOptions: OverlayStyle[] = ["classic", "material", "glass", "text", "solid"];
export const styleDefaults: Record<OverlayStyle, Record<ColorRole, string>> = {
  classic: { background: "hsla(204, 45%, 13%, 0.9)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(201, 87%, 68%, 1)" },
  material: { background: "hsla(225, 20%, 16%, 0.96)", text: "hsla(210, 20%, 96%, 1)", accent: "hsla(260, 82%, 78%, 1)" },
  glass: { background: "hsla(210, 35%, 22%, 0.65)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(190, 90%, 75%, 1)" },
  text: { background: "hsla(0, 0%, 0%, 0)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(0, 0%, 100%, 1)" },
  solid: { background: "hsla(0, 0%, 0%, 1)", text: "hsla(0, 0%, 100%, 1)", accent: "hsla(45, 100%, 55%, 1)" },
};

export function colorsFor(style: OverlayStyle, saved: StyleColors): Record<ColorRole, string> {
  return { ...styleDefaults[style], ...saved[style] };
}

export function colorRoles(style: OverlayStyle): ColorRole[] {
  return style === "text" ? ["text"] : ["background", "text", "accent"];
}

export function colorParts(color: string): [number, number, number, number] {
  const match = /^hsla\(([\d.]+), ([\d.]+)%, ([\d.]+)%, ([\d.]+)\)$/.exec(color);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])] : [0, 0, 100, 1];
}

export function isSidePlacement(position: Placement): boolean {
  return position === "left" || position === "right";
}
