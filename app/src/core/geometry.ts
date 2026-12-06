/**
 * Physical geometry of the Fichero / AiYin D11s and its labels.
 *
 * Measured with oversized calibration labels (fw 2.4.9):
 *  - 203 dpi = 8 dots per mm, print head exactly 96 dots (12 mm) wide.
 *  - The head covers 0.25–12.25 mm of a ~13.7 mm high label; the bottom strip is unprintable.
 *  - The RIGHT edge of a design is printed first. Printing starts 1.5–2.0 mm after the
 *    label's leading edge (reverse feed is not supported), so that strip is unprintable too.
 *
 * Designs are "landscape": x = along the label (its length), y = across (0 = top edge).
 */

export const DOTS_PER_MM = 8;
export const HEAD_DOTS = 96;

export interface Calibration {
  /** worst-case unprintable strip at the label start, dots (default 16 = 2.0 mm) */
  deadStart: number;
  /** typical unprintable strip at the label start, dots (default 14 = 1.75 mm) */
  deadNominal: number;
  /** dots between label top edge and head dot 0 */
  headTop: number;
  /** label height across the head, dots */
  labelAcross: number;
}

export const DEFAULT_CALIBRATION: Calibration = {
  deadStart: 16,
  deadNominal: 14,
  headTop: 2,
  labelAcross: 110,
};

export type FitMode = "max" | "center";

export interface LabelSize {
  id: string;
  /** label length along the feed direction, mm */
  length: number;
  /** label height across the head, mm (informational; head is always 12 mm) */
  height: number;
}

/** Roll sizes sold for the D11 family (12 mm head). */
export const LABEL_SIZES: LabelSize[] = [
  { id: "14x30", length: 30, height: 14 },
  { id: "14x40", length: 40, height: 14 },
  { id: "14x50", length: 50, height: 14 },
  { id: "14x60", length: 60, height: 14 },
  { id: "12x22", length: 22, height: 12 },
  { id: "12x30", length: 30, height: 12 },
  { id: "12x40", length: 40, height: 12 },
  { id: "15x30", length: 30, height: 15 },
  { id: "15x50", length: 50, height: 15 },
];

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export const boxW = (b: Box) => b.x1 - b.x0;
export const boxH = (b: Box) => b.y1 - b.y0;

export interface Geometry {
  /** raster width (dots along the label) sent to the printer */
  width: number;
  /** raster height, always HEAD_DOTS */
  height: number;
  /** area where content may be drawn */
  content: Box;
  /** the physical label in raster coordinates (for previews): may extend outside the raster */
  label: Box;
}

export function geometry(size: LabelSize, fit: FitMode, cal: Calibration = DEFAULT_CALIBRATION): Geometry {
  const L = Math.round(size.length * DOTS_PER_MM);
  const labelAcross = Math.round(Math.min(size.height * DOTS_PER_MM, cal.labelAcross + (size.height - 14) * DOTS_PER_MM));
  // physical label in raster coordinates, for the typical dead zone
  const labelFor = (width: number): Box => ({
    x0: width + cal.deadNominal - L,
    y0: -cal.headTop,
    x1: width + cal.deadNominal,
    y1: labelAcross - cal.headTop,
  });

  if (fit === "center") {
    const width = L - cal.deadNominal;
    // equal clearance along the label (= worst-case dead zone at the start)
    const x0 = cal.deadStart;
    const x1 = width - (cal.deadStart - cal.deadNominal);
    // across: the bottom (unprintable) side is the limit; mirror it at the top
    const bottomGap = labelAcross - cal.headTop - HEAD_DOTS; // label below the head
    const y0 = Math.max(0, bottomGap - cal.headTop);
    return { width, height: HEAD_DOTS, content: { x0, y0, x1, y1: HEAD_DOTS }, label: labelFor(width) };
  }
  const width = L - cal.deadStart;
  return { width, height: HEAD_DOTS, content: { x0: 1, y0: 0, x1: width - 1, y1: HEAD_DOTS }, label: labelFor(width) };
}

export const mm = (dots: number) => dots / DOTS_PER_MM;
