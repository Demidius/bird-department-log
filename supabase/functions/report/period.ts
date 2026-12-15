/* ---------- Warsaw time ---------- */
const TZ = "Europe/Warsaw";
const fmt = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const parts = (ms: number) => { const p = Object.fromEntries(fmt.formatToParts(new Date(ms)).map((x) => [x.type, x.value])); return { y: +p.year, m: +p.month, d: +p.day, h: +p.hour, mi: +p.minute }; };
export const dmy = (ms: number) => { const p = parts(ms); return `${String(p.d).padStart(2, "0")}.${String(p.m).padStart(2, "0")}.${p.y}`; };
export const hm = (ms: number) => { const p = parts(ms); return `${String(p.h).padStart(2, "0")}:${String(p.mi).padStart(2, "0")}`; };
const weekday = (ms: number) => { const p = parts(ms); return (new Date(Date.UTC(p.y, p.m - 1, p.d)).getUTCDay() + 6) % 7; }; // 0 = Monday

type Schedule = Record<string, any>;
const HOUR = 3600000;

// Warsaw uses UTC+1 or UTC+2. Choose the first occurrence of a repeated hour.
// A missing spring hour moves to the first real hour after the gap.
function wall(y: number, m: number, d: number, hour: number) {
  const local = Date.UTC(y, m - 1, d, hour);
  const early = local - 2 * HOUR;
  return parts(early).h === hour ? early : local - HOUR;
}

function latest(s: Schedule, at: number) {
  const {y, m, d} = parts(at);
  if (s.freq === "month") {
    const candidate = wall(y, m, s.month_day, s.hour);
    return candidate <= at ? candidate : wall(y, m - 1, s.month_day, s.hour);
  }
  const weekly = s.freq === "week";
  const day = weekly ? d - (weekday(at) - s.weekday + 7) % 7 : d;
  const candidate = wall(y, m, day, s.hour);
  return candidate <= at ? candidate : wall(y, m, day - (weekly ? 7 : 1), s.hour);
}

export function period(s: Schedule, now: number, test: boolean) {
  const end = test ? now : latest(s, now);
  return {start: latest(s, end - 1), end};
}

export function isDue(s: Schedule, now: number) {
  const cutoff = latest(s, now);
  return now - cutoff < HOUR && (!s.last_sent || Date.parse(s.last_sent) < cutoff);
}

export const cleanupHour = (now: number) => parts(now).h === 3;
