<script lang="ts">
  import { LANGS, lang, t } from "../i18n";
  let {
    connected, name, battery, busy, onconnect, ondisconnect,
  }: { connected: boolean; name: string; battery: number | null; busy: boolean; onconnect: () => void; ondisconnect: () => void } = $props();
</script>

<header>
  <div class="inner">
    <div class="brand">
      <img src="icon.svg" alt="" width="36" height="36" />
      <div>
        <h1>Fichero Studio</h1>
        <p class="tag">{$t("ui.tagline")}</p>
      </div>
    </div>
    <div class="right">
      <div class="langs" role="group" aria-label={$t("ui.language")}>
        {#each LANGS as l}
          <button class:on={$lang === l.code} aria-pressed={$lang === l.code} title={l.name} onclick={() => lang.set(l.code)}>{l.label}</button>
        {/each}
      </div>
      <span class="pill" class:ok={connected} role="status">
        <span class="dot"></span>
        {#if connected}
          <span class="pn">{name}</span>{#if battery !== null}<span class="bat" title={$t("ui.battery", { pct: battery })}>{battery}%</span>{/if}
        {:else}{$t("ui.notConnected")}{/if}
      </span>
      {#if connected}
        <button class="btn small" onclick={ondisconnect}>{$t("ui.disconnect")}</button>
      {:else}
        <button class="btn primary small" disabled={busy} onclick={onconnect}>{busy ? $t("ui.connecting") : $t("ui.connect")}</button>
      {/if}
    </div>
  </div>
</header>

<style>
  header { background: #fff; border-bottom: 1px solid var(--line); position: sticky; top: 0; z-index: 20; }
  .inner { max-width: 1240px; margin: 0 auto; padding: 10px 20px; display: flex; align-items: center; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand img { border-radius: 9px; }
  h1 { font-size: 1.25rem; font-weight: 700; line-height: 1.1; }
  .tag { font-size: 0.8rem; color: var(--muted); }
  .right { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
  .langs { display: flex; background: #eef0f4; border-radius: 10px; padding: 3px; }
  .langs button { border: 0; background: transparent; min-height: 34px; min-width: 40px; border-radius: 8px; font-weight: 700; font-size: 0.8rem; color: #4b5563; cursor: pointer; }
  .langs button.on { background: #fff; color: var(--accent); box-shadow: 0 1px 3px rgba(0,0,0,.12); }
  .pill { display: inline-flex; align-items: center; gap: 8px; padding: 7px 12px; border-radius: 999px; background: #f1f3f6; color: var(--muted); font-size: 0.85rem; font-weight: 600; }
  .pill .dot { width: 9px; height: 9px; border-radius: 50%; background: #aab2bf; }
  .pill.ok { background: var(--good-soft); color: #14532d; }
  .pill.ok .dot { background: var(--good); }
  .bat { background: #fff; border-radius: 999px; padding: 1px 8px; font-size: 0.78rem; }
  @media (max-width: 640px) { .tag { display: none; } .inner { padding: 8px 12px; } }
</style>
