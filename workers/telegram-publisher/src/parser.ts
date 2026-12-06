import type { ParsedPost, TelegramMessageEntity } from "./types.ts";

export const DEFAULT_COLLECTIONS = ["news", "news_ai", "news_xr"] as const;
const COLLECTION_NAME_RE = /^[a-z0-9][a-z0-9_-]*$/;
const TAG_TOKEN_RE = /^#[A-Za-z0-9][A-Za-z0-9_-]*$/;

const FORMAT_ENTITY_PRIORITY: Record<string, number> = {
  pre: 1,
  text_link: 2,
  bold: 3,
  italic: 4,
  strikethrough: 5,
  code: 6,
};

export function parseAllowedCollections(raw?: string): string[] {
  if (!raw || !raw.trim()) {
    return [...DEFAULT_COLLECTIONS];
  }

  const unique = new Set<string>();
  for (const part of raw.split(",")) {
    const name = part.trim().replace(/^_/, "").toLowerCase();
    if (name && COLLECTION_NAME_RE.test(name)) {
      unique.add(name);
    }
  }

  return unique.size > 0 ? [...unique] : [...DEFAULT_COLLECTIONS];
}

export interface CommandParseResult {
  kind: "help" | "collection" | "unknown_command" | "plain";
  collection?: string;
  command?: string;
  content: string;
  contentOffset: number;
}

export function parseIncomingCommand(
  rawText: string,
  allowedCollections: string[],
): CommandParseResult {
  const leadingWs = rawText.length - rawText.trimStart().length;
  const trimmed = rawText.trim();
  const match = trimmed.match(/^(\/([A-Za-z0-9_]+)(?:@[A-Za-z0-9_]+)?(?:\s+)?)([\s\S]*)$/);
  if (!match) {
    return { kind: "plain", content: trimmed, contentOffset: leadingWs };
  }

  const prefixLen = match[1].length;
  const command = match[2].toLowerCase();
  const rest = match[3].trim();
  const restLeadingWs = match[3].length - match[3].trimStart().length;
  const contentOffset = leadingWs + prefixLen + restLeadingWs;

  if (command === "start" || command === "help") {
    return { kind: "help", command, content: rest, contentOffset };
  }

  if (allowedCollections.includes(command)) {
    return {
      kind: "collection",
      collection: command,
      command,
      content: rest,
      contentOffset,
    };
  }

  return { kind: "unknown_command", command, content: rest, contentOffset };
}

function wrapInline(text: string, prefix: string, suffix: string): string {
  const match = text.match(/^(\s*)([\s\S]*?)(\s*)$/);
  if (!match || !match[2]) {
    return text;
  }
  return `${match[1]}${prefix}${match[2]}${suffix}${match[3]}`;
}

function wrapCode(text: string): string {
  const fence = text.includes("`") ? "``" : "`";
  const pad = text.startsWith("`") || text.endsWith("`") ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

function wrapEntity(entity: TelegramMessageEntity, inner: string): string {
  switch (entity.type) {
    case "bold":
      return wrapInline(inner, "**", "**");
    case "italic":
      return wrapInline(inner, "*", "*");
    case "strikethrough":
      return wrapInline(inner, "~~", "~~");
    case "code":
      return wrapCode(inner);
    case "pre": {
      const lang = entity.language ?? "";
      const body = inner.endsWith("\n") ? inner : `${inner}\n`;
      return `\`\`\`${lang}\n${body}\`\`\``;
    }
    case "text_link":
      return entity.url ? wrapInline(inner, "[", `](${entity.url})`) : inner;
    default:
      return inner;
  }
}

export function applyTelegramEntities(
  text: string,
  entities?: TelegramMessageEntity[],
): string {
  if (!entities?.length || !text) {
    return text;
  }

  const relevant = entities
    .filter(
      (e) =>
        e.type in FORMAT_ENTITY_PRIORITY &&
        e.length > 0 &&
        e.offset >= 0 &&
        e.offset + e.length <= text.length &&
        (e.type !== "text_link" || Boolean(e.url)),
    )
    .sort((a, b) => {
      if (a.offset !== b.offset) return a.offset - b.offset;
      if (a.length !== b.length) return b.length - a.length;
      return FORMAT_ENTITY_PRIORITY[a.type] - FORMAT_ENTITY_PRIORITY[b.type];
    });

  if (relevant.length === 0) {
    return text;
  }

  let index = 0;

  function renderRange(start: number, end: number): string {
    let result = "";
    let cursor = start;

    while (index < relevant.length) {
      const entity = relevant[index];
      if (entity.offset >= end) {
        break;
      }
      if (entity.offset < cursor) {
        // Skip partially overlapping entity
        index++;
        continue;
      }

      const entityEnd = entity.offset + entity.length;
      if (entityEnd > end) {
        // Skip entity extending past parent boundary
        index++;
        continue;
      }

      if (entity.offset > cursor) {
        result += text.slice(cursor, entity.offset);
      }

      index++;
      const inner =
        entity.type === "code" || entity.type === "pre"
          ? text.slice(entity.offset, entityEnd)
          : renderRange(entity.offset, entityEnd);

      // Advance past any entities nested inside code/pre
      if (entity.type === "code" || entity.type === "pre") {
        while (index < relevant.length && relevant[index].offset < entityEnd) {
          index++;
        }
      }

      result += wrapEntity(entity, inner);
      cursor = entityEnd;
    }

    if (cursor < end) {
      result += text.slice(cursor, end);
    }

    return result;
  }

  return renderRange(0, text.length);
}

export function parsePostContent(
  rawText: string,
  entities?: TelegramMessageEntity[],
  baseOffset = 0,
): ParsedPost | null {
  const leadingWs = rawText.length - rawText.trimStart().length;
  const trimmed = rawText.trim();
  if (!trimmed) {
    return null;
  }

  // Split while preserving exact character offsets for Telegram UTF-16 entities
  const lineRanges: Array<{ start: number; end: number; text: string }> = [];
  let pos = 0;
  for (const part of trimmed.split("\n")) {
    const cleanText = part.endsWith("\r") ? part.slice(0, -1) : part;
    lineRanges.push({ start: pos, end: pos + part.length, text: cleanText });
    pos += part.length + 1;
  }

  const title = lineRanges[0].text.replace(/^#+\s*/, "").trim();
  if (!title) {
    return null;
  }

  let bodyStartIndex = 1;
  let np = false;
  const tags: string[] = [];

  if (lineRanges.length > 1) {
    const secondLine = lineRanges[1].text.trim();
    if (secondLine.startsWith("#")) {
      const tokens = secondLine.split(/\s+/);
      if (tokens.every((token) => TAG_TOKEN_RE.test(token))) {
        for (const token of tokens) {
          const tag = token.slice(1);
          if (tag.toLowerCase() === "np") {
            np = true;
          } else if (!tags.includes(tag)) {
            tags.push(tag);
          }
        }
        bodyStartIndex = 2;
      }
    }
  }

  if (bodyStartIndex >= lineRanges.length) {
    return { title, tags, np, body: "" };
  }

  const bodyRelativeStart = lineRanges[bodyStartIndex].start;
  const rawBody = trimmed.slice(bodyRelativeStart);
  const absoluteBodyStart = baseOffset + leadingWs + bodyRelativeStart;

  const shiftedEntities = entities
    ?.filter(
      (e) =>
        e.offset >= absoluteBodyStart &&
        e.offset + e.length <= absoluteBodyStart + rawBody.length,
    )
    .map((e) => ({
      ...e,
      offset: e.offset - absoluteBodyStart,
    }));

  const body = applyTelegramEntities(rawBody, shiftedEntities)
    .replace(/\r\n/g, "\n")
    .trim();

  return { title, tags, np, body };
}

export function slugify(title: string): string {
  const slug = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

  return slug || "update";
}

export function formatDateInTimezone(date: Date, timeZone = "Europe/Rome"): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

function formatOffset(timeZoneName: string | undefined): string {
  if (!timeZoneName || timeZoneName === "GMT" || timeZoneName === "UTC") {
    return "+0000";
  }
  const match = timeZoneName.match(/^(?:GMT|UTC)([+-])(\d{1,2})(?::?(\d{2}))?$/);
  if (!match) {
    return "+0000";
  }
  const [, sign, hours, minutes = "00"] = match;
  return `${sign}${hours.padStart(2, "0")}${minutes.padStart(2, "0")}`;
}

export function formatDateTimeInTimezone(date: Date, timeZone = "Europe/Rome"): string {
  try {
    const parts = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
      timeZoneName: "longOffset",
    }).formatToParts(date);

    const get = (type: Intl.DateTimeFormatPartTypes): string =>
      parts.find((p) => p.type === type)?.value ?? "";

    const offset = formatOffset(get("timeZoneName"));
    return `${get("year")}-${get("month")}-${get("day")} ${get("hour")}:${get("minute")}:${get("second")} ${offset}`;
  } catch {
    const iso = date.toISOString();
    return `${iso.slice(0, 10)} ${iso.slice(11, 19)} +0000`;
  }
}

export function buildFilePath(collection: string, title: string, dateStr: string): string {
  const slug = slugify(title);
  return `_${collection}/${dateStr}-${slug}.md`;
}

function escapeYamlString(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
}

export function buildJekyllMarkdown(post: ParsedPost, dateStr: string): string {
  const frontMatter: string[] = [
    "---",
    `date: ${dateStr}`,
    `title: "${escapeYamlString(post.title)}"`,
  ];

  if (post.np) {
    frontMatter.push("np: true");
  }

  if (post.tags.length > 0) {
    const formattedTags = post.tags.map((t) => `"${escapeYamlString(t)}"`).join(", ");
    frontMatter.push(`tags: [${formattedTags}]`);
  }

  frontMatter.push("---");

  if (post.body) {
    return `${frontMatter.join("\n")}\n\n${post.body}\n`;
  }

  return `${frontMatter.join("\n")}\n`;
}

export function toBase64Utf8(input: string): string {
  const bytes = new TextEncoder().encode(input);
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary);
}
