# Hermes MY Job Scout Agent

[![Verify Skill & Offline Dashboard](https://github.com/tomita-ichiro/hermes-job-scout-agent/actions/workflows/ci.yml/badge.svg)](https://github.com/tomita-ichiro/hermes-job-scout-agent/actions/workflows/ci.yml)
[![Live Sample Dashboard](https://img.shields.io/badge/Live%20Sample-Offline%20Dashboard-087e78?style=flat)](https://tomita-ichiro.github.io/hermes-job-scout-agent/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

An autonomous **Hermes Agent** workflow, reusable skill specification (`job-scout-my`), weekday Telegram cron routine, and zero-dependency deterministic HTML dashboard generator for grounded Malaysian fresh-graduate & junior tech job scouting.

> **Live Sample Dashboard (GitHub Pages):** https://tomita-ichiro.github.io/hermes-job-scout-agent/

![Hermes MY Job Scout Agent Architecture Preview](docs/preview.png)

---

## Why I Built This

Standard LLM job-search prompts frequently hallucinate dead URLs, pull expired postings from search snippets, invent salary figures, or repeat the same listings every day.

During hands-on Generative AI & Agentic Automation training at **SHRDC**, I engineered a repeatable **Hermes Agent** skill + scheduled routine that treats job scouting like an auditable data pipeline:

- **Direct Page Verification (Anti-Hallucination):** Search snippets are treated strictly as leads—every candidate listing must be opened at its specific job-detail URL and confirmed to show an active `Apply` control before qualifying.
- **Hard Eligibility & Pay Honesty:** Enforces a strict `< 3 years experience` ceiling, flags ambiguous eligibility instead of guessing, and records missing pay explicitly as `Not stated`.
- **Stateful Exact-URL Deduplication:** Tracks every previously reported URL in `seen_jobs.csv` so daily runs only surface genuinely unseen openings (and emit a single concise status line if zero new jobs qualify—never padding to hit a quota).
- **Grounded Citations:** Composes Hermes' `grounded-citations` skill so factual claims in `latest_jobs_report.md` trace directly back to verified pages.
- **Dual Outputs + Automated Schedule:** Runs every weekday at **8:00 AM MYT** (`0 8 * * 1-5`, `Asia/Kuala_Lumpur`), delivers a mobile-friendly **Telegram digest strictly under 1,500 characters**, updates the full Markdown shortlist, and rebuilds a **self-contained offline HTML dashboard** (`jobs_dashboard.html`) with zero external CSS/JS/font dependencies.

---

## System Architecture

```mermaid
flowchart LR
    A["Weekday Cron<br/>0 8 * * 1-5 (MYT)"] --> B["Hermes Agent<br/>job-scout-my + grounded-citations"]
    P["my_profile.txt<br/>(Roles, Location, Rules)"] --> B
    CSV[("seen_jobs.csv<br/>Exact-URL History")] <--> B

    B --> V["Live Detail-Page Verification<br/>(Apply Control + Hard Filters)"]
    V --> S["Honest 0-10 Fit Scoring<br/>& Deduplication"]

    S --> R["latest_jobs_report.md<br/>(Cited Shortlist + 2-Line Pitches)"]
    S --> D["jobs_dashboard.html<br/>(Offline Self-Contained UI)"]
    S --> T["Telegram Digest<br/>(< 1,500 chars)"]
```

---

## Real Hermes Agent Setup Screenshots

### 1. Scheduled Weekday Telegram Routine (`0 8 * * 1-5` MYT)
![Hermes MY Job Scout Daily Digest Routine](docs/hermes-routine.png)

### 2. Enabled Reusable Agent Skills (`job-scout-my`)
![Hermes Enabled Skills View](docs/hermes-skills.png)

---

## Repository Structure

```text
hermes-job-scout-agent/
├── skills/job-scout-my/SKILL.md          # Complete 13-step Hermes Agent skill with verification & output guardrails
├── routines/daily-digest-prompt.md       # Weekday 08:00 MYT cron specification & Telegram <1,500-char prompt
├── scripts/
│   ├── build-dashboard.mjs               # Zero-dependency Node.js RFC-4180 CSV parser & offline HTML builder
│   └── verify-repo.mjs                   # 8-check automated test suite (schema, dedupe, XSS escaping, parity, hygiene)
├── examples/
│   ├── my_profile.example.txt            # Reusable candidate profile template (no personal identifiers)
│   ├── seen_jobs.sample.csv              # Sanitized 9-role sample CSV from verified 9 Dec 2026 run
│   └── latest_jobs_report.sample.md      # Sample cited Markdown shortlist with grounded source ledger
├── site/index.html                       # Generated self-contained offline dashboard (deployed to GitHub Pages)
├── docs/                                 # Architecture preview + real Hermes desktop routine/skill screenshots
└── .github/workflows/
    ├── ci.yml                            # Runs `npm run verify` on every push & PR
    └── pages.yml                         # Builds, verifies, and deploys `site/` to GitHub Pages
```

---

## Quick Start

### 1. Use the Skill in Hermes Agent
1. Copy [`skills/job-scout-my/SKILL.md`](skills/job-scout-my/SKILL.md) into your Hermes Agent skills directory (e.g., `~/.hermes/skills/job-scout-my/SKILL.md`).
2. Create a local workspace folder (for example `~/job-scout/`) and copy [`examples/my_profile.example.txt`](examples/my_profile.example.txt) to `my_profile.txt`, updating it with your own roles, location, and skills.
3. Register the weekday routine using [`routines/daily-digest-prompt.md`](routines/daily-digest-prompt.md) and connect your preferred delivery channel (such as Telegram).

### 2. Rebuild & Verify the Offline Dashboard Locally (Node.js 20+, Zero Dependencies)

```bash
# Build the self-contained offline HTML dashboard from the sample CSV
npm run build:dashboard

# Run the 8-check automated verification suite
npm run verify
```

To generate a dashboard from your own `seen_jobs.csv`:

```bash
node scripts/build-dashboard.mjs /path/to/seen_jobs.csv /path/to/jobs_dashboard.html
```

---

## Verification & Guardrail Coverage

Running `npm run verify` validates 8 automated checks (also enforced by GitHub Actions CI):

1. `SKILL.md` YAML frontmatter, `grounded-citations` linkage, all 13 procedural steps, and sanitized portable paths.
2. Exact 7-column CSV schema (`date_found,title,company,location,salary,fit_score,url`), ISO dates, valid `[0..10]` fit scores, and `https://` direct URLs.
3. Deterministic duplicate-URL rejection inside the RFC-4180 CSV parser.
4. HTML/XSS escaping on untrusted CSV titles/companies (`<script>`, quotes, ampersands).
5. Empty-history rendering with clean empty-state handling (no `NaN` stats).
6. Byte-for-byte parity between `site/index.html` and deterministic CSV output (`9` tracked, `9.5/10` highest, `8.2/10` average) with zero external stylesheet/script links.
7. Cron schedule (`0 8 * * 1-5`, `Asia/Kuala_Lumpur`) and `< 1,500`-character Telegram digest cap present in routine spec.
8. Repository hygiene scan confirming zero API keys, Telegram bot tokens, raw session logs, or personal contact data.

---

## Honest Scope & Notes

- **Live vs. Sample Data:** The 9 listings in `examples/seen_jobs.sample.csv` and the [live GitHub Pages demo](https://tomita-ichiro.github.io/hermes-job-scout-agent/) are real listings verified on **9 December 2026**; external job postings naturally expire over time.
- **Scout Only (Never Auto-Applies):** By design, the agent discovers, verifies, scores, and tracks openings—actual job applications remain strictly human-reviewed.
- **Privacy Hygiene:** Raw Hermes session JSON exports and personal profile files are excluded via `.gitignore`.

---

## License

Released under the [MIT License](LICENSE).
