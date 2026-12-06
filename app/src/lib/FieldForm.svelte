<script lang="ts">
  import { tick } from "svelte";
  import { type Template, type Values } from "../core/templates";
  import { has, t } from "../i18n";
  import Toggle from "./Toggle.svelte";

  let { template, values = $bindable() }: { template: Template; values: Values } = $props();

  let over = $state(false);
  let loadedName = $state<Record<string, string>>({});

  const visible = $derived(template.fields.filter((f) => !f.showIf || f.showIf(values)));

  function ph(fieldName: string, literal?: string): string {
    const k = `ph.${template.id}.${fieldName}`;
    if ($has(k)) return $t(k);
    if (literal && $has(literal)) return $t(literal);
    return literal ?? "";
  }

  async function insertN(name: string) {
    const el = document.getElementById(`f-${template.id}-${name}`) as HTMLInputElement | HTMLTextAreaElement | null;
    const cur = String(values[name] ?? "");
    const s = el?.selectionStart ?? cur.length;
    const e = el?.selectionEnd ?? cur.length;
    values[name] = cur.slice(0, s) + "{n}" + cur.slice(e);
    await tick();
    el?.focus();
    el?.setSelectionRange(s + 3, s + 3);
  }

  function loadFile(name: string, file: File | undefined | null) {
    if (!file || !file.type.startsWith("image/")) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      values[name] = img;
      loadedName[name] = file.name;
    };
    img.src = url;
  }
</script>

<div class="form">
  {#each visible as f (f.name)}
    {@const id = `f-${template.id}-${f.name}`}
    <div class="row">
      {#if f.type === "checkbox"}
        <Toggle bind:checked={values[f.name]} label={$t(`field.${f.name}`)} />
      {:else if f.type === "file"}
        <span class="field-label">{$t(`field.${f.name}`)}</span>
        <label
          class="drop"
          class:over
          ondragover={(e) => { e.preventDefault(); over = true; }}
          ondragleave={() => (over = false)}
          ondrop={(e) => { e.preventDefault(); over = false; loadFile(f.name, e.dataTransfer?.files[0]); }}
        >
          <input type="file" accept="image/*" onchange={(e) => loadFile(f.name, e.currentTarget.files?.[0])} />
          <span class="big">🖼️</span>
          <span class="strong">{$t("ui.chooseImage")}</span>
          <span class="help">{values[f.name] ? `${$t("ui.imageLoaded")} (${loadedName[f.name] ?? ""})` : $t("ui.dropImage")}</span>
        </label>
      {:else}
        <label class="field-label" for={id}>{$t(`field.${f.name}`)}</label>
        {#if f.type === "select"}
          <select {id} class="select" bind:value={values[f.name]}>
            {#each f.options ?? [] as o}<option value={o}>{$t(`opt.${o}`)}</option>{/each}
          </select>
        {:else}
          <div class="with-btn">
            {#if f.type === "textarea"}
              <textarea {id} class="textarea" rows={f.rows ?? 3} placeholder={ph(f.name, f.placeholder)} bind:value={values[f.name]}></textarea>
            {:else}
              <input {id} class="input" type="text" autocomplete="off" placeholder={ph(f.name, f.placeholder)} bind:value={values[f.name]} />
            {/if}
            <button type="button" class="btn small nbtn" title={$t("ui.insertNTitle")} aria-label={$t("ui.insertN")} onclick={() => insertN(f.name)}>{"{n}"}</button>
          </div>
        {/if}
      {/if}
    </div>
  {/each}
</div>

<style>
  .form { display: flex; flex-direction: column; gap: 14px; }
  .with-btn { display: flex; gap: 8px; align-items: flex-start; }
  .nbtn { flex: none; margin-top: 5px; font-family: ui-monospace, Consolas, monospace; color: var(--accent); min-width: 48px; }
  .drop { position: relative; display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 22px 14px; border: 2px dashed #b8c2d3; border-radius: 14px; background: #fafbfd; text-align: center; cursor: pointer; }
  .drop.over, .drop:hover { border-color: var(--accent); background: var(--accent-soft); }
  .drop input { position: absolute; opacity: 0; inset: 0; width: 100%; height: 100%; cursor: pointer; }
  .drop:has(input:focus-visible) { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
  .big { font-size: 2rem; }
  .strong { font-weight: 700; }
</style>
