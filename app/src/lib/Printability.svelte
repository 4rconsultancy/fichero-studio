<script lang="ts">
  import type { BuiltLabel } from "../core/engine";
  import { t } from "../i18n";
  import MiniLabel from "./MiniLabel.svelte";

  let { built, series, seriesBuilt, empty }: { built: BuiltLabel | null; series: boolean; seriesBuilt: BuiltLabel[]; empty: boolean } = $props();

  const errorCount = $derived(seriesBuilt.filter((b) => b.level === "error").length);
  const firstBad = $derived(seriesBuilt.findIndex((b) => b.level === "error"));
  const level = $derived(empty ? "empty" : series && errorCount ? "error" : (built?.level ?? "good"));
  const issues = $derived(built?.issues ?? []);
  const MAX_STRIP = 60;
</script>

<div class="panel {level}" role="status" aria-live="polite">
  <div class="head">
    <span class="light" aria-hidden="true"></span>
    <strong>
      {#if level === "empty"}{$t("ui.empty")}
      {:else if level === "good"}{$t("ui.good")}
      {:else if level === "warn"}{$t("ui.warn")}
      {:else}{$t("ui.error")}{/if}
    </strong>
  </div>

  {#if series && errorCount}
    <p class="item err">{$t("ui.seriesErrors", { count: errorCount, total: seriesBuilt.length, first: firstBad + 1 })}</p>
  {/if}

  {#if issues.length}
    <ul>
      {#each issues as i}
        <li class="item" class:err={i.level === "error"} class:w={i.level === "warn"}>{$t(i.code, i.params)}</li>
      {/each}
    </ul>
  {:else if !empty && level === "good"}
    <p class="help">{$t("ui.noIssues")}</p>
  {/if}

  {#if built && built.info.length}
    <div class="chips">
      {#each built.info as c}
        <span class="chip {c.quality}" title={$t(`quality.${c.quality}`)}>
          <span class="d"></span><b>{$t(`kind.${c.kind}`)}</b> {c.detail}
        </span>
      {/each}
    </div>
  {/if}
</div>

{#if series && seriesBuilt.length}
  <div class="series">
    <p class="help"><strong>{$t("ui.seriesLabels", { count: seriesBuilt.length })}</strong></p>
    <div class="strip">
      {#each seriesBuilt.slice(0, MAX_STRIP) as b, i}<MiniLabel built={b} index={i} />{/each}
      {#if seriesBuilt.length > MAX_STRIP}<span class="more">{$t("ui.seriesMore", { count: seriesBuilt.length - MAX_STRIP })}</span>{/if}
    </div>
  </div>
{/if}

<style>
  .panel { border-radius: 14px; padding: 14px 16px; border: 1px solid; display: flex; flex-direction: column; gap: 10px; }
  .panel.good { background: var(--good-soft); border-color: #b7e4c7; }
  .panel.warn { background: var(--warn-soft); border-color: #f5d49a; }
  .panel.error { background: var(--bad-soft); border-color: #f4b6b6; }
  .panel.empty { background: #f1f3f6; border-color: var(--line); }
  .head { display: flex; align-items: center; gap: 10px; font-size: 1.02rem; }
  .light { width: 14px; height: 14px; border-radius: 50%; flex: none; }
  .good .light { background: var(--good); box-shadow: 0 0 0 4px rgba(22,163,74,.2); }
  .warn .light { background: var(--warn); box-shadow: 0 0 0 4px rgba(217,119,6,.2); }
  .error .light { background: var(--bad); box-shadow: 0 0 0 4px rgba(220,38,38,.2); }
  .empty .light { background: #9aa3b2; }
  ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
  .item { font-size: 0.9rem; padding: 8px 10px; border-radius: 10px; background: rgba(255,255,255,.7); border-left: 4px solid var(--warn); font-weight: 500; }
  .item.err { border-left-color: var(--bad); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 6px; background: rgba(255,255,255,.8); border: 1px solid var(--line); border-radius: 999px; padding: 3px 10px; font-size: 0.78rem; }
  .chip .d { width: 8px; height: 8px; border-radius: 50%; background: var(--good); }
  .chip.ok .d { background: var(--warn); }
  .chip.bad .d { background: var(--bad); }
  .series { margin-top: 12px; }
  .strip { display: flex; gap: 10px; overflow-x: auto; padding: 12px 8px 8px; margin-top: 4px; }
  .more { align-self: center; color: var(--muted); font-size: 0.85rem; flex: none; padding: 0 8px; }
</style>
