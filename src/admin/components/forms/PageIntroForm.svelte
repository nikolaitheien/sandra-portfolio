<script lang="ts">
  import { CONTENT_LIMITS, type PageIntro } from "../../../content/schema";

  interface Props {
    page: PageIntro;
    pageName: string;
    disabled: boolean;
    onChange: (page: PageIntro) => void;
    onCommit: () => void;
  }

  let { page, pageName, disabled, onChange, onCommit }: Props = $props();
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">{pageName} page</legend>

  <div class="mt-2 space-y-4">
    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300"
        >Page title</span
      >
      <input
        class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        type="text"
        value={page.title}
        maxlength={CONTENT_LIMITS.title}
        {disabled}
        oninput={(event) =>
          onChange({ ...page, title: event.currentTarget.value })}
        onblur={onCommit}
      />
    </label>

    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300"
        >Description</span
      >
      <textarea
        class="min-h-24 w-full resize-y rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        value={page.description}
        maxlength={CONTENT_LIMITS.description}
        {disabled}
        oninput={(event) =>
          onChange({ ...page, description: event.currentTarget.value })}
        onblur={onCommit}></textarea>
    </label>

    <p class="text-xs leading-5 text-stone-500">
      The description appears below the page title and is also used for search
      and link previews.
    </p>
  </div>
</fieldset>
