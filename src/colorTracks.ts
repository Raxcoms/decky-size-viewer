export const checkerboard = "repeating-conic-gradient(#d0d0d0 0% 25%, #707070 0% 50%)";

export function colorTracks(hue: number, saturation: number, lightness: number) {
  return {
    hue: "linear-gradient(90deg, hsl(0, 100%, 50%), hsl(60, 100%, 50%), hsl(120, 100%, 50%), hsl(180, 100%, 50%), hsl(240, 100%, 50%), hsl(300, 100%, 50%), hsl(360, 100%, 50%))",
    saturation: `linear-gradient(90deg, hsl(${hue}, 0%, 50%), hsl(${hue}, 100%, 50%))`,
    lightness: `linear-gradient(90deg, hsl(${hue}, ${saturation}%, 0%), hsl(${hue}, ${saturation}%, 50%), hsl(${hue}, ${saturation}%, 100%))`,
    alpha: `linear-gradient(90deg, hsla(${hue}, ${saturation}%, ${lightness}%, 0), hsla(${hue}, ${saturation}%, ${lightness}%, 1)), ${checkerboard}`,
  };
}
