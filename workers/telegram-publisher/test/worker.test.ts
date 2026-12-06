import assert from "node:assert/strict";
import { afterEach, describe, it } from "node:test";
import worker from "../src/index.ts";
import type { Env } from "../src/types.ts";

const originalFetch = globalThis.fetch;

const baseEnv: Env = {
  TELEGRAM_BOT_TOKEN: "test-bot-token",
  TELEGRAM_WEBHOOK_SECRET: "super-secret-token",
  ALLOWED_USER_ID: "123456",
  GITHUB_TOKEN: "ghp_test_token",
  GITHUB_OWNER: "pirafrank",
  GITHUB_REPO: "fpiracom",
  GITHUB_BRANCH: "main",
  JEKYLL_COLLECTIONS: "news,news_ai,news_xr",
  TIMEZONE: "Europe/Rome",
};

interface RecordedCall {
  url: string;
  method: string;
  body: Record<string, unknown>;
}

function mockFetch(options?: { existingFile?: boolean }): RecordedCall[] {
  const calls: RecordedCall[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : {};
    calls.push({ url, method: init?.method ?? "GET", body });

    if (url === "https://api.github.com/graphql") {
      const query = String(body.query ?? "");
      if (query.includes("GetBranchHead")) {
        return new Response(
          JSON.stringify({
            data: {
              repository: {
                ref: { target: { oid: "abc123head" } },
                object: options?.existingFile ? { oid: "existing-blob-oid" } : null,
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
      if (query.includes("CreateSignedCommit")) {
        return new Response(
          JSON.stringify({
            data: {
              createCommitOnBranch: {
                commit: {
                  oid: "def456commit",
                  url: "https://github.com/pirafrank/fpiracom/commit/def456commit",
                },
              },
            },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }) as typeof fetch;
  return calls;
}

function makeWebhookRequest(body: unknown, secret = baseEnv.TELEGRAM_WEBHOOK_SECRET): Request {
  return new Request("https://worker.example.com/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-Telegram-Bot-Api-Secret-Token": secret,
    },
    body: JSON.stringify(body),
  });
}

afterEach(() => {
  globalThis.fetch = originalFetch;
});

describe("Telegram publisher worker", () => {
  it("rejects non-POST, invalid secret, and unauthorized users", async () => {
    const getRes = await worker.fetch(new Request("https://worker.example.com/"), baseEnv);
    assert.equal(getRes.status, 405);

    const badSecret = await worker.fetch(makeWebhookRequest({}, "wrong"), baseEnv);
    assert.equal(badSecret.status, 401);

    const wrongUser = await worker.fetch(
      makeWebhookRequest({
        update_id: 1,
        message: {
          message_id: 10,
          from: { id: 999999 },
          chat: { id: 999999 },
          text: "Hello",
        },
      }),
      baseEnv,
    );
    assert.equal(wrongUser.status, 403);
  });

  it("replies with help text listing all configured collections", async () => {
    const calls = mockFetch();
    const res = await worker.fetch(
      makeWebhookRequest({
        update_id: 2,
        message: {
          message_id: 11,
          from: { id: 123456 },
          chat: { id: 123456 },
          text: "/help",
        },
      }),
      baseEnv,
    );

    assert.equal(res.status, 200);
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/sendMessage$/);
    const text = String(calls[0].body.text);
    assert.match(text, /\/news/);
    assert.match(text, /\/news_ai/);
    assert.match(text, /\/news_xr/);
  });

  it("publishes signed commit via GraphQL createCommitOnBranch for /news_ai with #np", async () => {
    const calls = mockFetch();
    const res = await worker.fetch(
      makeWebhookRequest({
        update_id: 3,
        message: {
          message_id: 12,
          from: { id: 123456 },
          chat: { id: 123456 },
          text: "/news_ai\nAgent Tool\n#np #ai\nLaunched a new agent helper.",
        },
      }),
      baseEnv,
    );

    assert.equal(res.status, 200);
    assert.equal(calls.length, 3);

    // 1. GetBranchHead query
    assert.equal(calls[0].url, "https://api.github.com/graphql");
    assert.match(String(calls[0].body.query), /GetBranchHead/);

    // 2. createCommitOnBranch mutation
    assert.equal(calls[1].url, "https://api.github.com/graphql");
    const variables = calls[1].body.variables as {
      input: {
        branch: { repositoryNameWithOwner: string; branchName: string };
        expectedHeadOid: string;
        message: { headline: string };
        fileChanges: { additions: Array<{ path: string; contents: string }> };
      };
    };
    assert.equal(variables.input.branch.repositoryNameWithOwner, "pirafrank/fpiracom");
    assert.equal(variables.input.branch.branchName, "main");
    assert.equal(variables.input.expectedHeadOid, "abc123head");

    const addition = variables.input.fileChanges.additions[0];
    assert.match(addition.path, /^_news_ai\/\d{4}-\d{2}-\d{2}-agent-tool\.md$/);

    const decoded = new TextDecoder().decode(
      Uint8Array.from(atob(addition.contents), (c) => c.charCodeAt(0)),
    );
    assert.match(decoded, /^---\ndate: \d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2} [+-]\d{4}\n/);
    assert.match(decoded, /title: "Agent Tool"/);
    assert.match(decoded, /np: true/);
    assert.match(decoded, /tags: \["ai"\]/);
    assert.match(decoded, /Launched a new agent helper\./);

    // 3. Telegram confirmation
    assert.match(calls[2].url, /\/sendMessage$/);
    assert.match(String(calls[2].body.text), /Published/);
  });

  it("refuses to overwrite an existing file", async () => {
    const calls = mockFetch({ existingFile: true });
    const res = await worker.fetch(
      makeWebhookRequest({
        update_id: 30,
        message: {
          message_id: 13,
          from: { id: 123456 },
          chat: { id: 123456 },
          text: "/news\nDuplicate\nAlready exists.",
        },
      }),
      baseEnv,
    );

    assert.equal(res.status, 200);
    // Only GetBranchHead + Telegram error reply (no mutation call)
    assert.equal(calls.length, 2);
    assert.match(String(calls[1].body.text), /File already exists/);
  });

  it("prompts with inline keyboard for plain message and publishes on callback_query", async () => {
    const calls = mockFetch();

    // Step 1: User sends plain message
    const promptRes = await worker.fetch(
      makeWebhookRequest({
        update_id: 4,
        message: {
          message_id: 42,
          from: { id: 123456 },
          chat: { id: 123456 },
          text: "VisionOS 3\n#xr\nSpatial computing update.",
        },
      }),
      baseEnv,
    );
    assert.equal(promptRes.status, 200);
    assert.equal(calls.length, 1);
    assert.deepEqual(calls[0].body.reply_parameters, { message_id: 42 });
    const markup = calls[0].body.reply_markup as {
      inline_keyboard: { text: string; callback_data: string }[][];
    };
    assert.deepEqual(
      markup.inline_keyboard[0].map((b) => b.callback_data),
      ["publish:news", "publish:news_ai", "publish:news_xr"],
    );

    // Step 2: User taps "news_xr" button
    const cbRes = await worker.fetch(
      makeWebhookRequest({
        update_id: 5,
        callback_query: {
          id: "cb-1",
          from: { id: 123456 },
          data: "publish:news_xr",
          message: {
            message_id: 43,
            chat: { id: 123456 },
            reply_to_message: {
              message_id: 42,
              chat: { id: 123456 },
              text: "VisionOS 3\n#xr\nSpatial computing update.",
              entities: [
                { type: "hashtag", offset: 11, length: 3 },
                { type: "bold", offset: 15, length: 7 },
                { type: "text_link", offset: 23, length: 9, url: "https://apple.com" },
              ],
            },
          },
        },
      }),
      baseEnv,
    );
    assert.equal(cbRes.status, 200);
    // 1 prompt + 2 GitHub GraphQL calls + 1 answerCallbackQuery + 1 editMessageText
    assert.equal(calls.length, 5);
    const commitVars = calls[2].body.variables as {
      input: { fileChanges: { additions: Array<{ path: string; contents: string }> } };
    };
    assert.match(
      commitVars.input.fileChanges.additions[0].path,
      /^_news_xr\/\d{4}-\d{2}-\d{2}-visionos-3\.md$/,
    );
    const decodedXr = new TextDecoder().decode(
      Uint8Array.from(atob(commitVars.input.fileChanges.additions[0].contents), (c) =>
        c.charCodeAt(0),
      ),
    );
    assert.match(decodedXr, /\*\*Spatial\*\* \[computing\]\(https:\/\/apple\.com\) update\./);
    assert.match(calls[3].url, /\/answerCallbackQuery$/);
    assert.match(calls[4].url, /\/editMessageText$/);
    assert.match(String(calls[4].body.text), /Published/);
  });

  it("handles cancel callback and rejects non-allowlisted collections", async () => {
    const calls = mockFetch();

    const cancelRes = await worker.fetch(
      makeWebhookRequest({
        update_id: 6,
        callback_query: {
          id: "cb-cancel",
          from: { id: 123456 },
          data: "cancel",
          message: { message_id: 50, chat: { id: 123456 } },
        },
      }),
      baseEnv,
    );
    assert.equal(cancelRes.status, 200);
    assert.equal(calls.length, 2);
    assert.match(calls[1].url, /\/editMessageText$/);
    assert.equal(calls[1].body.text, "Cancelled.");

    const invalidRes = await worker.fetch(
      makeWebhookRequest({
        update_id: 7,
        callback_query: {
          id: "cb-invalid",
          from: { id: 123456 },
          data: "publish:posts",
          message: { message_id: 51, chat: { id: 123456 } },
        },
      }),
      baseEnv,
    );
    assert.equal(invalidRes.status, 200);
    assert.equal(calls.length, 3);
    assert.match(calls[2].url, /\/answerCallbackQuery$/);
    assert.equal(calls[2].body.text, "Invalid collection");
  });
});
