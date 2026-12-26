import { DatabaseSync } from 'node:sqlite';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { test } from 'node:test';
const code=readFileSync(new URL('./worker.js',import.meta.url),'utf8').replace(/^import .*cloudflare:workers.*;$/m,'class WorkerEntrypoint { constructor(env){this.env=env;} }');
const {default:cron,SchedulerAdmin}=await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
function database(){
 const sql=new DatabaseSync(':memory:');
 return {
  sql,
  prepare(q){
   const stmt=()=>sql.prepare(q);
   const build=(...params)=>({
    bind:build,
    first:async()=>stmt().get(...params)??null,
    all:async()=>({results:stmt().all(...params)}),
    run:async()=>({meta:{changes:stmt().run(...params).changes}})
   });
   return build();
  },
  async batch(statements){
   sql.exec("BEGIN");
   try { const result=[];for(const stmt of statements) result.push(await stmt.run());sql.exec("COMMIT");return result; }
   catch(e){sql.exec("ROLLBACK");throw e;}
  }
 };
}
const day=86400,T=1800000000;
test('Vorhandene Daten, beide Fristen und Wiederholung ohne zweiten Löschlauf',async t=>{
 const DB=database(),db=DB.sql;
 t.after(()=>db.close());
 const service=new SchedulerAdmin({DB});
 const tick=async now=>{t.mock.method(Date,'now',()=>now*1000);try{await cron.scheduled({scheduledTime:now*1000},{DB})}finally{Date.now.mock.restore();}};
 db.exec("CREATE TABLE reminders (id TEXT PRIMARY KEY,title TEXT NOT NULL,kind TEXT NOT NULL,due_at INTEGER NOT NULL,created_at INTEGER NOT NULL,state TEXT NOT NULL DEFAULT 'waiting',fired_at INTEGER)");
 const add=(name,state,at,kind='event')=>{
   const id=crypto.randomUUID();
   db.prepare('INSERT INTO reminders (id,title,kind,due_at,created_at,state,fired_at) VALUES (?,?,?,?,?,?,?)').run(id,name,kind,at,T-30*day,state,state==='due'?at:null);
   return id;
 };
 const get=id=>db.prepare('SELECT * FROM reminders WHERE id=?').get(id);
 const old=add('Termin','due',T-7*day);
 const younger=add('Wecker','due',T-7*day+1,'alarm');
 const future=add('Geplant','waiting',T+10*day);
 const cancelled=add('Abgesagt','cancelled',T-20*day);
 const done=add('Fertig','due',T-10*day);
 const unknown=add('Unklar','completed',T-10*day);
 const waiting=add('Abgelaufen','waiting',T-500);
 const missed=add('Überfällig','waiting',T-9*day);
 t.mock.method(Date,'now',()=> (T-day)*1000);
 assert.equal(await service.completeReminder(done),true);
 assert.equal(await service.completeReminder(done),false);
 assert.equal(await service.completeReminder(future),false);
 assert.equal(await service.completeReminder(cancelled),false);
 assert.equal(get(done).completed_at,T-day);
 assert.equal(get(done).fired_at,T-10*day);
 Date.now.mock.restore();
 const recent=add('Erst jetzt erledigt','due',T-9*day);
 t.mock.method(Date,'now',()=> (T-day+1)*1000);
 assert.ok(await service.completeReminder(recent));
 Date.now.mock.restore();
 await tick(T);
 assert.equal(get(old),undefined);
 assert.equal(get(missed),undefined);
 assert.equal(get(done),undefined);
 assert.equal(get(recent).state,'completed');
 assert.equal(get(younger).state,'due');
 assert.equal(get(waiting).state,'due');
 assert.equal(get(future).state,'waiting');
 assert.equal(get(cancelled).state,'cancelled');
 assert.equal(get(unknown).completed_at,null);
 await tick(T+120);
 assert.ok(get(younger)&&get(recent));
 assert.equal(db.prepare('SELECT last_run FROM reminder_cleanup').get().last_run,T);
 await tick(T+day);
 assert.equal(get(younger),undefined);
 assert.equal(get(recent),undefined);
 assert.ok(get(future)&&get(cancelled)&&get(unknown)&&get(waiting));
});
test('Leere Datenbank, fehlgeschlagene Bereinigung und erneuter Lauf',async t=>{
 const DB=database(),db=DB.sql;
 t.after(()=>db.close());
 const service=new SchedulerAdmin({DB});
 await cron.scheduled({},{DB});
 const now=Math.floor(Date.now()/1000);
 assert.ok(await service.createReminder({kind:'alarm',title:'Zukunft',delayMinutes:20,dueAt:null}));
 db.exec("UPDATE reminder_cleanup SET last_run=0; CREATE TRIGGER fail_marker BEFORE INSERT ON reminder_cleanup BEGIN SELECT RAISE(ABORT,'Test'); END;");
 db.prepare("INSERT INTO reminders (id,title,kind,due_at,created_at,state) VALUES ('old','Test','alarm',?,?,'due')").run(now-10*day,now-11*day);
 await cron.scheduled({},{DB});
 assert.equal(db.prepare("SELECT COUNT(*) AS n FROM reminders").get().n,2);
 assert.equal(db.prepare("SELECT last_run FROM reminder_cleanup").get().last_run,0);
 assert.ok(db.prepare("SELECT last_success FROM jobs WHERE id='systemtest'").get().last_success);
 db.exec("DROP TRIGGER fail_marker;");
 await cron.scheduled({},{DB});
 assert.equal((await service.listReminders()).length,1);
 assert.equal((await service.listReminders())[0].state,'waiting');
});
