<script lang="ts">
  import { t } from "../i18n";
  import { getJson, setJson } from "./storage";
  import type { SavedLabel } from "./types";

  let { snapshot, onload }: { snapshot: () => Omit<SavedLabel, "id" | "name" | "ts">; onload: (s: SavedLabel) => void } = $props();

  const KEY = "fichero.saved";
  let items = $state<SavedLabel[]>(getJson<SavedLabel[]>(KEY, []));
  let name = $state("");
  let msg = $state("");
  let fileInput: HTMLInputElement;

  const persist = () => setJson(KEY, $state.snapshot(items));
  const flash = (m: string) => { msg = m; setTimeout(() => (msg = ""), 3000); };

  function save() {
    const snap = snapshot();
    const values = Object.fromEntries(Object.entries(snap.values).filter(([, v]) => v === null || ["string", "number", "boolean"].includes(typeof v)));
    items.unshift({ ...snap, values, id: crypto.randomUUID?.() ?? String(Date.now()), name: name.trim() || $t(`tpl.${snap.template}`), ts: Date.now() });
    name = "";
    persist();
    flash($t("ui.savedOk"));
  }
  function remove(id: string) {
    items = items.filter((i) => i.id !== id);
    persist();
  }
  function exportJson() {
    const blob = new Blob([JSON.stringify({ app: "fichero-studio", labels: $state.snapshot(items) }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fichero-labels.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function importJson(e: Event) {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    try {
      const data = JSON.parse(await file.text());
      const list: any[] = Array.isArray(data) ? data : data.labels;
      const ok = list.filter((x) => x && typeof x.template === "string" && x.values && typeof x.values === "object" && x.options && x.series);
      if (!ok.length) throw new Error("empty");
      for (const x of ok) items.unshift({ ...x, id: crypto.randomUUID?.() ?? String(Math.random()), name: String(x.name ?? x.template), ts: Date.now() });
      persist();
      flash($t("ui.savedOk"));
    } catch {
      flash($t("ui.importError"));
    }
  }
</script>

<div class="save">
  <div class="grow">
    <label class="field-label" for="save-name">{$t("ui.saveName")}</label>
    <input id="save-name" class="input" bind:value={name} placeholder={$t("ui.saveNamePh")} onkeydown={(e) => e.key === "Enter" && save()} />
  </div>
  <button class="btn primary" onclick={save}>{$t("ui.save")}</button>
</div>
<p class="help">{$t("ui.imageNotSaved")}</p>
{#if msg}<p class="msg" role="status">{msg}</p>{/if}

{#if items.length}
  <ul>
    {#each items as it (it.id)}
      <li>
        <span class="ic" aria-hidden="true">{it.template.slice(0, 1).toUpperCase()}</span>
        <span class="nm"><b>{it.name}</b><span class="help">{$t(`tpl.${it.template}`)}</span></span>
        <button class="btn small" onclick={() => onload(it)}>{$t("ui.load")}</button>
        <button class="btn small danger" onclick={() => remove(it.id)}>{$t("ui.delete")}</button>
      </li>
    {/each}
  </ul>
{:else}
  <p class="help empty">{$t("ui.noSaved")}</p>
{/if}
<div class="io">
  <button class="btn small" onclick={exportJson} disabled={!items.length}>{$t("ui.export")}</button>
  <button class="btn small" onclick={() => fileInput.click()}>{$t("ui.import")}</button>
  <input bind:this={fileInput} type="file" accept="application/json,.json" class="sr-only" tabindex="-1" onchange={importJson} />
</div>

<style>
  .save { display: flex; gap: 10px; align-items: flex-end; flex-wrap: wrap; }
  .grow { flex: 1; min-width: 160px; }
  .help { margin-top: 6px; }
  .msg { color: var(--good); font-weight: 700; margin-top: 8px; font-size: 0.9rem; }
  ul { list-style: none; padding: 0; margin: 14px 0 0; display: flex; flex-direction: column; gap: 8px; }
  li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 12px; }
  .ic { width: 34px; height: 34px; border-radius: 9px; background: var(--accent-soft); color: var(--accent); display: grid; place-items: center; font-weight: 700; flex: none; }
  .nm { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .nm b { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .nm .help { margin: 0; }
  .empty { margin-top: 14px; }
  .io { display: flex; gap: 8px; margin-top: 14px; }
</style>
