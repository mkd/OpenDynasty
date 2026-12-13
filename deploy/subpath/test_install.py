# SPDX-License-Identifier: AGPL-3.0-only
from contextlib import closing
from pathlib import Path
import shutil
import sqlite3
import subprocess
import tempfile
import unittest
from unittest.mock import patch
import os

import install


class InstallerTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.release = self.root / 'releases' / 'release.new'
        self.release.mkdir(parents=True)
        self.config = self.root / 'Caddyfile'
        self.original = b'other.example {\n file_server\n}\nexample.com {\n root * /srv/main\n file_server\n}\n'
        self.config.write_bytes(self.original)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(self.release)
        Path('REVISION').write_text('a' * 40)

    def test_domain_and_idempotence(self):
        old = self.original.decode()
        new = install.insert_route(old, 'example.com')
        self.assertTrue(new.startswith(old.split('example.com')[0] + 'example.com {\n'))
        self.assertTrue(new.endswith(' root * /srv/main\n file_server\n}\n'))
        self.assertEqual(install.insert_route(new, 'example.com'), new)
        for ambiguous in ('', old + old, old.replace('example.com', 'other.com'),
                          old.replace('file_server', 'redir /opendynasty /')):
            with self.assertRaises(RuntimeError):
                install.insert_route(ambiguous, 'example.com')

    def test_directory_and_single_file_bind(self):
        for file in [True, False]:
            mount = {'Destination': install.CADDY if file else '/etc/caddy',
                     'Source': str(self.config if file else self.root), 'Type': 'bind'}
            self.assertEqual(install.mounted_file([mount]), self.config)
            with self.assertRaises(RuntimeError):
                install.mounted_file([{**mount, 'Type': 'volume'}])

    def simulate(self, fail=False, snapshot=None):
        mounts = [{'Destination': install.CADDY, 'Source': str(self.config), 'Type': 'bind'}]
        self.commands = []
        def run(*args, **options):
            self.commands.append(args)
            if isinstance(args[0], Path) and args[1] == 'exec':
                self.assertEqual(args[2:5], ('-T', 'game', 'node'))
                self.assertIsNotNone(snapshot)
                snapshot(args[4:], options)
            return self.config.read_bytes() if 'cat' in args else b''
        with patch.object(install, 'ROOT', self.root), \
             patch.object(install, 'inspect', side_effect=[{'web': {}}, mounts]), \
             patch.object(install, 'output', side_effect=run), \
             patch.object(install, 'proxy', side_effect=run), \
             patch.object(install, 'compose', side_effect=run), \
             patch.object(install, 'fetch', return_value=b'homepage'), \
             patch.object(install, 'verify', side_effect=RuntimeError('test failure') if fail else None):
            install.deploy('example.com', 'web')

    def test_backup_and_stable_bind_inode(self):
        ino = self.config.stat().st_ino
        self.simulate()
        self.assertEqual(ino, self.config.stat().st_ino)
        self.assertEqual((self.root / 'current').resolve(), self.release)
        self.assertEqual((self.root / 'backups/release.new.Caddyfile').read_bytes(), self.original)
        self.assertIn(b'handle_path /opendynasty/*', self.config.read_bytes())

    def test_failure_restores_config_and_preserves_volume(self):
        with self.assertRaisesRegex(RuntimeError, 'test failure'):
            self.simulate(fail=True)
        self.assertEqual(self.config.read_bytes(), self.original)
        self.assertFalse((self.root / 'current').exists())
        self.assertEqual(self.commands[-1], (self.release, 'down'))
        self.assertEqual(self.commands.count(('reload',)), 2)

    def previous_release(self):
        previous = self.root / 'releases' / 'release.old'
        previous.mkdir()
        (self.root / 'current').symlink_to(previous)
        self.config.write_text(install.insert_route(self.original.decode(), 'example.com'))
        return previous

    @unittest.skipUnless(shutil.which('node'), 'Snapshot test requires the project Node runtime')
    def test_upgrade_snapshots_live_database_before_start(self):
        previous = self.previous_release()
        volume = self.root / 'test volume'
        volume.mkdir()
        database = volume / 'campaigns.sqlite'
        backup = self.root / 'backups/release.new.campaigns.sqlite'

        # Substitute a local Node process for "docker compose exec". Keep a
        # connection open so the new row is in the WAL during the snapshot.
        def local_node(command, options):
            subprocess.run(command, env=dict(os.environ, OD_DATA_DIR=str(volume)), check=True, **options)

        with closing(sqlite3.connect(database)) as db:
            db.execute('PRAGMA journal_mode = WAL')
            db.execute('CREATE TABLE players(user TEXT, campaign BLOB)')
            value = bytes(range(256)) * 1024
            db.execute('INSERT INTO players VALUES (?, ?)', ('Player1', value))
            db.commit()
            self.simulate(snapshot=local_node)
            db.execute('DELETE FROM players')
            db.commit()
        self.assertEqual(backup.stat().st_mode & 0o777, 0o600)
        self.assertEqual(backup.parent.stat().st_mode & 0o777, 0o700)
        self.assertEqual(list(volume.glob('.upgrade-*')), [])
        self.assertEqual(list(backup.parent.glob('.snapshot-*')), [])
        with closing(sqlite3.connect(backup)) as saved:
            self.assertEqual(saved.execute('SELECT * FROM players').fetchall(), [('Player1', value)])
        actions = [(args[0], args[1]) for args in self.commands if isinstance(args[0], Path)]
        self.assertEqual(actions[-3:], [(self.release, 'build'), (previous, 'exec'), (self.release, 'up')])

    def test_bad_snapshot_never_replaces_running_game(self):
        previous = self.previous_release()
        config = self.config.read_bytes()
        for data in [b'', b'not a database', None]:
            def failed_snapshot(command, options):
                if data is None:
                    raise subprocess.TimeoutExpired(command, options['timeout'])
                options['stdout'].write(data)

            with self.subTest(data=data), self.assertRaises((RuntimeError, sqlite3.DatabaseError, subprocess.TimeoutExpired)):
                self.simulate(snapshot=failed_snapshot)
            self.assertFalse(any('up' in args or 'down' in args for args in self.commands))
            self.assertEqual((self.root / 'current').resolve(), previous)
            self.assertEqual(self.config.read_bytes(), config)
            caddy_backup = self.root / 'backups/release.new.Caddyfile'
            self.assertEqual(list(caddy_backup.parent.iterdir()), [caddy_backup])
            caddy_backup.unlink()


if __name__ == '__main__':
    unittest.main()
