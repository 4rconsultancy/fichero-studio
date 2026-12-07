/**
 * Local mode: the page is served by the Fichero Studio program on this computer
 * (python/studio/app.py). That program owns the Bluetooth connection, so the
 * browser needs no Web Bluetooth and any browser works.
 * Same surface as FicheroPrinter, so the UI does not care which one it has.
 */
import { PrinterError } from "./printer";

interface AgentStatus {
  connected: boolean;
  name: string | null;
  battery: number | null;
  error_code?: string | null;
}

/** true when this build is the local one (npm run build:local) */
export const LOCAL_AGENT = import.meta.env.VITE_LOCAL_AGENT === "1";

const POLL_MS = 10000;

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export class AgentPrinter extends EventTarget {
  private isConnected = false;
  private timer: ReturnType<typeof setInterval> | null = null;
  name = "";
  battery: number | null = null;

  constructor(private base = "api") {
    super();
  }

  get connected() {
    return this.isConnected;
  }

  private async call(path: string, init?: RequestInit): Promise<any> {
    let res: Response;
    try {
      res = await fetch(`${this.base}/${path}`, init);
    } catch {
      this.apply({ connected: false, name: this.name, battery: null });
      throw new PrinterError("agentDown"); // the local program is not running
    }
    const body = await res.json().catch(() => ({}));
    if (!res.ok) throw new PrinterError(body?.code || "generic");
    return body;
  }

  private apply(s: AgentStatus) {
    const changed = s.connected !== this.isConnected || (s.name || "") !== this.name || s.battery !== this.battery;
    this.isConnected = !!s.connected;
    this.name = s.name || (this.isConnected ? "Fichero" : "");
    this.battery = s.battery ?? null;
    if (changed) this.dispatchEvent(new Event("change"));
  }

  private startPolling() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.call("status").then((s) => this.apply(s), () => {});
    }, POLL_MS);
  }

  async connect(): Promise<void> {
    const s: AgentStatus = await this.call("connect", { method: "POST" });
    this.apply(s);
    this.startPolling();
    if (!s.connected) throw new PrinterError(s.error_code || "notFound");
  }

  /** Show the current state on page load, without waking the printer. */
  async reconnect(): Promise<boolean> {
    this.startPolling();
    try {
      this.apply(await this.call("status"));
    } catch {
      return false;
    }
    return this.isConnected;
  }

  disconnect() {
    this.call("disconnect", { method: "POST" }).then((s) => this.apply(s), () => {});
  }

  async print(pages: { bytes: Uint8Array; rows: number }[], density = 2, onProgress?: (done: number, total: number) => void) {
    for (let i = 0; i < pages.length; i++) {
      const body = JSON.stringify({ density, pages: [{ rows: pages[i].rows, data: toBase64(pages[i].bytes) }] });
      const r = await this.call("print-raster", { method: "POST", headers: { "content-type": "application/json" }, body });
      if (r.status) this.apply(r.status);
      onProgress?.(i + 1, pages.length);
    }
  }
}
