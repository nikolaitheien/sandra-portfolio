interface Env {
  // Set via `wrangler secret put DISCORD_WEBHOOK_URL` in production and
  // `.dev.vars` locally; intentionally not a wrangler.jsonc var since
  // holding the URL is enough to post messages — treat it as a credential.
  DISCORD_WEBHOOK_URL: string;
}

declare namespace App {
  interface Locals {
    isAdmin: boolean;
  }

  interface SessionData {
    admin: {
      authenticatedAt: number;
      email?: string;
    };
  }
}
