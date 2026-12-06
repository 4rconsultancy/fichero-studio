<script lang="ts">
  import type { Series } from "../core/templates";
  import { t } from "../i18n";
  import Toggle from "./Toggle.svelte";
  let { series = $bindable() }: { series: Series } = $props();
</script>

<Toggle bind:checked={series.enabled} label={$t("ui.seriesOn")} />
{#if series.enabled}
  <div class="grid">
    <div><label class="field-label" for="s-start">{$t("ui.seriesStart")}</label><input id="s-start" class="input" type="number" step="1" bind:value={series.start} /></div>
    <div><label class="field-label" for="s-count">{$t("ui.seriesCount")}</label><input id="s-count" class="input" type="number" min="1" max="500" step="1" bind:value={series.count} /></div>
    <div><label class="field-label" for="s-step">{$t("ui.seriesStep")}</label><input id="s-step" class="input" type="number" step="1" bind:value={series.step} /></div>
    <div><label class="field-label" for="s-digits">{$t("ui.seriesDigits")}</label><input id="s-digits" class="input" type="number" min="1" max="8" step="1" bind:value={series.digits} /></div>
  </div>
{/if}
<p class="help hint">{$t("ui.seriesHint")}</p>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(110px, 1fr)); gap: 12px; margin-top: 8px; }
  .hint { margin-top: 12px; background: var(--accent-soft); border-radius: 10px; padding: 10px 12px; color: #1e3a8a; }
</style>
