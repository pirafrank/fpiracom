---
title: "Don't say too much to your coding agent"
subtitle: "New models are here and your prompts and skills may need a review"
description: "Upgrading to a newer coding model? Review the prompts, AGENTS.md files, and skills carried over from older models, and keep the instructions that still help."
category: [ "Editorials" ]
tags: [ "best practices", "Tools", "productivity" ]
seoimage: 3029/001.jpg
---

{% include image.html
url="/static/postimages/3029/001.jpg"
alt="A focused task card and a few selected reference sheets beside a crowded pile of instructions"
%}

New models are here: Google's [Gemini 4](https://deepmind.google/models/gemini/), Anthropic's [Claude 5.5 family](https://www.anthropic.com/claude-sonnet-5-5), and OpenAI's [GPT-6.2 Astra and Sol](https://openai.com/index/introducing-gpt-6-2-astra-sol/). If you are switching your coding agent to one of them, the model selector is only part of the upgrade. The prompts, repository instructions, and skills you load alongside it may deserve a review, too.

It is late 2026. A prompt assembled in 2024 may still contain useful project knowledge, but its workarounds for model behavior need fresh evidence. An instruction that helped an older model use tools or finish a task can become unnecessary work for its replacement. A new release is a good reason to check those assumptions, even if the old prompt still runs without errors.

The accumulation is easy to understand. A coding agent misses a test command, so you add a rule. It changes a generated file, so you add another. It spends too long exploring the repository, so you tell it to be efficient, right below the instruction to investigate everything thoroughly before making changes.

Each addition has a reasonable explanation. Together, they can become a second problem for the agent to solve. Changing the model while keeping that entire instruction stack leaves half the migration unexamined.

My preference is to give the agent a clear goal, the constraints it cannot discover reliably, and a way to verify the result. Every additional instruction should earn its place. That includes instructions left over from an earlier model, an unrelated task, or a mistake the repository now prevents automatically.

There is research behind this caution, but it needs careful reading. The studies below mostly predate these releases, so they cannot establish how Gemini 4, Claude 5.5, or GPT-6.2 will behave in your workflow. They explain why I would re-evaluate inherited instructions instead of assuming that more guidance always helps.

## A large context window does not make every token useful

Chroma's July 2025 report, [*Context Rot*](https://www.trychroma.com/research/context-rot), evaluated 18 models and found that performance became less reliable as input length increased. Its experiments included retrieval tasks, distractors, and a repeated-word task. They establish that fitting information into a context window does not guarantee reliable use of it. They do not establish a universal token limit for coding agents.

Instruction count presents a related problem. [*How Many Instructions Can LLMs Follow at Once?*](https://arxiv.org/abs/2507.11538) introduced IFScale, a benchmark with up to 500 keyword-inclusion instructions for a business report. The researchers observed different degradation patterns across models as instruction density increased. This is a deliberately constrained writing benchmark, rather than a repository-editing experiment, so it cannot tell us how many rules an `AGENTS.md` should contain.

The practical implication I draw from both is modest: **available context capacity is a ceiling, not a target**.

A failing test, a relevant interface, and a compatibility requirement may all deserve space. A paragraph telling the model to be an exceptional senior engineer contributes much less to the decision at hand.

## Repository instructions have an operational cost

The 2026 preprint [*Evaluating AGENTS.md: Are Repository-Level Context Files Helpful for Coding Agents?*](https://arxiv.org/html/2602.11988v2) examined generated context files on SWE-bench and CTXbench, and developer-written files on CTXbench.

In that revision, generated files did not significantly improve task resolution, while increasing average inference costs by 20% and 23% on the two benchmarks. Developer-written files performed better than generated ones, but their average improvement over no context file was not statistically significant. They also increased cost.

The behavioral analysis matters: agents followed the files' instructions, doing more testing, exploration, and specialized tool use. Obedience itself created work without a corresponding, consistent improvement in task completion.

These results describe the tested agents, repositories, and tasks. They do not prove that every context file is harmful, or that short files always outperform long ones. They do give me a reason to question a generated repository tour that mostly repeats information already available in the code.

Consider this illustrative instruction:

```text
Before making any change, read all architecture documentation,
inspect every related module, and run the entire test suite.
```

For a change to a public protocol, some extensive preparation may be justified. For a typo, the same rule creates unnecessary work. The scope of the instruction matters as much as its length.

## Retire prompts written to compensate for older models

An instruction can also outlive the behavior it was meant to correct.

Anthropic's [prompting guidance](https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices) warns that aggressive tool-use instructions written for earlier models can cause overtriggering on newer ones. It recommends softening that language. This is model-specific migration advice, rather than evidence that every modern model follows instructions more literally.

The useful change is from emphasis to a clear condition:

```text
CRITICAL: ALWAYS search the documentation before answering anything.
```

could become:

```text
Check the dependency's documentation when the change depends on an API
whose behavior is unclear from the installed version and local source.
```

The second instruction explains when the work is useful. Capital letters cannot supply that boundary.

Reasoning prompts deserve the same review. OpenAI's [reasoning best practices](https://developers.openai.com/api/docs/guides/reasoning-best-practices) recommend simple, direct instructions and advise against requesting a chain of thought from models that already reason internally. The paper [*When Thinking Fails*](https://arxiv.org/abs/2505.11423) also found that explicit chain-of-thought prompting could reduce instruction-following accuracy in its tested settings, although reasoning helped with some constraints.

I would keep a required procedure when it encodes an actual dependency or approval boundary. A migration that must run before an application upgrade needs that ordering. A generic script telling the agent how to think needs stronger justification.

## Give each kind of information a useful home

A repository instruction file should help the agent find what matters before it makes an expensive mistake. I would start with information that is difficult to infer: a custom verification command, a misleading directory name, a generated-code boundary, or a compatibility obligation absent from the types.

For a hypothetical repository, this could be enough:

```markdown
# Working in this repository

- `src/generated/` is produced from `schema/`. Update the schema and run
  `make generate` to change those files.
- `make check` runs formatting, type checks, and unit tests without network access.
- Integration tests require the local database described in `docs/testing.md`.
- Preserve the v1 wire format. Its compatibility fixtures live in `tests/wire/v1/`.
- For database changes, read `docs/migrations.md` before editing a migration.
```

Those commands and paths are examples, not a template to copy unchanged. Their value comes from being accurate for the repository.

Detailed migration guidance can stay in its own document until a migration is involved. Task-specific requirements belong with the task. Stable, enforceable rules should also have executable checks: formatting in a formatter, response structure in a schema validator, compatibility behavior in tests. A prompt can point to those checks, while the checks provide evidence that the result satisfies them.

The same selection principle applies to tools. [*RAG-MCP*](https://arxiv.org/abs/2505.03275) retrieved relevant tool descriptions instead of presenting the full catalog. In its benchmark experiments, the authors reported prompt-token reductions of more than 50% and tool-selection accuracy of 43.13%, compared with 13.62% for the baseline. Those are results for that setup, not expected gains for every MCP client.

Anthropic's [context engineering guidance](https://www.anthropic.com/research/effective-context-engineering-for-ai-agents) similarly advocates selective context and just-in-time retrieval. In practice, that means keeping a route to the relevant detail rather than loading every document and tool definition at the beginning.

## Review skills as part of the model upgrade

The same review applies to skills. A reusable workflow can preserve valuable domain knowledge: the file format a repository expects, the order of a release procedure, or the checks required before publishing. It can also preserve a long list of behavioral corrections written for a model you no longer use.

I would separate those two kinds of instruction during an upgrade. Keep the domain requirements. Revisit blanket demands to explore more, plan longer, use every available tool, or repeat checks after they have already passed. Their usefulness depends on the model and the task.

Read the skill's activation conditions as well as its body. A narrowly useful workflow becomes expensive if it activates for every small edit. Keep detailed references available when the task needs them, and make the entry instructions clear about when to read them.

Then try representative tasks with the old and revised instructions on the new model, holding the repository state and tool access constant. Include a small fix as well as work that actually needs the skill's procedure. Compare completion quality and regressions alongside elapsed time, tool calls, and token cost. Change a few instructions at a time so the comparison can tell you something useful.

The model name alone does not establish that an instruction is obsolete. The point of the review is to find out which guidance still earns its cost.

## Be precise about the outcome

Removing redundant instructions should leave the task clearer. For example:

```text
Fix the CSV importer so quoted fields can contain newlines.

Preserve the existing public API and support the current input files.
Add a regression fixture for a quoted multiline field and run the importer tests.
Report the behavior changed and any checks you could not run.
```

This request gives the agent a concrete behavior, compatibility constraints, and verification criteria. It leaves room to inspect the parser and choose an implementation. If the environment has an unusual limitation, include it. If the task requires a prescribed procedure, include that too.

When reviewing an existing instruction file, I would ask what each rule prevents, whether it applies to every task, and whether a tool already enforces it. After changing the file, compare behavior on representative work: successful completion, regressions, tool calls, elapsed time, and token cost. Saving tokens while losing a critical constraint is a poor trade.

When you upgrade the model, review the instructions that surround it. Keep the project knowledge, required procedures, and verification criteria. Re-test the behavioral workarounds you inherited from 2024. A longer prompt can still be the right choice when every part contributes to the task, but that is something to verify again with the model you actually run.

Thanks for reading.
