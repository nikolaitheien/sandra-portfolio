<script lang="ts">
  import {
    CONTENT_LIMITS,
    type ContentLink,
    type SiteContent,
  } from "../../../content/schema";

  interface Props {
    contact: SiteContent["contact"];
    disabled: boolean;
    onChange: (contact: SiteContent["contact"]) => void;
    onCommit: () => void;
  }

  let { contact, disabled, onChange, onCommit }: Props = $props();

  function updateLink(index: number, link: ContentLink) {
    const links = [...contact.links];
    links[index] = link;
    onChange({ ...contact, links });
  }

  function addLink() {
    onChange({
      ...contact,
      links: [...contact.links, { label: "", url: "https://" }],
    });
  }

  function removeLink(index: number) {
    onChange({
      ...contact,
      links: contact.links.filter((_, itemIndex) => itemIndex !== index),
    });
    onCommit();
  }
</script>

<fieldset class="rounded-xl border border-white/10 bg-white/3 p-4" {disabled}>
  <legend class="px-1 text-sm font-semibold text-white">Contact</legend>

  <div class="mt-2 space-y-5">
    <label class="block">
      <span class="mb-1.5 block text-xs font-medium text-stone-300">Email</span>
      <input
        class="w-full rounded-lg border border-white/10 bg-stone-950 px-3 py-2.5 text-sm text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
        type="email"
        value={contact.email}
        maxlength={CONTENT_LIMITS.email}
        {disabled}
        oninput={(event) =>
          onChange({ ...contact, email: event.currentTarget.value })}
        onblur={onCommit}
      />
    </label>

    <div>
      <div class="mb-2 flex items-center justify-between gap-3">
        <p class="text-xs font-medium text-stone-300">Links</p>
        <button
          type="button"
          class="rounded-md border border-white/10 px-2.5 py-1 text-xs text-stone-300 transition hover:bg-white/10 disabled:opacity-50"
          disabled={disabled || contact.links.length >= CONTENT_LIMITS.links}
          onclick={addLink}
        >
          {contact.links.length >= CONTENT_LIMITS.links
            ? "Link limit reached"
            : "Add link"}
        </button>
      </div>

      <div class="space-y-3">
        {#each contact.links as link, index}
          <div class="rounded-lg border border-white/10 bg-stone-950/70 p-3">
            <div class="grid gap-3 sm:grid-cols-[0.75fr_1.25fr_auto]">
              <label class="block">
                <span class="sr-only">Link label</span>
                <input
                  class="w-full rounded-md border border-white/10 bg-stone-950 px-2.5 py-2 text-xs text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
                  type="text"
                  value={link.label}
                  maxlength={CONTENT_LIMITS.linkLabel}
                  placeholder="Label"
                  {disabled}
                  oninput={(event) =>
                    updateLink(index, {
                      ...link,
                      label: event.currentTarget.value,
                    })}
                  onblur={onCommit}
                />
              </label>

              <label class="block">
                <span class="sr-only">Link URL</span>
                <input
                  class="w-full rounded-md border border-white/10 bg-stone-950 px-2.5 py-2 text-xs text-white transition outline-none focus:border-amber-300 focus:ring-2 focus:ring-amber-300/15"
                  type="url"
                  value={link.url}
                  maxlength={CONTENT_LIMITS.linkUrl}
                  placeholder="https://…"
                  {disabled}
                  oninput={(event) =>
                    updateLink(index, {
                      ...link,
                      url: event.currentTarget.value,
                    })}
                  onblur={onCommit}
                />
              </label>

              <button
                type="button"
                class="rounded-md border border-red-400/20 px-2.5 py-2 text-xs text-red-300 transition hover:bg-red-400/10 disabled:opacity-50"
                {disabled}
                onclick={() => removeLink(index)}
              >
                Remove
              </button>
            </div>
          </div>
        {/each}
      </div>
    </div>
  </div>
</fieldset>
