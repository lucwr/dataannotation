import type { ResourceKind } from "@/lib/constants";

/** Optional starter content an admin can add with one click on an empty Resources page. */
export const STARTER_RESOURCES: { kind: ResourceKind; title: string; summary: string; body: string; url?: string; pinned?: boolean }[] = [
  {
    kind: "GUIDE",
    title: "Start here: how we use this workspace",
    summary: "What to record where, and the ground rules for the team.",
    pinned: true,
    body: `## What goes where

- **Assessments** — log each assessment you take: the date, the type, and the result once you know it. Your notes are private to you and the admins.
- **Laptops** — your rented laptop, its monthly cost and billing day. Use **Record payment** each month so the rent shows as paid.
- **Transactions** — every DA payout as *income*, and costs (rent, internet, transfer fees) as *expenses*. Attach a receipt when you have one.

## Ground rules

1. **One person, one account.** Only ever sign in to and work on your own DataAnnotation account.
2. **Follow each project's instructions.** They override anything written here, including whether AI tools may be used.
3. **Keep project content confidential.** Don't paste task text, customer data or screenshots of tasks into this workspace. Write your own notes and lessons learned instead.
4. **Report time honestly** and never submit work you haven't checked yourself.
`,
  },
  {
    kind: "CHECKLIST",
    title: "Quality checklist before you submit",
    summary: "A quick pass that catches most rejected work.",
    body: `- [ ] I read the **whole** instructions, including examples and edge cases.
- [ ] My answer meets **every** explicit requirement (length, format, tone, language).
- [ ] Facts, numbers, names and dates are **verified**, not assumed.
- [ ] Code runs, and I tested the cases the task asks about.
- [ ] Ratings/justifications reference **specific** parts of the responses.
- [ ] Spelling, grammar and formatting are clean.
- [ ] If AI tools helped, I reviewed and edited the result and I'm confident it's correct — and the project allows it.
- [ ] The time I report is the time I actually spent.
`,
  },
  {
    kind: "GUIDE",
    title: "Using AI tools responsibly",
    summary: "When AI help is allowed, how to use it without hurting quality.",
    body: `Some projects allow AI tools and some don't. **Always check the project's own instructions first.**

When a project allows them:

- **You are responsible for the final answer.** Treat AI output as a draft from someone who can be confidently wrong.
- **Verify every factual claim** against a reliable source before keeping it.
- **Run and test code** yourself; don't trust that it works.
- **Keep your own judgment** in ratings and comparisons — the reasoning must hold up on its own.
- **Don't paste confidential content** into tools the project hasn't approved.
`,
  },
  {
    kind: "PROMPT",
    title: "Prompt: check my draft against the instructions",
    summary: "Use only where the project's instructions allow AI tools.",
    body: `You are reviewing my work for a task. Here are the task instructions:

"""
[paste the instructions]
"""

Here is my draft:

"""
[paste your draft]
"""

1. List every explicit requirement in the instructions as a numbered list.
2. For each requirement, say whether my draft meets it (Yes / Partly / No) and quote the part of the draft that shows it.
3. Point out anything in my draft that the instructions did not ask for.
Do not rewrite my draft.`,
  },
  {
    kind: "PROMPT",
    title: "Prompt: list claims to fact-check",
    summary: "Turns a text into a checklist of claims you then verify yourself.",
    body: `List every factual claim in the text below as a numbered list.
For each claim, add:
- how it could be verified (what kind of source),
- whether it is a number, date, name, quote or general statement.

Do not say whether the claims are true — I will verify them myself.

"""
[paste the text]
"""`,
  },
  {
    kind: "LINK",
    title: "DataAnnotation website",
    summary: "Official site — sign in, project list and support.",
    url: "https://www.dataannotation.tech/",
    body: "Official DataAnnotation site. Project-specific rules are always in each project's own instructions.",
  },
];
