import { Bot } from "grammy";
import { composer } from "./handlers";

const token = process.env.TELEGRAM_BOT_TOKEN?.trim();

if (!token) {
  throw new Error("TELEGRAM_BOT_TOKEN is not set");
}

// Module-level singleton: attach composers with `bot.use(...)`.
// Do not refactor into a createBot(...) factory or inject config as arguments.
export const bot = new Bot(token);

bot.use(composer);

bot.catch((error) => {
  console.error("Bot error", error.error);
});
