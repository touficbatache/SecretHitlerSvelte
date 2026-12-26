<script lang="ts">
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import { currentDevice, needsInstallHint } from "$lib/install"
  import { isInstallHintDismissed, rememberInstallHintDismissed } from "$lib/local_session"
  import { usesNewLook } from "$lib/new_look"

  const isNewLook: boolean = usesNewLook()

  /** Read-only: whether it is there. */
  export let isVisible: boolean = needsInstallHint(currentDevice(), isInstallHintDismissed())

  function dismiss() {
    isVisible = false
    rememberInstallHintDismissed()
  }
</script>

<!-- At the top, beside the home page's menu button: the bottom of the page can be under Safari's
  own bar. Not on a phone held sideways, where it would cover the page's fields. -->
{#if isVisible && isNewLook}
  <!-- Its colours are written here: it can be there before the styles of the new look are -->
  <div class="new-look tip">
    <span>Tap Share, then “Add to Home Screen”, to play it like an app.</span>
    <button aria-label="Hide this tip" on:click={dismiss} type="button">
      <Icon name="close" size={18} />
    </button>
  </div>
{:else if isVisible}
  <div
    class="[@media(orientation:landscape)_and_(max-height:500px)]:hidden absolute z-20 top-4 left-4 max-w-[calc(100%-5.75rem)] flex items-center gap-3 pl-3 pr-1.5 py-1.5 bg-neutral-800 shadow-frame rounded-lg text-sm"
  >
    <span class="flex-1">Tap Share, then “Add to Home Screen”, to play it like an app.</span>
    <SimpleIconButton aria-label="Hide this tip" icon="fa:times" on:click={dismiss} />
  </div>
{/if}

<style>
  .tip {
    position: absolute;
    z-index: 20;
    left: 18px;
    top: 16px;
    display: flex;
    align-items: center;
    gap: 4px;
    width: calc(100% - 98px);
    max-width: 440px;
    padding: 3px 0 3px 12px;
    border-radius: 4px;
    background: #2b2c2a;
    box-shadow: inset 0 0 0 1.5px #ddcfa5, 0 3px 0 #121414, 0 7px 9px rgba(0, 0, 0, 0.6);
    font-size: 13.5px;
    line-height: 17px;
  }
  .tip > span {
    flex: 1;
  }
  .tip > button {
    flex: none;
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    color: #f0cf86;
  }
  /* not on a phone held sideways, where it would cover the fields */
  @media (orientation: landscape) and (max-height: 500px) {
    .tip {
      display: none;
    }
  }
</style>
