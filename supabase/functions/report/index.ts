// E-mail reports of the bird department journal (v2/js/reports.js, table public.report_subs, migration 20261212_report_subs.sql).
// action 'tick' — pg_cron every hour (header x-notify-secret = Vault 'notify_secret', read via rpc notify_keys): each active report
//   whose hour (and weekday / day of the month) is now in Europe/Warsaw gets the records of the finished period:
//   day — yesterday, week — the last 7 days, month — since the same day of the previous month (up to today 00:00).
// action 'test' — a signed-in admin (JWT) sends one report now (same period), the subject starts with «[test]».
// Mail: OVH_REPORT_PASSWORD enables Zimbra. Scheduled reports can use Gmail if OVH preflight fails.
// Records are read with the service role but only of the report's departments and types; the text is escaped.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import nodemailer from "npm:nodemailer@6.9.16";

const TZ = "Europe/Warsaw", DAY = 864e5, SITE = "https://zoojournal.pl/", MAX_ROWS = 400;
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
const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/* ---------- Warsaw time ---------- */
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const parts = (ms: number) => { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute }; };
const wall = (y: number, m: number, d: number, h = 0, mi = 0) => { // Warsaw wall time → epoch ms
  const guess = Date.UTC(y, m - 1, d, h, mi), q = parts(guess), off = Date.UTC(q.y, q.m - 1, q.d, q.h, q.mi) - guess;
  const t = guess - off, q2 = parts(t), off2 = Date.UTC(q2.y, q2.m - 1, q2.d, q2.h, q2.mi) - t;
  return guess - off2;
};
const midnight = (ms: number) => { const p = parts(ms); return wall(p.y, p.m, p.d); };
const dmy = (ms: number) => { const p = parts(ms); return `${String(p.d).padStart(2, "0")}.${String(p.m).padStart(2, "0")}.${p.y}`; };
const hm = (ms: number) => { const p = parts(ms); return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`; };
const weekday = (ms: number) => { const p = parts(ms); return (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7; }; // 0 = Monday
function period(r: Row, now: number) {
  const end = midnight(now), e = parts(end);
  const start = r.freq === "week" ? wall(e.y, e.m, e.d - 7) : r.freq === "month" ? wall(e.y, e.m - 1, e.d) : wall(e.y, e.m, e.d - 1);
  return { start, end };
}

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
  leave: ["Wyjście ze stanu", "Выбытие", "Departure"], arrive: ["Przybycie", "Поступление", "Arrival"], dept: ["Wolny wpis", "Свободная запись", "Free note"],
  temp: ["Temperatura", "Температура", "Temperature"], feed: ["Dodatkowe karmienie", "Дополнительное кормление", "Supplemental feeding"],
  feed_given: ["Podano dodatkowy pokarm", "Дополнительный корм подан", "Supplemental feed given"], feed_end: ["Zakończono dodatkowe karmienie", "Дополнительное кормление завершено", "Supplemental feeding ended"],
};
const kindName = (lang: Lang, k: string) => { const v = KIND[k] || KIND.obs; return L(lang, v[0], v[1], v[2]); };
// types of the report (v2/js/reports.js RP_TYPES; the journal groups of model.js KINDS, arrivals / departures and feeding apart)
const GROUP: Record<string, string> = {
  injury: "health", tstart: "health", tdose: "health", tend: "health", proc: "health", weigh: "health", plan: "health",
  obs: "obs", watch: "obs", wend: "obs", score: "obs",
  mate: "breed", lay: "breed", incub: "breed", hatch: "breed", fledge: "breed", birth: "breed", exq: "breed",
  expo: "keep", env: "keep", enr: "keep", temp: "keep", plan_x: "keep", dept: "dept",
};
const typeOf = (k: string) => ["arrive", "leave"].includes(k) ? "move" : ["fed", "feed", "feed_given", "feed_end", "diet"].includes(k) ? "feed" : GROUP[k] || "obs";
const TYPES: [string, [string, string, string]][] = [
  ["health", ["Zdrowie i leczenie", "Здоровье и лечение", "Health and treatment"]], ["move", ["Przybycia i wyjścia ze stanu", "Поступления и выбытия", "Arrivals and departures"]],
  ["obs", ["Obserwacje", "Наблюдения", "Observations"]], ["breed", ["Rozród", "Размножение", "Breeding"]], ["feed", ["Karmienie i dieta", "Кормление и диета", "Feeding and diet"]],
  ["keep", ["Utrzymanie i przeniesienia", "Содержание и перемещения", "Care and transfers"]], ["dept", ["Wpisy działu", "Записи отдела", "Department notes"]],
];
const depName = (lang: Lang, d: string) => d === "cites" ? "CITES" : L(lang, "Ptaszarnia", "Птичник", "Bird House");
const ATE = ["0%", "25%", "50%", "75%", "100%"];
function detail(r: Row): string {
  const f = r.f || {}, k = r.k, x: string[] = [];
  if (f.drug) x.push([f.drug, f.dose].filter(Boolean).join(" "));
  if (f.w != null && f.w !== "") x.push(`${f.w} ${f.wu || "kg"}`);
  if (k === "score" && f.v) x.push(`${f.v}/5`);
  if (k === "fed") { if (f.food) x.push(String(f.food) + (f.fqty ? (f.fqu === "szt" ? ` ×${f.fqty}` : ` ${f.fqty} ${f.fqu === "kg" ? "kg" : "g"}`) : "")); if (ATE[f.ate]) x.push(ATE[f.ate]); }
  if (k === "expo" && (f.from || f.to)) x.push(`${f.from || "?"} → ${f.to || "?"}`);
  if (["lay", "hatch", "fledge", "birth"].includes(k) && f.n) x.push(`×${f.n}`);
  if (k === "arrive" && f.org) x.push(String(f.org));
  if ((k === "temp" || (k === "dept" && f.kind === 5)) && f.t != null) x.push(`${f.t} °C`);
  if (k === "plan" && f.pname) x.push(String(f.pname));
  return x.join(" · ");
}

/* ---------- the letter ---------- */
type Built = { subject: string; html: string; text: string; count: number };
function build(sub: Row, recs: Row[], prof: Map<string, Row>, start: number, end: number, test: boolean): Built {
  const lang = (sub.lang || "pl") as Lang, multiDay = end - start > DAY + 3600e3, deps: string[] = sub.departments || [];
  const span = multiDay ? `${dmy(start)} – ${dmy(end - 1)}` : dmy(start);
  const title = L(lang, "ZooJournal — raport", "ZooJournal — отчёт", "ZooJournal — report");
  const subject = `${test ? "[test] " : ""}${title} · ${span}`;
  const who = (id: string | null) => { const p = id ? prof.get(id) : null; return p ? p.display_name || p.login || "" : ""; };
  const shown = recs.slice(0, MAX_ROWS), more = recs.length - shown.length;
  const counts = TYPES.filter(([k]) => (sub.kinds || []).includes(k)).map(([k, n]) => [L(lang, ...n), recs.filter((r) => typeOf(r.k) === k).length] as [string, number]);
  const th = "text-align:left;padding:6px 8px;font:600 12px Arial,sans-serif;color:#5a6660;border-bottom:1px solid #dfe5e1";
  const td = "padding:6px 8px;font:13px Arial,sans-serif;color:#1c2420;border-bottom:1px solid #eef1ef;vertical-align:top";
  let html = `<div style="max-width:760px;margin:0 auto;font-family:Arial,sans-serif;color:#1c2420">
<h1 style="font-size:20px;margin:0 0 4px">${esc(title)}</h1>
<p style="margin:0 0 4px;color:#5a6660">${esc(span)} · ${esc(deps.map((d) => depName(lang, d)).join(", "))}</p>
<p style="margin:0 0 14px;color:#5a6660">${counts.map(([n, c]) => `${esc(n)}: <b>${c}</b>`).join(" · ")}</p>`;
  let text = `${title}\n${span} · ${deps.map((d) => depName(lang, d)).join(", ")}\n${counts.map(([n, c]) => `${n}: ${c}`).join(" · ")}\n`;
  if (!recs.length) {
    const none = L(lang, "Brak wpisów w tym okresie.", "За этот период записей нет.", "No records in this period.");
    html += `<p>${esc(none)}</p>`; text += `\n${none}\n`;
  }
  for (const d of deps) for (const [k, n] of TYPES) {
    if (!(sub.kinds || []).includes(k)) continue;
    const rows = shown.filter((r) => r.dep === d && typeOf(r.k) === k); if (!rows.length) continue;
    const h = (deps.length > 1 ? depName(lang, d) + " · " : "") + L(lang, ...n);
    html += `<h2 style="font-size:15px;margin:18px 0 6px">${esc(h)} <span style="color:#5a6660;font-weight:400">(${rows.length})</span></h2>
<table style="width:100%;border-collapse:collapse"><tr><th style="${th}">${esc(L(lang, "Kiedy", "Когда", "When"))}</th><th style="${th}">${esc(L(lang, "Kto / gdzie", "Кто / где", "Who / where"))}</th><th style="${th}">${esc(L(lang, "Wpis", "Запись", "Record"))}</th><th style="${th}">${esc(L(lang, "Autor", "Автор", "Author"))}</th></tr>`;
    text += `\n== ${h} (${rows.length}) ==\n`;
    for (const r of rows) {
      const when = (multiDay ? dmy(r.at) + " " : "") + hm(r.at), subj = r.f.place || r.bird || "", what = kindName(lang, r.k), det = detail(r), a = who(r.by);
      html += `<tr><td style="${td};white-space:nowrap">${esc(when)}</td><td style="${td}">${esc(subj)}</td><td style="${td}"><a href="${SITE}?n=rec:${encodeURIComponent(r.id)}" style="color:#1c6b57;text-decoration:none"><b>${esc(what)}</b></a>${det ? `<br><span style="color:#3c4742">${esc(det)}</span>` : ""}${r.note ? `<br><span style="color:#5a6660">${esc(r.note)}</span>` : ""}</td><td style="${td}">${esc(a)}</td></tr>`;
      text += `${when} · ${subj} · ${what}${det ? " · " + det : ""}${r.note ? " — " + r.note : ""}${a ? " (" + a + ")" : ""}\n`;
    }
    html += `</table>`;
  }
  if (more > 0) { const m = L(lang, `…i jeszcze ${more} wpisów — w dzienniku.`, `…и ещё ${more} записей — в журнале.`, `…and ${more} more records — in the journal.`); html += `<p>${esc(m)}</p>`; text += `\n${m}\n`; }
  const foot = L(lang, "Raport wysyła się sam. Zmienić lub wyłączyć go może administrator: Więcej → Raporty e-mail.", "Отчёт приходит сам. Изменить или выключить его может администратор: Ещё → Отчёты на почту.", "This report is sent automatically. An administrator can change or turn it off: More → E-mail reports.");
  html += `<p style="margin-top:22px;font-size:12px;color:#5a6660">${esc(foot)} <a href="${SITE}" style="color:#1c6b57">${esc(SITE)}</a></p></div>`;
  text += `\n${foot}\n${SITE}\n`;
  return { subject, html, text, count: recs.length };
}

// deno-lint-ignore no-explicit-any
async function all(q: () => any): Promise<Row[]> {
  const out: Row[] = [];
  for (let i = 0; ; i += 1000) { const { data, error } = await q().range(i, i + 999); if (error) throw error; out.push(...(data || [])); if (!data || data.length < 1000) return out; }
}
async function recordsFor(db: Row, sub: Row, start: number, end: number): Promise<Row[]> {
  const rows = await all(() => db.from("records").select("id, type, bird, department, event_at, f, note, created_by")
    .in("department", sub.departments || []).gte("event_at", new Date(start).toISOString()).lt("event_at", new Date(end).toISOString()).order("event_at").order("id"));
  return rows.map((r) => ({ id: r.id, k: (r.f && r.f.k) || r.type, bird: r.bird || "", dep: r.department || "ptaszarnia", at: Date.parse(r.event_at), f: r.f || {}, note: r.note || "", by: r.created_by }))
    .filter((r) => (sub.kinds || []).includes(typeOf(r.k)));
}
async function mailer(test: boolean) {
  function transport(host: string, user: string, pass: string) {
    const tr = nodemailer.createTransport({
      host, port: 465, secure: true, auth: { user, pass },
      connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 20000,
    });
    const send = async (to: string, b: Built) => {
      await tr.sendMail({ from: `"ZooJournal" <${user}>`, to, subject: b.subject, text: b.text, html: b.html });
      console.log("report accepted", host);
    };
    return { tr, send };
  }

  const password = Deno.env.get("OVH_REPORT_PASSWORD");
  if (password) {
    const ovh = transport("smtp.mail.ovh.net", "raporty@zoojournal.pl", password);
    // An admin test must expose an OVH failure. Never retry after sendMail starts.
    if (test) return ovh.send;
    try {
      await ovh.tr.verify();
      return ovh.send;
    } catch {
      console.warn("OVH SMTP verification failed before delivery; checking Gmail fallback");
    }
  }
  const user = Deno.env.get("GMAIL_USER"), pass = Deno.env.get("GMAIL_APP_PASSWORD");
  if (!user || !pass) return null;
  return transport("smtp.gmail.com", user, pass.replace(/\s+/g, "")).send;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
    const body = await req.json().catch(() => ({}));
    const now = Date.now();
    const profiles = async () => new Map<string, Row>((await all(() => db.from("profiles").select("id, login, display_name").order("id"))).map((p: Row) => [p.id, p]));

    if (body.action === "test") {
      const jwt = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      const { data: u } = jwt ? await db.auth.getUser(jwt) : { data: null };
      if (!u?.user) return json({ error: "unauthorized" }, 401);
      const { data: me } = await db.from("profiles").select("role, active").eq("id", u.user.id).maybeSingle();
      if (!me || !me.active || me.role !== "admin") return json({ error: "forbidden" }, 403);
      const { data: sub } = await db.from("report_subs").select("*").eq("id", String(body.id || "")).maybeSingle();
      if (!sub) return json({ error: "not_found" }, 404);
      const send = await mailer(true);
      if (!send) return json({ error: "not_configured" }, 400);
      const { start, end } = period(sub, now), b = build(sub, await recordsFor(db, sub, start, end), await profiles(), start, end, true);
      try { await send(sub.email, b); } catch { console.log("test send failed"); return json({ error: "send_failed" }, 502); }
      return json({ ok: true, sent: 1, count: b.count });
    }

    const { data: keys } = await db.rpc("notify_keys");
    if (!keys?.notify_secret || req.headers.get("x-notify-secret") !== keys.notify_secret) return json({ error: "unauthorized" }, 401);
    const p = parts(now), wd = weekday(now);
    const { data: subs } = await db.from("report_subs").select("*").eq("active", true);
    const due = (subs || []).filter((s: Row) => s.hour === p.h && (s.freq === "day" || (s.freq === "week" && s.weekday === wd) || (s.freq === "month" && s.month_day === p.d))
      && !(s.last_sent && now - Date.parse(s.last_sent) < 20 * 3600e3));
    if (!due.length) return json({ sent: 0 });
    const send = await mailer(false);
    const prof = await profiles();
    let sent = 0;
    for (const s of due) {
      if (!send) { await db.from("report_subs").update({ last_error: "SMTP unavailable" }).eq("id", s.id); continue; }
      try {
        const { start, end } = period(s, now), b = build(s, await recordsFor(db, s, start, end), prof, start, end, false);
        await send(s.email, b); sent++;
        await db.from("report_subs").update({ last_sent: new Date(now).toISOString(), last_count: b.count, last_error: null }).eq("id", s.id);
      } catch {
        console.log("report failed", s.id);
        await db.from("report_subs").update({ last_error: "send failed" }).eq("id", s.id);
      }
    }
    return json({ sent });
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
