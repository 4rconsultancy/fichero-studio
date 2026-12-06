/**
 * QR and 1D barcodes, sized in whole printer dots so they stay scannable.
 */
import qrcode from "qrcode-generator";

export type Quality = "good" | "ok" | "bad";

export interface QrFit {
  modules: boolean[][];
  count: number; // modules per side
  dotsPerModule: number;
  size: number; // dots per side (without quiet zone)
  ecc: "L" | "M" | "Q" | "H";
  quality: Quality; // good >= 3 dots/module, ok = 2, bad < 2 (not reliably scannable)
}

const ECC_ORDER = ["H", "Q", "M", "L"] as const;

function make(data: string, ecc: (typeof ECC_ORDER)[number]) {
  const q = qrcode(0, ecc);
  q.addData(data, "Byte");
  q.make();
  const n = q.getModuleCount();
  const modules: boolean[][] = [];
  for (let r = 0; r < n; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < n; c++) row.push(q.isDark(r, c));
    modules.push(row);
  }
  return { modules, n };
}

/**
 * Pick the most robust QR that still fits `maxDots` with the largest module size.
 * Prefers >= 3 dots/module (good), then 2 (ok). Error correction is lowered before
 * the module size is.
 */
export function fitQr(data: string, maxDots: number): QrFit {
  if (!data) throw new Error("empty");
  const cands: QrFit[] = [];
  for (const ecc of ECC_ORDER) {
    let m;
    try {
      m = make(data, ecc);
    } catch {
      continue; // too much data for this ECC level
    }
    const dpm = Math.floor(maxDots / m.n);
    const quality: Quality = dpm >= 3 ? "good" : dpm === 2 ? "ok" : "bad";
    cands.push({ modules: m.modules, count: m.n, dotsPerModule: Math.max(1, dpm), size: m.n * Math.max(1, dpm), ecc, quality });
  }
  if (!cands.length) throw new Error("too-long");
  const rank = (f: QrFit) => f.dotsPerModule * 10 + (3 - ECC_ORDER.indexOf(f.ecc));
  // best module size first; among equal sizes the strongest error correction
  cands.sort((a, b) => rank(b) - rank(a));
  return cands[0];
}

// ---------------- Code 128 ----------------

const C128 = [
  "212222","222122","222221","121223","121322","131222","122213","122312","132212","221213",
  "221312","231212","112232","122132","122231","113222","123122","123221","223211","221132",
  "221231","213212","223112","312131","311222","321122","321221","312212","322112","322211",
  "212123","212321","232121","111323","131123","131321","112313","132113","132311","211313",
  "231113","231311","112133","112331","132131","113123","113321","133121","313121","211331",
  "231131","213113","213311","213131","311123","311321","331121","312113","312311","332111",
  "314111","221411","431111","111224","111422","121124","121421","141122","141221","112214",
  "112412","122114","122411","142112","142211","241211","221114","413111","241112","134111",
  "111242","121142","121241","114212","124112","124211","411212","421112","421211","212141",
  "214121","412121","111143","111341","131141","114113","114311","411113","411311","113141",
  "114131","311141","411131","211412","211214","211232","2331112",
];

/** Returns module pattern as a string of "1" (bar) and "0" (space), incl. quiet-zone-free. */
export function code128(value: string): string {
  if (!/^[\x20-\x7e]*$/.test(value) || !value) throw new Error("charset");
  const codes: number[] = [];
  const allDigits = /^\d+$/.test(value) && value.length >= 4 && value.length % 2 === 0;
  if (allDigits) {
    codes.push(105); // Start C
    for (let i = 0; i < value.length; i += 2) codes.push(parseInt(value.slice(i, i + 2), 10));
  } else {
    codes.push(104); // Start B
    for (const ch of value) codes.push(ch.charCodeAt(0) - 32);
  }
  let sum = codes[0];
  for (let i = 1; i < codes.length; i++) sum += codes[i] * i;
  codes.push(sum % 103, 106);
  let bits = "";
  for (const c of codes) {
    const w = C128[c];
    for (let i = 0; i < w.length; i++) bits += (i % 2 === 0 ? "1" : "0").repeat(+w[i]);
  }
  return bits;
}

// ---------------- EAN-13 ----------------

const EAN_L = ["0001101","0011001","0010011","0111101","0100011","0110001","0101111","0111011","0110111","0001011"];
const EAN_G = ["0100111","0110011","0011011","0100001","0011101","0111001","0000101","0010001","0001001","0010111"];
const EAN_R = ["1110010","1100110","1101100","1000010","1011100","1001110","1010000","1000100","1001000","1110100"];
const EAN_PARITY = ["LLLLLL","LLGLGG","LLGGLG","LLGGGL","LGLLGG","LGGLLG","LGGGLL","LGLGLG","LGLGGL","LGGLGL"];

export function ean13Checksum(d12: string): number {
  let s = 0;
  for (let i = 0; i < 12; i++) s += +d12[i] * (i % 2 ? 3 : 1);
  return (10 - (s % 10)) % 10;
}

/** Accepts 12 digits (checksum added) or 13 digits (checksum verified). */
export function ean13(value: string): { bits: string; digits: string } {
  const v = value.replace(/\s/g, "");
  if (!/^\d{12,13}$/.test(v)) throw new Error("ean-format");
  const d12 = v.slice(0, 12);
  const check = ean13Checksum(d12);
  if (v.length === 13 && +v[12] !== check) throw new Error("ean-checksum");
  const digits = d12 + check;
  const parity = EAN_PARITY[+digits[0]];
  let bits = "101";
  for (let i = 1; i <= 6; i++) bits += (parity[i - 1] === "L" ? EAN_L : EAN_G)[+digits[i]];
  bits += "01010";
  for (let i = 7; i <= 12; i++) bits += EAN_R[+digits[i]];
  bits += "101";
  return { bits, digits };
}

export interface BarFit {
  bits: string;
  dotsPerModule: number;
  width: number;
  quality: Quality; // good >= 2 dots/module, bad = 1 (too thin for a thermal head)
}

export function fitBars(bits: string, maxDots: number): BarFit {
  const dpm = Math.floor(maxDots / bits.length);
  if (dpm < 1) return { bits, dotsPerModule: 0, width: bits.length, quality: "bad" };
  return { bits, dotsPerModule: dpm, width: bits.length * dpm, quality: dpm >= 2 ? "good" : "bad" };
}

// ---------------- QR payload formats ----------------

// WIFI: escape \ ; , : "   MECARD: escape \ ; , (a colon in URLs must stay readable)
const esc = (s: string) => s.replace(/([\\;,:"])/g, "\\$1");
const escMe = (s: string) => s.replace(/([\\;,])/g, "\\$1");

export const payload = {
  url(u: string) {
    u = u.trim();
    if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u)) u = "https://" + u;
    return u;
  },
  wifi(ssid: string, password: string, security: "WPA" | "WEP" | "nopass", hidden = false) {
    return `WIFI:T:${security};S:${esc(ssid)};${security === "nopass" ? "" : `P:${esc(password)};`}${hidden ? "H:true;" : ""};`;
  },
  whatsapp(phone: string, text = "") {
    const num = phone.replace(/[^\d]/g, "").replace(/^00/, "");
    return `https://wa.me/${num}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
  },
  /** MeCard: much shorter than vCard, read by iOS and Android cameras. */
  contact(c: { name?: string; phone?: string; email?: string; org?: string; url?: string; address?: string }) {
    const parts = [
      c.name && `N:${escMe(c.name)}`,
      c.org && `ORG:${escMe(c.org)}`,
      c.phone && `TEL:${escMe(c.phone.replace(/\s/g, ""))}`,
      c.email && `EMAIL:${escMe(c.email)}`,
      c.url && `URL:${escMe(c.url)}`,
      c.address && `ADR:${escMe(c.address)}`,
    ].filter(Boolean);
    return `MECARD:${parts.join(";")};;`;
  },
};
