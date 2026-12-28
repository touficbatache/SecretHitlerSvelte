<!--
  @component
  In place of a number that is loading: a blur of its size and in its colour, with a light that goes
  over it.
-->
<span aria-hidden="true" class="shimmer" />

<style>
  .shimmer {
    flex: none;
    display: inline-block;
    width: 1.1em;
    height: 0.72em;
    border-radius: 0.3em;
    background: linear-gradient(
          100deg,
          rgba(255, 255, 255, 0) 35%,
          rgba(255, 255, 255, 0.95) 50%,
          rgba(255, 255, 255, 0) 65%
        )
        150% 0/250% 100% no-repeat,
      currentColor;
    filter: blur(0.14em);
    opacity: 0.6;
    animation: shimmer 1.5s linear infinite;
  }
  @keyframes shimmer {
    to {
      background-position: -50% 0, 0 0;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .shimmer {
      animation: none;
    }
  }
</style>
