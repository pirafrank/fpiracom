export interface InlineKeyboardButton {
  text: string;
  callback_data: string;
}

export interface InlineKeyboardMarkup {
  inline_keyboard: InlineKeyboardButton[][];
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function buildCollectionKeyboard(collections: string[]): InlineKeyboardMarkup {
  const collectionRow: InlineKeyboardButton[] = collections.map((collection) => ({
    text: collection,
    callback_data: `publish:${collection}`,
  }));

  return {
    inline_keyboard: [
      collectionRow,
      [{ text: "Cancel", callback_data: "cancel" }],
    ],
  };
}

export async function sendMessage(
  botToken: string,
  payload: {
    chat_id: number;
    text: string;
    parse_mode?: "HTML";
    reply_parameters?: { message_id: number };
    reply_markup?: InlineKeyboardMarkup;
    disable_web_page_preview?: boolean;
  },
): Promise<Response> {
  return fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function editMessageText(
  botToken: string,
  payload: {
    chat_id: number;
    message_id: number;
    text: string;
    parse_mode?: "HTML";
    disable_web_page_preview?: boolean;
  },
): Promise<Response> {
  return fetch(`https://api.telegram.org/bot${botToken}/editMessageText`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

export async function answerCallbackQuery(
  botToken: string,
  callbackQueryId: string,
  text?: string,
): Promise<Response> {
  return fetch(`https://api.telegram.org/bot${botToken}/answerCallbackQuery`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      callback_query_id: callbackQueryId,
      ...(text ? { text } : {}),
    }),
  });
}
