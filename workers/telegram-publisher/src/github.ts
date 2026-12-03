import { toBase64Utf8 } from "./parser.ts";
import type { Env } from "./types.ts";

export interface PublishFileInput {
  filePath: string;
  markdown: string;
  commitMessage: string;
}

export interface PublishFileResult {
  ok: boolean;
  status: number;
  htmlUrl?: string;
  error?: string;
}

const GITHUB_GRAPHQL_URL = "https://api.github.com/graphql";

const GET_BRANCH_HEAD_QUERY = `
query GetBranchHead($owner: String!, $repo: String!, $qualifiedName: String!, $expression: String!) {
  repository(owner: $owner, name: $repo) {
    ref(qualifiedName: $qualifiedName) {
      target {
        oid
      }
    }
    object(expression: $expression) {
      oid
    }
  }
}
`;

const CREATE_COMMIT_MUTATION = `
mutation CreateSignedCommit($input: CreateCommitOnBranchInput!) {
  createCommitOnBranch(input: $input) {
    commit {
      oid
      url
    }
  }
}
`;

interface GraphQLResponse<T> {
  data?: T;
  errors?: Array<{ message?: string }>;
}

async function githubGraphQL<T>(
  env: Env,
  query: string,
  variables: Record<string, unknown>,
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const response = await fetch(GITHUB_GRAPHQL_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.GITHUB_TOKEN}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json",
      "User-Agent": "fpiracom-telegram-publisher",
    },
    body: JSON.stringify({ query, variables }),
  });

  if (!response.ok) {
    const text = await response.text();
    return { ok: false, status: response.status, error: text.slice(0, 300) };
  }

  const json = (await response.json()) as GraphQLResponse<T>;
  if (json.errors?.length) {
    const message = json.errors
      .map((e) => e.message ?? "GraphQL error")
      .join("; ");
    return { ok: false, status: 422, error: message.slice(0, 300) };
  }

  return { ok: true, status: response.status, data: json.data };
}

export async function publishFileToGitHub(
  env: Env,
  input: PublishFileInput,
): Promise<PublishFileResult> {
  const branch = env.GITHUB_BRANCH || "main";

  // 1. Fetch current branch HEAD OID and check if file already exists
  const headResult = await githubGraphQL<{
    repository?: {
      ref?: { target?: { oid?: string } } | null;
      object?: { oid?: string } | null;
    } | null;
  }>(env, GET_BRANCH_HEAD_QUERY, {
    owner: env.GITHUB_OWNER,
    repo: env.GITHUB_REPO,
    qualifiedName: `refs/heads/${branch}`,
    expression: `${branch}:${input.filePath}`,
  });

  if (!headResult.ok) {
    return {
      ok: false,
      status: headResult.status,
      error: headResult.error,
    };
  }

  const headOid = headResult.data?.repository?.ref?.target?.oid;
  if (!headOid) {
    return {
      ok: false,
      status: 404,
      error: `Branch '${branch}' not found in ${env.GITHUB_OWNER}/${env.GITHUB_REPO}.`,
    };
  }

  if (headResult.data?.repository?.object?.oid) {
    return {
      ok: false,
      status: 409,
      error: `File already exists at ${input.filePath}.`,
    };
  }

  // 2. Create a GitHub-signed commit via GraphQL createCommitOnBranch
  const commitResult = await githubGraphQL<{
    createCommitOnBranch?: {
      commit?: { oid?: string; url?: string } | null;
    } | null;
  }>(env, CREATE_COMMIT_MUTATION, {
    input: {
      branch: {
        repositoryNameWithOwner: `${env.GITHUB_OWNER}/${env.GITHUB_REPO}`,
        branchName: branch,
      },
      expectedHeadOid: headOid,
      message: {
        headline: input.commitMessage,
      },
      fileChanges: {
        additions: [
          {
            path: input.filePath,
            contents: toBase64Utf8(input.markdown),
          },
        ],
      },
    },
  });

  if (!commitResult.ok) {
    return {
      ok: false,
      status: commitResult.status,
      error: commitResult.error,
    };
  }

  const encodedPath = input.filePath
    .split("/")
    .map((segment) => encodeURIComponent(segment))
    .join("/");
  const htmlUrl =
    `https://github.com/${encodeURIComponent(env.GITHUB_OWNER)}/${encodeURIComponent(env.GITHUB_REPO)}/blob/${encodeURIComponent(branch)}/${encodedPath}`;

  return {
    ok: true,
    status: 200,
    htmlUrl,
  };
}
