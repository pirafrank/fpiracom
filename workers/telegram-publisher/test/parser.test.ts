import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  applyTelegramEntities,
  buildFilePath,
  buildJekyllMarkdown,
  formatDateInTimezone,
  formatDateTimeInTimezone,
  parseAllowedCollections,
  parseIncomingCommand,
  parsePostContent,
  slugify,
  toBase64Utf8,
} from "../src/parser.ts";

describe("parseAllowedCollections", () => {
  it("returns default collections when empty", () => {
    assert.deepEqual(parseAllowedCollections(undefined), ["news", "news_ai", "news_xr"]);
    assert.deepEqual(parseAllowedCollections(""), ["news", "news_ai", "news_xr"]);
  });

  it("parses, normalizes, deduplicates, and filters invalid entries", () => {
    assert.deepEqual(
      parseAllowedCollections(" news, _news_ai , news_xr, ../bad, NEWS "),
      ["news", "news_ai", "news_xr"],
    );
  });
});

describe("parseIncomingCommand", () => {
  const allowed = ["news", "news_ai", "news_xr"];

  it("recognizes /help and /start", () => {
    assert.equal(parseIncomingCommand("/help", allowed).kind, "help");
    assert.equal(parseIncomingCommand("/start@mybot", allowed).kind, "help");
  });

  it("recognizes allowed collection commands on separate or same line", () => {
    const multiline = parseIncomingCommand("/news_ai\nNew Model\nDetails here", allowed);
    assert.deepEqual(multiline, {
      kind: "collection",
      collection: "news_ai",
      command: "news_ai",
      content: "New Model\nDetails here",
      contentOffset: 9,
    });

    const inline = parseIncomingCommand("/news_xr@mybot Quest Update\nBody text", allowed);
    assert.deepEqual(inline, {
      kind: "collection",
      collection: "news_xr",
      command: "news_xr",
      content: "Quest Update\nBody text",
      contentOffset: 15,
    });
  });

  it("flags unknown commands", () => {
    const result = parseIncomingCommand("/blog Some post", allowed);
    assert.equal(result.kind, "unknown_command");
    assert.equal(result.command, "blog");
  });

  it("leaves plain messages untouched", () => {
    const result = parseIncomingCommand("My Title\n#np\nBody", allowed);
    assert.deepEqual(result, {
      kind: "plain",
      content: "My Title\n#np\nBody",
      contentOffset: 0,
    });
  });
});

describe("parsePostContent & buildJekyllMarkdown", () => {
  it("extracts title, #np flag, tags, and body", () => {
    const post = parsePostContent("# checkhealth\n#np #rust #cli\nA tool for agents.");
    assert.deepEqual(post, {
      title: "checkhealth",
      np: true,
      tags: ["rust", "cli"],
      body: "A tool for agents.",
    });

    const md = buildJekyllMarkdown(post!, "2026-12-03 20:14:00 +0100");
    assert.equal(
      md,
      [
        "---",
        "date: 2026-12-03 20:14:00 +0100",
        'title: "checkhealth"',
        "np: true",
        'tags: ["rust", "cli"]',
        "---",
        "",
        "A tool for agents.",
        "",
      ].join("\n"),
    );
  });

  it("handles #np alone without emitting empty tags array", () => {
    const post = parsePostContent("email-imap-mcp-plugin\n#NP\nAn MCP server.");
    assert.deepEqual(post, {
      title: "email-imap-mcp-plugin",
      np: true,
      tags: [],
      body: "An MCP server.",
    });

    const md = buildJekyllMarkdown(post!, "2026-12-03");
    assert.equal(
      md,
      [
        "---",
        "date: 2026-12-03",
        'title: "email-imap-mcp-plugin"',
        "np: true",
        "---",
        "",
        "An MCP server.",
        "",
      ].join("\n"),
    );
  });

  it("treats markdown heading on line 2 as body rather than hashtags", () => {
    const post = parsePostContent("Release Notes\n## Highlights\nFast builds.");
    assert.deepEqual(post, {
      title: "Release Notes",
      np: false,
      tags: [],
      body: "## Highlights\nFast builds.",
    });
  });

  it("builds YYYY-MM-DD-<slug>.md paths and encodes UTF-8 safely", () => {
    assert.equal(slugify("poof 0.6.4 — Café!"), "poof-0-6-4-cafe");
    assert.equal(
      buildFilePath("news_ai", "GPT & Claude Updates", "2026-12-03"),
      "_news_ai/2026-12-03-gpt-claude-updates.md",
    );

    const sample = "Hello 🚀 caffè";
    const decoded = new TextDecoder().decode(
      Uint8Array.from(atob(toBase64Utf8(sample)), (c) => c.charCodeAt(0)),
    );
    assert.equal(decoded, sample);
  });

  it("formats dates and date-times in Europe/Rome timezone", () => {
    const utcLateNight = new Date("2026-12-03T23:30:05Z"); // 00:30:05 on Dec 4 in Europe/Rome (+0100)
    assert.equal(formatDateInTimezone(utcLateNight, "Europe/Rome"), "2026-12-04");
    assert.equal(
      formatDateTimeInTimezone(utcLateNight, "Europe/Rome"),
      "2026-12-04 00:30:05 +0100",
    );

    const summerDst = new Date("2026-08-02T06:53:00Z"); // 08:53:00 in Europe/Rome (+0200)
    assert.equal(
      formatDateTimeInTimezone(summerDst, "Europe/Rome"),
      "2026-08-02 08:53:00 +0200",
    );

    assert.equal(
      formatDateTimeInTimezone(summerDst, "Invalid/Timezone"),
      "2026-08-02 06:53:00 +0000",
    );
  });
});

describe("applyTelegramEntities", () => {
  it("converts bold, italic, strikethrough, code, pre, and text_link", () => {
    const text = "Hello bold italic strike code link\nconst x = 1;";
    const rendered = applyTelegramEntities(text, [
      { type: "bold", offset: 6, length: 4 },
      { type: "italic", offset: 11, length: 6 },
      { type: "strikethrough", offset: 18, length: 6 },
      { type: "code", offset: 25, length: 4 },
      { type: "text_link", offset: 30, length: 4, url: "https://fpira.com" },
      { type: "pre", offset: 35, length: 12, language: "ts" },
    ]);

    assert.equal(
      rendered,
      "Hello **bold** *italic* ~~strike~~ `code` [link](https://fpira.com)\n```ts\nconst x = 1;\n```",
    );
  });

  it("handles nested text_link + code and bold + italic with emojis (UTF-16)", () => {
    const text = "🚀 checkhealth is very fast";
    // "🚀 " is 3 UTF-16 code units (surrogate pair + space)
    const rendered = applyTelegramEntities(text, [
      { type: "code", offset: 3, length: 11 },
      { type: "text_link", offset: 3, length: 11, url: "https://github.com/pirafrank/checkhealth" },
      { type: "bold", offset: 18, length: 9 },
      { type: "italic", offset: 18, length: 4 },
    ]);

    assert.equal(
      rendered,
      "🚀 [`checkhealth`](https://github.com/pirafrank/checkhealth) is ***very* fast**",
    );
  });

  it("applies entities only to body when parsing post content with command offset", () => {
    const full = "/news_ai\nMy Title\n#growth\n\nCheck fpira now";
    const cmd = parseIncomingCommand(full, ["news", "news_ai", "news_xr"]);
    const post = parsePostContent(
      cmd.content,
      [
        { type: "bot_command", offset: 0, length: 8 },
        { type: "bold", offset: 9, length: 8 }, // on title -> ignored
        { type: "hashtag", offset: 18, length: 7 },
        { type: "text_link", offset: 33, length: 5, url: "https://fpira.com" },
        { type: "italic", offset: 39, length: 3 },
      ],
      cmd.contentOffset,
    );

    assert.deepEqual(post, {
      title: "My Title",
      tags: ["growth"],
      np: false,
      body: "Check [fpira](https://fpira.com) *now*",
    });
  });
});
