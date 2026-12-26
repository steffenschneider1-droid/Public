"""Repository-scoped daily source backups, without ChatGPT or external secrets."""
import json
import os
import subprocess
import tempfile
from datetime import datetime
from zoneinfo import ZoneInfo
from sicherung import git, main_head, snapshot, stamp, valid_stand

STATUS = 'sicherungen/status'


def branch_sha(name):
    value = git('ls-remote', '--heads', 'origin', 'refs/heads/' + name)
    return value.split()[0] if value else None


def read_status():
    prior = branch_sha(STATUS)
    if not prior:
        return None, None
    git('fetch', '--no-tags', 'origin', 'refs/heads/' + STATUS)
    fetched = git('rev-parse', 'FETCH_HEAD^{commit}')
    if fetched != prior:
        raise RuntimeError('Sicherungsstatus wurde parallel geändert.')
    try:
        data = json.loads(git('show', fetched + ':status.json'))
    except (ValueError, RuntimeError):
        raise RuntimeError('Bisheriger Sicherungsstatus ist nicht lesbar.') from None
    if (not isinstance(data, dict) or data.get('schema') != 1
            or not valid_stand(data.get('latestSnapshot'))
            or not isinstance(data.get('snapshotCommit'), str)
            or not isinstance(data.get('sourceTree'), str)):
        raise RuntimeError('Bisheriger Sicherungsstatus ist ungültig.')
    return data, prior


def save_status(data, parent):
    raw = json.dumps(data, ensure_ascii=False, sort_keys=True, indent=2) + '\n'
    result = subprocess.run(['git', 'hash-object', '-w', '--stdin'], input=raw,
        text=True, capture_output=True)
    if result.returncode:
        raise RuntimeError('Sicherungsstatus konnte nicht vorbereitet werden.')
    blob = result.stdout.strip()
    with tempfile.TemporaryDirectory() as folder:
        env = dict(os.environ, GIT_INDEX_FILE=os.path.join(folder, 'status-index'))
        git('read-tree', '--empty', env=env)
        git('update-index', '--add', '--cacheinfo', '100644', blob, 'status.json', env=env)
        tree = git('write-tree', env=env)
    args = ['commit-tree', tree, '-m', 'Verifizierter externer Sicherungslauf']
    if parent:
        args += ['-p', parent]
    commit = git(*args)
    # Lease applies to this status branch only, never to the project main branch.
    git('push', '--force-with-lease=refs/heads/' + STATUS + ':' + (parent or ''),
        'origin', commit + ':refs/heads/' + STATUS)
    if branch_sha(STATUS) != commit:
        raise RuntimeError('Sicherungsstatus ist nach dem Schreiben nicht bestätigt.')
    return commit


def run():
    source = main_head()
    tree = git('rev-parse', source + '^{tree}')
    previous, parent = read_status()
    verified = bool(previous and previous['sourceTree'] == tree and
        branch_sha(previous['latestSnapshot']) == previous['snapshotCommit'])
    if verified:
        name, backed_up = previous['latestSnapshot'], previous['snapshotCommit']
    else:
        name = snapshot(source, 'auto-' + stamp())
        backed_up = source
        if branch_sha(name) != source:
            raise RuntimeError('Neuer Sicherungszweig nicht bestätigt.')
    data = dict(schema=1, repository=os.environ.get('GITHUB_REPOSITORY', ''),
        checkedAt=datetime.now(ZoneInfo('Atlantic/Canary')).isoformat(),
        latestSnapshot=name, sourceCommit=source, sourceTree=tree,
        snapshotCommit=backed_up, status='unchanged' if verified else 'succeeded',
        scope='github-source', chatgptRequired=False,
        runUrl=('https://github.com/' + os.environ['GITHUB_REPOSITORY'] + '/actions/runs/' +
            os.environ['GITHUB_RUN_ID']) if os.environ.get('GITHUB_REPOSITORY') and
            os.environ.get('GITHUB_RUN_ID') else None,
        coverage='Tracked source files in this repository. No Sites databases, provider secrets or device storage.')
    save_status(data, parent)
    return data


if __name__ == '__main__':
    result = run()
    print('Extern gesichert und geprüft: ' + result['latestSnapshot'])
    print('Ergebnis: ' + result['status'])
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a', encoding='utf-8') as stream:
            stream.write('## Externe automatische Sicherung\n\n' +
                '- Stand: `' + result['latestSnapshot'] + '`\n' +
                '- Geprüft: ' + result['checkedAt'] + '\n' +
                '- Ergebnis: ' + result['status'] + '\n' +
                '- Umfang: Quelldateien dieses GitHub-Projekts.\n')
