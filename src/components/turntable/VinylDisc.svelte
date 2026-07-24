<script lang="ts">
  import { mediaUrl } from "../../media";

  interface Props {
    artworkKey: string;
    title: string;
    spinning: boolean;
    prefersReducedMotion: boolean;
    class?: string;
  }

  let {
    artworkKey,
    title,
    spinning,
    prefersReducedMotion,
    class: className = "",
  }: Props = $props();

  const labelId = $props.id();
  const grooveRadii = [92, 82, 72, 62, 52];
</script>

<div class={`relative ${className}`}>
  <!--
    The sheen (below) is a fixed light source and must NOT spin with the
    record, so only this inner layer — the physical disc — gets the
    rotation. Splitting it out keeps the highlight stationary while the
    grooves and label spin underneath it, like a real reflection.
  -->
  <div
    class={`h-full w-full ${spinning && !prefersReducedMotion ? "animate-spin-slow" : ""}`}
  >
    <svg viewBox="0 0 200 200" role="img" aria-label={`${title} record`}>
      <defs>
        <clipPath id={`label-${labelId}`}>
          <circle cx="100" cy="100" r="40" />
        </clipPath>
      </defs>

      <circle cx="100" cy="100" r="98" fill="var(--color-vinyl)" />

      {#each grooveRadii as r (r)}
        <circle
          cx="100"
          cy="100"
          r={r}
          fill="none"
          stroke="white"
          stroke-opacity="0.06"
          stroke-width="1"
        />
      {/each}

      <circle cx="100" cy="100" r="40" fill="var(--color-accent)" />
      {#if artworkKey}
        <image
          href={mediaUrl(artworkKey)}
          x="60"
          y="60"
          width="80"
          height="80"
          preserveAspectRatio="xMidYMid slice"
          clip-path={`url(#label-${labelId})`}
        />
      {/if}
      <circle
        cx="100"
        cy="100"
        r="40"
        fill="none"
        stroke="black"
        stroke-opacity="0.2"
        stroke-width="2"
      />

      <circle cx="100" cy="100" r="4" fill="var(--color-vinyl)" />
    </svg>
  </div>

  <svg
    viewBox="0 0 200 200"
    class="pointer-events-none absolute inset-0 h-full w-full"
    aria-hidden="true"
  >
    <defs>
      <linearGradient id={`sheen-${labelId}`} x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="white" stop-opacity="0.14" />
        <stop offset="35%" stop-color="white" stop-opacity="0" />
        <stop offset="100%" stop-color="white" stop-opacity="0" />
      </linearGradient>
    </defs>
    <circle cx="100" cy="100" r="98" fill={`url(#sheen-${labelId})`} />
  </svg>
</div>
