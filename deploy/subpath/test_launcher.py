# SPDX-License-Identifier: AGPL-3.0-only
"""Exercise the packaged Mac launcher with both network clients stubbed."""
from hashlib import sha256
import os
from pathlib import Path
import shutil
import subprocess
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

    def launch(self, status=0):
        env = dict(os.environ, PATH=f"{self.root}:{os.environ['PATH']}", SSH_STATUS=str(status))
        return subprocess.run(['/bin/bash', self.command], env=env, capture_output=True,
                              input=b'unrelated terminal input\n', timeout=12)

    def test_sends_only_archive_bytes(self):
        result = self.launch()
        self.assertEqual(result.returncode, 0, result.stderr)
        self.assertEqual((self.root / 'received.bin').read_bytes(), self.payload)
        self.assertIn('/opendynasty/api/session', (self.root / 'checks.log').read_text())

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
