/**
 * Facade used by the UI (and any future agent bridge):
 *   values + template + options  ->  1-bit canvas, issues, printer raster.
 */
import { type Calibration, DEFAULT_CALIBRATION, type FitMode, type Geometry, type LabelSize, geometry } from "./geometry";
import { type Issue, type RenderResult, render, toRaster } from "./render";
import { type Series, type Values, expandSeries, templateById, validate } from "./templates";

export interface LabelOptions {
  size: LabelSize;
  fit: FitMode;
  border: boolean;
  bold: boolean;
  align: "left" | "center";
  invert: boolean;
  calibration?: Calibration;
}

export interface BuiltLabel extends RenderResult {
  geometry: Geometry;
  values: Values;
  /** worst problem: "error" blocks printing */
  level: "good" | "warn" | "error";
}

export function buildLabel(templateId: string, values: Values, o: LabelOptions): BuiltLabel {
  const t = templateById(templateId);
  const g = geometry(o.size, o.fit, o.calibration ?? DEFAULT_CALIBRATION);
  const r = render(g.width, g.height, t.layout(values, g, { border: o.border, bold: o.bold, align: o.align }), o.invert);
  const issues: Issue[] = [...validate(t, values).map((x) => ({ level: "error" as const, ...x })), ...r.issues];
  if (t.minLengthMm && o.size.length < t.minLengthMm)
    issues.push({ level: "warn", code: "issue.longerLabel", params: { mm: t.minLengthMm } });
  const level = issues.some((i) => i.level === "error") ? "error" : issues.length ? "warn" : "good";
  return { ...r, issues, geometry: g, values, level };
}

export function buildSeries(templateId: string, values: Values, series: Series, o: LabelOptions): BuiltLabel[] {
  return expandSeries(values, series).map((v) => buildLabel(templateId, v, o));
}

export const rasterOf = (l: BuiltLabel) => toRaster(l.canvas);
