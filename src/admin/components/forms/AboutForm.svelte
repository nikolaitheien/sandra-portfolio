<script lang="ts">
  import { CONTENT_LIMITS, type SiteContent } from "../../../content/schema";

  interface Props {
    about: SiteContent["about"];
    disabled: boolean;
    onChange: (about: SiteContent["about"]) => void;
    onCommit: () => void;
  }

  let { about, disabled, onChange, onCommit }: Props = $props();
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">About</legend>

  <label class="mt-2 mb-4 block">
    <span class="mb-1.5 block text-xs font-medium text-stone-300">Heading</span>
    <input
      class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
      type="text"
      value={about.title}
      maxlength={CONTENT_LIMITS.title}
      {disabled}
      oninput={(event) =>
        onChange({ ...about, title: event.currentTarget.value })}
      onblur={onCommit}
    />
  </label>

  <label class="block">
    <span class="mb-1.5 block text-xs font-medium text-stone-300">Body</span>
    <textarea
      class="min-h-40 w-full resize-y rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm leading-6 text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
      value={about.body}
      maxlength={CONTENT_LIMITS.aboutBody}
      {disabled}
      oninput={(event) =>
        onChange({ ...about, body: event.currentTarget.value })}
      onblur={onCommit}></textarea>
  </label>
</fieldset>
