<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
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
  own bar. Not on a phone held sideways, where it would cover the page's fields. -->
{#if isVisible}
  <div
    class="[@media(orientation:landscape)_and_(max-height:500px)]:hidden absolute z-20 top-4 left-4 max-w-[calc(100%-5.75rem)] flex items-center gap-3 pl-3 pr-1.5 py-1.5 bg-neutral-800 shadow-frame rounded-lg text-sm"
  >
    <span class="flex-1">Tap Share, then “Add to Home Screen”, to play it like an app.</span>
    <SimpleIconButton aria-label="Hide this tip" icon="fa:times" on:click={dismiss} />
  </div>
{/if}
