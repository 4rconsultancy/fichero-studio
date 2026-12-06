import { describe, expect, it } from "vitest";
import { code128, ean13, ean13Checksum, fitBars, fitQr, payload } from "./codes";
import { LABEL_SIZES, geometry } from "./geometry";
import { DEFAULT_SERIES, expandSeries } from "./templates";

describe("geometry (calibrated on a real D11s)", () => {
  const s30 = LABEL_SIZES[0];
  it("max uses every printable dot of a 30 mm label", () => {
    const g = geometry(s30, "max");
    expect(g.width).toBe(224);
    expect(g.content).toEqual({ x0: 1, y0: 0, x1: 223, y1: 96 });
  });
  it("center keeps equal margins", () => {
    const g = geometry(s30, "center");
    expect(g.width).toBe(226);
    expect(g.content).toEqual({ x0: 16, y0: 10, x1: 224, y1: 96 });
  });
});

describe("codes", () => {
  it("ean13 checksum", () => {
    expect(ean13Checksum("400638133393")).toBe(1);
    expect(ean13("400638133393").digits).toBe("4006381333931");
    expect(ean13("4006381333931").bits).toHaveLength(95);
    expect(() => ean13("4006381333932")).toThrow("ean-checksum");
  });
  it("code128 module count = 11*(n+3)+2", () => {
    expect(code128("Hello")).toHaveLength(11 * (5 + 3) + 2);
    expect(code128("123456")).toHaveLength(11 * (3 + 3) + 2); // code set C packs pairs
  });
  it("qr prefers >=3 dots per module and lowers ECC first", () => {
    const q = fitQr("https://example.com", 94);
    expect(q.dotsPerModule).toBeGreaterThanOrEqual(3);
    const long = fitQr("x".repeat(300), 94);
    expect(long.quality).toBe("bad");
  });
  it("bars quality", () => {
    expect(fitBars("1".repeat(100), 220).quality).toBe("good");
    expect(fitBars("1".repeat(150), 220).quality).toBe("bad");
  });
  it("payloads", () => {
    expect(payload.wifi("My;Net", "p:w", "WPA")).toBe("WIFI:T:WPA;S:My\\;Net;P:p\\:w;;");
    expect(payload.whatsapp("+31 6 1234 5678", "hoi")).toBe("https://wa.me/31612345678?text=hoi");
    expect(payload.url("example.com")).toBe("https://example.com");
    expect(payload.contact({ name: "Jan", url: "https://x.nl" })).toBe("MECARD:N:Jan;URL:https://x.nl;;");
  });
});

describe("series", () => {
  it("expands {n} with padding", () => {
    const out = expandSeries({ id: "IT-{n}" }, { ...DEFAULT_SERIES, enabled: true, start: 8, count: 3, step: 2 });
    expect(out.map((v) => v.id)).toEqual(["IT-008", "IT-010", "IT-012"]);
  });
});
