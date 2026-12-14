# Scheduled Routine — MY Job Scout Daily Digest

This recurring routine automates the `job-scout-my` skill inside Hermes Agent on weekdays and pushes the verified shortlist straight to Telegram.

## Schedule Configuration

| Setting | Value |
| :--- | :--- |
| **Routine Name** | `MY Job Scout Daily Digest` |
| **Cron Expression** | `0 8 * * 1-5` (Monday–Friday at 8:00 AM) |
| **Timezone** | `Asia/Kuala_Lumpur` (MYT, UTC+08:00) |
| **Loaded Skills** | `job-scout-my`, `grounded-citations` |
| **Delivery Channel** | Telegram |
| **Digest Cap** | Strictly `< 1,500` characters |

## Routine Instruction

```text
Every run, perform the Malaysian fresh-graduate job scout using the loaded job-scout-my and grounded-citations skills. Read <WORKSPACE_DIR>/my_profile.txt and <WORKSPACE_DIR>/seen_jobs.csv first; use the actual local date. Search for no more than 3 NEW, unseen Malaysia fresh-grad jobs matching the profile. Verify each selected job on its direct live detail page and apply all hard filters, exact-URL deduplication, honest fit scoring, and citation requirements from the skills. Update <WORKSPACE_DIR>/seen_jobs.csv by appending only selected new rows; refresh <WORKSPACE_DIR>/latest_jobs_report.md with required facts, tips, two-sentence tailored pitches, direct URLs and rendered/verified citations; regenerate <WORKSPACE_DIR>/jobs_dashboard.html from the entire CSV and verify its statistics and one card/link per row. Verify all three files and the final digest length before finishing. The final response is the Telegram message: if jobs qualify, send a concise, mobile-friendly digest with date headline and only today's new jobs, each with role/company, location, salary (or Not stated), fit score, one-line tip and direct URL; keep it under 1,500 characters. If none qualify, send exactly one short line in this form: "No new matching jobs found today — N jobs tracked." Replace N with the verified total row count in seen_jobs.csv. Do not send extra prose or claim a job is open unless its specific live detail page was verified.
```

## Example Prompt to Register in Hermes

```text
Schedule a recurring job called "MY Job Scout Daily Digest" that runs every weekday at 8:00 AM Asia/Kuala_Lumpur (cron: 0 8 * * 1-5) and delivers results to Telegram using the job-scout-my and grounded-citations skills.
```
