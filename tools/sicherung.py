"""Manual repository snapshots and explicitly confirmed source restoration.

Uses GitHub's repository-scoped runner credential; no ChatGPT service is involved.
A source restore never restores provider databases, secrets or device storage.
"""
import argparse
import os
import re
import subprocess
import tempfile
from datetime import datetime
from zoneinfo import ZoneInfo

CONTROL_PATHS = ('.github/workflows', 'tools/sicherung.py', 'backups', 'SICHERUNGEN.md', 'tests/test_sicherung.py', 'tools/auto_sicherung.py', 'tools/nachrichten_sichern.py', 'tests/test_auto_sicherung.py', 'tests/test_nachrichten_sicherung.py')


def git(*args, env=None):
    p = subprocess.run(['git', *args], env=env, text=True, capture_output=True)
    if p.returncode:
        # Avoid echoing transport diagnostics which might contain credentials.
        raise RuntimeError('Git-Schritt fehlgeschlagen: ' + args[0])
    return p.stdout.strip()


def valid_stand(value):
    return bool(isinstance(value, str) and len(value) <= 180 and
        re.fullmatch(r'sicherungen/[A-Za-z0-9][A-Za-z0-9._/-]*', value) and
        '..' not in value and '@{' not in value and not value.endswith(('/', '.')))


def stamp():
    suffix = os.environ.get('GITHUB_RUN_ID', '') + '-' + os.environ.get('GITHUB_RUN_ATTEMPT', '')
    suffix = re.sub(r'[^0-9-]', '', suffix).strip('-')
    return datetime.now(ZoneInfo('Atlantic/Canary')).strftime('%Y-%m-%d-%H%M%S') + ('-' + suffix if suffix else '')


def main_head():
    git('fetch', '--no-tags', 'origin', 'refs/heads/main')
    return git('rev-parse', 'FETCH_HEAD^{commit}')


def snapshot(current=None, label=None):
    current = current or main_head()
    name = 'sicherungen/' + (label or stamp())
    if not valid_stand(name):
        raise ValueError('Ungültiger Sicherungsname.')
    # No force: an existing snapshot is never replaced.
    git('push', '--force-with-lease=refs/heads/' + name + ':', 'origin', current + ':refs/heads/' + name)
    return name


def restore_tree(current, target):
    """Use a separate index; do not execute or check out backed-up source."""
    with tempfile.TemporaryDirectory() as folder:
        env = dict(os.environ, GIT_INDEX_FILE=os.path.join(folder, 'restore-index'))
        git('read-tree', target, env=env)
        # Keep the current Actions/control code. Restoring source must not silently
        # re-enable old workflows or remove the independent restoration tool.
        for path in CONTROL_PATHS:
            entries = git('ls-files', '--', path, env=env).splitlines()
            if entries:
                git('update-index', '--force-remove', '--', *entries, env=env)
            rows = git('ls-tree', '-r', current, '--', path).splitlines()
            for row in rows:
                header, filename = row.split('\t', 1)
                mode, kind, sha = header.split()
                if kind != 'blob':
                    raise RuntimeError('Nicht unterstützte Steuerdatei.')
                git('update-index', '--add', '--cacheinfo', mode, sha, filename, env=env)
        return git('write-tree', env=env)


def restore(stand, confirmation='', apply=False):
    if not valid_stand(stand):
        raise ValueError('Nur ein Sicherungszweig unter sicherungen/ ist erlaubt.')
    if apply and confirmation != 'ZURUECK':
        raise ValueError('Zum Anwenden muss die Bestätigung ZURUECK lauten.')
    current = main_head()
    git('fetch', '--no-tags', 'origin', 'refs/heads/' + stand)
    target = git('rev-parse', 'FETCH_HEAD^{commit}')
    tree = restore_tree(current, target)
    stat = git('diff', '--stat', current, tree)
    result = dict(stand=stand, current=current, target=target, tree=tree, changes=stat, applied=False)
    if not apply or not stat:
        return result
    # Preserve the exact pre-restore HEAD before creating/pushing the restoration.
    safety = snapshot(current, 'vor-zurueck-' + stamp())
    commit = git('commit-tree', tree, '-p', current, '-m', 'Stelle Quellstand aus ' + stand + ' wieder her')
    # A normal fast-forward push rejects a concurrently changed main branch.
    git('push', 'origin', commit + ':refs/heads/main')
    result.update(applied=True, safety=safety, commit=commit)
    return result


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('aktion', choices=['sichern', 'pruefen', 'zurueck'])
    args = parser.parse_args()
    if args.aktion == 'sichern':
        print('Gesichert: ' + snapshot())
        return
    result = restore(os.environ.get('SICHERUNGSSTAND', ''),
        os.environ.get('SICHERUNGSBESTAETIGUNG', ''), args.aktion == 'zurueck')
    print('Gewählter Stand: ' + result['stand'])
    print(result['changes'] or 'Quellstand bereits identisch.')
    if result['applied']:
        print('Wiederhergestellt. Vorheriger Stand: ' + result['safety'])
        print('Anbieter-Bereitstellung separat prüfen; Datenbanken und Gerätespeicher wurden nicht zurückgesetzt.')
    elif args.aktion == 'pruefen':
        print('Nur geprüft. main wurde nicht verändert.')


if __name__ == '__main__':
    main()
