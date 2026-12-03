# cssnt-bot

Share TikToks with a non-ADHD friend via the Telegram business bot ([@cssnt_bot](https://t.me/cssnt_bot)).

## Setup

```bash
bun install
cp .env.example .env # fill in TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET (openssl rand -hex 32)

bunx wrangler secret put TELEGRAM_BOT_TOKEN
bunx wrangler secret put TELEGRAM_WEBHOOK_SECRET
bun run worker:deploy
bun run webhook:set # set WEBHOOK_URL for a custom domain
```

Default community cobalt instances need no key. Override with `COBALT_API_URLS` / `COBALT_API_KEY` in `.env` and as Worker secrets when needed.

Enable Business Mode in @BotFather, connect @cssnt_bot under **Settings → Business → Chatbots**, and allow it to reply. To let the bot delete the original link, also enable **Delete Received Messages** in the bot permissions.

Send a TikTok link in a connected business chat, or DM [@cssnt_bot](https://t.me/cssnt_bot) to test.

## How it works

The bot watches private `message` and `business_message` updates for TikTok links, asks a community cobalt instance for a direct video URL, and replies with `sendVideo`; nothing is self-hosted and there is no database. After a successful send it deletes the original link when it has permission. Only the first link per message is processed, and photo slideshows are rejected.

## Local development

```bash
bun run dev
curl "https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/deleteWebhook" # if a webhook is registered
```

`wrangler dev` needs `.dev.vars` (`cp .env .dev.vars`) and a tunnel because Telegram cannot reach localhost.
