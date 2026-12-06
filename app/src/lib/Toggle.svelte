<script lang="ts">
  let { checked = $bindable(false), label, help = "" }: { checked: boolean; label: string; help?: string } = $props();
</script>

<label class="toggle">
  <input type="checkbox" role="switch" bind:checked />
  <span class="track" aria-hidden="true"><span class="knob"></span></span>
  <span class="txt">
    <span class="lab">{label}</span>
    {#if help}<span class="help">{help}</span>{/if}
  </span>
</label>

<style>
  .toggle { display: flex; align-items: center; gap: 12px; min-height: 44px; cursor: pointer; }
  input { position: absolute; opacity: 0; width: 1px; height: 1px; }
  .track { width: 44px; height: 26px; border-radius: 13px; background: #cbd2dc; position: relative; flex: none; transition: background 0.15s; }
  .knob { position: absolute; top: 3px; left: 3px; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0,0,0,.3); transition: transform 0.15s; }
  input:checked + .track { background: var(--accent); }
  input:checked + .track .knob { transform: translateX(18px); }
  input:focus-visible + .track { outline: 3px solid rgba(37, 99, 235, 0.45); outline-offset: 2px; }
  .txt { display: flex; flex-direction: column; }
  .lab { font-weight: 600; font-size: 0.95rem; }
</style>
