<script lang="ts">
  import { onMount } from "svelte";
  import { type BuiltLabel, type LabelOptions, buildLabel, buildSeries, rasterOf } from "./core/engine";
  import { LABEL_SIZES } from "./core/geometry";
  import { AgentPrinter, LOCAL_AGENT } from "./core/agent";
  import { FicheroPrinter, PrinterError, bluetoothAvailable } from "./core/printer";
  import { DEFAULT_SERIES, type Series, type Values, TEMPLATES, defaults, expandSeries, templateById } from "./core/templates";
  import { has, t } from "./i18n";
  import FieldForm from "./lib/FieldForm.svelte";
  import Footer from "./lib/Footer.svelte";
  import Header from "./lib/Header.svelte";
  import LayoutOptions from "./lib/LayoutOptions.svelte";
  import PrintPanel from "./lib/PrintPanel.svelte";
  import Preview from "./lib/Preview.svelte";
  import Printability from "./lib/Printability.svelte";
  import SavedLabels from "./lib/SavedLabels.svelte";
  import SeriesOptions from "./lib/SeriesOptions.svelte";
  import { getJson, setJson } from "./lib/storage";
  import TemplatePicker from "./lib/TemplatePicker.svelte";
  import type { SavedLabel, UiOptions } from "./lib/types";

  // local build: the program on this computer does the Bluetooth, any browser works
  const btAvailable = LOCAL_AGENT || bluetoothAvailable();
  const printer = LOCAL_AGENT ? new AgentPrinter() : new FicheroPrinter();

  // ---------- state ----------
  let templateId = $state("text");
  let valuesBy = $state<Record<string, Values>>(Object.fromEntries(TEMPLATES.map((x) => [x.id, defaults(x)])));
  const DEFAULT_OPTS: UiOptions = { sizeId: "14x30", fit: "max", border: false, bold: true, invert: false, align: "center" };
  const stored = getJson<Partial<UiOptions>>("fichero.options", {});
  let opts = $state<UiOptions>({ ...DEFAULT_OPTS, ...stored });
  let series = $state<Series>({ ...DEFAULT_SERIES });
  let copies = $state(1);
  let density = $state(2);

  let built = $state.raw<BuiltLabel | null>(null);
  let seriesBuilt = $state.raw<BuiltLabel[]>([]);
  let fontTick = $state(0);

  let conn = $state({ connected: false, name: "", battery: null as number | null });
  let connecting = $state(false);
  let printing = $state(false);
  let progress = $state(0);
  let total = $state(0);
  let message = $state<{ kind: "ok" | "err"; text: string } | null>(null);

  const template = $derived(templateById(templateId));

  const toLabelOptions = (o: UiOptions): LabelOptions => ({
    size: LABEL_SIZES.find((s) => s.id === o.sizeId) ?? LABEL_SIZES[0],
    fit: o.fit,
    border: o.border,
    bold: o.bold,
    align: o.align,
    invert: o.invert,
  });

  // ---------- live preview ----------
  $effect(() => {
    void fontTick;
    const tid = templateId;
    const v = { ...valuesBy[tid] }; // spread: subscribe to every field
    const o = { ...opts };
    const s = { ...series };
    setJson("fichero.options", o);
    const timer = setTimeout(() => {
      const lo = toLabelOptions(o);
      const first = expandSeries(v, s)[0];
      built = buildLabel(tid, first, lo);
      seriesBuilt = s.enabled ? buildSeries(tid, v, s, lo) : [];
    }, 120);
    return () => clearTimeout(timer);
  });

  const isEmpty = $derived.by(() => {
    if (!built) return true;
    if (template.id === "image") return !valuesBy.image?.image;
    return built.info.length === 0 && built.issues.length === 0;
  });
  const hasError = $derived(series.enabled ? seriesBuilt.some((b) => b.level === "error") || built?.level === "error" : built?.level === "error");
  const labelCount = $derived(series.enabled ? Math.max(1, Math.min(500, Math.floor(Number(series.count) || 1))) : 1);
  const totalPages = $derived(labelCount * Math.max(1, copies));
  const canPrint = $derived(!!built && !isEmpty && !hasError && !printing);

  // ---------- printer ----------
  onMount(() => {
    const sync = () => {
      conn = { connected: printer.connected, name: printer.name, battery: printer.battery };
    };
    printer.addEventListener("change", sync);
    const onFonts = () => fontTick++;
    document.fonts.addEventListener("loadingdone", onFonts);
    fontTick++;
    if (btAvailable) printer.reconnect().then(sync).catch(() => {});
    return () => {
      printer.removeEventListener("change", sync);
      document.fonts.removeEventListener("loadingdone", onFonts);
    };
  });

  function errText(e: unknown): string {
    const code = e instanceof PrinterError ? e.code : "generic";
    return $has(`err.${code}`) ? $t(`err.${code}`) : $t("err.generic");
  }

  async function connect(): Promise<boolean> {
    connecting = true;
    try {
      await printer.connect();
      return printer.connected;
    } catch (e) {
      if (!(e instanceof PrinterError && e.code === "cancelled" && false)) message = { kind: "err", text: errText(e) };
      return false;
    } finally {
      connecting = false;
    }
  }

  async function doPrint() {
    if (!canPrint) return;
    message = null;
    if (!printer.connected && !(await connect())) return;
    printing = true;
    progress = 0;
    try {
      const tid = templateId;
      const lo = toLabelOptions(opts);
      const labels = series.enabled ? buildSeries(tid, valuesBy[tid], series, lo) : [buildLabel(tid, expandSeries(valuesBy[tid], series)[0], lo)];
      if (labels.some((l) => l.level === "error")) return;
      const pages = labels.flatMap((l) => {
        const r = rasterOf(l);
        return Array.from({ length: Math.max(1, copies) }, () => r);
      });
      total = pages.length;
      await printer.print(pages, density, (d, n) => ((progress = d), (total = n)));
      message = { kind: "ok", text: $t("ui.printDone", { n: pages.length }) };
    } catch (e) {
      message = { kind: "err", text: errText(e) };
    } finally {
      printing = false;
    }
  }

  function onKey(e: KeyboardEvent) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      doPrint();
    }
  }

  // ---------- saved labels ----------
  const snapshot = () => ({
    template: templateId,
    values: $state.snapshot(valuesBy[templateId]) as Values,
    options: { ...opts },
    series: { ...series },
  });
  function loadSaved(s: SavedLabel) {
    const tpl = templateById(s.template);
    templateId = tpl.id;
    valuesBy[tpl.id] = { ...defaults(tpl), ...s.values };
    opts = { ...DEFAULT_OPTS, ...s.options };
    series = { ...DEFAULT_SERIES, ...s.series };
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
</script>

<svelte:window onkeydown={onKey} />

<Header
  connected={conn.connected}
  name={conn.name}
  battery={conn.battery}
  busy={connecting}
  onconnect={connect}
  ondisconnect={() => printer.disconnect()}
/>

{#if !btAvailable}
  <div class="banner" role="alert">
    <strong>{$t("ui.noBluetoothTitle")}</strong>
    <span>{$t("ui.noBluetooth")}</span>
  </div>
{/if}

<main class="layout">
  <div class="a stack">
    <section class="card">
      <h2><span class="step-no">1</span>{$t("ui.step1")}</h2>
      <TemplatePicker bind:value={templateId} />
    </section>
    <section class="card">
      <h2><span class="step-no">2</span>{$t("ui.step2")}</h2>
      <FieldForm {template} bind:values={valuesBy[templateId]} />
    </section>
  </div>

  <aside class="c">
    <section class="card prev">
      <h2>{$t("ui.preview")}</h2>
      <Preview {built} empty={isEmpty} />
    </section>
    <section class="card">
      <h2>{$t("ui.check")}</h2>
      <Printability {built} series={series.enabled} {seriesBuilt} empty={isEmpty} />
    </section>
    <section class="card">
      <h2>{$t("ui.printSection")}</h2>
      {#if message}
        <div class="msg {message.kind}" role={message.kind === "err" ? "alert" : "status"}>
          <span>{message.text}</span>
          <button class="x" onclick={() => (message = null)} aria-label={$t("ui.dismiss")}>×</button>
        </div>
      {/if}
      <PrintPanel bind:copies bind:density {canPrint} {printing} {progress} {total} onprint={doPrint} />
      <p class="help count">{$t("ui.willPrint", { n: totalPages })}</p>
    </section>
  </aside>

  <div class="b stack">
    <details class="card fold" open>
      <summary><span>{$t("ui.layout")}</span><span class="help">{$t("ui.layoutSub")}</span></summary>
      <div class="inner"><LayoutOptions bind:opts /></div>
    </details>
    <details class="card fold" open={series.enabled}>
      <summary><span>{$t("ui.series")}</span></summary>
      <div class="inner"><SeriesOptions bind:series /></div>
    </details>
    <details class="card fold">
      <summary><span>{$t("ui.saved")}</span></summary>
      <div class="inner"><SavedLabels {snapshot} onload={loadSaved} /></div>
    </details>
  </div>
</main>

<Footer />

<style>
  .banner { background: var(--warn-soft); border-bottom: 1px solid #f5d49a; padding: 12px 20px; display: flex; flex-direction: column; gap: 2px; max-width: 100%; text-align: center; font-size: 0.92rem; color: #7c4a03; }
  .layout { max-width: 1240px; margin: 0 auto; padding: 20px; display: grid; gap: 20px; grid-template-columns: minmax(0, 1fr); grid-template-areas: "a" "c" "b"; }
  .a { grid-area: a; } .b { grid-area: b; } .c { grid-area: c; }
  .stack { display: flex; flex-direction: column; gap: 20px; }
  .c { display: flex; flex-direction: column; gap: 20px; min-width: 0; }
  @media (min-width: 960px) {
    .layout { grid-template-columns: minmax(0, 1fr) minmax(0, 1.05fr); grid-template-areas: "a c" "b c"; align-items: start; }
    .c { position: sticky; top: 84px; max-height: calc(100vh - 100px); overflow-y: auto; padding: 2px; margin: -2px; scrollbar-width: thin; }
  }
  .prev { background: linear-gradient(#fff, #fafbfd); }
  .fold { padding: 0; }
  .fold summary { list-style: none; cursor: pointer; padding: 18px 20px; font-weight: 700; font-size: 1.05rem; display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 12px; position: relative; padding-right: 48px; min-height: 56px; }
  .fold summary::-webkit-details-marker { display: none; }
  .fold summary::after { content: ""; position: absolute; right: 22px; top: 50%; width: 9px; height: 9px; border-right: 2px solid #6b7280; border-bottom: 2px solid #6b7280; transform: translateY(-70%) rotate(45deg); transition: transform .15s; }
  .fold[open] summary::after { transform: translateY(-30%) rotate(-135deg); }
  .fold summary .help { font-weight: 500; }
  .inner { padding: 0 20px 20px; }
  .msg { display: flex; align-items: flex-start; gap: 10px; border-radius: 12px; padding: 10px 12px; margin-bottom: 12px; font-weight: 600; font-size: 0.92rem; }
  .msg span { flex: 1; }
  .msg.err { background: var(--bad-soft); color: #7f1d1d; }
  .msg.ok { background: var(--good-soft); color: #14532d; }
  .x { border: 0; background: transparent; font-size: 1.3rem; line-height: 1; cursor: pointer; padding: 0 4px; color: inherit; }
  .count { text-align: center; margin-top: 4px; }
</style>
