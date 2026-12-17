import sqlite3, unittest
class SchedulerSQL(unittest.TestCase):
 def setUp(self):
  self.db=sqlite3.connect(':memory:')
  self.db.execute("CREATE TABLE jobs(id TEXT PRIMARY KEY, enabled INTEGER, attempts INTEGER, next_run INTEGER, status TEXT, last_error TEXT, lease_until INTEGER)")
  self.db.execute("INSERT INTO jobs VALUES ('wetter',0,3,0,'paused','old',0)")
 def start(self, now):
  return self.db.execute("UPDATE jobs SET enabled=1,attempts=0,next_run=?,status='waiting',last_error=NULL WHERE id=? AND lease_until<=?",(now,'wetter',now)).rowcount
 def test_start(self):
  self.assertEqual(self.start(100),1)
  self.assertEqual(self.db.execute("SELECT enabled,attempts,next_run,status,last_error FROM jobs").fetchone(),(1,0,100,'waiting',None))
 def test_locked(self):
  self.db.execute("UPDATE jobs SET lease_until=200")
  self.assertEqual(self.start(100),0)
 def test_expired(self):
  self.db.execute("UPDATE jobs SET lease_until=100")
  self.assertEqual(self.start(100),1)
 def test_retry(self):
  self.db.execute("UPDATE jobs SET enabled=1, attempts=1, lease_until=220")
  self.db.execute("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?",(160,'test error','wetter',220))
  self.assertEqual(self.db.execute("SELECT enabled,status,next_run,lease_until,last_error FROM jobs").fetchone(),(1,'retry',160,0,'test error'))
 def test_retry_limit(self):
  self.db.execute("UPDATE jobs SET enabled=1, attempts=99, lease_until=220")
  self.db.execute("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?",(160,'test error','wetter',220))
  self.assertEqual(self.db.execute("SELECT enabled,status,next_run,lease_until FROM jobs").fetchone(),(0,'error',0,0))
 def test_stale_lease(self):
  self.db.execute("UPDATE jobs SET enabled=1, attempts=2, lease_until=300")
  self.assertEqual(self.db.execute("UPDATE jobs SET enabled=CASE WHEN attempts>=99 THEN 0 ELSE enabled END,status=CASE WHEN attempts>=99 THEN 'error' ELSE 'retry' END, next_run=CASE WHEN attempts>=99 THEN 0 ELSE ? END,lease_until=0,last_error=? WHERE id=? AND lease_until=?",(160,'test error','wetter',220)).rowcount,0)
 def test_cleanup(self):
  self.db.execute("CREATE TABLE reminders(id TEXT,state TEXT,due_at INTEGER)")
  self.db.execute("CREATE TABLE reminder_cleanup(id INTEGER PRIMARY KEY,last_run INTEGER NOT NULL)")
  self.db.executemany("INSERT INTO reminders VALUES (?,?,?)",[('old','due',1),('cancel','cancelled',1),('waiting','waiting',1),('recent','due',99999)])
  now=100000
  self.db.execute("DELETE FROM reminders WHERE state IN ('due','cancelled') AND due_at<? AND NOT EXISTS (SELECT 1 FROM reminder_cleanup WHERE id=1 AND last_run>?)",(now-86400,now-86400))
  self.db.execute("INSERT INTO reminder_cleanup(id,last_run) VALUES (1,?) ON CONFLICT(id) DO UPDATE SET last_run=excluded.last_run WHERE reminder_cleanup.last_run<=?",(now,now-86400))
  self.assertEqual(self.db.execute("SELECT id FROM reminders ORDER BY id").fetchall(),[('recent',),('waiting',)])
  self.db.execute("INSERT INTO reminders VALUES ('late','due',1)")
  self.assertEqual(self.db.execute("DELETE FROM reminders WHERE state IN ('due','cancelled') AND due_at<? AND NOT EXISTS (SELECT 1 FROM reminder_cleanup WHERE id=1 AND last_run>?)",(now+60-86400,now+60-86400)).rowcount,0)
  self.assertGreater(self.db.execute("DELETE FROM reminders WHERE state IN ('due','cancelled') AND due_at<? AND NOT EXISTS (SELECT 1 FROM reminder_cleanup WHERE id=1 AND last_run>?)",(now,now)).rowcount,0)
if __name__=='__main__': unittest.main()
