<script lang="ts">
  interface Props {
    resting: boolean;
    prefersReducedMotion: boolean;
  }

  let { resting, prefersReducedMotion }: Props = $props();

  const PIVOT_X = 195;
  const PIVOT_Y = 8;
</script>

<svg
  viewBox="-20 -20 240 240"
  class="pointer-events-none absolute inset-0 z-10 h-full w-full overflow-visible"
  aria-hidden="true"
>
  <!-- static pivot mount -->
  <circle cx={PIVOT_X} cy={PIVOT_Y} r="16" fill="var(--color-chassis-shadow)" />
  <circle
    cx={PIVOT_X}
    cy={PIVOT_Y}
    r="7"
    fill="var(--color-subtle)"
    fill-opacity="0.35"
  />

  <!--
    The arm's own geometry starts exactly at the pivot (x1/y1 = PIVOT_X/
    PIVOT_Y below) and extends away from it, so that point is the top-right
    corner of the group's fill-box — which is what `transform-origin: 100%
    0%` below targets.
  -->
  <g
    class="tonearm-arm"
    class:tonearm-arm--reduced-motion={prefersReducedMotion}
    style={`transform: rotate(${resting ? -34 : 6}deg);`}
  >
    <line
      x1={PIVOT_X}
      y1={PIVOT_Y}
      x2="128"
      y2="46"
      stroke="var(--color-subtle)"
      stroke-width="5"
      stroke-linecap="round"
    />
    <rect
      x="112"
      y="38"
      width="24"
      height="16"
      rx="3"
      transform="rotate(-30 124 46)"
      fill="var(--color-chassis-shadow)"
    />
    <circle cx="113" cy="49" r="2" fill="var(--color-accent)" />
  </g>
</svg>

<style>
  .tonearm-arm {
    transform-box: fill-box;
    transform-origin: 100% 0%;
    transition: transform 700ms ease-out;
  }

  .tonearm-arm--reduced-motion {
    transition: none;
  }
</style>
