import type icons from "@iconify-json/tabler/icons.json";

type IconName = keyof typeof icons.icons;

const HOSTNAME_ICONS: Record<string, IconName> = {
  "instagram.com": "brand-instagram",
  "youtube.com": "brand-youtube",
  "youtu.be": "brand-youtube",
  "open.spotify.com": "brand-spotify",
  "spotify.com": "brand-spotify",
  "tiktok.com": "brand-tiktok",
  "soundcloud.com": "brand-soundcloud",
  "x.com": "brand-x",
  "twitter.com": "brand-x",
  "facebook.com": "brand-facebook",
  "threads.net": "brand-threads",
  "linkedin.com": "brand-linkedin",
  "bandcamp.com": "brand-bandcamp",
  "discord.com": "brand-discord",
  "discord.gg": "brand-discord",
  "github.com": "brand-github",
};

const FALLBACK_ICON: IconName = "link";

/** Picks an icon for a contact link by matching its hostname against known platforms. */
export function iconForLink(url: string): IconName {
  let hostname: string;

  try {
    hostname = new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return FALLBACK_ICON;
  }

  return HOSTNAME_ICONS[hostname] ?? FALLBACK_ICON;
}
