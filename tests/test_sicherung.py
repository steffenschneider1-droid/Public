import importlib.util
import os
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

spec=importlib.util.spec_from_file_location('backup',Path(__file__).parents[1]/'tools/sicherung.py')
b=importlib.util.module_from_spec(spec);spec.loader.exec_module(b)

def git(*args):
    return subprocess.check_output(['git',*args],text=True,stderr=subprocess.DEVNULL).strip()

class BackupTests(unittest.TestCase):
    def setUp(self):
        self.folder=tempfile.TemporaryDirectory();self.old=os.getcwd()
        base=Path(self.folder.name);self.remote=base/'remote.git';self.work=base/'work'
        subprocess.run(['git','init','--bare',str(self.remote)],check=True,capture_output=True)
        subprocess.run(['git','clone',str(self.remote),str(self.work)],check=True,capture_output=True)
        os.chdir(self.work);git('checkout','-b','main');git('config','user.name','Test');git('config','user.email','test@example.org')
        Path('page.txt').write_text('alt')
        Path('backups').mkdir();Path('backups/catalog.json').write_text('Katalog alt')
        Path('.github/workflows').mkdir(parents=True);Path('.github/workflows/current.yml').write_text('Steuerung alt')
        Path('tools').mkdir();Path('tools/sicherung.py').write_text('tool alt')
        git('add','.');git('commit','-m','initial');git('push','origin','main');self.first=git('rev-parse','HEAD')
        b.snapshot(label='test-alt')
        Path('backups/catalog.json').write_text('Katalog aktuell')
        Path('page.txt').write_text('neu');Path('new.txt').write_text('entfernen bei Rückkehr')
        Path('.github/workflows/current.yml').write_text('Steuerung aktuell');Path('tools/sicherung.py').write_text('tool aktuell')
        git('add','.');git('commit','-m','new');git('push','origin','main');self.current=git('rev-parse','HEAD')
    def tearDown(self):os.chdir(self.old);self.folder.cleanup()
    def remote_head(self):return git('ls-remote','origin','refs/heads/main').split()[0]
    def test_snapshot_retains_original_commit(self):
        self.assertEqual(git('ls-remote','origin','refs/heads/sicherungen/test-alt').split()[0],self.first)
    def test_preview_does_not_change_main(self):
        r=b.restore('sicherungen/test-alt');self.assertFalse(r['applied']);self.assertEqual(self.remote_head(),self.current)
        self.assertIn('page.txt',r['changes']);self.assertEqual(Path('page.txt').read_text(),'neu')
    def test_restore_changes_source_and_preserves_control_files(self):
        r=b.restore('sicherungen/test-alt','ZURUECK',True)
        self.assertTrue(r['applied']);git('fetch','origin','main');restored=git('rev-parse','FETCH_HEAD')
        self.assertEqual(git('show',restored+':page.txt'),'alt')
        self.assertEqual(git('show',restored+':backups/catalog.json'),'Katalog aktuell')
        self.assertEqual(git('show',restored+':tools/sicherung.py'),'tool aktuell')
        self.assertEqual(git('show',restored+':.github/workflows/current.yml'),'Steuerung aktuell')
        self.assertEqual(git('ls-remote','origin','refs/heads/'+r['safety']).split()[0],self.current)
        self.assertEqual(git('rev-parse',restored+'^'),self.current)
    def test_missing_confirmation_does_not_change_main(self):
        with self.assertRaises(ValueError):b.restore('sicherungen/test-alt','',True)
        self.assertEqual(self.remote_head(),self.current)
    def test_invalid_ref_rejected(self):
        for name in ['main','-x','sicherungen/../main','sicherungen/x;whoami','sicherungen/x@{1}']:
            with self.assertRaises(ValueError):b.restore(name,'ZURUECK',True)
    def test_existing_snapshot_never_overwritten(self):
        with self.assertRaises(RuntimeError):b.snapshot(self.current,'test-alt')
        self.assertEqual(git('ls-remote','origin','refs/heads/sicherungen/test-alt').split()[0],self.first)
    def test_parallel_change_prevents_restore_push(self):
        real=b.git
        def wrapper(*args,**kwargs):
            if args[0]=='push' and args[-1].endswith(':refs/heads/main'):
                git('commit','--allow-empty','-m','parallel');git('push','origin','main')
            return real(*args,**kwargs)
        with patch.object(b,'git',side_effect=wrapper):
            with self.assertRaises(RuntimeError):b.restore('sicherungen/test-alt','ZURUECK',True)
        self.assertNotEqual(self.remote_head(),self.current)
        self.assertEqual(git('show',self.remote_head()+':page.txt'),'neu')

if __name__=='__main__':unittest.main()
