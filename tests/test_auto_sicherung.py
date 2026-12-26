import importlib.util
import json
import sys
import unittest
from pathlib import Path
from unittest.mock import patch
import test_sicherung as fixtures

TOOLS=Path(__file__).parents[1]/'tools'
sys.path.insert(0,str(TOOLS))
spec=importlib.util.spec_from_file_location('auto_sicherung',TOOLS/'auto_sicherung.py')
auto=importlib.util.module_from_spec(spec);spec.loader.exec_module(auto)

class AutoTests(unittest.TestCase):
    def setUp(self):
        self.fixture=fixtures.BackupTests();self.fixture.setUp()
    def tearDown(self):self.fixture.tearDown()
    def run_auto(self,label):
        with patch.object(auto,'stamp',return_value=label):return auto.run()
    def test_real_backup_and_status_branch_are_verified(self):
        result=self.run_auto('test-1')
        self.assertEqual(result['status'],'succeeded')
        self.assertEqual(auto.branch_sha(result['latestSnapshot']),self.fixture.current)
        data,_=auto.read_status();self.assertEqual(data,result)
        self.assertEqual(self.fixture.remote_head(),self.fixture.current)
    def test_unchanged_source_reuses_existing_snapshot(self):
        first=self.run_auto('test-1');second=self.run_auto('test-2')
        self.assertEqual(second['status'],'unchanged')
        self.assertEqual(first['latestSnapshot'],second['latestSnapshot'])
        self.assertIsNone(auto.branch_sha('sicherungen/auto-test-2'))
    def test_source_change_creates_another_backup(self):
        first=self.run_auto('test-1')
        Path('page.txt').write_text('Weitere Änderung')
        fixtures.git('add','page.txt');fixtures.git('commit','-m','weiter');fixtures.git('push','origin','main')
        second=self.run_auto('test-2')
        self.assertEqual(second['status'],'succeeded')
        self.assertNotEqual(first['latestSnapshot'],second['latestSnapshot'])
        self.assertEqual(auto.branch_sha(first['latestSnapshot']),self.fixture.current)
    def test_missing_old_snapshot_is_recreated_under_new_name(self):
        first=self.run_auto('test-1')
        fixtures.git('push','origin',':refs/heads/'+first['latestSnapshot'])
        second=self.run_auto('test-2')
        self.assertEqual(second['status'],'succeeded')
        self.assertIsNotNone(auto.branch_sha(second['latestSnapshot']))
    def test_failed_status_write_is_not_reported_as_success(self):
        with patch.object(auto,'save_status',side_effect=RuntimeError('Schreibfehler')):
            with self.assertRaises(RuntimeError):self.run_auto('test-1')
        self.assertIsNone(auto.branch_sha(auto.STATUS))
    def test_backup_creation_never_replaces_existing_reference(self):
        self.run_auto('test-1')
        Path('page.txt').write_text('Geändert');fixtures.git('add','page.txt');fixtures.git('commit','-m','weiter');fixtures.git('push','origin','main')
        with self.assertRaises(RuntimeError):self.run_auto('test-1')
        self.assertEqual(auto.branch_sha('sicherungen/auto-test-1'),self.fixture.current)

if __name__=='__main__':unittest.main()
