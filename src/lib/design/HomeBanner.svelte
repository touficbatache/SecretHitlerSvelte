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
    width: calc(424 * var(--k) + var(--more));
    height: calc(118 * var(--k));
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
    --from: calc(-440 * var(--k) - 2 * var(--more));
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
    --from: calc(440 * var(--k) + 2 * var(--more));
  }
  .cloth-banner.blue {
    left: calc(-40 * var(--k) - var(--more));
    top: calc(70 * var(--k));
    animation-delay: 0.1s;
  }
  .cloth-banner.red {
    left: calc(6 * var(--k));
    top: calc(208 * var(--k));
    animation-delay: 0.25s;
  }
  @keyframes slide {
    from {
      translate: var(--from) 0;
    }
  }

  .cloth {
    position: absolute;
    inset: calc(14 * var(--k)) 0;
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
    -webkit-mask: url($lib/design/art/end/dots.svg) 50% 56% / calc(440 * var(--k))
      calc(440 * var(--k));
    mask: url($lib/design/art/end/dots.svg) 50% 56% / calc(440 * var(--k)) calc(440 * var(--k));
  }
  /* the toothed edges */
  .cloth-banner::before,
  .cloth-banner::after {
    content: "";
    position: absolute;
    left: 0;
    right: 0;
    height: calc(16 * var(--k));
    background: var(--teeth) 0 0 / calc(30 * var(--k)) calc(16 * var(--k)) repeat-x;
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
    width: calc(60 * var(--k));
    height: calc(118 * var(--k));
    fill: none;
    clip-path: polygon(
      0 calc(11.5 * var(--k)),
      calc(53.4 * var(--k)) calc(11.5 * var(--k)),
      calc(26 * var(--k)) calc(59 * var(--k)),
      calc(53.4 * var(--k)) calc(106.5 * var(--k)),
      0 calc(106.5 * var(--k))
    );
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
      calc(100% - 8 * var(--k)) 0,
      calc(100% - 34 * var(--k)) 50%,
      calc(100% - 8 * var(--k)) 100%,
      0 100%
    );
  }
  .red > .cloth {
    clip-path: polygon(
      100% 0,
      calc(8 * var(--k)) 0,
      calc(34 * var(--k)) 50%,
      calc(8 * var(--k)) 100%,
      100% 100%
    );
  }
  .cloth-banner.blue::before,
  .cloth-banner.blue::after {
    clip-path: polygon(0 0, 100% 0, calc(100% - 9.2 * var(--k)) 100%, 0 100%);
  }
  .cloth-banner.red::before,
  .cloth-banner.red::after {
    clip-path: polygon(100% 0, 0 0, calc(9.2 * var(--k)) 100%, 100% 100%);
  }

  /* cut at the lower edge of the cloth, which is in front of them */
  .players {
    position: absolute;
    z-index: 2;
    inset: 0 0 calc(14 * var(--k));
    clip-path: inset(calc(-90 * var(--k)) 0 0);
  }
  .blue > .players {
    left: var(--more);
  }
  .players > .coin {
    --s: calc(118 * var(--k));
    position: absolute;
    top: calc(-6 * var(--k));
    filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.85));
  }
  .players > .coin:nth-child(2) {
    --s: calc(140 * var(--k));
    z-index: 1;
    top: calc(-23 * var(--k));
  }
  .blue .coin:nth-child(1) {
    left: calc(45 * var(--k));
  }
  .blue .coin:nth-child(2) {
    left: calc(140 * var(--k));
  }
  .blue .coin:nth-child(3) {
    left: calc(256 * var(--k));
  }
  .red .coin:nth-child(1) {
    left: calc(54 * var(--k));
  }
  .red .coin:nth-child(2) {
    left: calc(148 * var(--k));
  }
  .red .coin:nth-child(3) {
    left: calc(264 * var(--k));
  }

  @media (prefers-reduced-motion: reduce) {
    .cloth-banner {
      animation: none;
    }
  }
</style>
