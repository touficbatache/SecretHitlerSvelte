<script lang="ts">
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import { currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"

  let isVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())

  function dismiss() {
    isVisible = false
    rememberInstallHintDismissed()
  }
</script>

<!-- At the top, beside the home page's menu button: the bottom of the page can be under Safari's
  own bar. -->
{#if isVisible}
  <div
    class="absolute z-20 top-4 left-4 right-[4.75rem] md:right-auto flex items-center gap-3 pl-3 pr-1.5 py-1.5 bg-neutral-800 shadow-frame rounded-lg text-sm"
  >
    <span class="flex-1">Tap Share, then “Add to Home Screen”, to play it like an app.</span>
    <SimpleIconButton aria-label="Hide this tip" icon="fa:times" on:click={dismiss} />
  </div>
{/if}
