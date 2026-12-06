/**
 * Label templates: a field schema (drives the form) + a layout function (drives rendering).
 * Field labels are i18n keys: `field.<name>`; template names: `tpl.<id>`.
 */
import { type Box, type Geometry, boxH, boxW } from "./geometry";
import { type Element } from "./render";
import { code128, ean13, payload } from "./codes";

export type FieldType = "text" | "textarea" | "select" | "checkbox" | "file";

export interface Field {
  name: string;
  type: FieldType;
  default?: string | boolean;
  options?: string[]; // for select; labels are i18n keys `opt.<value>`
  placeholder?: string; // i18n key or literal example
  rows?: number;
  showIf?: (v: Values) => boolean;
}

export type Values = Record<string, any>;

export interface Options {
  border: boolean;
  bold: boolean;
  align: "left" | "center";
}

export interface Template {
  id: string;
  icon: string; // emoji keeps the bundle tiny
  fields: Field[];
  layout: (v: Values, g: Geometry, o: Options) => Element[];
  /** template recommends a longer label (shown as a hint) */
  minLengthMm?: number;
}

// ---------- layout helpers ----------

const shrink = (b: Box, d: number): Box => ({ x0: b.x0 + d, y0: b.y0 + d, x1: b.x1 - d, y1: b.y1 - d });

function frame(g: Geometry, o: Options): { inner: Box; els: Element[] } {
  if (!o.border) return { inner: shrink(g.content, 1), els: [] };
  return { inner: shrink(g.content, 5), els: [{ type: "frame", box: g.content, radius: 8, width: 2 }] };
}

/** Square on the left (height of box) + the remaining box on the right. */
function squareLeft(b: Box, gap = 5): [Box, Box] {
  const s = Math.min(boxH(b), boxW(b));
  return [{ x0: b.x0, y0: b.y0, x1: b.x0 + s, y1: b.y0 + s }, { x0: b.x0 + s + gap, y0: b.y0, x1: b.x1, y1: b.y1 }];
}

/** Split vertically by weights. */
function rows(b: Box, weights: number[], gap = 2): Box[] {
  const total = weights.reduce((a, c) => a + c, 0);
  const avail = boxH(b) - gap * (weights.length - 1);
  let y = b.y0;
  return weights.map((w, i) => {
    const h = i === weights.length - 1 ? b.y1 - y : Math.round((avail * w) / total);
    const r = { x0: b.x0, y0: y, x1: b.x1, y1: y + h };
    y += h + gap;
    return r;
  });
}

const lines = (s: string, max = 4) => (s || "").split("\n").filter((l) => l.trim()).slice(0, max).join("\n");

function textWithSub(box: Box, main: string, sub: string, o: Options): Element[] {
  if (!sub) return [{ type: "text", box, text: main, bold: o.bold, align: o.align, id: "main" }];
  const [a, b] = rows(box, [3, 1]);
  return [
    { type: "text", box: a, text: main, bold: o.bold, align: o.align, id: "main" },
    { type: "text", box: b, text: sub, align: o.align, maxPx: 22, id: "sub" },
  ];
}

function qrWithText(box: Box, data: string, title: string, body: string, o: Options): Element[] {
  if (!title && !body) return [{ type: "qr", box, data, id: "qr" }];
  const [q, rest] = squareLeft(box);
  const els: Element[] = [{ type: "qr", box: q, data, id: "qr" }];
  if (title && body) {
    const [a, b] = rows(rest, [3, 2]);
    els.push({ type: "text", box: a, text: title, bold: o.bold, align: o.align, id: "title" });
    els.push({ type: "text", box: b, text: body, align: o.align, id: "body" });
  } else els.push({ type: "text", box: rest, text: title || body, bold: o.bold, align: o.align, id: "title" });
  return els;
}

// ---------- templates ----------

export const TEMPLATES: Template[] = [
  {
    id: "text",
    icon: "Aa",
    fields: [
      { name: "text", type: "textarea", rows: 3, default: "" },
      { name: "sub", type: "text", default: "" },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      return [...f.els, ...textWithSub(f.inner, lines(v.text, 3), v.sub, o)];
    },
  },
  {
    id: "address",
    icon: "✉️",
    minLengthMm: 40,
    fields: [
      { name: "name", type: "text", default: "" },
      { name: "address", type: "textarea", rows: 3, default: "" },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const body = lines(v.address, 3);
      const n = body ? body.split("\n").length : 0;
      if (!v.name) return [...f.els, { type: "text", box: f.inner, text: body, align: o.align, id: "address" }];
      if (!n) return [...f.els, { type: "text", box: f.inner, text: v.name, bold: o.bold, align: o.align, id: "name" }];
      const [a, b] = rows(f.inner, [1.15, n]);
      return [
        ...f.els,
        { type: "text", box: a, text: v.name, bold: o.bold, align: o.align, id: "name" },
        { type: "text", box: b, text: body, align: o.align, id: "address" },
      ];
    },
  },
  {
    id: "contact",
    icon: "👤",
    fields: [
      { name: "name", type: "text", default: "" },
      { name: "phone", type: "text", default: "" },
      { name: "email", type: "text", default: "" },
      { name: "org", type: "text", default: "" },
      { name: "website", type: "text", default: "" },
      { name: "caption", type: "checkbox", default: true },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const data = payload.contact({ name: v.name, phone: v.phone, email: v.email, org: v.org, url: v.website });
      return [...f.els, ...qrWithText(f.inner, data, v.caption ? v.name : "", v.caption ? v.phone || v.email : "", o)];
    },
  },
  {
    id: "whatsapp",
    icon: "💬",
    fields: [
      { name: "phone", type: "text", default: "", placeholder: "+31 6 12345678" },
      { name: "message", type: "text", default: "" },
      { name: "caption", type: "text", default: "WhatsApp" },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const data = v.phone ? payload.whatsapp(v.phone, v.message) : "";
      return [...f.els, ...qrWithText(f.inner, data, v.caption, "", o)];
    },
  },
  {
    id: "website",
    icon: "🌐",
    fields: [
      { name: "url", type: "text", default: "", placeholder: "example.com" },
      { name: "caption", type: "text", default: "" },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      return [...f.els, ...qrWithText(f.inner, payload.url(v.url || ""), v.caption, "", o)];
    },
  },
  {
    id: "wifi",
    icon: "📶",
    fields: [
      { name: "ssid", type: "text", default: "" },
      { name: "password", type: "text", default: "" },
      { name: "security", type: "select", options: ["WPA", "WEP", "nopass"], default: "WPA" },
      { name: "hidden", type: "checkbox", default: false },
      { name: "showText", type: "checkbox", default: true },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const data = v.ssid ? payload.wifi(v.ssid, v.password || "", v.security, !!v.hidden) : "";
      return [
        ...f.els,
        ...qrWithText(f.inner, data, v.showText ? v.ssid : "", v.showText && v.security !== "nopass" ? v.password : "", o),
      ];
    },
  },
  {
    id: "product",
    icon: "🏷️",
    minLengthMm: 40,
    fields: [
      { name: "name", type: "text", default: "" },
      { name: "price", type: "text", default: "" },
      { name: "codeType", type: "select", options: ["none", "ean13", "code128"], default: "none" },
      { name: "code", type: "text", default: "", showIf: (v) => v.codeType !== "none" },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const els: Element[] = [...f.els];
      let bits = "", caption = "";
      if (v.codeType !== "none" && v.code) {
        try {
          if (v.codeType === "ean13") ({ bits, digits: caption } = ean13(v.code));
          else (bits = code128(v.code)), (caption = v.code);
        } catch (e) {
          // reported as an issue by the caller via validate()
        }
      }
      const top = bits ? rows(f.inner, [1, 1.6])[0] : f.inner;
      if (v.price) {
        const pw = Math.round(boxW(top) * 0.38);
        els.push({ type: "text", box: { ...top, x1: top.x1 - pw - 4 }, text: v.name || "", bold: o.bold, align: "left", id: "name" });
        els.push({ type: "text", box: { ...top, x0: top.x1 - pw }, text: v.price, bold: true, align: "right", id: "price" });
      } else els.push({ type: "text", box: top, text: v.name || "", bold: o.bold, align: o.align, id: "name" });
      if (bits) els.push({ type: "bars", box: rows(f.inner, [1, 1.6])[1], bits, caption, id: "barcode" });
      return els;
    },
  },
  {
    id: "asset",
    icon: "🔖",
    fields: [
      { name: "title", type: "text", default: "" },
      { name: "id", type: "text", default: "IT-{n}" },
      { name: "qr", type: "checkbox", default: true },
      { name: "qrData", type: "text", default: "", placeholder: "https://inventory.example.com/{id}", showIf: (v) => !!v.qr },
    ],
    layout(v, g, o) {
      const f = frame(g, o);
      const els: Element[] = [...f.els];
      let box = f.inner;
      if (v.qr) {
        const data = (v.qrData || "").trim() ? v.qrData.replaceAll("{id}", v.id) : v.id;
        const [q, rest] = squareLeft(box);
        els.push({ type: "qr", box: q, data, id: "qr" });
        box = rest;
      }
      if (v.title) {
        const [a, b] = rows(box, [1, 2]);
        els.push({ type: "text", box: a, text: v.title, align: o.align, id: "title" });
        els.push({ type: "text", box: b, text: v.id, bold: true, align: o.align, id: "assetId" });
      } else els.push({ type: "text", box, text: v.id, bold: true, align: o.align, id: "assetId" });
      return els;
    },
  },
  {
    id: "image",
    icon: "🖼️",
    fields: [
      { name: "image", type: "file" },
      { name: "dither", type: "checkbox", default: true },
    ],
    layout(v, g) {
      if (!v.image) return [];
      return [{ type: "image", box: g.content, source: v.image, dither: !!v.dither }];
    },
  },
];

export const templateById = (id: string) => TEMPLATES.find((t) => t.id === id) ?? TEMPLATES[0];

export function defaults(t: Template): Values {
  const v: Values = {};
  for (const f of t.fields) if (f.default !== undefined) v[f.name] = f.default;
  return v;
}

/** Template-specific input problems (beyond layout printability). */
export function validate(t: Template, v: Values): { code: string; params?: Record<string, string | number> }[] {
  const out: { code: string; params?: Record<string, string | number> }[] = [];
  if (t.id === "product" && v.codeType !== "none" && v.code) {
    try {
      v.codeType === "ean13" ? ean13(v.code) : code128(v.code);
    } catch (e: any) {
      out.push({ code: `issue.${e.message === "ean-checksum" ? "eanChecksum" : v.codeType === "ean13" ? "eanFormat" : "code128Chars"}` });
    }
  }
  if (t.id === "whatsapp" && v.phone && !/^\+|^00/.test(v.phone.trim())) out.push({ code: "issue.waIntl" });
  return out;
}

// ---------- series ----------

export interface Series {
  enabled: boolean;
  start: number;
  count: number;
  step: number;
  digits: number;
}

export const DEFAULT_SERIES: Series = { enabled: false, start: 1, count: 10, step: 1, digits: 3 };

/** Replace {n} (series number) and {date} in every string value. */
export function substitute(v: Values, n: number | null, digits: number, now = new Date()): Values {
  const date = now.toLocaleDateString();
  const num = n === null ? "" : String(n).padStart(digits, "0");
  const out: Values = {};
  for (const [k, val] of Object.entries(v))
    out[k] = typeof val === "string" ? val.replaceAll("{n}", num).replaceAll("{date}", date) : val;
  return out;
}

export function expandSeries(v: Values, s: Series): Values[] {
  if (!s.enabled) return [substitute(v, s.start, s.digits)];
  const count = Math.max(1, Math.min(500, Math.floor(s.count)));
  return Array.from({ length: count }, (_, i) => substitute(v, s.start + i * s.step, s.digits));
}

export const usesSeries = (v: Values) => Object.values(v).some((x) => typeof x === "string" && x.includes("{n}"));
