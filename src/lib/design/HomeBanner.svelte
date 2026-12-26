<script lang="ts">
  /**
   * One of the two banners of the phone's home page: a cloth with a triangle cut from its free end,
   * and three players on it. It comes from its own side of the screen: the blue one from the left,
   * the red one from the right. Its size is for a width of 390 px, and --more is what the screen has
   * beyond that on each side.
   */
  export let side: "blue" | "red"
  /** From the left. The one in the middle is in front, and larger. */
  export let portraits: string[]
</script>

<div class="cloth-banner {side}">
  <div class="cloth" />
  <svg class="tail" viewBox="0 0 60 118">
    <polyline class="face" points="54,0 20,59 54,118" stroke-width="12" />
    <polyline class="edge" points="60,0 26,59 60,118" stroke-width="2.6" />
    <polyline
      class="holes"
      points="53.4,0 19.4,59 53.4,118"
      stroke-dasharray="0 3.34"
      stroke-linecap="round"
      stroke-width="2.5"
    />
    <polyline class="line" points="47,0 13,59 47,118" stroke-width="2" />
    <polyline class="inside" points="45.6,0 11.6,59 45.6,118" stroke-width="0.7" />
  </svg>
  <div class="players">
    {#each portraits as portrait}
      <span class="coin {side}"><img alt="" src={portrait} /></span>
    {/each}
  </div>
</div>

<style>
  .cloth-banner {
    position: absolute;
    width: calc(424px + var(--more));
    height: 118px;
    transform: rotate(-6deg);
    filter: drop-shadow(0 12px 14px rgba(0, 0, 0, 0.6));
    animation: slide 0.8s cubic-bezier(0.2, 0.8, 0.3, 1) backwards;
  }
  .blue {
    --teeth: url($lib/design/art/frames/strip-blue.svg);
    --bed: var(--blue-in);
    --ray: #0c6b8c;
    --dot: #44aac3;
    --face: var(--blue-face);
    --bright: #92ffff;
    --hole: var(--blue2);
    --line: #3f9db5;
    --from: calc(-440px - 2 * var(--more));
  }
  .red {
    --teeth: url($lib/design/art/frames/strip-red.svg);
    --bed: var(--red-in);
    --ray: #b51611;
    --dot: #dc4433;
    --face: var(--red-face);
    --bright: #ff9268;
    --hole: var(--red2);
    --line: #fbf3b0;
    --from: calc(440px + 2 * var(--more));
  }
  .cloth-banner.blue {
    left: calc(-40px - var(--more));
    top: 70px;
    animation-delay: 0.1s;
  }
  .cloth-banner.red {
    left: 6px;
    top: 208px;
    animation-delay: 0.25s;
  }
  @keyframes slide {
    from {
      translate: var(--from) 0;
    }
  }

  .cloth {
    position: absolute;
    inset: 14px 0;
    background: repeating-conic-gradient(
      from 90deg at 50% 60%,
      var(--ray) 0 8.12deg,
      var(--bed) 8.24deg 16.3deg,
      var(--ray) 16.3636deg
    );
    box-shadow: inset 0 0 26px rgba(0, 0, 0, 0.35);
  }
  .cloth::before {
    content: "";
    position: absolute;
    inset: 0;
    opacity: 0.5;
    background: var(--dot);
    -webkit-mask: url($lib/design/art/end/dots.svg) 50% 56%/440px 440px;
    mask: url($lib/design/art/end/dots.svg) 50% 56%/440px 440px;
  }
  /* the toothed edges */
  .cloth-banner::before,
  .cloth-banner::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    height: 16px;
    background: var(--teeth) 0 0/30px 16px repeat-x;
  }
  .cloth-banner::before {
    top: 0;
  }
  .cloth-banner::after {
    z-index: 3;
    bottom: 0;
    transform: scaleY(-1);
  }

  /* the triangle cut from the free end */
  .tail {
    position: absolute;
    z-index: 4;
    top: 0;
    width: 60px;
    height: 118px;
    fill: none;
    clip-path: polygon(0 11.5px, 53.4px 11.5px, 26px 59px, 53.4px 106.5px, 0 106.5px);
  }
  .blue > .tail {
    right: 0;
  }
  .red > .tail {
    left: 0;
    transform: scaleX(-1);
  }
  .face {
    stroke: var(--face);
  }
  .edge {
    stroke: var(--bright);
  }
  .holes {
    stroke: var(--hole);
  }
  .line {
    stroke: var(--line);
  }
  .inside {
    stroke: var(--bed);
  }
  .blue > .cloth {
    clip-path: polygon(
      0 0,
      calc(100% - 8px) 0,
      calc(100% - 34px) 50%,
      calc(100% - 8px) 100%,
      0 100%
    );
  }
  .red > .cloth {
    clip-path: polygon(100% 0, 8px 0, 34px 50%, 8px 100%, 100% 100%);
  }
  .cloth-banner.blue::before,
  .cloth-banner.blue::after {
    clip-path: polygon(0 0, 100% 0, calc(100% - 9.2px) 100%, 0 100%);
  }
  .cloth-banner.red::before,
  .cloth-banner.red::after {
    clip-path: polygon(100% 0, 0 0, 9.2px 100%, 100% 100%);
  }

  /* cut at the lower edge of the cloth, which is in front of them */
  .players {
    position: absolute;
    z-index: 2;
    inset: 0 0 14px;
    clip-path: inset(-90px 0 0);
  }
  .blue > .players {
    left: var(--more);
  }
  .players > .coin {
    --s: 118px;
    position: absolute;
    top: -6px;
    filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.85));
  }
  .players > .coin:nth-child(2) {
    --s: 140px;
    z-index: 1;
    top: -23px;
  }
  .blue .coin:nth-child(1) {
    left: 45px;
  }
  .blue .coin:nth-child(2) {
    left: 140px;
  }
  .blue .coin:nth-child(3) {
    left: 256px;
  }
  .red .coin:nth-child(1) {
    left: 54px;
  }
  .red .coin:nth-child(2) {
    left: 148px;
  }
  .red .coin:nth-child(3) {
    left: 264px;
  }

  @media (prefers-reduced-motion: reduce) {
    .cloth-banner {
      animation: none;
    }
  }
</style>
