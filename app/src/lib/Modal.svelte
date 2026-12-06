<script lang="ts">
  import { t } from "../i18n";
  import type { Snippet } from "svelte";
  let { open = $bindable(false), title, children }: { open: boolean; title: string; children: Snippet } = $props();
  let dlg: HTMLDialogElement;
  $effect(() => {
    if (open && !dlg.open) dlg.showModal();
    if (!open && dlg.open) dlg.close();
  });
</script>

<dialog bind:this={dlg} onclose={() => (open = false)} onclick={(e) => e.target === dlg && (open = false)}>
  <div class="box">
    <h2>{title}</h2>
    {@render children()}
    <button class="btn primary" onclick={() => (open = false)}>{$t("ui.close")}</button>
  </div>
</dialog>

<style>
  dialog { border: 0; border-radius: 18px; padding: 0; max-width: min(480px, 92vw); box-shadow: 0 20px 60px rgba(0,0,0,.3); }
  dialog::backdrop { background: rgba(15, 23, 42, 0.5); }
  .box { padding: 24px; display: flex; flex-direction: column; gap: 14px; }
  h2 { font-size: 1.2rem; }
  .box :global(.btn) { align-self: flex-end; }
</style>
