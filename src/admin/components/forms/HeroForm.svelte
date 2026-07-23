<script lang="ts">
  import { CONTENT_LIMITS, type SiteContent } from "../../../content/schema";

  interface Props {
    hero: SiteContent["hero"];
    disabled: boolean;
    onChange: (hero: SiteContent["hero"]) => void;
    onCommit: () => void;
  }

  let { hero, disabled, onChange, onCommit }: Props = $props();
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">Hero</legend>

  <div class="mt-2 space-y-4">
    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300">Title</span>
      <input
        class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        type="text"
        value={hero.title}
        maxlength={CONTENT_LIMITS.title}
        {disabled}
        oninput={(event) =>
          onChange({ ...hero, title: event.currentTarget.value })}
        onblur={onCommit}
      />
    </label>

    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300"
        >Tagline</span
      >
      <textarea
        class="min-h-24 w-full resize-y rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        value={hero.tagline}
        maxlength={CONTENT_LIMITS.tagline}
        {disabled}
        oninput={(event) =>
          onChange({ ...hero, tagline: event.currentTarget.value })}
        onblur={onCommit}></textarea>
    </label>
  </div>
</fieldset>
