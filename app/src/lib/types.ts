import type { Series, Values } from "../core/templates";

export interface UiOptions {
  sizeId: string;
  fit: "max" | "center";
  border: boolean;
  bold: boolean;
  invert: boolean;
  align: "left" | "center";
}

export interface SavedLabel {
  id: string;
  name: string;
  template: string;
  values: Values;
  options: UiOptions;
  series: Series;
  ts: number;
}
