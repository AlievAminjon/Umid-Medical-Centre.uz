/* ============================================================
   Отправка сообщений в Telegram клиники: заявки с сайта
   (api/booking.js) и проверка из админки (api/admin.js).
   Переменные на Vercel: TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID.
   ============================================================ */

export const telegramConfigured = () => !!(process.env.TELEGRAM_BOT_TOKEN && process.env.TELEGRAM_CHAT_ID);

/**
 * Отправляет текст; при ошибке бросает исключение с описанием от Telegram (без токена).
 * options — другие поля sendMessage, например { parse_mode: 'HTML' }
 */
export async function sendTelegram(text, options = {}) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const chatId = process.env.TELEGRAM_CHAT_ID;
  if (!token || !chatId) throw new Error('TELEGRAM_BOT_TOKEN и TELEGRAM_CHAT_ID не заданы в настройках Vercel');
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ chat_id: chatId, text, ...options, disable_web_page_preview: true }),
    signal: AbortSignal.timeout(8000)
  });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j || j.ok !== true) throw new Error((j && j.description) || `Telegram ответил ${r.status}`);
}
