<script lang="ts">
  import { LABEL_SIZES } from "../core/geometry";
  import { t } from "../i18n";
  import type { UiOptions } from "./types";
  import Segmented from "./Segmented.svelte";
  import Toggle from "./Toggle.svelte";

  let { opts = $bindable() }: { opts: UiOptions } = $props();
</script>

<div class="stack">
  <div>
    <label class="field-label" for="size">{$t("ui.labelSize")}</label>
    <select id="size" class="select" bind:value={opts.sizeId}>
      {#each LABEL_SIZES as s}<option value={s.id}>{s.height} × {s.length} mm</option>{/each}
    </select>
    <p class="help">{$t("ui.labelSizeHelp")}</p>
  </div>
  <div>
    <Segmented
      name="fit"
      legend={$t("ui.printArea")}
      bind:value={opts.fit}
      options={[{ value: "max", label: $t("ui.fitMax") }, { value: "center", label: $t("ui.fitCenter") }]}
    />
    <p class="help">{opts.fit === "max" ? $t("ui.fitMaxHelp") : $t("ui.fitCenterHelp")}</p>
  </div>
  <Segmented
    name="align"
    legend={$t("ui.align")}
    bind:value={opts.align}
    options={[{ value: "center", label: $t("ui.alignCenter") }, { value: "left", label: $t("ui.alignLeft") }]}
  />
  <div class="toggles">
    <Toggle bind:checked={opts.border} label={$t("ui.border")} />
    <Toggle bind:checked={opts.bold} label={$t("ui.bold")} />
    <Toggle bind:checked={opts.invert} label={$t("ui.invert")} />
  </div>
</div>

<style>
  .stack { display: flex; flex-direction: column; gap: 16px; }
  .help { margin-top: 6px; }
  .toggles { display: flex; flex-direction: column; }
</style>
