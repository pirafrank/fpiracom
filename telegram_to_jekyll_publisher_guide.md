# Telegram Bot to Jekyll Collection Publisher (Cloudflare Workers)

A single-user, zero-dependency Telegram bot running on Cloudflare Workers that publishes Markdown files directly to a Jekyll collection via the GitHub REST API.

---

## Architecture Overview

1. **Webhook Trigger:** Because Cloudflare Workers are serverless and event-driven, the bot uses Telegram **webhooks** rather than long polling.
2. **Identity Verification:** Every incoming request is verified using two checks:
   - `X-Telegram-Bot-Api-Secret-Token` header validation to reject unauthorized HTTP requests.
   - `message.from.id` check against your personal Telegram User ID so only you can trigger commits.
3. **GitHub Commit:** The Worker formats your message with Jekyll YAML front matter and commits it to your repository using the GitHub Contents API (`PUT /repos/{owner}/{repo}/contents/{path}`).
4. **Site Rebuild:** Your hosting provider (GitHub Pages, Cloudflare Pages, Netlify, etc.) detects the new commit and automatically rebuilds your Jekyll site.

---

## Project Setup

### 1. `wrangler.toml`

Create a `wrangler.toml` file in your Worker project root:

```toml
name = "jekyll-telegram-publisher"
main = "src/index.ts"
compatibility_date = "2026-12-01"

[vars]
GITHUB_OWNER = "your-username"
GITHUB_REPO = "your-jekyll-repo"
JEKYLL_COLLECTION = "_notes" # Folder name in your repo
```

### 2. Required Secrets

Set the following encrypted secrets via the Wrangler CLI (`npx wrangler secret put <KEY>`):

- **`TELEGRAM_BOT_TOKEN`**: Obtain from [@BotFather](https://t.me/BotFather) on Telegram.
- **`TELEGRAM_WEBHOOK_SECRET`**: Any random alphanumeric string you generate to verify webhook requests.
- **`ALLOWED_USER_ID`**: Your numeric Telegram user ID (obtainable via [@userinfobot](https://t.me/userinfobot)).
- **`GITHUB_TOKEN`**: A GitHub Fine-Grained Personal Access Token scoped **only** to your Jekyll repository with `Contents: Read and write` permission.

---

## Worker Code (`src/index.ts`)

This script parses incoming Telegram messages using the following format:
- **Line 1:** Post title
- **Line 2 (optional):** Space-separated hashtags (e.g., `#cloudflare #jekyll`)
- **Remaining lines:** Markdown body

```typescript
export interface Env {
  TELEGRAM_BOT_TOKEN: string;
  TELEGRAM_WEBHOOK_SECRET: string;
  ALLOWED_USER_ID: string;
  GITHUB_TOKEN: string;
  GITHUB_OWNER: string;
  GITHUB_REPO: string;
  JEKYLL_COLLECTION: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    // 1. Verify webhook authenticity
    const secretHeader = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (secretHeader !== env.TELEGRAM_WEBHOOK_SECRET) {
      return new Response("Unauthorized", { status: 401 });
    }

    const update: any = await request.json();
    const message = update.message;
    if (!message?.text) {
      return new Response("OK"); // Ignore non-text updates
    }

    // 2. Single-user authorization
    if (String(message.from?.id) !== env.ALLOWED_USER_ID) {
      return new Response("Forbidden", { status: 403 });
    }

    // 3. Parse message: Line 1 = Title, Optional Line 2 = #tag1 #tag2, Rest = Body
    const lines = message.text.trim().split("\n");
    const title = lines[0].replace(/^#\s*/, "").trim();
    let bodyStartIndex = 1;
    let tags: string[] = [];

    if (lines[1]?.trim().startsWith("#")) {
      tags = lines[1]
        .trim()
        .split(/\s+/)
        .map((t: string) => t.replace(/^#/, ""));
      bodyStartIndex = 2;
    }

    const body = lines.slice(bodyStartIndex).join("\n").trim();
    const now = new Date();
    const datePrefix = now.toISOString().split("T")[0]; // YYYY-MM-DD
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");

    const filePath = `${env.JEKYLL_COLLECTION}/${datePrefix}-${slug}.md`;
    const markdown = [
      "---",
      `title: "${title.replace(/"/g, '\\"')}"`,
      `date: ${now.toISOString()}`,
      tags.length ? `tags: [${tags.map((t) => `"${t}"`).join(", ")}]` : null,
      "---",
      "",
      body,
      "",
    ]
      .filter((line) => line !== null)
      .join("\n");

    // 4. Commit file via GitHub Contents API
    const ghUrl = `https://api.github.com/repos/${env.GITHUB_OWNER}/${env.GITHUB_REPO}/contents/${filePath}`;
    const ghRes = await fetch(ghUrl, {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${env.GITHUB_TOKEN}`,
        Accept: "application/vnd.github+json",
        "User-Agent": "jekyll-telegram-worker",
        "X-GitHub-Api-Version": "2022-11-28",
      },
      body: JSON.stringify({
        message: `Publish ${filePath} via Telegram`,
        content: btoa(unescape(encodeURIComponent(markdown))), // UTF-8 safe base64
      }),
    });

    const replyText = ghRes.ok
      ? `Published \`${filePath}\``
      : `GitHub API error (${ghRes.status}): ${await ghRes.text()}`;

    // 5. Confirm back in Telegram
    await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: message.chat.id,
        text: replyText,
        parse_mode: "Markdown",
      }),
    });

    return new Response("OK");
  },
};
```

---

## Deployment & Registration Checklist

1. **Deploy the Worker:**
   ```bash
   npx wrangler deploy
   ```
   Copy your deployed Worker URL (e.g., `https://jekyll-telegram-publisher.<subdomain>.workers.dev`).

2. **Add Secrets:**
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   npx wrangler secret put ALLOWED_USER_ID
   npx wrangler secret put GITHUB_TOKEN
   ```

3. **Register the Telegram Webhook:**
   ```bash
   curl -X POST "https://api.telegram.org/bot<YOUR_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://<YOUR_WORKER>.workers.dev", "secret_token": "<YOUR_SECRET>"}'
   ```

4. **Test Publishing:**
   Send a message to your bot in Telegram:
   ```text
   Quick thought on edge functions
   #cloudflare #jekyll
   Deploying static site updates directly from Telegram takes under a second.
   ```

---

## Key Cloudflare Workers Constraints to Keep in Mind

- **No Long Polling:** Workers only execute on incoming HTTP requests or Cron Triggers; webhooks are mandatory.
- **CPU Time Limits:** The free tier limits CPU execution to **10 ms per invocation** (wall-clock wait time for external `fetch` requests to GitHub and Telegram does not count toward CPU time).
- **Fast Responses:** Telegram expects a quick `200 OK` response or it will retry the webhook delivery. For heavy tasks (e.g., image processing), use `ctx.waitUntil()` or Cloudflare Queues.