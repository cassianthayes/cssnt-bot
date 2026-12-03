import { bot } from "./bot";

await bot.start({
  onStart: (me) => {
    console.log(`@${me.username} is running (long polling)`);
  },
});
