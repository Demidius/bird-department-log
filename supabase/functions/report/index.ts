// E-mail reports of the bird department journal (v2/js/reports.js, table public.report_subs, migration 20261212_report_subs.sql).
// action 'tick' — pg_cron every hour (header x-notify-secret = Vault 'notify_secret', read via rpc notify_keys): each active report
//   whose hour (and weekday / day of the month) is now in Europe/Warsaw gets the records of the finished period:
//   day — yesterday, week — the last 7 days, month — since the same day of the previous month (up to today 00:00).
// action 'test' — a signed-in admin (JWT) sends one report now (same period), the subject starts with «[test]».
// Mail: OVH_REPORT_PASSWORD enables Zimbra. Scheduled reports can use Gmail if OVH preflight fails.
// Records are read with the service role but only of the report's departments and types; the text is escaped.
import { createClient } from "npm:@supabase/supabase-js@2.119.0";
import { inventory, inventoryMail, inventoryExcel } from "./inventory.ts";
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
// Match the journal's animal key within the selected department. Never guess a
// card from a species, a ZIMS number, or an enclosure shared by several animals.
const nameKey = (name: string) => String(name || "").trim().toLowerCase();
const cardKey = (dep: string, name: string) => JSON.stringify([dep, nameKey(name)]);
function attachCards(rows: Row[], animals: Row[]) {
  const ids = new Map<string, string | null>();
  for (const animal of animals) {
    const key = cardKey(animal.department, animal.name);
    ids.set(key, ids.has(key) ? null : animal.id);
  }
  for (const r of rows) {
    if (!r.f.place && r.k !== "dept" && nameKey(r.bird)) r.card = ids.get(cardKey(r.dep, r.bird));
  }
}

const colors: Record<string, string> = {
  health: "#096853", obs: "#674590", move: "#90501b", breed: "#99557a",
  feed: "#586725", keep: "#245e84", dept: "#4b625d",
};

function build(sub: Row, recs: Row[], prof: Map<string, Row>, start: number, end: number, test: boolean): Built {
  const lang = (sub.lang || "pl") as Lang, multiDay = dmy(start) !== dmy(end - 1);
  const tr = (pl: string, ru: string, en: string) => L(lang, pl, ru, en);
  const span = multiDay ? `${dmy(start)} - ${dmy(end - 1)}` : dmy(start);
  const title = sub.freq === "month" ? tr("Raport miesięczny", "Рапорт за месяц", "Monthly report")
    : sub.freq === "week" ? tr("Raport tygodniowy", "Рапорт за неделю", "Weekly report")
    : tr("Raport dzienny", "Рапорт за день", "Daily report");
  const subject = `${test ? "[test] " : ""}ZooJournal - ${title} · ${span}`;
  const date = multiDay ? span : new Intl.DateTimeFormat(tr("pl-PL", "ru-RU", "en-GB"),
    { timeZone: TZ, dateStyle: "full" }).format(start).replace(/^./u, (c) => c.toUpperCase());
  const cardLabel = tr("Otwórz kartę zwierzęcia", "Перейти к карточке животного", "Open animal record");
  const author = (r: Row) => {
    const p = prof.get(r.by);
    return p?.display_name || p?.login || "";
  };
  const names = new Set(recs.map(author));
  const common = names.size === 1 ? author(recs[0]) : "";
  const summaryAuthor = common ? tr("Autor", "Автор", "Author") + " · " + common : "";
  const plurals = new Intl.PluralRules(lang);
  const numberOf = (n: number, one: string, few: string, many: string) => {
    const form = plurals.select(n);
    return n + " " + (form === "one" ? one : form === "few" ? few : many);
  };
  const groups = new Map<string, Map<string, Row[]>>();
  for (const dep of sub.departments || []) groups.set(dep, new Map());
  // recordsFor returns chronological rows. Keep their order inside each card.
  for (const r of recs.slice(0, MAX_ROWS)) {
    const dep = groups.get(r.dep);
    if (!dep) continue;
    const key = r.f.place ? "place:" + nameKey(r.f.place) : r.card ? "card:" + r.card : "note:" + nameKey(r.bird);
    if (!dep.has(key)) dep.set(key, []);
    dep.get(key)!.push(r);
  }

  const table = '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:collapse;width:100%;font-family:Arial,Helvetica,sans-serif;color:#1b332f">';
  let html = `<!doctype html><html lang="${esc(lang)}"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<style>@media only screen and (max-width:540px){.pad{padding-left:12px!important;padding-right:12px!important}.cardlink{display:block!important;margin-top:3px!important}.action{display:block!important;text-align:center!important}.outer{padding:0!important}}</style></head>
<body style="margin:0;background:#edf2f0">${table}<tr><td class="outer" align="center" bgcolor="#edf2f0" style="padding:16px 6px">
<div style="max-width:680px;background:#fff;text-align:left;border-radius:16px;font:15px/1.5 Arial,Helvetica,sans-serif;color:#1b332f">
<div class="pad" style="background:#104c40;color:#fff;padding:22px 26px;border-radius:16px 16px 0 0">
<strong style="font-size:17px;color:#e3fcf1">ZooJournal</strong>${test ? ' &nbsp; <small style="color:#d1ede2">TEST</small>' : ""}
<h1 style="font-size:28px;line-height:34px;margin:14px 0 3px;color:#fff">${esc(title)}</h1>
<div style="color:#d1ede2;font-size:16px">${esc(date)}</div></div><div class="pad" style="padding:2px 26px 24px">`;
  let text = `${subject}\n`;
  const more = Math.max(0, recs.length - MAX_ROWS);
  if (more) {
    const msg = tr(`Pierwsze ${MAX_ROWS} z ${recs.length} wpisów. Pełna lista w dzienniku.`,
      `Первые ${MAX_ROWS} из ${recs.length} записей. Все записи доступны в журнале.`,
      `First ${MAX_ROWS} of ${recs.length} entries. See the journal for the full list.`);
    html += `<p>${esc(msg)}</p>`;
    text += msg + "\n";
  }
  for (const [dep, cards] of groups) {
    const rows = [...cards.values()].flat();
    const dept = depName(lang, dep);
    if (!rows.length) {
      const empty = recs.some((r) => r.dep === dep)
        ? tr("Pozostałe wpisy w dzienniku", "Остальные записи в журнале", "See the journal for remaining entries")
        : tr("Brak wpisów w tym okresie", "За этот период записей нет", "No entries for this period");
      html += `<div style="padding:16px 0;border-top:1px solid #dce7e3;color:#506960"><b style="color:#133c33;font-size:18px">${esc(dept)}</b> &nbsp; ${esc(empty)}</div>`;
      text += `\n${dept} · ${empty}\n`;
      continue;
    }
    const count = [...cards.values()].filter((rs) => rs[0].card).length;
    const stats = [count ? numberOf(count, tr("karta", "карточка", "card"), tr("karty", "карточки", "cards"), tr("kart", "карточек", "cards")) : "",
      numberOf(rows.length, tr("wpis", "запись", "entry"), tr("wpisy", "записи", "entries"), tr("wpisów", "записей", "entries"))].filter(Boolean).join(" · ");
    html += `<div style="margin:18px 0 5px;color:#506960"><b style="font-size:21px;color:#133c33">${esc(dept)}</b> &nbsp; ${esc(stats)}</div>
<div style="font-size:14px;line-height:23px;margin-bottom:16px">`;
    text += `\n${dept} · ${stats}\n`;
    for (const [key, labels] of TYPES) {
      const n = rows.filter((r) => typeOf(r.k) === key).length;
      if (!n) continue;
      const label = key === "health" && rows.filter((r) => r.k === "tdose").length === n
        ? tr("Podania leków", "Введения препаратов", "Medication given") : tr(...labels);
      html += `<b style="display:inline-block;margin-right:14px;color:${colors[key]}">●&nbsp; ${esc(label)} · ${n}</b>`;
      text += `${label} · ${n}\n`;
    }
    if (common) {
      html += `<span style="display:inline-block;color:#536861">${esc(summaryAuthor)}</span>`;
      text += summaryAuthor + "\n";
    }
    html += "</div>";
    for (const events of cards.values()) {
      const first = events[0];
      const raw = first.f.place || first.bird || "";
      const heading = !raw || /^[—-]$/.test(raw) ? tr("Wpisy działu", "Записи отдела", "Department notes") : raw;
      const match = !first.f.place && String(heading).match(/^(.+?)\s*[-–—·]\s*Nr\s*kw\.?\s*:?\s*(\d+\/\d+)$/i);
      const label = match
        ? `<span style="display:inline-block;margin-right:12px;color:#0c5844"><small>${tr("Nr kw.", "Карантин №", "Quarantine ID")}</small> ${esc(match[2])}</span>${esc(match[1])}`
        : esc(heading);
      const url = first.card ? SITE + "?a=" + encodeURIComponent(first.card) : "";
      html += `<div style="border:1px solid #d6e3df;border-radius:12px;margin:0 0 16px;overflow:hidden">
<div style="background:#eff6f3;border-radius:11px 11px 0 0;padding:10px 13px;font-size:17px;line-height:24px;overflow-wrap:anywhere"><b>${label}</b>`;
      text += `\n${heading}\n`;
      if (url) {
        html += ` <a class="cardlink" href="${esc(url)}" style="display:inline-block;color:#0c5948;font-size:14px;font-weight:bold;padding:5px 8px;text-decoration:underline">${esc(cardLabel)}&nbsp;›</a>`;
        text += `${cardLabel} · ${url}\n`;
      }
      html += "</div>" + table;
      for (const r of events) {
        const when = (multiDay ? dmy(r.at) + " " : "") + hm(r.at);
        const title = r.k === "obs" ? tr("Obserwacja", "Наблюдение", "Observation") : kindName(lang, r.k);
        const det = detail(r), by = common ? "" : author(r);
        const note = String(r.note || "");
        // Drop only the exact repeated drug prefix in the display, not in the journal.
        const rest = r.k === "tdose" && det && note.startsWith(det + " ") ? note.slice(det.length + 1) : note;
        const recUrl = SITE + "?n=rec:" + encodeURIComponent(r.id);
        const dateLine = multiDay ? `<span style="display:block;font-size:12px">${esc(dmy(r.at))}</span>` : "";
        html += `<tr><td valign="top" width="${multiDay ? 70 : 44}" style="border-top:1px solid #e6edeb;padding:10px 9px 10px 12px;color:#4b625d;font-size:14px;line-height:22px;white-space:nowrap">${dateLine}${esc(hm(r.at))}</td>
<td valign="top" style="border-top:1px solid #e6edeb;padding:10px 12px 10px 0;font-size:15px;line-height:22px;overflow-wrap:anywhere">
<a href="${esc(recUrl)}" style="font-size:14px;font-weight:bold;text-decoration:none;color:${colors[typeOf(r.k)] || colors.obs}">${esc(title)}</a>`;
        if (det) html += ` <strong>${esc(det)}</strong>`;
        if (rest) html += (det ? " · " : "<br>") + esc(rest).replace(/\r?\n/g, "<br>");
        if (by) html += `<div style="font-size:13px;color:#536861">${esc(by)}</div>`;
        html += "</td></tr>";
        text += [when, title, det, rest, by].filter(Boolean).join(" · ") + "\n";
      }
      html += "</table></div>";
    }
  }
  const action = tr("Otwórz ZooJournal", "Открыть ZooJournal", "Open ZooJournal");
  const foot = tr("Ustawienia wysyłki znajdziesz w sekcji Więcej / Raporty e-mail.",
    "Настройки рассылки находятся в разделе «Ещё / Отчёты на почту».", "Manage delivery under More / E-mail reports.");
  html += `<a class="action" href="${SITE}" style="background:#14624f;color:#fff;display:inline-block;font-size:15px;font-weight:bold;text-decoration:none;padding:12px 18px;border-radius:9px">${action}</a>
<div style="font-size:13px;line-height:19px;color:#576d67;margin-top:15px">${foot}</div></div></div></td></tr></table></body></html>`;
  text += `\n${action} · ${SITE}\n${foot}\n`;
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
  const selected: Row[] = rows.map((r) => ({ id: r.id, k: (r.f && r.f.k) || r.type, bird: r.bird || "", dep: r.department || "ptaszarnia", at: Date.parse(r.event_at), f: r.f || {}, note: r.note || "", by: r.created_by }))
    .filter((r) => (sub.kinds || []).includes(typeOf(r.k)));
  if (selected.some((r) => r.bird && !r.f.place && r.k !== "dept")) {
    try {
      const animals = await all(() => db.from("collection").select("id, name, department")
        .in("department", sub.departments || []).order("id"));
      attachCards(selected, animals);
    } catch {
      // A lookup outage must not suppress the scheduled journal report.
      console.warn("Animal links unavailable for this report");
    }
  }
  return selected;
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

const BUCKET = "report-inventory";
async function cleanInventory(db: Row, now: number) {
  const bucket = db.storage.from(BUCKET);
  const {data, error} = await bucket.list("", {limit: 100, sortBy: {column: "created_at", order: "asc"}});
  if (error) throw error;
  const old = data.filter((x: Row) => Date.parse(x.created_at) < now - 8 * DAY).map((x: Row) => x.name);
  if (old.length && (await bucket.remove(old)).error) throw new Error("Inventory cleanup");
}

async function prepare(db: Row, sub: Row, prof: Map<string, Row>, now: number, test: boolean) {
  const { start, end } = period(sub, now);
  const report = build(sub, await recordsFor(db, sub, start, end), prof, start, end, test);
  if (!sub.include_inventory) return report;
  const deps = sub.departments;
  const [animals, species, places, events] = await Promise.all([
    all(() => db.from("collection").select("id,department,status,name,ring,note,arrived,species_id,sex,grp,encl,encl_at")
      .in("department", deps).neq("status", "out").order("id")),
    all(() => db.from("species").select("id,name_pl,name_ru,name_en,latin").order("id")),
    all(() => db.from("enclosures").select("id,department,name,names,parent_id").in("department", deps).order("id")),
    all(() => db.from("records").select("id,department,bird,event_at,type,f").in("department", deps)
      .lte("event_at", new Date(now).toISOString()).or("type.eq.expo,f->>k.eq.expo,f->>w.not.is.null").order("event_at").order("id")),
  ]);
  const inv = inventory(sub.lang, deps, dmy(now), animals, species, places, events);
  const bucket = db.storage.from(BUCKET), name = crypto.randomUUID() + ".xlsx";
  const file = inventoryExcel(inv);
  const upload = await bucket.upload(name, file, {contentType: file.type, cacheControl: "0"});
  if (upload.error) throw upload.error;
  const signed = await bucket.createSignedUrl(name, 7 * 86400, {download: "ZooJournal-" + dmy(now) + ".xlsx"});
  if (!signed.data?.signedUrl) throw signed.error || new Error("Inventory link unavailable");
  const extra = inventoryMail(inv, signed.data.signedUrl);
  // Keep the link visible even if a mail reader clips a long message.
  report.html = report.html.replace("</h1>", () => "</h1><p>" + extra.link + "</p>")
    .replace('<a class="action"', () => extra.table + '<a class="action"');
  report.text += "\n" + extra.text;
  return report;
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
      const b = await prepare(db, sub, await profiles(), now, true);
      try { await send(sub.email, b); } catch { console.log("test send failed"); return json({ error: "send_failed" }, 502); }
      return json({ ok: true, sent: 1, count: b.count });
    }

    const { data: keys } = await db.rpc("notify_keys");
    if (!keys?.notify_secret || req.headers.get("x-notify-secret") !== keys.notify_secret) return json({ error: "unauthorized" }, 401);
    const p = parts(now), wd = weekday(now);
    const { data: subs } = await db.from("report_subs").select("*").eq("active", true);
    const due = (subs || []).filter((s: Row) => s.hour === p.h && (s.freq === "day" || (s.freq === "week" && s.weekday === wd) || (s.freq === "month" && s.month_day === p.d))
      && !(s.last_sent && now - Date.parse(s.last_sent) < 20 * 3600e3));
    if (p.h === 3) await cleanInventory(db, now).catch(() => console.warn("Inventory cleanup failed"));
    if (!due.length) return json({ sent: 0 });
    const send = await mailer(false);
    const prof = await profiles();
    let sent = 0;
    for (const s of due) {
      if (!send) { await db.from("report_subs").update({ last_error: "SMTP unavailable" }).eq("id", s.id); continue; }
      try {
        const b = await prepare(db, s, prof, now, false);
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
