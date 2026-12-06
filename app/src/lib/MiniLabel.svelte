<script lang="ts">
  import type { BuiltLabel } from "../core/engine";
  import { t } from "../i18n";
  let { built, index }: { built: BuiltLabel; index: number } = $props();
  let canvas: HTMLCanvasElement;
  $effect(() => {
    const c = built.canvas;
    canvas.width = c.width;
    canvas.height = c.height;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(c as CanvasImageSource, 0, 0);
  });
</script>

<div class="mini" class:err={built.level === "error"} class:warn={built.level === "warn"}>
  <canvas bind:this={canvas} style="width:{built.canvas.width * 0.8}px"></canvas>
  <span class="n">{index + 1}</span>
  {#if built.level !== "good"}
    <span class="badge" class:w={built.level === "warn"} title={$t("ui.seriesProblem")} role="img" aria-label={$t("ui.seriesProblem")}>!</span>
  {/if}
</div>

<style>
  .mini { position: relative; flex: none; background: #fff; border: 2px solid var(--line); border-radius: 8px; padding: 4px 4px 2px; }
  .mini.err { border-color: var(--bad); }
  .mini.warn { border-color: var(--warn); }
  canvas { display: block; image-rendering: pixelated; }
  .n { display: block; text-align: center; font-size: 0.7rem; color: var(--muted); font-weight: 700; }
  .badge { position: absolute; top: -8px; right: -8px; width: 20px; height: 20px; border-radius: 50%; background: var(--bad); color: #fff; font-weight: 700; font-size: 0.8rem; display: grid; place-items: center; }
  .badge.w { background: var(--warn); }
</style>
