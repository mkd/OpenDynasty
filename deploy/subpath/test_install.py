# SPDX-License-Identifier: AGPL-3.0-only
from pathlib import Path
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

    def simulate(self, fail=False):
        mounts = [{'Destination': install.CADDY, 'Source': str(self.config), 'Type': 'bind'}]
        self.commands = []
        def run(*args):
            self.commands.append(args)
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


if __name__ == '__main__':
    unittest.main()
