<script lang="ts">
  /**
   * In place of a screen of the new look that couldn't be downloaded. It opens the page again
   * rather than only asking for the file again: some browsers remember that a file failed, and
   * after an update the old file may be gone. The styles, frames and textures of the new look
   * aren't used here, as they may be what is missing: only flat colours and one drawing.
   */
  import TornTicket from "$lib/design/TornTicket.svelte"

  let windowWidth: number
</script>

<svelte:window bind:innerWidth={windowWidth} />

<div class="page">
  <div class="failed" role="alert">
    <TornTicket width={windowWidth >= 900 ? 264 : 236} />
    <div>
      <h1>Couldn't load this page</h1>
      <p>Check your connection.</p>
    </div>
    <button on:click={() => window.location.reload()} type="button">Try again</button>
  </div>
</div>

<style>
  .page {
    display: grid;
    align-content: center;
    justify-items: center;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    padding: 24px 24px calc(40px + env(safe-area-inset-bottom));
    overflow: hidden auto;
    background: #171716;
    color: #f3ead2;
    font-family: "Futura", "Trebuchet MS", sans-serif;
    text-align: center;
  }
  .failed {
    display: grid;
    justify-items: center;
    gap: 16px;
    width: 100%;
    max-width: 342px;
  }
  h1 {
    margin: 0 0 8px;
    color: #f0cf86;
    font: 400 30px/1.1 "Eskapade Fraktur", Georgia, serif;
  }
  p {
    margin: 0;
    font-size: 17px;
    line-height: 1.4;
  }
  button {
    box-sizing: border-box;
    width: 100%;
    min-height: 66px;
    margin: 14px 0 6px;
    padding: 10px 14px;
    border: 0;
    border-radius: 3px;
    background: #fff3cf;
    box-shadow: 0 6px 0 #b9a877;
    color: #1c1a18;
    font: 400 29px/1.05 "Eskapade Fraktur", Georgia, serif;
    cursor: pointer;
  }
  button:hover {
    background: #fffaea;
  }
  button:active {
    transform: translateY(4px);
    box-shadow: 0 2px 0 #b9a877;
  }
  button:focus-visible {
    outline: 3px solid #fbb969;
    outline-offset: 3px;
  }
  @media (min-width: 900px) {
    h1 {
      font-size: 34px;
    }
    p {
      font-size: 18px;
    }
  }
</style>
