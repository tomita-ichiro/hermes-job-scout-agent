import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const EXPECTED_HEADERS = [
  'date_found',
  'title',
  'company',
  'location',
  'salary',
  'fit_score',
  'url',
];

/**
 * Minimal RFC-4180 CSV parser supporting quoted fields, commas inside quotes,
 * escaped quotes (""), and CRLF/LF line endings with zero external dependencies.
 */
export function parseCsv(content) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const next = content[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(field.trim());
      field = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
      i++;
    } else if (ch === '\n' || ch === '\r') {
      row.push(field.trim());
      if (row.some((cell) => cell !== '')) rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }

  if (field !== '' || row.length > 0) {
    row.push(field.trim());
    if (row.some((cell) => cell !== '')) rows.push(row);
  }

  if (rows.length === 0) {
    throw new Error('CSV is empty — missing required header row.');
  }

  const headers = rows[0];
  if (
    headers.length !== EXPECTED_HEADERS.length ||
    headers.some((h, idx) => h !== EXPECTED_HEADERS[idx])
  ) {
    throw new Error(
      `Invalid CSV headers. Expected "${EXPECTED_HEADERS.join(',')}", received "${headers.join(',')}".`
    );
  }

  const seenUrls = new Set();
  const records = [];

  for (let r = 1; r < rows.length; r++) {
    const cols = rows[r];
    if (cols.length !== EXPECTED_HEADERS.length) {
      throw new Error(`Row ${r + 1} has ${cols.length} columns; expected ${EXPECTED_HEADERS.length}.`);
    }

    const [date_found, title, company, location, salary, rawScore, url] = cols;
    const fit_score = Number.parseFloat(rawScore);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date_found)) {
      throw new Error(`Row ${r + 1} has invalid ISO date_found: "${date_found}".`);
    }
    if (!title || !company) {
      throw new Error(`Row ${r + 1} is missing title or company.`);
    }
    if (!Number.isFinite(fit_score) || fit_score < 0 || fit_score > 10) {
      throw new Error(`Row ${r + 1} has out-of-range fit_score: "${rawScore}".`);
    }
    if (!/^https:\/\/[^\s]+$/i.test(url)) {
      throw new Error(`Row ${r + 1} must use a direct https:// URL: "${url}".`);
    }
    if (seenUrls.has(url)) {
      throw new Error(`Row ${r + 1} contains duplicate URL: "${url}".`);
    }
    seenUrls.add(url);

    records.push({
      date_found,
      title,
      company,
      location: location || 'Not stated',
      salary: salary || 'Not stated',
      fit_score,
      url,
    });
  }

  return records;
}

export function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function computeStats(records) {
  if (records.length === 0) {
    return { total: 0, highest: null, average: null, latestDate: 'No runs yet' };
  }
  const scores = records.map((r) => r.fit_score);
  const highest = Math.max(...scores);
  const average = scores.reduce((sum, s) => sum + s, 0) / scores.length;
  const latestDate = records
    .map((r) => r.date_found)
    .sort()
    .at(-1);

  return {
    total: records.length,
    highest: highest.toFixed(1),
    average: average.toFixed(1),
    latestDate,
  };
}

function badgeClass(score) {
  if (score >= 8.5) return 'strong';
  if (score >= 7.5) return 'good';
  return 'developing';
}

export function renderDashboardHtml(records) {
  const stats = computeStats(records);
  const cardsHtml =
    records.length === 0
      ? '<div class="empty">No tracked opportunities yet. Run the Hermes <code>job-scout-my</code> skill to populate <code>seen_jobs.csv</code>.</div>'
      : records
          .map(
            (job) => `<article class="job-card">
  <div class="card-top">
    <div>
      <h2>${escapeHtml(job.title)}</h2>
      <p class="company">${escapeHtml(job.company)}</p>
    </div>
    <span class="badge ${badgeClass(job.fit_score)}">${escapeHtml(job.fit_score.toFixed(1))}<small>/10</small></span>
  </div>
  <dl>
    <div><dt>Location</dt><dd>${escapeHtml(job.location)}</dd></div>
    <div><dt>Salary</dt><dd>${escapeHtml(job.salary)}</dd></div>
    <div><dt>Date found</dt><dd>${escapeHtml(job.date_found)}</dd></div>
  </dl>
  <a class="apply" href="${escapeHtml(job.url)}" target="_blank" rel="noopener noreferrer">Apply ↗</a>
</article>`
          )
          .join('\n');

  const highestDisplay = stats.highest === null ? '—' : `${escapeHtml(stats.highest)}<em>/10</em>`;
  const averageDisplay = stats.average === null ? '—' : `${escapeHtml(stats.average)}<em>/10</em>`;

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>MY Job Scout — Tracked Jobs</title>
<style>
:root{--ink:#192635;--muted:#667586;--paper:#f4f7f7;--card:#fff;--line:#dce5e6;--teal:#087e78;--teal-dark:#06645f;--shadow:0 8px 24px rgba(26,52,61,.07)}
*{box-sizing:border-box}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
.wrap{max-width:1100px;margin:0 auto;padding:34px 24px 48px}
.hero{display:flex;align-items:flex-end;justify-content:space-between;gap:20px;margin-bottom:25px}
.eyebrow{color:var(--teal);font-size:12px;font-weight:800;letter-spacing:.12em;text-transform:uppercase}
h1{font-size:clamp(28px,4vw,40px);line-height:1.1;letter-spacing:-.04em;margin:6px 0}
.sub,.updated{color:var(--muted)}
.sub{margin:0}
.updated{font-size:13px;white-space:nowrap}
.stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:24px 0 30px}
.stat,.job-card{background:var(--card);border:1px solid var(--line);border-radius:16px;box-shadow:var(--shadow)}
.stat{padding:18px 20px}
.label{font-size:12px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.07em}
.stat strong{display:block;font-size:30px;line-height:1.2;margin-top:8px;letter-spacing:-.04em}
.stat em{font-size:14px;color:var(--muted);font-style:normal;letter-spacing:0}
.section-head{display:flex;justify-content:space-between;align-items:baseline;gap:15px;margin-bottom:13px}
.section-head h2{font-size:19px;margin:0}
.section-head span{color:var(--muted);font-size:13px}
.cards{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:15px}
.job-card{padding:20px;min-width:0}
.card-top{display:flex;align-items:flex-start;justify-content:space-between;gap:12px}
.job-card h2{font-size:18px;line-height:1.3;margin:0 0 4px;letter-spacing:-.02em;overflow-wrap:anywhere}
.company{color:var(--muted);margin:0;font-weight:600}
.badge{min-width:63px;text-align:center;border-radius:999px;padding:7px 10px;font-size:15px;font-weight:800;white-space:nowrap}
.badge small{font-size:10px;opacity:.75;margin-left:2px}
.strong{background:#d8f1eb;color:#086c62}
.good{background:#fff0d2;color:#80510c}
.developing{background:#fbe4df;color:#903d36}
dl{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:12px;margin:18px 0}
dt{font-size:11px;color:var(--muted);font-weight:700;text-transform:uppercase;letter-spacing:.06em}
dd{margin:3px 0 0;overflow-wrap:anywhere}
.apply{display:inline-flex;margin-top:4px;padding:9px 13px;border-radius:9px;background:var(--teal);color:#fff;text-decoration:none;font-weight:750}
.apply:hover{background:var(--teal-dark)}
.empty{background:#fff;border:1px dashed var(--line);border-radius:14px;padding:28px;color:var(--muted);grid-column:1/-1}
.repo-footer{margin-top:32px;padding-top:18px;border-top:1px solid var(--line);display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px;font-size:12px;color:var(--muted)}
.repo-footer a{color:var(--teal);text-decoration:none;font-weight:600}
@media(max-width:720px){.wrap{padding:25px 16px 36px}.hero{align-items:flex-start;flex-direction:column}.stats{gap:9px}.stat{padding:14px}.stat strong{font-size:25px}.cards{grid-template-columns:1fr}dl{grid-template-columns:1fr 1fr}}
@media(max-width:390px){.stats{grid-template-columns:1fr}}
</style>
</head>
<body>
<main class="wrap">
  <header class="hero">
    <div>
      <div class="eyebrow">MY Job Scout</div>
      <h1>Tracked opportunities</h1>
      <p class="sub">Saved junior and graduate job listings verified by Hermes Agent. Saved links may expire over time.</p>
    </div>
    <div class="updated">Tracker updated: ${escapeHtml(stats.latestDate)}</div>
  </header>

  <section class="stats" aria-label="Summary statistics">
    <div class="stat"><span class="label">Total jobs tracked</span><strong>${stats.total}</strong></div>
    <div class="stat"><span class="label">Highest fit score</span><strong>${highestDisplay}</strong></div>
    <div class="stat"><span class="label">Average fit score</span><strong>${averageDisplay}</strong></div>
  </section>

  <section>
    <div class="section-head">
      <h2>All tracked jobs</h2>
      <span>${stats.total} listings · sorted by saved history</span>
    </div>
    <div class="cards">
${cardsHtml}
    </div>
  </section>

  <footer class="repo-footer">
    <span>Self-contained offline dashboard (zero external CSS/JS/fonts)</span>
    <a href="https://github.com/tomita-ichiro/hermes-job-scout-agent" target="_blank" rel="noopener noreferrer">Source: hermes-job-scout-agent ↗</a>
  </footer>
</main>
</body>
</html>
`;
}

const isDirectCli = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isDirectCli) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const csvPath = process.argv[2]
    ? resolve(process.argv[2])
    : resolve(rootDir, 'examples', 'seen_jobs.sample.csv');
  const outPath = process.argv[3]
    ? resolve(process.argv[3])
    : resolve(rootDir, 'site', 'index.html');

  const csvRaw = readFileSync(csvPath, 'utf8');
  const records = parseCsv(csvRaw);
  const html = renderDashboardHtml(records);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html, 'utf8');

  const stats = computeStats(records);
  console.log(
    `Built offline dashboard -> ${outPath} (${stats.total} tracked, max ${stats.highest}/10, avg ${stats.average}/10)`
  );
}
