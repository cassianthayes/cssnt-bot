const DEFAULT_WEBHOOK_URL = "https://cssnt-bot.cassianthayes.workers.dev";

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
const secret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
const url = (
  process.env.WEBHOOK_URL?.trim() || DEFAULT_WEBHOOK_URL
).replace(/\/+$/, "");

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is not set");
}
if (!secret) {
  throw new Error("TELEGRAM_WEBHOOK_SECRET is not set");
}
if (!url.startsWith("https://")) {
  throw new Error(`WEBHOOK_URL must use HTTPS: ${url}`);
}

const response = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    url,
    secret_token: secret,
    allowed_updates: ["message", "business_message"],
  }),
});

const payload = (await response.json().catch(() => undefined)) as
  | { ok?: boolean; description?: string }
  | undefined;

if (!payload?.ok) {
  throw new Error(
    `setWebhook failed: ${payload?.description ?? `HTTP ${response.status}`}`,
  );
}

console.log(`Webhook set to ${url}`);
