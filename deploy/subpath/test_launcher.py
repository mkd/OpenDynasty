# SPDX-License-Identifier: AGPL-3.0-only
"""Exercise the packaged Mac launcher with both network clients stubbed."""
from hashlib import sha256
import os
from pathlib import Path
import shutil
import subprocess
import tarfile
import tempfile
import unittest


class LauncherTest(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory(prefix='OpenDynasty test ')
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        launcher = Path(__file__).with_name('Deploy-OpenDynasty.command')
        self.command = self.root / launcher.name
        shutil.copyfile(launcher, self.command)
        self.payload = bytes(range(256)) * 1024
        self.archive = self.root / 'OpenDynasty.tar.gz'
        self.archive.write_bytes(self.payload)
        digest = sha256(self.payload).hexdigest()
        (self.root / 'deployment.txt').write_text(f'root@mock example.invalid web {digest}\n')
        self.stub('ssh', 'cat > received.bin\nexit "$SSH_STATUS"')
        self.stub('curl', """echo "$*" >> checks.log
case "$*" in
  *api/session*) echo '{"user":null}' ;;
  *) echo '<title>OpenDynasty · Earth</title>' ;;
esac""")

    def stub(self, name, script):
        client = self.root / name
        client.write_text('#!/bin/sh\nset -eu\n' + script + '\n')
        client.chmod(0o700)

    def receive(self, mode='complete'):
        # Exercise the actual remote command against a harmless installer. Keep
        # the archive large enough to exercise several server progress reports.
        (self.root / 'install.py').write_text(
            'from pathlib import Path\nPath("installed").touch()\n')
        (self.root / 'data.bin').write_bytes(self.payload * 4)
        with tarfile.open(self.archive, 'w:gz', compresslevel=0) as release:
            for name in ('install.py', 'data.bin'):
                release.add(self.root / name, arcname=name)
        digest = sha256(self.archive.read_bytes()).hexdigest()
        (self.root / 'deployment.txt').write_text(f'root@mock example.invalid web {digest}\n')
        self.stub('sha256sum', 'exec shasum -a 256 "$@"')
        self.stub('timeout', 'test "$1" = 600\nshift\nexec "$@"')
        (self.root / 'ssh').write_text("""#!/usr/bin/env python3
import os, shlex, subprocess, sys
from pathlib import Path

assert 'StrictHostKeyChecking=yes' in sys.argv and '-T' in sys.argv
base = shlex.quote(str(Path.cwd() / 'releases'))
command = sys.argv[-1].replace('/opt/opendynasty/releases', base)
assert base in command and '/opt/' not in command
data = sys.stdin.buffer.read()
mode = os.environ['TRANSFER']
if mode == 'truncated':
    data = data[:-1]
elif mode == 'oversized':
    data += b'x'
elif mode == 'corrupt':
    data = bytes([data[0] ^ 1]) + data[1:]
sys.exit(subprocess.run(['/bin/sh', '-c', command], input=data).returncode)
""")
        return self.launch(mode=mode)

    def launch(self, status=0, mode='complete'):
        env = dict(os.environ, PATH=f"{self.root}:{os.environ['PATH']}", SSH_STATUS=str(status), TRANSFER=mode)
        return subprocess.run(['/bin/bash', self.command], env=env, capture_output=True,
                              input=b'unrelated terminal input\n', timeout=12)

    def test_sends_only_archive_bytes(self):
        result = self.launch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.root / 'received.bin').read_bytes(), self.payload)
        self.assertIn('/opendynasty/api/session', (self.root / 'checks.log').read_text())

    def test_upload_progress_and_verified_install(self):
        result = self.receive()
        self.assertEqual(result.returncode, 0, (result.stderr, result.stdout))
        size = self.archive.stat().st_size
        mib = f'{size / 1048576:.2f}'
        before = f'Verified archive size: {mib} MiB ({size} bytes)'.encode()
        self.assertLess(result.stdout.index(before), result.stdout.index(b'Connected.'))
        log = (self.root / 'deployment.log').read_text()
        updates = [s for s in log.splitlines() if s.startswith('Upload ')]
        self.assertEqual(updates[0], f'Upload 0.00 / {mib} MiB (0%)')
        self.assertGreater(len(updates), 2)
        self.assertEqual(updates[-1], f'Upload {mib} / {mib} MiB (100%)')
        percents = [int(s.split('(')[1][:-2]) for s in updates]
        self.assertEqual(percents, sorted(set(percents)))
        self.assertIn('release.tgz: OK', log)
        release, = (self.root / 'releases').iterdir()
        self.assertTrue((release / 'installed').exists())
        self.assertEqual((release / 'data.bin').read_bytes(), self.payload * 4)

    def test_receiver_rejects_bad_transfers_before_unpacking(self):
        for mode, text in [('truncated', b'Upload incomplete'), ('oversized', b'Upload too large'),
                           ('corrupt', b'FAILED')]:
            with self.subTest(mode=mode):
                result = self.receive(mode)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(text, result.stdout)
                self.assertFalse((self.root / 'checks.log').exists())
                for release in (self.root / 'releases').iterdir():
                    self.assertEqual(list(release.iterdir()), [])

    def test_mismatch_stops_before_upload(self):
        self.archive.write_bytes(b'corrupt')
        self.assertNotEqual(self.launch().returncode, 0)
        self.assertFalse((self.root / 'received.bin').exists())
        self.assertFalse((self.root / 'checks.log').exists())

    def test_failure_survives_logging_pipeline(self):
        self.assertEqual(self.launch(status=73).returncode, 73)
        self.assertFalse((self.root / 'checks.log').exists())


if __name__ == '__main__':
    unittest.main()
