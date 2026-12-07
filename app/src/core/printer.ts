/**
 * Fichero / AiYin D11s over Web Bluetooth.
 * Protocol from https://github.com/0xMH/fichero-printer (MIT), docs/PROTOCOL.md.
 */
const SERVICE = "000018f0-0000-1000-8000-00805f9b34fb";
const WRITE = "00002af1-0000-1000-8000-00805f9b34fb";
const NOTIFY = "00002af0-0000-1000-8000-00805f9b34fb";
const CHUNK = 200;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export interface PrinterStatus {
  printing: boolean;
  coverOpen: boolean;
  noPaper: boolean;
  lowBattery: boolean;
  overheated: boolean;
  charging: boolean;
  ok: boolean;
}

export function parseStatus(b: number): PrinterStatus {
  const s = {
    printing: !!(b & 0x01),
    coverOpen: !!(b & 0x02),
    noPaper: !!(b & 0x04),
    lowBattery: !!(b & 0x08),
    overheated: !!(b & 0x10 || b & 0x40),
    charging: !!(b & 0x20),
    ok: true,
  };
  s.ok = !(s.coverOpen || s.noPaper || s.overheated);
  return s;
}

export class PrinterError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

export const bluetoothAvailable = () => typeof navigator !== "undefined" && "bluetooth" in navigator;

/**
 * Map a failed requestDevice() to an error code the UI can explain.
 * Chromium reports several different causes as NotFoundError, so the message decides.
 */
export function connectErrorCode(e: unknown): string {
  const err = e as { name?: unknown; message?: unknown } | null;
  const name = String(err?.name ?? "");
  const msg = String(err?.message ?? "").toLowerCase();
  if (msg.includes("globally disabled")) return "btDisabled"; // e.g. Brave: Web Bluetooth switched off
  if (msg.includes("adapter not available")) return "btOff"; // Bluetooth off or missing on this computer
  if (name === "NotFoundError") return "cancelled"; // chooser closed without a choice
  if (name === "SecurityError" || name === "NotAllowedError") return "btBlocked";
  return "generic";
}

export class FicheroPrinter extends EventTarget {
  private device: BluetoothDevice | null = null;
  private tx: BluetoothRemoteGATTCharacteristic | null = null;
  private rx: BluetoothRemoteGATTCharacteristic | null = null;
  private buf: number[] = [];
  private wake: (() => void) | null = null;
  private queue: Promise<unknown> = Promise.resolve();
  name = "";
  battery: number | null = null;

  get connected() {
    return !!this.device?.gatt?.connected && !!this.tx;
  }

  /** Must be called from a user gesture (click). */
  async connect(): Promise<void> {
    if (!bluetoothAvailable()) throw new PrinterError("noBluetooth");
    let device: BluetoothDevice;
    try {
      device = await navigator.bluetooth.requestDevice({
        filters: [{ namePrefix: "FICHERO" }, { namePrefix: "D11s" }],
        optionalServices: [SERVICE],
      });
    } catch (e) {
      console.warn("[Fichero Studio] requestDevice failed:", e);
      throw new PrinterError(connectErrorCode(e));
    }
    await this.attach(device);
  }

  /** Reconnect to a previously permitted printer without the chooser (Chrome getDevices). */
  async reconnect(): Promise<boolean> {
    const bt = navigator.bluetooth as any;
    if (!bt?.getDevices) return false;
    const devs: BluetoothDevice[] = await bt.getDevices();
    const d = devs.find((x) => /^(FICHERO|D11s)/.test(x.name || ""));
    if (!d) return false;
    try {
      await this.attach(d);
      return true;
    } catch {
      return false;
    }
  }

  private async attach(device: BluetoothDevice) {
    device.addEventListener("gattserverdisconnected", () => this.onDisconnect());
    const server = await device.gatt!.connect();
    const svc = await server.getPrimaryService(SERVICE);
    this.tx = await svc.getCharacteristic(WRITE);
    this.rx = await svc.getCharacteristic(NOTIFY);
    await this.rx.startNotifications();
    this.rx.addEventListener("characteristicvaluechanged", (e: Event) => {
      const v = (e.target as BluetoothRemoteGATTCharacteristic).value!;
      for (let i = 0; i < v.byteLength; i++) this.buf.push(v.getUint8(i));
      this.wake?.();
    });
    this.device = device;
    this.name = device.name || "Fichero";
    await this.refresh().catch(() => {});
    this.dispatchEvent(new Event("change"));
  }

  disconnect() {
    this.device?.gatt?.disconnect();
    this.onDisconnect();
  }

  private onDisconnect() {
    this.tx = this.rx = null;
    this.device = null;
    this.dispatchEvent(new Event("change"));
  }

  /** Serialise all printer traffic. */
  private run<T>(fn: () => Promise<T>): Promise<T> {
    const p = this.queue.then(fn, fn);
    this.queue = p.catch(() => {});
    return p;
  }

  private async send(bytes: number[] | Uint8Array, wait = false, timeout = 2000): Promise<Uint8Array> {
    if (!this.tx) throw new PrinterError("notConnected");
    if (wait) this.buf = [];
    await this.tx.writeValueWithoutResponse((bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes)) as BufferSource);
    if (!wait) return new Uint8Array();
    await new Promise<void>((res) => {
      const t = setTimeout(() => ((this.wake = null), res()), timeout);
      this.wake = () => (clearTimeout(t), (this.wake = null), res());
    });
    await sleep(50);
    return new Uint8Array(this.buf);
  }

  async refresh(): Promise<{ battery: number | null; status: PrinterStatus | null }> {
    return this.run(() => this.readState());
  }

  private async readState() {
    const b = await this.send([0x10, 0xff, 0x50, 0xf1], true);
    this.battery = b.length >= 2 ? b[b.length - 1] : null;
    const s = await this.send([0x10, 0xff, 0x40], true);
    return { battery: this.battery, status: s.length ? parseStatus(s[s.length - 1]) : null };
  }

  /**
   * Print raster pages (96-dot rows, 12 bytes each).
   * density: 0 light, 1 normal, 2 dark.
   */
  async print(pages: { bytes: Uint8Array; rows: number }[], density = 2, onProgress?: (done: number, total: number) => void) {
    return this.run(async () => {
      await this.send([0x10, 0xff, 0x10, 0x00, density], true);
      await sleep(100);
      for (let i = 0; i < pages.length; i++) {
        const st = await this.send([0x10, 0xff, 0x40], true);
        if (st.length) {
          const s = parseStatus(st[st.length - 1]);
          if (s.noPaper) throw new PrinterError("noPaper");
          if (s.coverOpen) throw new PrinterError("coverOpen");
          if (s.overheated) throw new PrinterError("overheated");
        }
        await this.send([0x10, 0xff, 0x84, 0x00], true); // paper: gap labels
        await sleep(50);
        await this.send(new Uint8Array(12)); // wake
        await sleep(50);
        await this.send([0x10, 0xff, 0xfe, 0x01]); // enable (AiYin)
        await sleep(50);
        const { bytes, rows } = pages[i];
        const data = new Uint8Array(8 + bytes.length);
        data.set([0x1d, 0x76, 0x30, 0x00, 12, 0x00, rows & 0xff, (rows >> 8) & 0xff]);
        data.set(bytes, 8);
        for (let o = 0; o < data.length; o += CHUNK) {
          await this.tx!.writeValueWithoutResponse(data.slice(o, o + CHUNK) as BufferSource);
          await sleep(20);
        }
        await sleep(500);
        await this.send([0x1d, 0x0c]); // form feed to next label
        await sleep(300);
        await this.send([0x10, 0xff, 0xfe, 0x45], true, 60000); // stop print, waits until done
        onProgress?.(i + 1, pages.length);
      }
      await this.readState().catch(() => {});
      this.dispatchEvent(new Event("change"));
    });
  }
}
