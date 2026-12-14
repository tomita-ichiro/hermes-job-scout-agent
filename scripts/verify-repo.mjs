import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeStats,
  escapeHtml,
  parseCsv,
  renderDashboardHtml,
} from './build-dashboard.mjs';

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;

function runTest(name, fn) {
  fn();
  passed++;
  console.log(`  [PASS] ${name}`);
}

console.log('Running hermes-job-scout-agent verification suite...\n');

// 1. Validate Hermes SKILL.md structure & guardrails
runTest('SKILL.md contains valid frontmatter and all 13 verification steps', () => {
  const skill = readFileSync(resolve(rootDir, 'skills/job-scout-my/SKILL.md'), 'utf8');
  assert.match(skill, /^---\r?\n[\s\S]*?name:\s*job-scout-my[\s\S]*?---/, 'Missing YAML frontmatter name');
  assert.match(skill, /related_skills:\s*\[grounded-citations\]/, 'Missing grounded-citations skill link');
  for (let step = 1; step <= 13; step++) {
    assert.ok(skill.includes(`\n${step}. **`), `Missing procedure step ${step}`);
  }
  assert.ok(!skill.includes('/home/user/'), 'Hardcoded /home/user/ path should be sanitized to <WORKSPACE_DIR>');
});

// 2. Validate sample CSV schema, stats, and deduplication
const sampleCsv = readFileSync(resolve(rootDir, 'examples/seen_jobs.sample.csv'), 'utf8');
const records = parseCsv(sampleCsv);

runTest('seen_jobs.sample.csv matches exact schema with 9 unique direct URLs', () => {
  assert.equal(records.length, 9);
  const stats = computeStats(records);
  assert.equal(stats.total, 9);
  assert.equal(stats.highest, '9.5');
  assert.equal(stats.average, '8.2');
  assert.equal(stats.latestDate, '2026-12-09');
});

// 3. Validate duplicate URL rejection
runTest('parseCsv rejects duplicate listing URLs deterministically', () => {
  const dupCsv = [
    'date_found,title,company,location,salary,fit_score,url',
    '2026-12-09,Role A,Co A,KL,Not stated,8.5,https://example.com/job/1',
    '2026-12-10,Role A Repost,Co A,KL,Not stated,8.5,https://example.com/job/1',
  ].join('\n');
  assert.throws(() => parseCsv(dupCsv), /duplicate URL/i);
});

// 4. Validate HTML escaping against XSS payloads
runTest('escapeHtml neutralizes HTML/script injection payloads', () => {
  const dirty = `<script>alert("xss")</script> & 'quoted'`;
  const clean = escapeHtml(dirty);
  assert.ok(!clean.includes('<script>'));
  assert.equal(clean, '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quoted&#39;');
});

// 5. Validate empty-history dashboard rendering (no NaN)
runTest('renderDashboardHtml handles empty CSV cleanly with zero NaN', () => {
  const emptyHtml = renderDashboardHtml([]);
  assert.ok(!emptyHtml.includes('NaN'));
  assert.ok(emptyHtml.includes('No tracked opportunities yet'));
});

// 6. Validate built site/index.html matches deterministic CSV build & zero external assets
runTest('site/index.html matches deterministic build and has zero external stylesheets/scripts', () => {
  const expected = renderDashboardHtml(records);
  const actual = readFileSync(resolve(rootDir, 'site/index.html'), 'utf8');
  assert.equal(actual, expected, 'site/index.html is out of sync — run `npm run build:dashboard`');
  assert.ok(!/<link\s+rel=["']stylesheet/i.test(actual), 'External stylesheet link forbidden for offline dashboard');
  assert.ok(!/<script\s+src=/i.test(actual), 'External script src forbidden for offline dashboard');
  for (const r of records) {
    assert.ok(actual.includes(escapeHtml(r.url)), `Missing tracked URL in dashboard: ${r.url}`);
  }
});

// 7. Validate routine spec enforces < 1,500 character Telegram digest cap
runTest('daily-digest-prompt.md specifies weekday 08:00 MYT cron and 1,500-char limit', () => {
  const routine = readFileSync(resolve(rootDir, 'routines/daily-digest-prompt.md'), 'utf8');
  assert.ok(routine.includes('0 8 * * 1-5'));
  assert.ok(routine.includes('Asia/Kuala_Lumpur'));
  assert.ok(routine.includes('1,500'));
});

// 8. Repository secret & personal-data hygiene scan
runTest('repository contains no secret tokens, raw session dumps, or personal identifiers', () => {
  const secretPatterns = [
    /sk-[A-Za-z0-9]{20,}/,
    /ghp_[A-Za-z0-9]{20,}/,
    /\b\d{9,10}:[A-Za-z0-9_-]{30,}\b/, // Telegram bot token pattern
    /ichiro051202@gmail\.com/i,
    /\+60\s*10-?513\s*0512/,
  ];

  function walk(dir) {
    for (const entry of readdirSync(dir)) {
      if (entry === '.git' || entry === 'node_modules') continue;
      const full = join(dir, entry);
      const st = statSync(full);
      if (st.isDirectory()) {
        walk(full);
      } else if (/\.(md|txt|csv|html|mjs|js|yml|yaml|json)$/i.test(entry)) {
        const text = readFileSync(full, 'utf8');
        for (const rx of secretPatterns) {
          assert.ok(!rx.test(text), `Sensitive pattern ${rx} matched in ${full}`);
        }
      }
    }
  }
  walk(rootDir);
});

console.log(`\nAll ${passed}/${passed} checks passed cleanly.`);
