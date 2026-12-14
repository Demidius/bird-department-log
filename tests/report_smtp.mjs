// Run with Node 24. No network or real credentials.
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import assert from 'node:assert/strict';
const source = readFileSync(new URL('../supabase/functions/report/index.ts', import.meta.url), 'utf8');
const code = stripTypeScriptTypes(source.replace(/^import .*$/gm, ''));
const env = { GMAIL_USER: 'old@example.org', GMAIL_APP_PASSWORD: 'a b' };
const deliveries = [];
let offline = false, fail = false, checks = 0;
const smtp = { createTransport(options) {
  assert.equal(options.secure, true);
  assert.equal(options.port, 465);
  return {
    async verify() { checks++; if (offline) throw Error('offline'); },
    async sendMail(message) {
      deliveries.push({options, message});
      if (fail) throw Error('unknown delivery state');
    }
  };
}};
const mailer = new Function('Deno', 'nodemailer', code + '\nreturn mailer;')(
  { env: {get: k => env[k]}, serve() {} }, smtp);
async function run(test) {
  const send = await mailer(test);
  await send('test@example.org', {subject:'test', text:'sample', html:'sample'});
  return deliveries.at(-1);
}
assert.equal((await run(false)).options.auth.pass, 'ab');
env.OVH_REPORT_PASSWORD = 'a b!';
const ovh = await run(false);
assert.equal(ovh.options.host, 'smtp.mail.ovh.net');
assert.equal(ovh.options.auth.pass, 'a b!');
assert.equal(ovh.message.from, '"ZooJournal" <raporty@zoojournal.pl>');
assert.equal(checks, 1);
offline = true;
assert.equal((await run(false)).options.host, 'smtp.gmail.com');
assert.equal((await run(true)).options.host, 'smtp.mail.ovh.net');
assert.equal(checks, 2);
offline = false;
fail = true;
await assert.rejects(run(false), /unknown delivery state/);
assert.equal(deliveries.length, 5);
delete env.GMAIL_USER;
offline = true;
assert.equal(await mailer(false), null);
console.log('report SMTP tests passed');
