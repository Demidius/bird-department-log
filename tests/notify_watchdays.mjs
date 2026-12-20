// node tests/notify_watchdays.mjs — the notify Edge Function: an observation on chosen weekdays / days of the month is due only on those days.
import { readFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import assert from 'node:assert/strict';
const code = stripTypeScriptTypes(readFileSync('supabase/functions/notify/index.ts', 'utf8').replace(/^import .*$/gm, ''));
const { observation, midnight } = new Function('Deno', 'webpush', 'createClient', code + '\nreturn { observation, midnight };')({ serve() {}, env: { get: () => '' } }, {}, () => {});
const now = Date.parse('2026-12-23T09:00:00Z'), t0 = midnight(now); // Wednesday (Monday = 0 → 2)
const mk = f => ({ id: 'w', k: 'watch', bird: 'A', dep: 'ptaszarnia', at: now - 864e5, f, note: '' });
const w = r => ({ recs: [r], an: [{ name: 'A', status: 'active' }], now, t0 });
let r = mk({ freq: 6, wd: [2] }); let t = observation(w(r), r); assert.ok(t.dueToday && !t.daily);
r = mk({ freq: 6, wd: [0, 4] }); assert.equal(observation(w(r), r).dueToday, false);
r = mk({ freq: 7, md: [23] }); assert.ok(observation(w(r), r).dueToday);
r = mk({ freq: 7, md: [1] }); assert.equal(observation(w(r), r).dueToday, false);
r = mk({ freq: 6, wd: [2] }); const x = w(r); x.recs.push({ id: 's', k: 'score', bird: 'A', dep: 'ptaszarnia', at: now, f: {} }); assert.equal(observation(x, r).dueToday, false);
console.log('notify watch days OK');
