<script lang="ts">
  import { TEMPLATES } from "../core/templates";
  import { t } from "../i18n";
  let { value = $bindable() }: { value: string } = $props();
</script>

<div class="grid" role="radiogroup" aria-label={$t("ui.step1")}>
  {#each TEMPLATES as tpl}
    <button class="tile" class:on={value === tpl.id} role="radio" aria-checked={value === tpl.id} onclick={() => (value = tpl.id)}>
      <span class="icon" aria-hidden="true">{tpl.icon}</span>
      <span class="name">{$t(`tpl.${tpl.id}`)}</span>
      <span class="desc">{$t(`tplDesc.${tpl.id}`)}</span>
    </button>
  {/each}
</div>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .tile { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; text-align: left; padding: 14px; min-height: 120px; border-radius: 14px; border: 2px solid var(--line); background: #fff; cursor: pointer; transition: border-color .12s, background .12s, transform .12s; }
  .tile:hover { border-color: #b9c8ea; transform: translateY(-1px); }
  .tile.on { border-color: var(--accent); background: var(--accent-soft); }
  .icon { font-size: 1.7rem; line-height: 1.1; font-weight: 700; min-height: 2rem; }
  .name { font-weight: 700; font-size: 1rem; }
  .desc { font-size: 0.8rem; color: var(--muted); line-height: 1.3; font-weight: 500; }
</style>
