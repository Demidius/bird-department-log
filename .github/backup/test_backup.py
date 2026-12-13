import io
import os
from pathlib import Path
import secrets
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from cryptography.exceptions import InvalidTag
import run


class BackupTest(unittest.TestCase):
    def test_roundtrip(self):
        pw = secrets.token_urlsafe(40)
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ, PASSPHRASE=pw):
            folder = Path(root)/'snapshot'
            folder.mkdir()
            (folder/'sample').write_bytes(b'test data')
            dest = Path(root)/'test.zjb'
            run.seal(folder, dest)
            data = dest.read_bytes()
            with tarfile.open(fileobj=io.BytesIO(run.decrypt(data, pw))) as tar:
                self.assertEqual(tar.extractfile('./sample').read(), b'test data')
            for invalid, key in [(data, pw+'1'), (data[:-1], pw)]:
                with self.assertRaises(InvalidTag):
                    run.decrypt(invalid, key)

    def test_retention(self):
        first = run.dt.date(2024, 1, 1)
        names = ['zj-'+(first+run.dt.timedelta(days=i)).strftime('%Y%m%d')+
                 'T020000Z-3-1.zjb' for i in range(500)]
        remove = set(run.expired(names+['other.txt']))
        kept = set(names)-remove
        self.assertNotIn('other.txt', remove)
        self.assertTrue(set(names[-14:]) <= kept)
        self.assertEqual(len({n[3:9] for n in kept}), 12)
        self.assertLessEqual(len(kept), 34)
        self.assertEqual(run.expired(names[:14]), [])

    def test_bad_upload_does_not_prune(self):
        with tempfile.TemporaryDirectory() as root, patch.dict(os.environ,
                DRIVE_TOKEN='test', PRUNE='true', GITHUB_EVENT_NAME='schedule'):
            file = Path(root)/'test.zjb'
            file.write_bytes(b'original')
            (file.parent/'download.zjb').write_bytes(b'corrupted')
            with patch.object(run, 'run') as command:
                with self.assertRaises(RuntimeError):
                    run.upload(file)
                self.assertEqual(command.call_count, 2)


if __name__ == '__main__':
    unittest.main()
