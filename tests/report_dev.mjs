// node tests/report_dev.mjs — «Zmiany w aplikacji» part of the e-mail report (report_subs.include_dev): text in the report language, "vNNN:" prefix dropped.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';
import { dmy } from '../supabase/functions/report/period.ts';
const raw = readFileSync(new URL('../supabase/functions/report/index.ts', import.meta.url), 'utf8');
const code = stripTypeScriptTypes(raw.replace(/^import .*$/gm, ''));
const { devSection } = new Function('Deno', 'dmy', code + '\nreturn { devSection };')({ serve() {}, env: { get: () => '' } }, dmy);
const rows = [{ ver: 116, at: '2026-12-19T10:00:00Z', summary: 'v116: Ocena bez pola', extra: { pl: 'v116: Ocena bez pola', ru: 'v116: Оценка без поля', en: 'v116: Rating without <field>' } },
  { ver: 117, at: '2026-12-19T11:00:00Z', summary: 'Stary wpis', extra: {} }];
const q = { select() { return q; }, eq() { return q; }, gte() { return q; }, lt() { return q; }, order() { return q; }, range() { return q; },
  then(f) { return Promise.resolve({ data: rows, error: null }).then(f); } };
const db = { from: () => q };
for (const [lang, t, title] of [['pl', 'Ocena bez pola', 'Zmiany w aplikacji'], ['ru', 'Оценка без поля', 'Изменения в приложении'], ['en', 'Rating without &lt;field&gt;', 'App changes']]) {
  const r = await devSection(db, { lang }, 0, Date.now());
  assert.ok(r.html.includes(title) && r.html.includes(t) && r.html.includes('Stary wpis'), r.html);
  assert.ok(!r.html.includes('v116: '), r.html);
  assert.ok(r.text.includes('v117 · 19.12.2026 · Stary wpis'), r.text);
}
rows.length = 0;
const e = await devSection(db, { lang: 'en' }, 0, Date.now());
assert.ok(e.text.includes('No changes in this period'));
console.log('report dev passed');
