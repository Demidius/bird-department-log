import assert from "node:assert/strict";
import {period, isDue, hm, dmy} from "../supabase/functions/report/period.ts";
const ms = Date.parse;
const daily = {hour:21,freq:"day",last_sent:"2026-12-14T20:07:01Z"};
const prev = ms("2026-12-14T20:00Z"), today = ms("2026-12-15T20:00Z");
for (const h of [12,14]) {
  const now = ms("2026-12-15T"+h+":00+01:00");
  assert.deepEqual(period(daily,now,true), {start:prev,end:now});
  assert.equal(isDue(daily,now), false);
}
assert.deepEqual(period(daily,today+420000,false),{start:prev,end:today});
assert.equal(isDue(daily,today),true);
assert.equal(isDue({...daily,last_sent:new Date(today).toISOString()},today+1000),false);
assert.deepEqual(period(daily,today+60000,true),{start:today,end:today+60000});
assert.equal(period(daily,today+86400000,false).start,today);
const week = {freq:"week",hour:21,weekday:0};
const month = {freq:"month",hour:21,month_day:15};
assert.equal(period(week,today,true).start,prev);
assert.equal(period(week,prev,false).start,prev-7*86400000);
assert.equal(period(month,today-1000,true).start,ms("2026-11-15T20:00Z"));
assert.equal(period(month,today,false).start,ms("2026-11-15T20:00Z"));
assert.equal(period(month,today+1000,true).start,today);
for(const [utc,hours] of [["2026-03-29T19:00Z",23],["2026-10-25T20:00Z",25]]) {
  const {start,end}=period(daily,ms(utc),false);
  assert.equal(hm(start),"21:00");assert.equal(hm(end),"21:00");
  assert.equal((end-start)/3600000,hours);
}
const two={freq:"day",hour:2};
assert.ok(isDue(two,ms("2026-03-29T01:00Z")));
assert.ok(isDue(two,ms("2026-10-25T00:00Z")));
assert.ok(!isDue(two,ms("2026-10-25T01:00Z")));
assert.equal(dmy(period({freq:"day",hour:0},ms("2026-12-31T23:00Z"),false).start),"31.12.2026");
console.log("Schedule tests passed");
