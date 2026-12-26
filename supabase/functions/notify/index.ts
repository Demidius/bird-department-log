// Push notifications for the bird department journal (see v2/js/notify.js, migration 20261206_notifications.sql).
// action 'tick'  — called every minute by pg_cron (header x-notify-secret = Vault 'notify_secret'; VAPID keys also in Vault, read via rpc notify_keys):
//   task reminders due now (task subscriptions and the «tasks» option of animal / enclosure subscriptions), one-time reminders,
//   queued changes (new record, card / record edited, new comment). Each user gets them only on their own enabled devices,
//   never about their own changes, and nothing while the account's «Urlop od powiadomień» lasts (notify_pause). Times are Europe/Warsaw.
// action 'test'  — a signed-in user (JWT) sends a test notification to one of their own devices.
// The task rules mirror the app (model.js activeTreatments / activeWatches, feeding.js feedingPlans, schedule.js times — one time
// for every frequency except 2× / 3× a day and «several times a day»; a task due only on some days uses it only then).
// Regular procedures (plans.js plOccs / plTasks): one reminder at the chosen time on a one-day task's day, on the first and the last day
// of a period, and every day while overdue (the last 3 overdue occurrences), while some of its animals are still to do.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import webpush from "npm:web-push@3.6.7";

const TZ = "Europe/Warsaw", DAY = 864e5, WINDOW = 10 * 60000;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });
// deno-lint-ignore no-explicit-any
type Row = Record<string, any>;
type Lang = "pl" | "ru" | "en";
const L = (lang: Lang, pl: string, ru: string, en: string) => lang === "ru" ? ru : lang === "en" ? en : pl;
const key = (s: unknown) => String(s ?? "").trim().toLowerCase();
const cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + "…" : s;

/* ---------- Warsaw time ---------- */
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const parts = (ms: number) => { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute }; };
const wall = (y: number, m: number, d: number, h = 0, mi = 0) => { // Warsaw wall time → epoch ms
  const guess = Date.UTC(y, m - 1, d, h, mi), q = parts(guess), off = Date.UTC(q.y, q.m - 1, q.d, q.h, q.mi) - guess;
  const t = guess - off, q2 = parts(t), off2 = Date.UTC(q2.y, q2.m - 1, q2.d, q2.h, q2.mi) - t;
  return guess - off2;
};
const midnight = (ms: number) => { const p = parts(ms); return wall(p.y, p.m, p.d); };
const addDays = (ms: number, n: number) => { const p = parts(ms + 12 * 3600e3); const d = new Date(Date.UTC(p.y, p.m - 1, p.d + n)); return wall(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()); };
const ymd = (ms: number) => { const p = parts(ms); return `${p.y}-${String(p.m).padStart(2, "0")}-${String(p.d).padStart(2, "0")}`; };
const atTime = (day0: number, t: string) => { const p = parts(day0 + 12 * 3600e3), [h, mi] = t.split(":").map(Number); return wall(p.y, p.m, p.d, h, mi); };
const isTime = (t: unknown) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t);

/* ---------- labels ---------- */
const KIND: Record<string, [string, string, string]> = {
  injury: ["Uraz / objaw", "Травма / симптом", "Injury / symptom"], tstart: ["Nowe zlecenie", "Новое назначение", "New prescription"],
  tdose: ["Podanie leku", "Подача лекарства", "Medication given"], tend: ["Koniec leczenia", "Конец лечения", "Treatment ended"],
  proc: ["Zabieg", "Процедура", "Procedure"], weigh: ["Ważenie", "Взвешивание", "Weighing"],
  plan: ["Zadanie okresowe", "Регулярная процедура", "Regular procedure"], plan_x: ["Zadanie okresowe — zmiana", "Регулярная процедура — изменение", "Regular procedure — change"],
  exq: ["Jeszcze nie nastąpiło", "Ещё не произошло", "Not yet happened"], fed: ["Karmienie", "Кормление", "Feeding"], obs: ["Zachowanie / notatka", "Поведение / заметка", "Behaviour / note"],
  watch: ["Pod obserwacją", "На наблюдении", "Under observation"], wend: ["Koniec obserwacji", "Конец наблюдения", "Observation ended"],
  score: ["Ocena", "Оценка", "Score"], mate: ["Kopulacja", "Копуляция", "Mating"], lay: ["Jajo", "Яйцо", "Egg"],
  incub: ["Wysiadywanie", "Насиживание", "Incubation"], hatch: ["Wyklucie", "Выклев", "Hatching"], fledge: ["Opuszczenie gniazda", "Выход из гнезда", "Fledging"],
  birth: ["Poród", "Роды", "Birth"], expo: ["Przeniesienie", "Перемещение", "Transfer"], diet: ["Dieta", "Диета", "Diet"],
  env: ["Woliera / środowisko", "Вольер / среда", "Enclosure / environment"], enr: ["Trening / wzbogacenie", "Тренинг / обогащение", "Training / enrichment"],
  leave: ["Wyjście ze stanu", "Выбытие", "Departure"], arrive: ["Przybycie", "Поступление", "Arrival"], dept: ["Notatka", "Заметка", "Note"],
  temp: ["Temperatura", "Температура", "Temperature"], feed: ["Dodatkowe karmienie", "Дополнительное кормление", "Supplemental feeding"],
  hnote: ["Notatka", "Заметка", "Note"], onote: ["Notatka", "Заметка", "Note"], bnote: ["Notatka", "Заметка", "Note"], knote: ["Notatka", "Заметка", "Note"],
  euth: ["Wniosek o eutanazję", "Заявка на эвтаназию", "Euthanasia request"], euth_x: ["Wniosek o eutanazję — zmiana", "Заявка на эвтаназию — изменение", "Euthanasia request — change"],
  feed_given: ["Podano dodatkowy pokarm", "Дополнительный корм подан", "Supplemental feed given"], feed_end: ["Zakończono dodatkowe karmienie", "Дополнительное кормление завершено", "Supplemental feeding ended"],
};
const kindName = (lang: Lang, k: string) => { const v = KIND[k] || KIND.obs; return L(lang, v[0], v[1], v[2]); };

/* ---------- data ---------- */
type Rec = { id: string; k: string; bird: string; dep: string; at: number; f: Row; note: string; sp: string | null; by: string | null };
const toRec = (r: Row): Rec => ({ id: r.id, k: (r.f && r.f.k) || r.type, bird: r.bird || "", dep: r.department || "ptaszarnia", at: Date.parse(r.event_at || r.created_at), f: r.f || {}, note: r.note || "", sp: r.species_id, by: r.created_by });
type World = { recs: Rec[]; byId: Map<string, Rec>; an: Row[]; pl: Row[]; sp: Map<string, Row>; prof: Map<string, Row>; now: number; t0: number };

const FREQ_N = [1, 2, 3, 0.5, 0];
const sameSubject = (w: World, r: Rec) => w.recs.filter((x) => x.dep === r.dep && key(x.bird) === key(r.bird));
const gone = (w: World, name: string) => { const a = w.an.find((x) => key(x.name) === key(name)); return !!(a && a.status === "out"); };
type Slot = { t: string; done: boolean };
type Task = { r: Rec; kind: "tstart" | "watch" | "feed" | "plan" | "euth"; slots: Slot[] | null; dueToday: boolean; daily: boolean; note?: (lang: Lang) => string }; // slots null: no set times; daily false: due only on some days

// a prescription can start later (f.from = 'YYYY-MM-DD', the first dose day; v2/js/rxstart.js): nothing before that day, days counted from it
const rxStart = (r: Rec) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(r.f.from || "")); return m ? wall(+m[1], +m[2], +m[3]) : null; };
function treatment(w: World, r: Rec): Task | null {
  if (gone(w, r.bird)) return null;
  const s0 = rxStart(r); if (s0 && s0 > w.t0) return null;
  const later = sameSubject(w, r).filter((x) => x.at > r.at);
  if (later.some((x) => x.k === "tend" || (x.k === "tstart" && (!r.f.drug || key(x.f.drug) === key(r.f.drug))))) return null;
  const end = r.f.until ? Date.parse(r.f.until) + DAY : r.f.days ? addDays(s0 ?? midnight(r.at), r.f.days) : null;
  if (end && end <= w.t0) return null;
  const doses = later.filter((x) => x.k === "tdose" && (!r.f.drug || !x.f.drug || key(x.f.drug) === key(r.f.drug)));
  const todays = doses.filter((x) => x.at >= w.t0).length, per = r.f.freq != null ? FREQ_N[r.f.freq] ?? 1 : 1;
  const tm: string[] = Array.isArray(r.f.times) ? r.f.times.filter(isTime) : [];
  const dueToday = per >= 1 ? todays < per : per === 0.5 ? !doses.some((x) => x.at >= w.t0 - DAY) : per === 0 ? !doses.length : false;
  const slots = tm.length >= Math.max(1, per) ? tm.map((t, i) => ({ t, done: per >= 1 ? i < todays : !dueToday })) : null;
  return { r, kind: "tstart", slots, dueToday, daily: per >= 1 };
}
function observation(w: World, r: Rec): Task | null {
  if (gone(w, r.bird)) return null;
  const subj = sameSubject(w, r);
  if (subj.some((x) => x.k === "wend" && x.at > r.at && (!x.f.of || x.f.of === r.id))) return null;
  const n = [3, 7, 14, 0][r.f.until ?? 3] || 0, end = n ? midnight(r.at) + n * DAY : null;
  if (end && end <= w.t0) return null;
  const scores = subj.filter((x) => x.k === "score" && x.at >= r.at &&
    (x.f.of ? x.f.of === r.id : !x.f.scales && !r.f.scales)).sort((a, b) => a.at - b.at), todays = scores.filter((x) => x.at >= w.t0).length;
  const fq = r.f.freq ?? 3, per = fq === 0 ? 3 : 1, every = fq === 4 ? 2 : fq === 5 ? 7 : 1;
  const last = scores.length ? scores[scores.length - 1].at : r.at - every * DAY;
  // chosen days (v2/js/watchdays.js): freq 6 — f.wd weekdays (Monday = 0), freq 7 — f.md days of the month (past the month's end → its last day)
  const chosen = fq === 6 || fq === 7, tp = parts(w.t0 + 12 * 3600e3), wdNow = (new Date(Date.UTC(tp.y, tp.m - 1, tp.d)).getUTCDay() + 6) % 7, lastDay = new Date(Date.UTC(tp.y, tp.m, 0)).getUTCDate();
  const onDay = fq === 6 ? (Array.isArray(r.f.wd) ? r.f.wd : []).includes(wdNow) : fq === 7 ? (Array.isArray(r.f.md) ? r.f.md : []).some((x: number) => Math.min(+x, lastDay) === tp.d) : true;
  const dueToday = chosen ? onDay && todays < 1 : every > 1 ? w.t0 - midnight(last) >= every * DAY : todays < per;
  const tm: string[] = Array.isArray(r.f.times) ? r.f.times.filter(isTime) : [];
  return { r, kind: "watch", slots: tm.length >= per ? tm.map((t, i) => ({ t, done: every > 1 || chosen ? !dueToday : i < todays })) : null, dueToday, daily: every === 1 && !chosen };
}
const feedTimes = (r: Rec): string[] => Array.isArray(r.f.feedTimes) ? [...new Set(r.f.feedTimes.filter(isTime) as string[])].sort() : [];
const feedDuration = (r: Rec) => { const v = r.f.feedDuration; return (Number.isSafeInteger(v) && v > 0) || v === "open" ? v : r.k === "incub" ? "incub" : "open"; };
function feedingPlans(w: World): Rec[] {
  const latest = new Map<string, Rec>(), hatch = new Map<string, number>(), stopped = new Set<string>(), separate: Rec[] = [];
  for (const r of w.recs) {
    if (r.at > w.now) continue;
    const s = key(r.bird);
    if (r.k === "incub") { if (!latest.has(s) || latest.get(s)!.at <= r.at) latest.set(s, r); if (feedDuration(r) !== "incub") separate.push(r); }
    else if (r.k === "hatch") for (const n of [r.bird, ...(Array.isArray(r.f.par) ? r.f.par : [])].map(key)) hatch.set(n, Math.max(hatch.get(n) ?? -Infinity, r.at));
    else if (r.k === "feed") separate.push(r);
    else if (r.k === "feed_end") stopped.add(r.f.feedPlan);
  }
  const inc = [...latest.values()].filter((r) => feedDuration(r) === "incub" && (hatch.get(key(r.bird)) ?? -Infinity) < r.at);
  return [...separate, ...inc].filter((r) => {
    if (stopped.has(r.id) || !feedTimes(r).length) return false;
    const d = feedDuration(r); if (typeof d === "number" && w.now >= addDays(midnight(r.at), d)) return false;
    return r.f.place ? w.pl.find((p) => key(p.name) === key(r.f.place))?.active !== false : !gone(w, r.bird);
  });
}
function feeding(w: World, r: Rec): Task {
  const day = ymd(w.now), given = new Set(w.recs.filter((x) => x.k === "feed_given" && x.f.feedPlan === r.id && x.f.feedDay === day).map((x) => x.f.feedTime));
  return { r, kind: "feed", slots: feedTimes(r).map((t) => ({ t, done: given.has(t) || atTime(w.t0, t) + 60000 <= r.at })), dueToday: true, daily: true };
}
/* regular procedures: dates are 'YYYY-MM-DD' (Warsaw days), counted here as day numbers */
const dn = (s: unknown) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(String(s ?? "")); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY : NaN; };
const ds = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
const wdOf = (n: number) => (new Date(n * DAY).getUTCDay() + 6) % 7; // 0 = Monday
const monthStart = (n: number, add = 0) => { const d = new Date(n * DAY); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + add, 1) / DAY; };
type Occ = { key: string; from: number; to: number; day: boolean; skip: boolean };
function planOccs(w: World, p: Rec, today: number): Occ[] {
  const f = p.f, out: Occ[] = [], s0 = dn(f.s), start = Number.isFinite(s0) ? s0 : dn(ymd(p.at)), until = dn(f.until), last = Math.min(today, Number.isFinite(until) ? until : Infinity), lo = today - 60;
  if (f.pm === 0) { const d = dn(f.d); if (d <= today) out.push({ key: f.d, from: d, to: d, day: true, skip: false }); }
  else if (f.pm === 1) { const a = dn(f.from), b = dn(f.to); if (a <= today) out.push({ key: f.from, from: a, to: b, day: false, skip: false }); }
  else if (f.pm === 2 || f.pm === 3) {
    for (let t = Math.max(start, lo); t <= last; t++) {
      const d = new Date(t * DAY), dim = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
      if (f.pm === 2 ? (Array.isArray(f.wd) ? f.wd : []).includes(wdOf(t)) : d.getUTCDate() === Math.min(+f.md || 1, dim)) out.push({ key: ds(t), from: t, to: t, day: true, skip: false });
    }
  } else if (f.pm === 4) {
    const n = Math.max(1, +f.n || 1), mon = +f.unit === 1, w0 = start - wdOf(start), m0 = monthStart(start);
    for (let k = 0; k < 500; k++) {
      const a = mon ? monthStart(m0, k * n) : w0 + k * n * 7, b = mon ? monthStart(m0, (k + 1) * n) - 1 : a + n * 7 - 1;
      if (a > last) break; if (b < lo) continue;
      out.push({ key: ds(a), from: Math.max(a, start), to: b, day: false, skip: false });
    }
  }
  const xs = w.recs.filter((r) => r.k === "plan_x" && r.f.plan === p.id);
  for (const o of out) {
    const mv = xs.filter((r) => r.f.occ === o.key && r.f.act === "move").sort((a, b) => a.at - b.at).pop(); if (mv && Number.isFinite(dn(mv.f.to))) o.to = dn(mv.f.to);
    o.skip = xs.some((r) => r.f.occ === o.key && r.f.act === "skip");
  }
  return out;
}
const PLK: [string, string, string][] = [["Kąpiel", "Купание", "Bath"], ["Ważenie", "Взвешивание", "Weighing"], ["Inny zabieg", "Другая процедура", "Other procedure"], ["Karmienie", "Кормление", "Feeding"], ["Wypróżnienie", "Дефекация", "Defecation"]];
const planName = (lang: Lang, r: Rec) => r.f.pk === 2 && r.f.pname ? String(r.f.pname) : L(lang, ...(PLK[r.f.pk ?? 0] || PLK[0]));
// Calendar days in Warsaw. Delays affect this cycle only, never the deadline.
function stoolPlan(w: World, p: Rec, animals: Row[]): Task | null {
  const today = dn(ymd(w.now)), start = dn(p.f.s), n = Number(p.f.gap);
  const overdue = animals.filter(a => {
    if (a.department && a.department !== p.dep) return false;
    const rows = w.recs.filter(r => (r.k === "stool" || r.k === "stool_delay") &&
      r.dep === p.dep && key(r.bird) === key(a.name) && r.at <= w.now);
    const latest = (match: (r: Rec) => boolean) => rows.reduce<Rec | null>((best,r) =>
      match(r) && (!best || r.at > best.at) ? r : best, null);
    const last = latest(r => r.k === "stool" && dn(ymd(r.at)) >= start);
    const from = last ? dn(ymd(last.at)) : start;
    const due = p.f.gapUnit === 2 ? Math.min(monthStart(from,n) + from - monthStart(from), monthStart(from,n+1)-1)
      : from + n * (p.f.gapUnit === 1 ? 7 : 1);
    const delay = latest(r => r.k === "stool_delay" && r.f.parentPlan === p.id && r.f.cycle === (last?.id || "start"));
    return today > due && !(today < dn(delay?.f.to));
  });
  if (!overdue.length) return null;
  const names = overdue.map(a => a.name).join(", ");
  return {r:p, kind:"plan", slots:null, dueToday:true, daily:true,
    note: (lang: Lang) => L(lang, "Brak wpisu o wypróżnieniu", "Нет записи о дефекации", "No bowel movement recorded") + " · " + names};
}
function plan(w: World, p: Rec): Task | null {
  if (w.recs.some((r) => r.k === "plan_x" && r.f.plan === p.id && r.f.act === "end")) return null;
  const an = (Array.isArray(p.f.ani) ? p.f.ani : []).map((n: string) => w.an.find((a) => key(a.name) === key(n) && a.status !== "out")).filter(Boolean) as Row[];
  if (!an.length) return null;
  if (p.f.pk === 4) return stoolPlan(w,p,an);
  const today = dn(ymd(w.now)), required = p.f.pm === 4 && p.f.freqmode === 1 ? Math.max(1, Math.min(100, Math.floor(+p.f.times_per || 1))) : 1, todo = (o: Occ) => { const done = w.recs.filter((r) => r.f.plan === p.id && r.f.occ === o.key && r.k !== "plan_x"); return an.filter((a) => done.filter((r) => key(r.bird) === key(a.name)).length < required).length; };
  const list = planOccs(w, p, today).filter((o) => !o.skip && o.from <= today && todo(o) > 0);
  const late = list.filter((o) => o.to < today).slice(-3), now = list.find((o) => o.to >= today && (!o.day || o.to === today));
  const left = (n: number) => (lang: Lang) => an.length > 1 ? L(lang, `zostało ${n} z ${an.length}`, `осталось ${n} из ${an.length}`, `${n} of ${an.length} left`) : "";
  const say = (head: (lang: Lang) => string, n: number) => (lang: Lang) => [head(lang), left(n)(lang)].filter(Boolean).join(" · ");
  let note: ((lang: Lang) => string) | null = null;
  if (late.length) note = say((lang) => L(lang, "Termin minął", "Срок просрочен", "Overdue"), todo(late[late.length - 1]));
  else if (now && (now.day || now.from === today || now.to === today)) note = say((lang) => now.day ? L(lang, "Dziś", "Сегодня", "Today") : now.to === today ? L(lang, "Ostatni dzień", "Последний день", "Last day") : L(lang, `Do ${ds(now.to).slice(8)}.${ds(now.to).slice(5, 7)}`, `До ${ds(now.to).slice(8)}.${ds(now.to).slice(5, 7)}`, `Until ${ds(now.to).slice(8)}.${ds(now.to).slice(5, 7)}`), todo(now));
  return note ? { r: p, kind: "plan", slots: null, dueToday: true, daily: true, note } : null;
}
function liveTasks(w: World): Map<string, Task> {
  const out = new Map<string, Task>();
  for (const r of w.recs) {
    const t = r.k === "tstart" ? treatment(w, r) : r.k === "watch" ? observation(w, r) : r.k === "plan" ? plan(w, r) : r.k === "euth" ? euthanasia(w, r) : null;
    if (t) out.set(r.id, t);
  }
  for (const r of feedingPlans(w)) out.set(r.id, feeding(w, r));
  return out;
}
// «Wniosek o eutanazję» (v2/js/euth.js): every day from the day it was filed until it is done (any departure of the animal after it,
// or the card out) or cancelled (euth_x act 'cancel'); its day is the last euth_x 'move' (f.to) or f.day.
function euthanasia(w: World, r: Rec): Task | null {
  if (gone(w, r.bird)) return null;
  const xs = w.recs.filter((x) => x.k === "euth_x" && x.f.of === r.id).sort((a, b) => a.at - b.at);
  if (xs.some((x) => x.f.act === "cancel")) return null;
  if (w.recs.some((x) => x.k === "leave" && (x.f.euth === r.id || (x.dep === r.dep && key(x.bird) === key(r.bird) && x.at >= r.at)))) return null;
  const mv = xs.filter((x) => x.f.act === "move" && x.f.to).pop(), d = String((mv && mv.f.to) || r.f.day || ymd(r.at)), m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(d);
  const day = m ? wall(+m[1], +m[2], +m[3]) : midnight(r.at), dm = d.slice(8) + "." + d.slice(5, 7);
  const note = (lang: Lang) => day < w.t0 ? L(lang, `Termin minął (${dm})`, `Срок просрочен (${dm})`, `Overdue (${dm})`) : day === w.t0 ? L(lang, "Planowany dziś", "Запланировано на сегодня", "Planned for today") : L(lang, `Planowany dzień: ${dm}`, `Запланированный день: ${dm}`, `Planned day: ${dm}`);
  return { r, kind: "euth", slots: null, dueToday: true, daily: true, note };
}
const placeOf = (w: World, a: Row) => {
  const mv = w.recs.filter((x) => x.k === "expo" && key(x.bird) === key(a.name) && x.f.to && (!a.encl_at || x.at > Date.parse(a.encl_at))).sort((x, y) => y.at - x.at)[0];
  return mv ? mv.f.to : a.encl;
};
const residents = (w: World, p: Row) => w.an.filter((a) => a.status !== "out" && (a.department || "ptaszarnia") === (p.department || "ptaszarnia") && key(placeOf(w, a)) === key(p.name));
// a place record listing the ticked animals (f.ani) also counts for them; a record of one animal made from the place form (f.via) also counts for the place
const animalRec = (a: Row, r: Rec) => r.dep === (a.department || "ptaszarnia") && (r.f.place ? Array.isArray(r.f.ani) && r.f.ani.some((x: string) => key(x) === key(a.name)) : key(r.bird) === key(a.name) || (a.shared_history_ids || []).includes(r.id));
const placeRec = (w: World, p: Row, r: Rec) => r.dep === (p.department || "ptaszarnia") && (r.f.place ? key(r.f.place) === key(p.name) : key(r.f.via) === key(p.name) || residents(w, p).some((a) => key(a.name) === key(r.bird)));
function targetName(w: World, lang: Lang, k: string, id: string) {
  if (k === "an") return w.an.find((a) => a.id === id)?.name || "";
  if (k === "pl") return w.pl.find((p) => p.id === id)?.name || "";
  if (k === "sp") { const s = w.sp.get(id); return s ? L(lang, s.name_pl, s.name_ru, s.name_en) || s.name_pl || s.latin || "" : ""; }
  const r = w.byId.get(id); return r ? `${kindName(lang, r.k)} · ${r.f.place || r.bird}` : "";
}
const who = (w: World, id: string | null) => { const p = id ? w.prof.get(id) : null; return p ? p.display_name || p.login || "" : ""; };
const taskName = (lang: Lang, t: Task) => t.kind === "euth" ? kindName(lang, "euth") : t.kind === "plan" ? planName(lang, t.r) : t.kind === "tstart" ? t.r.f.drug || L(lang, "Leczenie", "Лечение", "Treatment") : t.kind === "watch" ? L(lang, "Obserwacja", "Наблюдение", "Observation") : L(lang, "Karmienie", "Кормление", "Feeding");

/* ---------- messages ---------- */
type Msg = { user: string; key?: string; url: string; text: (lang: Lang) => [string, string] };
function taskMsgs(w: World, user: string, subId: string, t: Task, lead: number, dailyAt: string, out: Msg[]) {
  const url = `./v2/?n=rec:${t.r.id}`, title = (lang: Lang) => `${taskName(lang, t)} · ${t.r.f.place || t.r.bird}`;
  if (t.slots) {
    for (const d of [0, 1]) for (const s of t.slots) {
      const day0 = d ? addDays(w.t0, 1) : w.t0, at = atTime(day0, s.t), fire = at - lead * 60000;
      if (fire > w.now || fire <= w.now - WINDOW || (d === 0 && s.done) || at < t.r.at || (!t.daily && d === 1)) continue;
      out.push({ user, key: `t|${subId}|${t.r.id}|${ymd(day0)}|${s.t}|${lead}`, url,
        text: (lang) => [title(lang), lead ? L(lang, `Za ${lead} min, o ${s.t}`, `Через ${lead} мин, в ${s.t}`, `In ${lead} min, at ${s.t}`) : L(lang, `Teraz, ${s.t}`, `Сейчас, ${s.t}`, `Now, ${s.t}`)] });
    }
  } else if (t.dueToday && isTime(dailyAt)) {
    const fire = atTime(w.t0, dailyAt);
    if (fire <= w.now && fire > w.now - WINDOW) out.push({ user, key: `t|${subId}|${t.r.id}|${ymd(w.t0)}|${dailyAt}`, url,
      text: (lang) => [title(lang), t.note ? t.note(lang) : L(lang, "Dziś jeszcze nie zrobione", "Сегодня ещё не сделано", "Not done yet today")] });
  }
}
function reminders(w: World, subs: Row[], tasks: Map<string, Task>): Msg[] {
  const out: Msg[] = [], direct = new Set(subs.filter((s) => s.kind === "task").map((s) => s.user_id + "|" + s.target));
  for (const s of subs) {
    const o = s.opts || {};
    if (s.kind === "task") { const t = tasks.get(s.target); if (t) taskMsgs(w, s.user_id, s.id, t, [0, 15, 30].includes(+o.lead) ? +o.lead : 0, o.at || "09:00", out); }
    else if ((s.kind === "an" || s.kind === "pl") && (o.ev || []).includes("task")) {
      const a = s.kind === "an" ? w.an.find((x) => x.id === s.target) : null, p = s.kind === "pl" ? w.pl.find((x) => x.id === s.target) : null;
      const names = new Set((a ? [a] : p ? residents(w, p) : []).map((x) => key(x.name)));
      for (const t of tasks.values()) {
        const dep = t.r.dep === ((a || p)!.department || "ptaszarnia"); // a regular procedure: its enclosure, or any of its animals
        const mine = t.kind === "plan" ? dep && ((!!p && !!t.r.f.place && key(t.r.f.place) === key(p.name)) || (Array.isArray(t.r.f.ani) ? t.r.f.ani : []).some((n: string) => names.has(key(n))))
          : t.r.f.place ? !!p && key(t.r.f.place) === key(p.name) : names.has(key(t.r.bird)) && dep;
        if (mine && !direct.has(s.user_id + "|" + t.r.id)) taskMsgs(w, s.user_id, s.id, t, 0, "09:00", out);
      }
    } else if (s.kind === "once") {
      const at = Date.parse(o.at), l = o.link;
      if (at <= w.now && at > w.now - 6 * 3600e3) out.push({ user: s.user_id, key: `o|${s.id}`, url: l && l.k && l.id ? `./v2/?n=${l.k}:${l.id}` : "./v2/",
        text: (lang) => { const nm = l ? targetName(w, lang, l.k, l.id) : "", by = s.created_by && s.created_by !== s.user_id ? w.prof.get(s.created_by) : null, who = by ? by.display_name || by.login || "" : "";
          return [L(lang, "Przypomnienie", "Напоминание", "Reminder") + (who ? L(lang, " od ", " от ", " from ") + who : ""), cut(String(o.text || ""), 180) + (nm ? " · " + nm : "")]; } });
    }
  }
  return out;
}
/* feeding schedule of a study (v2/js/studyplan.js rspSlots): the plans of a day add up; a time is done when an entry carries it (slot)
   or a feeding without a slot was given within 45 minutes of it (the nearest time only). One push per person for all animals of a time. */
type Study = { studies: Row[]; parts: Row[]; entries: Row[]; foods: Row[]; plans: Row[] };
function studyMsgs(w: World, S: Study): Msg[] {
  const G = new Map<string, { user: string; s: Row; t: string; lead: number; names: string[]; por: Set<string>; key: string }>();
  for (const s of S.studies) {
    if (s.status === "done") continue;
    const plans = S.plans.filter((x) => x.study_id === s.id); if (!plans.length) continue;
    for (const p of S.parts.filter((x) => x.study_id === s.id)) {
      const a = w.an.find((x) => x.id === p.animal_id); if (!a || a.status === "out") continue;
      const fed = S.entries.filter((e) => e.participant_id === p.id && e.given != null);
      for (const day0 of [w.t0, addDays(w.t0, 1)]) {
        const day = ymd(day0), on = plans.filter((x) => (!x.participant_id || x.participant_id === p.id) && day >= x.day_from && (!x.day_to || day <= x.day_to));
        const times = [...new Set(on.flatMap((x) => x.times as string[]).filter(isTime))].sort().map((t) => ({ t, at: atTime(day0, t) })); if (!times.length) continue;
        const done = new Set<string>();
        for (const e of fed) {
          if (e.slot) { if (String(e.slot).slice(0, 10) === day) done.add(String(e.slot).slice(11)); continue; }
          const at = Date.parse(e.at), o = times.reduce((b, x) => Math.abs(x.at - at) < Math.abs(b.at - at) ? x : b); if (Math.abs(o.at - at) <= 45 * 60000) done.add(o.t);
        }
        for (const x of on) for (const { t, at } of times) {
          const lead = +x.lead || 0, fire = at - lead * 60000;
          if (!x.times.includes(t) || done.has(t) || fire > w.now || fire <= w.now - WINDOW || at + 60000 <= Date.parse(x.created_at)) continue;
          const food = S.foods.find((f) => f.id === x.food_id), q = x.amounts ? x.amounts[x.times.indexOf(t)] : x.amount, por = [q != null ? `${Number(q)} ${s.unit}` : "", food?.name || ""].filter(Boolean).join(" · ");
          for (const user of new Set((x.remind || []) as string[])) {
            const k = `s|${s.id}|${user}|${day}|${t}|${lead}`, g = G.get(k) || { user, s, t, lead, names: [], por: new Set<string>(), key: k };
            if (!g.names.includes(p.animal_name || a.name)) g.names.push(p.animal_name || a.name); if (por) g.por.add(por); G.set(k, g);
          }
        }
      }
    }
  }
  return [...G.values()].map((g) => ({ user: g.user, key: g.key, url: `./v2/?n=rs:${g.s.id}`, text: (lang) => [
    cut(`${L(lang, "Pora karmić", "Пора кормить", "Time to feed")} · ${g.names.join(", ")}`, 120),
    cut([g.lead ? L(lang, `Za ${g.lead} min, o ${g.t}`, `Через ${g.lead} мин, в ${g.t}`, `In ${g.lead} min, at ${g.t}`) : L(lang, `Teraz, ${g.t}`, `Сейчас, ${g.t}`, `Now, ${g.t}`), ...g.por, g.s.name].join(" · "), 200)] as [string, string] }));
}
async function changes(w: World, db: Row, subs: Row[], events: Row[]): Promise<Msg[]> {
  const out: Msg[] = [], push = (s: Row, ev: Row, url: string, text: (lang: Lang) => [string, string]) => { if (s.user_id !== ev.actor) out.push({ user: s.user_id, key: `e|${ev.id}|${s.user_id}`, url, text }); };
  const has = (s: Row, e: string) => (s.opts?.ev || []).includes(e), batches = new Set<string>(); // records saved together for several animals: one push per subscription
  for (const ev of events) {
    if (ev.tbl === "records") {
      let r = w.byId.get(ev.row_id);
      if (!r) { const { data } = await db.from("records").select("*").eq("id", ev.row_id).maybeSingle(); if (!data || (data.department === "test") !== !!subs[0]?.test) continue; r = toRec(data); }
      const rr = r, url = `./v2/?n=rec:${rr.id}`, author = who(w, ev.actor || rr.by);
      if (ev.kind === "rec") {
        for (const s of subs) {
          if (!has(s, "rec")) continue;
          const a = s.kind === "an" ? w.an.find((x) => x.id === s.target) : null, p = s.kind === "pl" ? w.pl.find((x) => x.id === s.target) : null;
          if (!((a && animalRec(a, rr)) || (p && placeRec(w, p, rr)) || (s.kind === "sp" && rr.sp === s.target))) continue;
          if (rr.f.batch) { const bk = s.id + "|" + rr.f.batch; if (batches.has(bk)) continue; batches.add(bk); }
          push(s, ev, url, (lang) => [`${L(lang, "Nowy wpis", "Новая запись", "New record")} · ${targetName(w, lang, s.kind, s.target)}`, cut(`${kindName(lang, rr.k)}${rr.note ? ": " + rr.note : ""}${author ? " — " + author : ""}`, 200)]);
        }
      } else for (const s of subs) if (s.kind === "rec" && s.target === rr.id && has(s, "edit"))
        push(s, ev, url, (lang) => [`${L(lang, "Zmiana wpisu", "Изменение записи", "Record changed")} · ${rr.f.place || rr.bird}`, cut(`${kindName(lang, rr.k)}${author ? " — " + author : ""}`, 200)]);
    } else if (ev.tbl === "comments") {
      const { data: c } = await db.from("comments").select("record_id, body, created_by").eq("id", ev.row_id).maybeSingle(); if (!c) continue;
      const r = w.byId.get(c.record_id), author = who(w, c.created_by);
      for (const s of subs) if (s.kind === "rec" && s.target === c.record_id && has(s, "com"))
        push(s, ev, `./v2/?n=rec:${c.record_id}`, (lang) => [`${L(lang, "Nowy komentarz", "Новый комментарий", "New comment")}${r ? " · " + (r.f.place || r.bird) : ""}`, cut(`${author ? author + ": " : ""}${c.body || ""}`, 200)]);
    } else {
      const k = ({ collection: "an", enclosures: "pl", species: "sp" } as Record<string, string>)[ev.tbl]; if (!k) continue;
      for (const s of subs) if (s.kind === k && s.target === ev.row_id && has(s, "edit"))
        push(s, ev, `./v2/?n=${k}:${ev.row_id}`, (lang) => [`${L(lang, "Zmiana karty", "Изменение карточки", "Card changed")} · ${targetName(w, lang, k, ev.row_id)}`, L(lang, "Zmienił(a): ", "Изменил(а): ", "Changed by: ") + (who(w, ev.actor) || "—")]);
    }
  }
  return out;
}

// PostgREST returns at most 1000 rows per request
// deno-lint-ignore no-explicit-any
async function all(q: () => any): Promise<Row[]> {
  const out: Row[] = [];
  for (let i = 0; ; i += 1000) { const { data, error } = await q().range(i, i + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) return out; }
}

/* ---------- sending ---------- */
function feedbackMessages(alerts: Row[], prof: Map<string, Row>, now: number): Msg[] {
  const labels: Record<string, [string,string,string]> = {
    created:["Nowe zgłoszenie","Новое обращение","New feedback"],
    comment:["Nowy komentarz","Новый комментарий","New comment"],
    deleted:["Usunięto zgłoszenie","Обращение удалено","Feedback deleted"],
    new:["Do rozpatrzenia","Не рассмотрена","Pending review"],
    working:["W trakcie","В работе","In progress"],
    done:["Zrealizowane","Исполнена","Completed"],
    rejected:["Odrzucone","Отклонена","Rejected"]
  };
  return alerts.flatMap((a): Msg[] => {
    const p = prof.get(a.user_id), label = labels[a.action];
    if (!p?.active || (a.global_only && p.role !== "admin") || !label || Date.parse(a.created_at)<now-3600000) return [];
    return [{user:a.user_id, key:"feedback|"+a.id, url:"./?n=feedback:"+(a.action==="deleted"?"":a.task_id),
      text: lang => [L(lang,"Zgłoszenia","Обращения","Feedback")+" · ZooJournal", L(lang,...label)+" · #"+a.task_id.slice(0,6)]}];
  });
}

async function send(db: Row, devices: Row[], msgs: Msg[]) {
  let sent = 0;
  const dead = new Set<string>();
  for (const m of msgs) {
    for (const d of devices.filter((x) => x.user_id === m.user && x.enabled && x.endpoint && x.keys && !dead.has(x.id))) {
      const [title, body] = m.text(d.lang), payload = JSON.stringify({ title, body, url: m.url, tag: m.key || undefined });
      try { await webpush.sendNotification({ endpoint: d.endpoint, keys: d.keys }, payload, { TTL: 3600, urgency: "high" }); sent++; }
      catch (e) { const code = (e as Row)?.statusCode; console.log("push failed", code, String((e as Row)?.body || e).slice(0, 200)); if (code === 404 || code === 410) dead.add(d.id); }
    }
  }
  if (dead.size) await db.from("push_devices").update({ endpoint: null, keys: null, enabled: false }).in("id", [...dead]);
  return sent;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: keys } = await db.rpc("notify_keys"); // Vault: notify_secret, vapid_public, vapid_private
    if (!keys?.vapid_public || !keys?.vapid_private || !keys?.notify_secret) return json({ error: "not_configured" }, 500);
    webpush.setVapidDetails("https://demidius.github.io/bird-department-log/", keys.vapid_public, keys.vapid_private);
    const body = await req.json().catch(() => ({}));

    if (body.action === "test") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = jwt ? await db.auth.getUser(jwt) : { data: null };
      if (!u?.user) return json({ error: "unauthorized" }, 401);
      const { data: dev } = await db.from("push_devices").select("*").eq("user_id", u.user.id).eq("id", String(body.device || ""));
      const sent = await send(db, dev || [], [{ user: u.user.id, url: "./v2/?n=ntf:", text: (lang) => [L(lang, "Powiadomienie próbne", "Пробное уведомление", "Test notification"), L(lang, "Powiadomienia na tym urządzeniu działają", "Уведомления на этом устройстве работают", "Notifications work on this device")] }]);
      return json({ sent });
    }

    if (req.headers.get("x-notify-secret") !== keys.notify_secret) return json({ error: "unauthorized" }, 401);
    const now = Date.now();
    const [{ data: subs }, { data: events }, feedback, planned] = await Promise.all([
      db.from("notify_subs").select("*"),
      db.from("notify_events").select("*").order("id").limit(500),
      db.from("feedback_alerts").select("*").order("id").limit(500),
      db.from("study_plans").select("*").lte("day_from", ymd(now + DAY)).or(`day_to.is.null,day_to.gte.${ymd(now)}`),
    ]);
    if (planned.error) console.error("study_plans", planned.error.message);
    const plans: Row[] = planned.data || [], reminded = plans.flatMap((p: Row) => p.remind || []);
    const alerts: Row[] = feedback.data || [];
    if (!subs) throw new Error("Cannot read subscriptions");
    if (!subs.length && !alerts.length && !reminded.length) { if (events?.length) await db.from("notify_events").delete().lte("id", events[events.length - 1].id); return json({ sent: 0 }); }
    const users = [...new Set([...[...subs, ...alerts].map((s: Row) => s.user_id), ...reminded])];
    const [{ data: devices }, prof, recs, an, pl, sp] = await Promise.all([
      db.from("push_devices").select("*").in("user_id", users).eq("enabled", true),
      all(() => db.from("profiles").select("id, login, display_name, active, role, departments, test_mode").order("id")),
      all(() => db.from("records").select("id, type, bird, department, event_at, created_at, f, note, species_id, created_by").or(`event_at.gte.${new Date(now - 400 * DAY).toISOString()},f->>pk.eq.4,f->>k.in.(stool,stool_delay,plan_x)`).order("event_at").order("id")),
      all(() => db.from("collection").select("id, name, status, department, encl, encl_at, shared_history_ids").order("id")),
      all(() => db.from("enclosures").select("id, name, department, active").order("id")),
      all(() => db.from("species").select("id, name_pl, name_ru, name_en, latin").order("id")),
    ]);
    const ids = [...new Set(plans.map((p: Row) => p.study_id))], none = Promise.resolve([] as Row[]);
    const [studies, parts_, foods, entries] = !reminded.length ? await Promise.all([none, none, none, none]) : await Promise.all([
      all(() => db.from("studies").select("id, name, unit, status, department").in("id", ids).eq("status", "active").order("id")),
      all(() => db.from("study_animals").select("id, study_id, animal_id, animal_name").in("study_id", ids).order("id")),
      all(() => db.from("study_foods").select("id, name").in("study_id", ids).order("id")),
      all(() => db.from("study_entries").select("id, participant_id, at, given, slot").in("study_id", ids).gte("at", new Date(now - 2 * DAY).toISOString()).order("id")),
    ]);
    const profMap = new Map<string, Row>(prof.map((p: Row) => [p.id, p]));
    // only active accounts, and only what their departments let them see
    const sees = (u: string, dep: string) => { const p = profMap.get(u); if (p?.test_mode || dep === "test") return !!p?.active && !!p.test_mode && dep === "test"; return !!p?.active && (p.departments || ["ptaszarnia"]).includes(dep || "ptaszarnia"); };
    // the test department (migration 20261222) is a world of its own: names may repeat there, and an account hears only about its current mode
    const world = (test: boolean): World => { const own = (x: Row) => (x.department === "test") === test, R = recs.filter(own).map(toRec);
      return { recs: R, byId: new Map(R.map((r) => [r.id, r])), an: an.filter(own), pl: pl.filter(own), sp: new Map(sp.map((s: Row) => [s.id, s])), prof: profMap, now, t0: midnight(now) }; };
    const visible = (w: World) => (m: Msg) => {
      const q = new URL(m.url, "https://x/").searchParams.get("n") || "", [k, id] = q.split(":");
      if (k === "rec") { const r = w.byId.get(id); return !r || sees(m.user, r.dep); }
      if (k === "an") { const a = w.an.find((x) => x.id === id); return !a || sees(m.user, a.department); }
      if (k === "pl") { const p = w.pl.find((x) => x.id === id); return !p || sees(m.user, p.department); }
      if (k === "rs") { const s = studies.find((x) => x.id === id); return !!s && sees(m.user, s.department); }
      return !!profMap.get(m.user)?.active;
    };
    // «Urlop od powiadomień» (notify_pause): nothing to an account while its pause lasts
    const { data: pauses } = await db.from("notify_pause").select("user_id, until").gt("until", new Date(now).toISOString());
    const paused = new Set((pauses || []).map((x: Row) => x.user_id));
    const msgs: Msg[] = feedbackMessages(alerts, profMap, now).filter((m) => !profMap.get(m.user)?.test_mode);
    for (const test of [false, true]) {
      const w = world(test), own = subs.filter((s: Row) => !!s.test === test && !!profMap.get(s.user_id)?.test_mode === test);
      if (plans.length) msgs.push(...studyMsgs(w, { studies: studies.filter((s) => (s.department === "test") === test), parts: parts_, foods, entries, plans }).filter(visible(w)));
      if (own.length) msgs.push(...[...reminders(w, own, liveTasks(w)), ...(events?.length ? await changes(w, db, own, events) : [])].filter(visible(w)));
    }
    for (let i = msgs.length - 1; i >= 0; i--) if (paused.has(msgs[i].user) || !profMap.get(msgs[i].user)?.active) msgs.splice(i, 1);
    // already sent (a minute can be retried)
    const sentKeys = msgs.map((m) => m.key!).filter(Boolean), done = new Set<string>();
    for (let i = 0; i < sentKeys.length; i += 200) { const { data } = await db.from("notify_sent").select("key").in("key", sentKeys.slice(i, i + 200)); (data || []).forEach((x: Row) => done.add(x.key)); }
    const fresh = msgs.filter((m) => !m.key || !done.has(m.key));
    if (fresh.length) await db.from("notify_sent").upsert(fresh.filter((m) => m.key).map((m) => ({ key: m.key })), { ignoreDuplicates: true });
    const sent = await send(db, devices || [], fresh);
    if (events?.length) await db.from("notify_events").delete().lte("id", events[events.length - 1].id);
    if (alerts.length) await db.from("feedback_alerts").delete().in("id", alerts.map(a => a.id));
    // housekeeping
    await db.from("notify_sent").delete().lt("sent_at", new Date(now - 3 * DAY).toISOString());
    const oldOnce = subs.filter((s: Row) => s.kind === "once" && Date.parse(s.opts?.at) < now - 7 * DAY).map((s: Row) => s.id);
    if (oldOnce.length) await db.from("notify_subs").delete().in("id", oldOnce);
    return json({ msgs: fresh.length, sent });
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
