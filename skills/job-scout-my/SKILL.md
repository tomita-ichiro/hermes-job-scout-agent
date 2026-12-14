---
name: job-scout-my
description: "Autonomous Malaysian fresh-graduate & junior tech job scout: verify live listing pages, deduplicate history, score fit honestly, refresh offline HTML dashboard, and send concise Telegram digests."
version: 1.0.0
author: Ichiro Tomita
license: MIT
metadata:
  hermes:
    tags: [Malaysia, jobs, fresh-graduate, junior, job-scout, automation, telegram]
    category: research
    related_skills: [grounded-citations]
---

# MY Job Scout

## When to Use

Use this workflow for each Malaysian fresh-graduate or junior job search, shortlist, or scheduled digest. It reads the candidate profile, verifies direct job pages and live availability, skips previously tracked URLs, updates the Markdown report and offline HTML dashboard, and produces a mobile-friendly Telegram digest under 1,500 characters.

## Required Workspace Files

Configure `<WORKSPACE_DIR>` (for example `~/job-scout` on Linux/WSL or `./job-scout`):

- Candidate profile: `<WORKSPACE_DIR>/my_profile.txt`
- Seen listings CSV: `<WORKSPACE_DIR>/seen_jobs.csv`
- Full report: `<WORKSPACE_DIR>/latest_jobs_report.md`
- Offline dashboard: `<WORKSPACE_DIR>/jobs_dashboard.html`

Treat the profile and seen list as required inputs on every run. Never infer candidate qualifications, eligibility, salary, or portfolio facts not present in `my_profile.txt`.

## Procedure

1. **Read profile and seen history first.** Read `<WORKSPACE_DIR>/my_profile.txt` and `<WORKSPACE_DIR>/seen_jobs.csv` before searching. Follow the profile's target roles, locations, experience ceiling, work-mode, and salary preferences. If `seen_jobs.csv` does not exist, create it with exactly this header before appending: `date_found,title,company,location,salary,fit_score,url`. If it exists but cannot be read or parsed, do not assume it is empty and do not overwrite it; resolve the problem or ask the user.

2. **Get the actual local date.** Use a system date command (e.g., `date '+%Y-%m-%d'`) for `date_found` and the digest headline. Never guess the date.

3. **Search broadly, then treat results as leads only.** Run focused web searches in parallel for the profile's target role families, fresh-graduate/junior wording, and allowed Malaysian locations. Prefer employer career sites and ATS pages; reputable job boards are acceptable when they provide a specific, working job-detail page. Never use a search-results page, category page, company jobs index, or snippet as a selected listing.

4. **Open every candidate's specific job page.** Fetch/open the direct job-detail page using `web_extract` or `browser_exec`. The page must resolve to that particular position and expose enough detail to check title, company, location, experience conditions, salary if stated, and application/open status. Record its exact direct URL. If one retrieval route is blocked, try another route or the employer/ATS page. If the specific listing details still cannot be inspected, exclude it. Never substitute a generic results page or an invented/normalized URL.

5. **Verify the vacancy is open now.** Require a job-specific Apply/Quick Apply control or explicit live/open status on the inspected detail page. Look for explicit closed, expired, or "This job is no longer available" notices; these override search recency and "last active" timestamps. Drop 404s, broken URLs, closed posts, blocked pages without inspectable details, and stale listings with no credible open signal. When signals conflict, prefer the employer/ATS page and exclude unless availability is resolved. A search-result date alone is not proof of availability.

6. **Apply hard filters before scoring.** Select only roles matching the target roles and locations in `my_profile.txt`. Exclude any role requiring 3 or more years of experience. Include a graduate/entry listing only when its actual detail page explicitly welcomes graduates/entry candidates or its stated experience ceiling fits the profile; an unspecified experience requirement is not proof of eligibility. A senior-sounding title may qualify only when the detail page clearly accepts fresh graduates and does not require 3+ years; flag the title/level ambiguity. Never silently reconcile contradictory requirements—exclude or clearly flag eligibility for follow-up. Treat missing salary as exactly `Not stated`; never infer it from averages or unrelated listings.

7. **Deduplicate by exact direct URL before ranking.** Compare candidate detail-page URLs against the `url` column in `seen_jobs.csv`. Skip every previously recorded URL, even if the page was reposted or reindexed; only the URL itself determines the seen match. Preserve the URL exactly. Rank only new listings that passed all checks. Return up to three; if only one or two qualify, report only those. If none qualify, output the exact line **"No new matching jobs found today"** and never invent or pad the shortlist.

8. **Score fit honestly.** Give each selected job a 0–10 fit score based on stated profile overlap, explicit graduate eligibility, required skills, location/work mode, and stated pay versus the candidate's target. A hard-filter failure cannot be rescued by a high score. Never assume unknown CGPA, citizenship, project portfolio, language, start-date availability, or experience. Name material unknown conditions to confirm and give one concise reason for each score.

9. **Write the full report.** Update `<WORKSPACE_DIR>/latest_jobs_report.md`. For each new job include:
   - Job title and company
   - Location
   - Salary, or `Not stated`
   - Fit score out of 10 and one-line reason
   - One skill gap or practical tip
   - A tailored pitch of exactly two sentences
   - The direct job-detail URL

   Clearly note that the report includes only new, verified, unseen listings. If there are fewer than three, state the count/shortfall; if zero, state **"No new matching jobs found today"**. Cite fetched claims using the `grounded-citations` skill: register direct page sources at retrieval, cite factual claims, render the Sources block mechanically, and verify the report. Never cite a generic results page as proof of job details. Keep the citation ledger strictly limited to selected report sources plus primary corroboration before rendering.

10. **Append only selected new jobs to seen history.** After verification and ranking, append one row per selected job to `<WORKSPACE_DIR>/seen_jobs.csv` using the exact column order: `date_found,title,company,location,salary,fit_score,url`. Use the actual date from step 2, the exact verified direct URL, and `Not stated` when pay is missing. Preserve every prior row and formatting; never rewrite the history wholesale. Append no rows for rejected, seen, closed, broken, unverified, or non-qualifying listings. If no new job qualifies, append nothing.

11. **Refresh the offline dashboard from the whole CSV.** Generate/update `<WORKSPACE_DIR>/jobs_dashboard.html` from every row in `seen_jobs.csv`, not just today's jobs. It must be one self-contained HTML file that works offline without external JS, CSS, fonts, images, or APIs. Show:
    - Total jobs tracked
    - Highest fit score
    - Arithmetic average fit score (one decimal place)
    - A responsive card for every tracked row with title, company, Fit Score badge, salary, location, date found, and clickable direct Apply URL

    Escape all CSV text for HTML. For an empty history, display zero tracked and a clean empty state instead of `NaN`. Recompute stats on every run from the full CSV and confirm the rendered card count matches the CSV row count.

12. **Produce a Telegram digest and enforce the character limit.** Include a date headline and only today's new, verified jobs. For each numbered role use the concise form `Role @ Company`, then Location, Salary, Fit Score/10, one-line tip, and direct URL. Keep it mobile-friendly and strictly under **1,500 characters total**. If zero jobs qualify, send exactly one short status line: `"No new matching jobs found today — N jobs tracked."` (replacing `N` with the verified row count in `seen_jobs.csv`). Measure final length programmatically (including headline, URLs, and line breaks).

13. **Verify before saying done.** Parse `seen_jobs.csv` programmatically and verify header, appended row count, and URL uniqueness; confirm each appended row is new and every selected direct URL appears in both the report and dashboard. Verify dashboard card count, highest score, average score, and total against the CSV. Verify report citations with `grounded-citations` and confirm digest length is strictly under 1,500 characters.

## Output Style

Keep chat answers and digest entries concise. State the number of newly qualified jobs accurately. Never say "Top 3" if fewer than three qualified. Clearly distinguish an unknown fact from a negative fact (`Not stated` for missing salary). Never claim an application was submitted; this workflow only scouts, verifies, and tracks listings.

## Common Exclusions

- Job search, category, or company index pages instead of a direct job-detail URL
- Any result supported only by a search snippet
- Closed, expired, 404, broken, or uninspectable direct pages
- Roles requiring 3+ years of experience
- Out-of-location or unrelated roles
- Previously seen URLs
- Salary, employer, eligibility, or experience details inferred from unrelated sources
- Extra listings padded merely to fill a three-job quota
