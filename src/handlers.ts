import { Composer } from "grammy";
import { CobaltError, resolveTikTokVideo } from "./cobalt";
import { findTikTokUrl } from "./tiktok";

export const composer = new Composer();

composer.on(["message", "business_message"], async (ctx) => {
  if (ctx.chat?.type !== "private" || !ctx.msg) return;

  const message = ctx.msg;
  const text = message.text ?? message.caption;
  const tiktokUrl = text ? findTikTokUrl(text) : undefined;
  if (!tiktokUrl) return;

  const replyTo = {
    reply_parameters: {
      message_id: message.message_id,
      allow_sending_without_reply: true,
    },
  };

  await ctx.replyWithChatAction("upload_video").catch((error) => {
    console.warn("[telegram] failed to send chat action", error);
  });

  try {
    const video = await resolveTikTokVideo(tiktokUrl);

    await ctx.replyWithVideo(video.url, {
      supports_streaming: true,
    });

    try {
      const businessConnectionId = ctx.businessConnectionId;
      if (businessConnectionId) {
        const connection = await ctx.getBusinessConnection();
        const rights = connection.rights;

        if (!rights?.can_delete_all_messages) {
          console.warn(
            "[telegram] cannot delete the original link: enable 'Delete Received Messages' in the business bot permissions",
            {
              can_delete_outgoing_messages:
                rights?.can_delete_outgoing_messages ?? false,
              can_delete_all_messages:
                rights?.can_delete_all_messages ?? false,
            },
          );
        } else {
          await ctx.deleteBusinessMessages([message.message_id]);
        }
      } else {
        await ctx.api.deleteMessage(message.chat.id, message.message_id);
      }
    } catch (deleteError) {
      console.warn(
        "[telegram] failed to delete the original TikTok link",
        deleteError,
      );
    }

    console.log(
      `[tiktok] sent ${video.filename ?? "video"} to chat ${message.chat.id}`,
    );
  } catch (error) {
    console.error("[tiktok] download failed", tiktokUrl, error);

    const userMessage =
      error instanceof CobaltError
        ? error.userMessage
        : "I couldn't download this TikTok. Please try again later.";

    await ctx.reply(userMessage, replyTo).catch((replyError) => {
      console.error("[telegram] failed to send error reply", replyError);
    });
  }
});
