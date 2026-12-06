import { publishFileToGitHub } from "./github.ts";
import {
  buildFilePath,
  buildJekyllMarkdown,
  formatDateInTimezone,
  formatDateTimeInTimezone,
  parseAllowedCollections,
  parseIncomingCommand,
  parsePostContent,
} from "./parser.ts";
import {
  answerCallbackQuery,
  buildCollectionKeyboard,
  editMessageText,
  escapeHtml,
  sendMessage,
} from "./telegram.ts";
import type {
  Env,
  TelegramCallbackQuery,
  TelegramMessage,
  TelegramMessageEntity,
  TelegramUpdate,
} from "./types.ts";

function constantTimeEqual(a: string, b: string): boolean {
  const aBytes = new TextEncoder().encode(a);
  const bBytes = new TextEncoder().encode(b);
  if (aBytes.length !== bBytes.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < aBytes.length; i++) {
    diff |= aBytes[i] ^ bBytes[i];
  }
  return diff === 0;
}

function buildHelpText(collections: string[]): string {
  const commandList = collections.map((c) => `<code>/${escapeHtml(c)}</code>`).join(", ");
  return [
    "<b>Jekyll Collection Publisher</b>",
    "",
    `Available collections: ${commandList}`,
    "",
    "<b>Format:</b>",
    "Line 1: Title",
    "Line 2 (optional): <code>#tag1 #tag2</code> (use <code>#np</code> for <code>np: true</code>)",
    "Remaining lines: Markdown body",
    "",
    "<b>Two ways to publish:</b>",
    "1. Send your post directly and tap a collection button.",
    `2. Prefix line 1 with a collection command (e.g. <code>/${escapeHtml(collections[0])}</code>).`,
  ].join("\n");
}

async function publishPost(
  env: Env,
  collection: string,
  rawContent: string,
  entities?: TelegramMessageEntity[],
  baseOffset = 0,
  now = new Date(),
): Promise<{ ok: boolean; htmlMessage: string }> {
  const post = parsePostContent(rawContent, entities, baseOffset);
  if (!post) {
    return {
      ok: false,
      htmlMessage: "Could not parse post. Provide at least a title on line 1.",
    };
  }

  const timeZone = env.TIMEZONE || "Europe/Rome";
  const dateStr = formatDateInTimezone(now, timeZone);
  const dateTimeStr = formatDateTimeInTimezone(now, timeZone);
  const filePath = buildFilePath(collection, post.title, dateStr);
  const markdown = buildJekyllMarkdown(post, dateTimeStr);

  const result = await publishFileToGitHub(env, {
    filePath,
    markdown,
    commitMessage: `chore(${collection}): publish ${post.title}`,
  });

  if (result.ok) {
    const link = result.htmlUrl
      ? ` (<a href="${escapeHtml(result.htmlUrl)}">view on GitHub</a>)`
      : "";
    return {
      ok: true,
      htmlMessage: `Published <code>${escapeHtml(filePath)}</code>${link}`,
    };
  }

  return {
    ok: false,
    htmlMessage: `GitHub API error (${result.status}): <code>${escapeHtml(result.error ?? "Unknown error")}</code>`,
  };
}

async function handleCallbackQuery(
  callback: TelegramCallbackQuery,
  env: Env,
  allowedCollections: string[],
): Promise<Response> {
  if (String(callback.from.id) !== env.ALLOWED_USER_ID) {
    return new Response("Forbidden", { status: 403 });
  }

  const data = callback.data ?? "";
  const chatId = callback.message?.chat.id;
  const messageId = callback.message?.message_id;

  if (data === "cancel") {
    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callback.id, "Cancelled");
    if (chatId !== undefined && messageId !== undefined) {
      await editMessageText(env.TELEGRAM_BOT_TOKEN, {
        chat_id: chatId,
        message_id: messageId,
        text: "Cancelled.",
        parse_mode: "HTML",
      });
    }
    return new Response("OK");
  }

  if (!data.startsWith("publish:")) {
    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callback.id, "Unknown action");
    return new Response("OK");
  }

  const collection = data.slice("publish:".length);
  if (!allowedCollections.includes(collection)) {
    await answerCallbackQuery(env.TELEGRAM_BOT_TOKEN, callback.id, "Invalid collection");
    return new Response("OK");
  }

  const originalMessage = callback.message?.reply_to_message;
  const originalText = originalMessage?.text;
  if (!originalText) {
    await answerCallbackQuery(
      env.TELEGRAM_BOT_TOKEN,
      callback.id,
      "Original message unavailable",
    );
    if (chatId !== undefined && messageId !== undefined) {
      await editMessageText(env.TELEGRAM_BOT_TOKEN, {
        chat_id: chatId,
        message_id: messageId,
        text: "Could not read the original message. Please send it again.",
        parse_mode: "HTML",
      });
    }
    return new Response("OK");
  }

  const outcome = await publishPost(env, collection, originalText, originalMessage.entities, 0);
  await answerCallbackQuery(
    env.TELEGRAM_BOT_TOKEN,
    callback.id,
    outcome.ok ? `Published to ${collection}` : "Publish failed",
  );

  if (chatId !== undefined && messageId !== undefined) {
    await editMessageText(env.TELEGRAM_BOT_TOKEN, {
      chat_id: chatId,
      message_id: messageId,
      text: outcome.htmlMessage,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
  }

  return new Response("OK");
}

async function handleMessage(
  message: TelegramMessage,
  env: Env,
  allowedCollections: string[],
): Promise<Response> {
  if (!message.text) {
    return new Response("OK");
  }

  if (String(message.from?.id) !== env.ALLOWED_USER_ID) {
    return new Response("Forbidden", { status: 403 });
  }

  const parsed = parseIncomingCommand(message.text, allowedCollections);

  if (parsed.kind === "help") {
    await sendMessage(env.TELEGRAM_BOT_TOKEN, {
      chat_id: message.chat.id,
      text: buildHelpText(allowedCollections),
      parse_mode: "HTML",
    });
    return new Response("OK");
  }

  if (parsed.kind === "unknown_command") {
    const valid = allowedCollections.map((c) => `<code>/${escapeHtml(c)}</code>`).join(", ");
    await sendMessage(env.TELEGRAM_BOT_TOKEN, {
      chat_id: message.chat.id,
      text: `Unknown command <code>/${escapeHtml(parsed.command ?? "")}</code>. Valid collections: ${valid} (or send <code>/help</code>).`,
      parse_mode: "HTML",
    });
    return new Response("OK");
  }

  if (parsed.kind === "collection" && parsed.collection) {
    if (!parsed.content) {
      await sendMessage(env.TELEGRAM_BOT_TOKEN, {
        chat_id: message.chat.id,
        text: `Include a title and body after <code>/${escapeHtml(parsed.collection)}</code>.`,
        parse_mode: "HTML",
      });
      return new Response("OK");
    }

    const outcome = await publishPost(
      env,
      parsed.collection,
      parsed.content,
      message.entities,
      parsed.contentOffset,
    );
    await sendMessage(env.TELEGRAM_BOT_TOKEN, {
      chat_id: message.chat.id,
      text: outcome.htmlMessage,
      parse_mode: "HTML",
      disable_web_page_preview: true,
    });
    return new Response("OK");
  }

  // Plain message -> prompt with inline keyboard of allowed collections
  const preview = parsePostContent(parsed.content);
  if (!preview) {
    await sendMessage(env.TELEGRAM_BOT_TOKEN, {
      chat_id: message.chat.id,
      text: "Send a title on line 1, optional <code>#tags</code> on line 2, and body below.",
      parse_mode: "HTML",
    });
    return new Response("OK");
  }

  await sendMessage(env.TELEGRAM_BOT_TOKEN, {
    chat_id: message.chat.id,
    text: `Publish <b>${escapeHtml(preview.title)}</b> to which collection?`,
    parse_mode: "HTML",
    reply_parameters: { message_id: message.message_id },
    reply_markup: buildCollectionKeyboard(allowedCollections),
  });

  return new Response("OK");
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method !== "POST") {
      return new Response("Method not allowed", { status: 405 });
    }

    const secretHeader = request.headers.get("X-Telegram-Bot-Api-Secret-Token");
    if (
      !secretHeader ||
      !env.TELEGRAM_WEBHOOK_SECRET ||
      !constantTimeEqual(secretHeader, env.TELEGRAM_WEBHOOK_SECRET)
    ) {
      return new Response("Unauthorized", { status: 401 });
    }

    let update: TelegramUpdate;
    try {
      update = (await request.json()) as TelegramUpdate;
    } catch {
      return new Response("Bad Request", { status: 400 });
    }

    const allowedCollections = parseAllowedCollections(env.JEKYLL_COLLECTIONS);

    if (update.callback_query) {
      return handleCallbackQuery(update.callback_query, env, allowedCollections);
    }

    if (update.message) {
      return handleMessage(update.message, env, allowedCollections);
    }

    return new Response("OK");
  },
};
