<script lang="ts">
  let { value = $bindable(), options, name, legend }: { value: any; options: { value: any; label: string }[]; name: string; legend?: string } = $props();
</script>

<fieldset class="seg">
  {#if legend}<legend class="field-label">{legend}</legend>{/if}
  <div class="row">
    {#each options as o}
      <label class:on={value === o.value}>
        <input type="radio" {name} value={o.value} checked={value === o.value} onchange={() => (value = o.value)} />
        <span>{o.label}</span>
      </label>
    {/each}
  </div>
</fieldset>

<style>
  fieldset { border: 0; padding: 0; margin: 0; min-width: 0; }
  legend { padding: 0; }
  .row { display: flex; background: #eef0f4; border-radius: 12px; padding: 3px; gap: 3px; }
  label { flex: 1; position: relative; text-align: center; border-radius: 10px; cursor: pointer; }
  input { position: absolute; opacity: 0; inset: 0; cursor: pointer; }
  span { display: block; padding: 10px 8px; font-weight: 600; font-size: 0.92rem; border-radius: 10px; color: #4b5563; }
  label.on span { background: #fff; color: var(--accent); box-shadow: 0 1px 3px rgba(0,0,0,.12); font-weight: 700; }
  label:has(input:focus-visible) span { outline: 3px solid rgba(37, 99, 235, 0.45); }
</style>
