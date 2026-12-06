/**
 * Renders a list of layout elements onto a 1-bit canvas and reports printability issues.
 */
import { type Box, boxH, boxW } from "./geometry";
import { type Quality, fitBars, fitQr } from "./codes";

export const FONT_FAMILY = `"Inter", "Segoe UI", Arial, sans-serif`;

/** text smaller than this (font px = dots) gets a warning / is considered unreadable */
export const TEXT_WARN_PX = 10;
export const TEXT_MIN_PX = 7;

export type Element =
  | { type: "text"; box: Box; text: string; bold?: boolean; align?: "left" | "center" | "right"; maxPx?: number; id?: string }
  | { type: "qr"; box: Box; data: string; align?: "left" | "center" | "right"; id?: string }
  | { type: "bars"; box: Box; bits: string; caption?: string; id?: string }
  | { type: "image"; box: Box; source: CanvasImageSource & { width: number; height: number }; dither?: boolean; id?: string }
  | { type: "frame"; box: Box; radius?: number; width?: number }
  | { type: "fill"; box: Box };

export interface Issue {
  level: "warn" | "error";
  /** i18n key, e.g. "issue.qrSmall" */
  code: string;
  params?: Record<string, string | number>;
  id?: string;
}

export interface RenderResult {
  canvas: HTMLCanvasElement | OffscreenCanvas;
  issues: Issue[];
  /** per element quality info, for UI badges */
  info: { id?: string; kind: string; quality: Quality; detail: string }[];
}

type Ctx = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

function newCanvas(w: number, h: number) {
  if (typeof OffscreenCanvas !== "undefined") return new OffscreenCanvas(w, h);
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

const fontSpec = (px: number, bold?: boolean) => `${bold ? 700 : 500} ${px}px ${FONT_FAMILY}`;

function measureLines(ctx: Ctx, lines: string[], px: number, bold?: boolean) {
  ctx.font = fontSpec(px, bold);
  let w = 0;
  for (const l of lines) w = Math.max(w, ctx.measureText(l || " ").width);
  const lineH = Math.ceil(px * 1.18);
  return { w, h: lineH * lines.length - Math.round(px * 0.18), lineH };
}

/** Largest font size (in dots) at which all lines fit the box. */
export function fitText(ctx: Ctx, lines: string[], box: Box, bold?: boolean, maxPx = 200): number {
  let lo = 4, hi = Math.min(maxPx, Math.max(4, boxH(box))), best = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const m = measureLines(ctx, lines, mid, bold);
    if (m.w <= boxW(box) && m.h <= boxH(box)) {
      best = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return best;
}

function drawText(ctx: Ctx, el: Extract<Element, { type: "text" }>, res: RenderResult) {
  const lines = el.text.split("\n").map((l) => l.trimEnd());
  if (!lines.some((l) => l)) return;
  const px = fitText(ctx, lines, el.box, el.bold, el.maxPx);
  const quality: Quality = px >= TEXT_WARN_PX ? "good" : px >= TEXT_MIN_PX ? "ok" : "bad";
  res.info.push({ id: el.id, kind: "text", quality, detail: `${(px / 8).toFixed(1)} mm` });
  if (px < TEXT_MIN_PX) {
    res.issues.push({ level: "error", code: "issue.textTooSmall", params: { mm: (px / 8).toFixed(1) }, id: el.id });
    if (px === 0) return;
  } else if (px < TEXT_WARN_PX) {
    res.issues.push({ level: "warn", code: "issue.textSmall", params: { mm: (px / 8).toFixed(1) }, id: el.id });
  }
  const m = measureLines(ctx, lines, px, el.bold);
  ctx.font = fontSpec(px, el.bold);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#000";
  const asc = Math.round(px * 0.92);
  let y = el.box.y0 + Math.round((boxH(el.box) - m.h) / 2) + asc - Math.round(px * 0.1);
  for (const l of lines) {
    const w = ctx.measureText(l).width;
    const x =
      el.align === "left" ? el.box.x0 : el.align === "right" ? el.box.x1 - w : el.box.x0 + (boxW(el.box) - w) / 2;
    ctx.fillText(l, Math.round(x), y);
    y += m.lineH;
  }
}

function drawQr(ctx: Ctx, el: Extract<Element, { type: "qr" }>, res: RenderResult) {
  if (!el.data) {
    res.issues.push({ level: "error", code: "issue.qrEmpty", id: el.id });
    return;
  }
  let q;
  try {
    q = fitQr(el.data, Math.min(boxW(el.box), boxH(el.box)));
  } catch {
    res.issues.push({ level: "error", code: "issue.qrTooLong", id: el.id });
    return;
  }
  res.info.push({ id: el.id, kind: "qr", quality: q.quality, detail: `${q.count}×${q.count}, ${q.dotsPerModule} dot/module, ECC ${q.ecc}` });
  if (q.quality === "bad")
    res.issues.push({ level: "error", code: "issue.qrTooDense", params: { chars: el.data.length }, id: el.id });
  else if (q.quality === "ok") res.issues.push({ level: "warn", code: "issue.qrDense", id: el.id });
  const s = q.dotsPerModule;
  const x0 =
    el.align === "left" ? el.box.x0 : el.align === "right" ? el.box.x1 - q.size : el.box.x0 + Math.floor((boxW(el.box) - q.size) / 2);
  const y0 = el.box.y0 + Math.floor((boxH(el.box) - q.size) / 2);
  ctx.fillStyle = "#000";
  q.modules.forEach((row, r) => row.forEach((on, c) => on && ctx.fillRect(x0 + c * s, y0 + r * s, s, s)));
}

function drawBars(ctx: Ctx, el: Extract<Element, { type: "bars" }>, res: RenderResult) {
  const capH = el.caption ? Math.max(10, Math.min(18, Math.round(boxH(el.box) * 0.28))) : 0;
  const f = fitBars(el.bits, boxW(el.box));
  res.info.push({ id: el.id, kind: "barcode", quality: f.quality, detail: `${f.dotsPerModule} dot/module` });
  if (f.quality === "bad") {
    res.issues.push({ level: "error", code: "issue.barsTooLong", id: el.id });
    if (f.dotsPerModule === 0) return;
  }
  const x0 = el.box.x0 + Math.floor((boxW(el.box) - f.width) / 2);
  const barH = boxH(el.box) - capH - (capH ? 2 : 0);
  ctx.fillStyle = "#000";
  for (let i = 0; i < f.bits.length; i++) if (f.bits[i] === "1") ctx.fillRect(x0 + i * f.dotsPerModule, el.box.y0, f.dotsPerModule, barH);
  if (el.caption)
    drawText(ctx, { type: "text", box: { x0: el.box.x0, y0: el.box.y1 - capH, x1: el.box.x1, y1: el.box.y1 }, text: el.caption, maxPx: capH + 2 }, res);
}

/** Floyd–Steinberg to pure black/white; returns a canvas of the given size. */
function ditherInto(src: CanvasImageSource & { width: number; height: number }, w: number, h: number, dither: boolean) {
  const c = newCanvas(w, h);
  const x = c.getContext("2d") as Ctx;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, w, h);
  x.drawImage(src, 0, 0, w, h);
  const img = x.getImageData(0, 0, w, h);
  const d = img.data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  for (let y = 0; y < h; y++)
    for (let xx = 0; xx < w; xx++) {
      const i = y * w + xx;
      const old = g[i];
      const nv = old < 128 ? 0 : 255;
      g[i] = nv;
      if (!dither) continue;
      const e = old - nv;
      if (xx + 1 < w) g[i + 1] += (e * 7) / 16;
      if (y + 1 < h) {
        if (xx > 0) g[i + w - 1] += (e * 3) / 16;
        g[i + w] += (e * 5) / 16;
        if (xx + 1 < w) g[i + w + 1] += e / 16;
      }
    }
  for (let i = 0; i < w * h; i++) d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = g[i], d[i * 4 + 3] = 255;
  x.putImageData(img, 0, 0);
  return c;
}

function drawImage(ctx: Ctx, el: Extract<Element, { type: "image" }>) {
  const s = Math.min(boxW(el.box) / el.source.width, boxH(el.box) / el.source.height);
  const w = Math.max(1, Math.round(el.source.width * s));
  const h = Math.max(1, Math.round(el.source.height * s));
  const bw = ditherInto(el.source, w, h, el.dither ?? true);
  ctx.drawImage(bw as CanvasImageSource, el.box.x0 + Math.floor((boxW(el.box) - w) / 2), el.box.y0 + Math.floor((boxH(el.box) - h) / 2));
}

export function render(width: number, height: number, elements: Element[], invert = false): RenderResult {
  const canvas = newCanvas(width, height);
  const ctx = canvas.getContext("2d") as Ctx;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  const res: RenderResult = { canvas, issues: [], info: [] };
  for (const el of elements) {
    if (el.type === "text") drawText(ctx, el, res);
    else if (el.type === "qr") drawQr(ctx, el, res);
    else if (el.type === "bars") drawBars(ctx, el, res);
    else if (el.type === "image") drawImage(ctx, el);
    else if (el.type === "fill") {
      ctx.fillStyle = "#000";
      ctx.fillRect(el.box.x0, el.box.y0, boxW(el.box), boxH(el.box));
    } else if (el.type === "frame") {
      const lw = el.width ?? 2;
      ctx.strokeStyle = "#000";
      ctx.lineWidth = lw;
      ctx.beginPath();
      const r = el.radius ?? 8;
      ctx.roundRect(el.box.x0 + lw / 2, el.box.y0 + lw / 2, boxW(el.box) - lw, boxH(el.box) - lw, r);
      ctx.stroke();
    }
  }
  // hard threshold: the printer has no grey
  const img = ctx.getImageData(0, 0, width, height);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let v = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2] < 150 ? 0 : 255;
    if (invert) v = 255 - v;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  return res;
}

/** Landscape 1-bit canvas -> printer raster rows (96 dots = 12 bytes per row), right edge first. */
export function toRaster(canvas: HTMLCanvasElement | OffscreenCanvas): { bytes: Uint8Array; rows: number } {
  const ctx = canvas.getContext("2d") as Ctx;
  const { width: W, height: H } = canvas;
  const px = ctx.getImageData(0, 0, W, H).data;
  const bpr = Math.ceil(H / 8);
  const out = new Uint8Array(W * bpr);
  // Equivalent to PIL rotate(90, expand=True): raster row r = design column (W-1-r),
  // raster column c = design row c.
  for (let r = 0; r < W; r++) {
    const x = W - 1 - r;
    for (let c = 0; c < H; c++) {
      if (px[(c * W + x) * 4] < 128) out[r * bpr + (c >> 3)] |= 0x80 >> (c & 7);
    }
  }
  return { bytes: out, rows: W };
}
