// node tests/notify_testmode.mjs — the notify Edge Function keeps the test department and the real data apart (whole tick, fake database).
import { readFileSync } from 'node:fs'; import { stripTypeScriptTypes } from 'node:module'; import assert from 'node:assert/strict';
const code = stripTypeScriptTypes(readFileSync('supabase/functions/notify/index.ts', 'utf8').replace(/^import .*$/gm, ''));
const now = Date.now(), iso = ms => new Date(ms).toISOString();
const prof = (id, test_mode) => ({ id, active: true, role: 'staff', departments: ['ptaszarnia'], test_mode });
const an = (id, department, status = 'active') => ({ id, name: 'Same name', status, department, encl: '', shared_history_ids: [] });
const rec = (id, department) => ({ id, type: 'obs', bird: 'Same name', department, event_at: iso(now), created_at: iso(now), f: {}, note: id, species_id: null, created_by: 'x' });
const sub = (id, user_id, kind, target, test, opts) => ({ id, user_id, created_by: user_id, kind, target, test, opts });
const db = { profiles: [prof('normal', false), prof('tester', true)], collection: [an('aR', 'ptaszarnia'), an('aT', 'test', 'out'), { ...an('aT2', 'test'), name: 'Chick' }], records: [rec('rR', 'ptaszarnia'), rec('rT', 'test')], enclosures: [], species: [], notify_pause: [], notify_sent: [], comments: [],
  notify_events: [{ id: 1, kind: 'rec', tbl: 'records', row_id: 'rR', actor: 'x' }, { id: 2, kind: 'rec', tbl: 'records', row_id: 'rT', actor: 'x' }],
  feedback_alerts: [{ id: 1, user_id: 'normal', task_id: 'task', action: 'created', global_only: false, created_at: iso(now) }, { id: 2, user_id: 'tester', task_id: 'task', action: 'created', global_only: false, created_at: iso(now) }],
  notify_subs: [sub('1', 'normal', 'an', 'aR', false, { ev: ['rec'] }), sub('2', 'tester', 'an', 'aR', false, { ev: ['rec'] }), sub('3', 'tester', 'an', 'aT', true, { ev: ['rec'] }), sub('4', 'normal', 'an', 'aT', true, { ev: ['rec'] }),
    sub('5', 'tester', 'once', null, false, { text: 'real once', at: iso(now - 1000) }), sub('6', 'tester', 'once', null, true, { text: 'test once', at: iso(now - 1000) })],
  studies: [{ id: 'sR', name: 'S', unit: 'ml', status: 'active', department: 'ptaszarnia' }, { id: 'sT', name: 'S', unit: 'ml', status: 'active', department: 'test' }],
  study_animals: [{ id: 'pR', study_id: 'sR', animal_id: 'aR', animal_name: 'chick' }, { id: 'pT', study_id: 'sT', animal_id: 'aT2', animal_name: 'chick' }], study_foods: [], study_entries: [],
  study_plans: ['sR', 'sT'].map(s => ({ id: 'pl' + s, study_id: s, participant_id: null, day_from: '2020-01-01', day_to: null, times: [new Date(now).toLocaleTimeString('en-GB', { timeZone: 'Europe/Warsaw', hour: '2-digit', minute: '2-digit' })], food_id: null, amount: null, remind: ['normal', 'tester'], lead: 0, created_at: '2020-01-01T00:00:00Z' })),
  push_devices: ['normal', 'tester'].map(u => ({ id: u, user_id: u, enabled: true, endpoint: u, keys: {}, lang: 'en' })) };
class Q { constructor(t) { this.t = t; this.f = []; } eq(c, v) { this.f.push(r => r[c] === v); return this; } in(c, v) { this.f.push(r => v.includes(r[c])); return this; } maybeSingle() { this.one = 1; return this; }
  then(ok) { const rows = this.w ? [] : db[this.t].filter(r => this.f.every(f => f(r))); return Promise.resolve({ data: this.one ? rows[0] || null : rows, error: null }).then(ok); } }
for (const m of ['select', 'order', 'limit', 'range', 'gt', 'gte', 'lt', 'lte', 'or']) Q.prototype[m] = function () { return this; };
for (const m of ['delete', 'upsert', 'update']) Q.prototype[m] = function () { this.w = 1; return this; };
const sent = []; let handler;
new Function('Deno', 'webpush', 'createClient', code)({ serve: h => { handler = h; }, env: { get: () => 'x' } }, { setVapidDetails() {}, sendNotification: async (d, p) => sent.push([d.endpoint, JSON.parse(p)]) },
  () => ({ from: t => new Q(t), rpc: async () => ({ data: { notify_secret: 's', vapid_public: 'a', vapid_private: 'b' } }) }));
const res = await handler(new Request('https://x/', { method: 'POST', headers: { 'x-notify-secret': 's' }, body: '{"action":"tick"}' })); assert.equal(res.status, 200, await res.text());
// a feeding schedule: each account hears only about studies of its own mode
const fed = u => sent.filter(x => x[0] === u && x[1].url.includes('n=rs:')).map(x => x[1].url.split('rs:')[1]); assert.deepEqual([fed('normal'), fed('tester')], [['sR'], ['sT']]);
for (let i = sent.length - 1; i >= 0; i--) if (sent[i][1].url.includes('n=rs:')) sent.splice(i, 1);
const got = u => sent.filter(x => x[0] === u).map(x => x[1].body + ' ' + x[1].url).sort();
assert.equal(got('normal').length, 2); assert.ok(got('normal').some(x => x.includes('rec:rR')) && got('normal').some(x => x.includes('feedback')));
assert.equal(got('tester').length, 2); assert.ok(got('tester').some(x => x.includes('rec:rT')) && got('tester').some(x => x.includes('test once')));
console.log('notify test mode OK');
