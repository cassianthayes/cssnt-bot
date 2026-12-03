import { webhookCallback } from "grammy";
import { bot } from "./bot";

const handleUpdate = webhookCallback(bot, "cloudflare-mod", {
  timeoutMilliseconds: 40_000,
  secretToken: process.env.TELEGRAM_WEBHOOK_SECRET?.trim() || undefined,
});

export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== "POST") {
      return new Response("TikTok downloader bot is running", { status: 200 });
    }

    return await handleUpdate(request);
  },
};
