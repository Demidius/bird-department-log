// Run the actual tick with a mock database and no network, Node 24.
import {stripTypeScriptTypes} from 'node:module';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const src = readFileSync(new URL('../supabase/functions/notify/index.ts',import.meta.url),'utf8').replace(/^import .*$/gm,'');
const ids = ['admin','staff','paused','demoted','inactive'];
const task_id = 'e80a8197-f102-4dfb-a4e0-f6fcb5bd28c9';
const data = {
  profiles: ids.map(id=>({id,active:id!=='inactive',role:id==='admin'?'admin':'staff'})),
  push_devices: ids.map(id=>({id,user_id:id,endpoint:id,enabled:true,lang:'pl',keys:{}})),
  notify_pause:[{user_id:'paused'}],
  feedback_alerts: ids.map((user_id,id)=>({id,user_id,action:id?'comment':'created',task_id,created_at:new Date().toISOString(),global_only:['admin','demoted'].includes(user_id)}))
};
const db = {
  rpc:async()=>({data:{notify_secret:'test',vapid_public:'test',vapid_private:'test'}}),
  from:table=>new Proxy({then:resolve=>resolve({data:data[table]||[]})},{get:(target,key,self)=>target[key]||(()=>self)})
};
const sent=[];
let tick;
new Function('createClient','Deno','webpush',stripTypeScriptTypes(src))(()=>db,
  {env:{get:()=>''},serve:f=>tick=f},
  {setVapidDetails(){},sendNotification:async(d,p)=>sent.push([d.endpoint,JSON.parse(p)])});
const response=await tick(new Request('https://test.invalid/',{method:'POST',headers:{'x-notify-secret':'test'}}));
assert.equal(response.status,200);
assert.deepEqual(sent.map(([id])=>id),['admin','staff']);
assert.equal(sent[1][1].url,'./?n=feedback:'+task_id);
assert.match(sent[1][1].body,/Nowy komentarz/);
console.log('OK push routing, pause, revoked admin, inactive and no other subscriptions');