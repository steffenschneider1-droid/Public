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
if __name__=='__main__': unittest.main()
