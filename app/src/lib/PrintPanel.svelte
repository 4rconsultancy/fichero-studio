<script lang="ts">
  import { t } from "../i18n";
  import Segmented from "./Segmented.svelte";

  let {
    copies = $bindable(), density = $bindable(), canPrint, printing, progress, total, onprint,
  }: { copies: number; density: number; canPrint: boolean; printing: boolean; progress: number; total: number; onprint: () => void } = $props();

  const clampCopies = () => {
    const n = Math.floor(Number(copies));
    copies = Number.isFinite(n) ? Math.max(1, Math.min(50, n)) : 1;
  };
</script>

<div class="row">
  <div class="copies">
    <label class="field-label" for="copies">{$t("ui.copies")}</label>
    <input id="copies" class="input" type="number" min="1" max="50" bind:value={copies} onchange={clampCopies} />
  </div>
  <div class="dens">
    <Segmented
      name="density"
      legend={$t("ui.density")}
      bind:value={density}
      options={[{ value: 0, label: $t("ui.densityLight") }, { value: 1, label: $t("ui.densityNormal") }, { value: 2, label: $t("ui.densityDark") }]}
    />
  </div>
</div>
<button class="btn primary big" disabled={!canPrint || printing} onclick={onprint}>
  {#if printing}<span class="spin" aria-hidden="true"></span>{$t("ui.printing", { done: progress, total })}{:else}🖨️ {$t("ui.print")}{/if}
</button>
<p class="help sc">{$t("ui.shortcut")}</p>

<style>
  .row { display: flex; gap: 14px; flex-wrap: wrap; margin-bottom: 14px; align-items: flex-end; }
  .copies { width: 110px; }
  .dens { flex: 1; min-width: 200px; }
  .big { width: 100%; min-height: 58px; font-size: 1.15rem; border-radius: 14px; }
  .sc { text-align: center; margin-top: 8px; }
  .spin { width: 18px; height: 18px; border-radius: 50%; border: 3px solid rgba(255,255,255,.4); border-top-color: #fff; animation: r .8s linear infinite; }
  @keyframes r { to { transform: rotate(360deg); } }
  @media (prefers-reduced-motion: reduce) { .spin { animation-duration: 3s; } }
</style>
