/**
 * Optional zero-cost founder notifications via Discord Webhook or Telegram Bot.
 * Silently no-ops if env vars are not configured.
 */
export async function sendFounderAlert(message: string): Promise<void> {
  const discordUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
  const tgToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const tgChatId = process.env.TELEGRAM_CHAT_ID?.trim();

  const tasks: Promise<unknown>[] = [];

  if (discordUrl) {
    tasks.push(
      fetch(discordUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: message }),
      }).catch(() => null)
    );
  }

  if (tgToken && tgChatId) {
    tasks.push(
      fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: tgChatId,
          text: message,
        }),
      }).catch(() => null)
    );
  }

  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}
