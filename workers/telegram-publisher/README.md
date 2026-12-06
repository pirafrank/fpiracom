# Telegram-to-Jekyll Publisher (Cloudflare Worker)

Single-user, zero-runtime-dependency Telegram bot running on Cloudflare Workers that creates GitHub-verified signed commits directly to configured Jekyll collections (`news`, `news_ai`, `news_xr`) in `pirafrank/fpiracom` via GitHub's GraphQL `createCommitOnBranch` API.

## Message Format

- **Line 1:** Title (leading `#` is stripped if present)
- **Line 2 (optional):** Space-separated hashtags (e.g. `#np #ai #rust`). `#np` maps to `np: true` in front matter and is omitted from `tags`.
- **Remaining lines:** Markdown body (supports both literal Markdown and Telegram native formatting: bold, italic, strikethrough, inline/fenced code, and Ctrl+K links)

Files are committed to `_<collection>/YYYY-MM-DD-<slug>.md` with `date` formatted in `TIMEZONE` (`Europe/Rome` by default).

## Publishing Flows

1. **Interactive buttons (default):** Send a message without a command prefix. The bot replies with inline buttons for each collection in `JEKYLL_COLLECTIONS` (`news`, `news_ai`, `news_xr`) plus `Cancel`.
2. **Direct command:** Start the message with `/news`, `/news_ai`, or `/news_xr` to publish immediately in one message:
   ```text
   /news_ai
   My New Tool
   #np #ai
   Short description with a [link](https://example.com).
   ```
3. Send `/help` to view the configured collections and format reminder.

## Setup & Deployment

```bash
cd workers/telegram-publisher
npm install
```

1. **Deploy the Worker:**
   ```bash
   npm run deploy
   # or
   ./deploy.sh
   ```

2. **Provision secrets:**
   ```bash
   npx wrangler secret put TELEGRAM_BOT_TOKEN
   npx wrangler secret put TELEGRAM_WEBHOOK_SECRET
   npx wrangler secret put ALLOWED_USER_ID
   npx wrangler secret put GITHUB_TOKEN
   ```
   `GITHUB_TOKEN` should be a Fine-Grained Personal Access Token scoped only to `pirafrank/fpiracom` with `Contents: Read and write`.

3. **Register the Telegram webhook:**
   ```bash
   curl -X POST "https://api.telegram.org/bot<TELEGRAM_BOT_TOKEN>/setWebhook" \
     -H "Content-Type: application/json" \
     -d '{"url": "https://<WORKER_SUBDOMAIN>.workers.dev", "secret_token": "<TELEGRAM_WEBHOOK_SECRET>"}'
   ```

## Configuration (`wrangler.toml`)

- `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BRANCH`: Target repository and branch.
- `JEKYLL_COLLECTIONS`: Comma-separated allowlist of collection names (default `news,news_ai,news_xr`), mapped to `_<name>/`.
- `TIMEZONE`: IANA timezone used for `YYYY-MM-DD` date generation (default `Europe/Rome`).

## Local Verification

```bash
npm run typecheck
npm test
npx wrangler deploy --dry-run
```
