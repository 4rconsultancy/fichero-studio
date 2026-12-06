<script lang="ts">
  import { t } from "../i18n";
  import Modal from "./Modal.svelte";
  let open = $state(false);
</script>

<footer>
  <a href="https://github.com/4rconsultancy/fichero-studio" target="_blank" rel="noopener noreferrer">{$t("ui.github")}</a>
  <button class="link" onclick={() => (open = true)}>{$t("ui.howInstall")}</button>
  <span class="credit">{$t("ui.credit")}</span>
</footer>

<Modal bind:open title={$t("ui.installTitle")}>
  <ol>
    <li>{$t("ui.install1")}</li>
    <li>{$t("ui.install2")}</li>
    <li>{$t("ui.install3")}</li>
  </ol>
</Modal>

<style>
  footer { max-width: 1240px; margin: 20px auto 0; padding: 20px 20px 40px; display: flex; flex-wrap: wrap; gap: 8px 24px; font-size: 0.88rem; color: var(--muted); border-top: 1px solid var(--line); }
  a, .link { color: var(--accent); font-weight: 600; text-decoration: none; background: none; border: 0; padding: 0; cursor: pointer; font-size: inherit; }
  a:hover, .link:hover { text-decoration: underline; }
  .credit { margin-left: auto; }
  ol { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; }
</style>
