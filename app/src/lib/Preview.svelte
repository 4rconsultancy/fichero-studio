<script lang="ts">
  import type { BuiltLabel } from "../core/engine";
  import { HEAD_DOTS, mm } from "../core/geometry";
  import { t } from "../i18n";

  let { built, empty = false }: { built: BuiltLabel | null; empty?: boolean } = $props();

  const PAD = 14; // dots of backing paper around the label
  const S = 6; // internal canvas pixels per dot
  const CSS_SCALE = 3; // css px per dot (shrinks on narrow screens)

  let canvas: HTMLCanvasElement;
  let dims = $state({ w: 300, h: 130 });

  function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  $effect(() => {
    if (!built || !canvas) return;
    const g = built.geometry;
    const minX = Math.min(0, g.label.x0) - PAD, maxX = Math.max(g.width, g.label.x1) + PAD;
    const minY = Math.min(0, g.label.y0) - PAD, maxY = Math.max(HEAD_DOTS, g.label.y1) + PAD;
    const W = maxX - minX, H = maxY - minY;
    dims = { w: W, h: H };
    canvas.width = Math.round(W * S);
    canvas.height = Math.round(H * S);
    const ctx = canvas.getContext("2d")!;
    ctx.setTransform(S, 0, 0, S, -minX * S, -minY * S); // draw in raster "dot" coordinates
    // backing paper
    ctx.fillStyle = "#d5dae2";
    ctx.fillRect(minX, minY, W, H);
    // physical label (white, rounded 1.5 mm)
    const L = g.label, lw = L.x1 - L.x0, lh = L.y1 - L.y0;
    ctx.save();
    ctx.shadowColor = "rgba(15,23,42,.25)";
    ctx.shadowBlur = 8;
    ctx.shadowOffsetY = 1.5;
    ctx.fillStyle = "#fff";
    roundRect(ctx, L.x0, L.y0, lw, lh, 12);
    ctx.fill();
    ctx.restore();
    // hatch the unprintable part of the label: label minus raster rectangle
    ctx.save();
    roundRect(ctx, L.x0, L.y0, lw, lh, 12);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(L.x0 - 2, L.y0 - 2, lw + 4, lh + 4);
    ctx.rect(0, 0, g.width, g.height);
    ctx.clip("evenodd");
    ctx.fillStyle = "#f4f6f9";
    ctx.fillRect(L.x0 - 2, L.y0 - 2, lw + 4, lh + 4);
    ctx.strokeStyle = "rgba(100,116,139,.45)";
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    for (let k = -lh - 4; k < lw + 4; k += 4) {
      ctx.moveTo(L.x0 + k, L.y1 + 2);
      ctx.lineTo(L.x0 + k + lh + 4, L.y0 - 2);
    }
    ctx.stroke();
    ctx.restore();
    // the raster itself, crisp pixels
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(built.canvas as CanvasImageSource, 0, 0, g.width, g.height);
    // print area outline
    ctx.strokeStyle = "rgba(37,99,235,.55)";
    ctx.lineWidth = 0.6;
    ctx.setLineDash([3, 2]);
    ctx.strokeRect(0.3, 0.3, g.width - 0.6, g.height - 0.6);
  });

  const note = $derived(built ? $t("ui.printAreaNote", { w: mm(built.geometry.width).toFixed(1), h: mm(built.geometry.height).toFixed(1) }) : "");
</script>

<div class="wrap" class:empty>
  <div class="stage" role="img" aria-label={$t("ui.previewAlt")}>
    <canvas bind:this={canvas} style="width:{dims.w * CSS_SCALE}px"></canvas>
  </div>
  <p class="note">{note}</p>
  <p class="help hatch"><span class="sw"></span>{$t("ui.hatchNote")}</p>
</div>

<style>
  .stage { display: flex; justify-content: center; overflow: hidden; border-radius: 12px; }
  canvas { max-width: 100%; height: auto; image-rendering: pixelated; border-radius: 12px; display: block; transition: opacity .15s; }
  .empty canvas { opacity: 0.55; }
  .note { text-align: center; font-weight: 700; margin-top: 10px; font-size: 0.95rem; }
  .hatch { display: flex; align-items: center; justify-content: center; gap: 8px; margin-top: 2px; }
  .sw { width: 18px; height: 12px; border-radius: 3px; border: 1px solid #aab2bf; background: repeating-linear-gradient(135deg, #f4f6f9 0 3px, #b5bdca 3px 4px); }
</style>
