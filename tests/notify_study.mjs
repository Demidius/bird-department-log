// node tests/notify_study.mjs — the notify Edge Function: feeding times of a study (studyplan.js) — on time, earlier, once per person, silent when fed / finished / gone.
import { readFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import assert from 'node:assert/strict';
const raw = readFileSync('supabase/functions/notify/index.ts', 'utf8');
const { studyMsgs, midnight } = new Function('Deno', 'webpush', 'createClient', stripTypeScriptTypes(raw.replace(/^import .*$/gm, '')) + '\nreturn { studyMsgs, midnight };')({ serve() {}, env: { get: () => '' } }, {}, () => {});
const at = s => Date.parse(s + '+01:00'), W = now => ({ recs: [], an: [{ id: 'a1', name: 'A', status: 'active' }, { id: 'a2', name: 'B', status: 'active' }], now, t0: midnight(now), byId: new Map(), pl: [], sp: new Map(), prof: new Map() });
const S = () => ({ studies: [{ id: 's', name: 'Test', unit: 'ml', status: 'active' }], parts: [{ id: 'p1', study_id: 's', animal_id: 'a1', animal_name: 'A' }, { id: 'p2', study_id: 's', animal_id: 'a2', animal_name: 'B' }], foods: [{ id: 'f', name: 'Mix' }], entries: [],
  plans: [{ id: 'x', study_id: 's', participant_id: null, day_from: '2026-12-20', day_to: '2026-12-26', times: ['07:00', '15:00'], food_id: 'f', amount: 8, remind: ['u1', 'u2'], lead: 0, created_at: '2026-12-20T00:00:00Z' }] });
let s = S(), m = studyMsgs(W(at('2026-12-25T15:00')), s); assert.equal(m.length, 2);
assert.deepEqual(m[0].text('ru'), ['Пора кормить · A, B', 'Сейчас, 15:00 · 8 ml · Mix · Test']); assert.equal(m[0].url, './v2/?n=rs:s');
assert.equal(studyMsgs(W(at('2026-12-25T14:59')), s).length, 0); assert.equal(studyMsgs(W(at('2026-12-25T15:11')), s).length, 0); assert.equal(studyMsgs(W(at('2026-12-27T15:00')), s).length, 0);
s.entries.push({ participant_id: 'p1', given: 5, at: new Date(at('2026-12-25T14:30')).toISOString(), slot: null }, { participant_id: 'p2', given: 5, at: new Date(at('2026-12-25T14:50')).toISOString(), slot: '2026-12-25 07:00' });
m = studyMsgs(W(at('2026-12-25T15:00')), s); assert.match(m[0].text('pl')[0], /karmić · B$/); // A was fed at 14:30; B's feeding belongs to 07:00
s = S(); s.plans[0].lead = 30; s.plans[0].times = ['00:10']; m = studyMsgs(W(at('2026-12-25T23:40')), s); assert.equal(m.length, 2); assert.match(m[0].key, /2026-12-26\|00:10/); // earlier, over midnight
s = S(); s.plans[0].amount = null; s.plans[0].amounts = [6, 9.5]; assert.match(studyMsgs(W(at('2026-12-25T15:00')), s)[0].text('pl')[1], /9\.5 ml/);
s = S(); s.studies[0].status = 'done'; assert.equal(studyMsgs(W(at('2026-12-25T15:00')), s).length, 0);
s = S(); const w = W(at('2026-12-25T15:00')); w.an.forEach(a => a.status = 'out'); assert.equal(studyMsgs(w, s).length, 0);
console.log('notify study OK');
