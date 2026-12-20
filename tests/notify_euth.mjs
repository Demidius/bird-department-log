// node tests/notify_euth.mjs — the notify Edge Function: a «Wniosek o eutanazję» reminds every day until done (departure) or cancelled; its day follows «Przenieś na jutro».
import { readFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import assert from 'node:assert/strict';
const raw = readFileSync('supabase/functions/notify/index.ts', 'utf8');
const code = stripTypeScriptTypes(raw.replace(/^import .*$/gm, ''));
const { euthanasia, liveTasks, ymd, midnight } = new Function('Deno', 'webpush', 'createClient', code + '\nreturn { euthanasia, liveTasks, ymd, midnight };')({ serve() {}, env: { get: () => '' } }, {}, () => {});
const now = Date.parse('2026-12-20T10:00:00Z'), t0 = midnight(now);
const r = { id: 'e1', k: 'euth', bird: 'A', dep: 'ptaszarnia', at: now - 3 * 864e5, f: { day: '2026-12-19' }, note: 'x' };
const w = { recs: [r], an: [{ name: 'A', status: 'active' }], now, t0, byId: new Map(), pl: [], sp: new Map(), prof: new Map() };
let t = euthanasia(w, r); assert.ok(t && t.dueToday); assert.match(t.note('pl'), /Termin minął/);
w.recs.push({ id: 'x1', k: 'euth_x', bird: 'A', dep: 'ptaszarnia', at: now, f: { of: 'e1', act: 'move', to: '2026-12-21' } });
assert.match(euthanasia(w, r).note('en'), /Planned day: 21.12/);
assert.ok(liveTasks(w).has('e1'));
w.recs.push({ id: 'l1', k: 'leave', bird: 'A', dep: 'ptaszarnia', at: now, f: { why: 1, euth: 'e1' } });
assert.equal(euthanasia(w, r), null);
w.recs.pop(); w.recs.push({ id: 'x2', k: 'euth_x', bird: 'A', dep: 'ptaszarnia', at: now, f: { of: 'e1', act: 'cancel' } });
assert.equal(euthanasia(w, r), null);
console.log('notify euth OK');
