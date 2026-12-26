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
test('Absage: genau sieben Tage ab Absage, nicht ab Erstellung oder geplantem Termin',async t=>{
 const DB=database(),db=DB.sql;
 t.after(()=>db.close());
 const service=new SchedulerAdmin({DB});
 let time=T;
 t.mock.method(Date,'now',()=>time*1000);
 await service.listReminders();
 // Simulate the former schema with completed_at but no cancellation timestamp.
 db.exec("ALTER TABLE reminders DROP COLUMN cancelled_at");
 const add=(kind,state,due)=>{
   const id=crypto.randomUUID();
   db.prepare('INSERT INTO reminders (id,title,kind,due_at,created_at,state) VALUES (?,?,?,?,?,?)').run(id,kind,kind,due,T-60*day,state);
   return id;
 };
 const get=id=>db.prepare('SELECT * FROM reminders WHERE id=?').get(id);
 const alarm=add('alarm','waiting',T+100*day);
 const event=add('event','waiting',T+20*day);
 const planned=add('event','waiting',T+80*day);
 const legacy=add('event','cancelled',T-20*day);
 const active=add('alarm','due',T-day);
 assert.equal(await service.cancelReminder(alarm),true);
 assert.equal(await service.cancelReminder(active),false);
 assert.equal(get(active).cancelled_at,null);
 assert.equal(get(alarm).cancelled_at,T);
 time=T+1;
 assert.equal(await service.cancelReminder(event),true);
 assert.equal(await service.cancelReminder(alarm),false);
 assert.equal(get(alarm).cancelled_at,T);
 const tick=async seconds=>{time=seconds;await cron.scheduled({scheduledTime:time*1000},{DB});};
 await tick(T+20);
 assert.equal(get(legacy).cancelled_at,T+20);
 for(let d=1;d<7;d++) await tick(T+d*day+20);
 assert.equal(get(legacy).cancelled_at,T+20);
 assert.equal(get(alarm).state,'cancelled');
 assert.equal(get(event).state,'cancelled');
 await tick(T+7*day+20);
 assert.equal(get(legacy),undefined);
 assert.equal(get(alarm),undefined);
 assert.equal(get(event),undefined);
 assert.equal(get(planned).state,'waiting');
});
test('Sieben Tage: Sekundengrenze beim täglichen Lauf und Schutz anderer Geräte',async t=>{
 const DB=database(),db=DB.sql;
 t.after(()=>db.close());
 await new SchedulerAdmin({DB}).listReminders();
 db.exec("ALTER TABLE reminders ADD COLUMN owner TEXT");
 const insert=db.prepare("INSERT INTO reminders(id,title,kind,due_at,created_at,state,cancelled_at,owner) VALUES (?,?,'event',?,?,'cancelled',?,?)");
 for(const [id,age,owner] of [['alt',7*day,null],['frisch',7*day-1,null],['privat',9*day,'andere']]){
  insert.run(id,id,T+35*day,T-18*day,T-age,owner);
 }
 let time=T;
 t.mock.method(Date,'now',()=>time*1000);
 const ids=()=>db.prepare('SELECT id FROM reminders ORDER BY id').all().map(row=>row.id);
 await cron.scheduled({},{DB});
 assert.deepEqual(ids(),['frisch','privat']);
 time=T+60;
 await cron.scheduled({},{DB});
 assert.deepEqual(ids(),['frisch','privat']);
 time=T+day;
 await cron.scheduled({},{DB});
 assert.deepEqual(ids(),['privat']);
});
