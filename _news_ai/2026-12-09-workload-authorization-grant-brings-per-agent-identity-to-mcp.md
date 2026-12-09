---
date: 2026-12-09 08:39:54 +0100
title: "Workload Authorization Grant brings per-agent identity to MCP"
---

Sharing static API keys across ephemeral AI agents breaks audit logs and least-privilege access on MCP servers.

Anthropic just rolled out beta support for Workload Authorization Grant (WAG), an exploratory IETF draft co-authored by engineers from, Okta, Defakto, and Ping Identity that issues short-lived, per-agent tokens without manual provisioning.

One important boundary: WAG covers **autonomous workloads acting on their own behalf** (such as a triage bot), not user delegation.

Read the full announcement and early adoption on [Claude Resources](https://claude.com/resources/articles/workload-authorization-grant) or check the [IETF Internet-Draft](https://www.ietf.org/archive/id/draft-carleton-workload-authz-grant-01.html).
