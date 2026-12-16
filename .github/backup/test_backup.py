import io
import json
import os
from pathlib import Path
import secrets
import tarfile
import tempfile
import unittest
from unittest.mock import patch
from cryptography.exceptions import InvalidTag
import run


DRIVE = dict(client_id='123-demo.apps.googleusercontent.com',
             client_secret='test_only_0000', refresh_token='sample2')


class BackupTest(unittest.TestCase):
    def test_isolated_drive_client(self):
        with patch.dict(os.environ, DRIVE_TOKEN=json.dumps(DRIVE)):
            env = run.drive_env()
            self.assertEqual(env['RCLONE_CONFIG_ZJ_CLIENT_ID'], DRIVE['client_id'])
            self.assertEqual(env['RCLONE_CONFIG_ZJ_CLIENT_SECRET'], DRIVE['client_secret'])
            self.assertEqual(env['RCLONE_CONFIG_ZJ_SCOPE'], 'drive.file')
            token = json.loads(env['RCLONE_CONFIG_ZJ_TOKEN'])
            self.assertEqual(token['refresh_token'], DRIVE['refresh_token'])
            self.assertEqual(token['access_token'], 'expired')
            self.assertLess(token['expiry'], '2020-01-01')
            self.assertNotIn('client_secret', token)

    def test_no_shared_client_fallback(self):
        for key in DRIVE:
            with patch.dict(os.environ, DRIVE_TOKEN=json.dumps({**DRIVE, key: ''})):
                with self.assertRaises(ValueError):
                    run.drive_env()
        with patch.dict(os.environ, DRIVE_TOKEN=json.dumps({**DRIVE, 'client_id': 'invalid'})):
            with self.assertRaises(ValueError):
                run.drive_env()

    def test_temporary_reports_do_not_mask_missing_files(self):
        current = [['journal-photos', 'current', '23', 't']]
        legacy = [['bird-photos', 'legacy', '171824', 't']]
        cache = [['report-inventory', 'mail.xlsx', '35', 't']]
        with patch.object(run, 'pg', return_value=json.dumps(legacy+current+cache)):
            self.assertEqual(run.inventory(), legacy+current)

    def test_incomplete_or_unexpected_photo_inventory(self):
        current = [['journal-photos', 'current', '23', 't']]
        legacy = [['bird-photos', 'legacy', '171824', 't']]
        future = [['unexpected', 'future', '25', 't']]
        for rows in (current, legacy, current+legacy+legacy, current+legacy+future):
            with self.subTest(rows=rows), patch.object(run, 'pg', return_value=json.dumps(rows)):
                with self.assertRaises(RuntimeError):
                    run.inventory()

    def test_safe_errors(self):
        for raw, expected in [(b'password authentication failed', 'database login'),
                              (b'certificate verify failed', 'TLS validation'),
                              (b'invalid_grant', 'Drive authorization'),
                              (b'error', 'external tool exit 1')]:
            e = run.subprocess.CalledProcessError(1, ['secret'], stderr=raw+b' private info')
            self.assertEqual(run.failure_category(e), expected)

    def test_database_ca(self):
        with patch.object(run, 'build_opener') as opener, tempfile.TemporaryDirectory() as work:
            target = Path(work)/'supabase.crt'
            response = opener.return_value.open.return_value.__enter__.return_value
            for raw in (b'<html>error</html>', b'-----BEGIN CERTIFICATE-----'*2):
                response.read.return_value = raw
                with self.assertRaises(ValueError):
                    run.fetch_ca(target)
                self.assertFalse(target.exists())
        with patch.dict(os.environ, DB_HOST='example', DB_PASSWORD='fake', ZJ_CA_DIR='/private'), patch.object(run,'run') as command:
            run.pg('psql')
            self.assertEqual(command.call_args.kwargs['env']['PGSSLMODE'], 'verify-full')
            self.assertIn(':/supabase.crt:ro', ' '.join(command.call_args.args))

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
                DRIVE_TOKEN=json.dumps(DRIVE), PRUNE='true', GITHUB_EVENT_NAME='schedule'):
            file = Path(root)/'test.zjb'
            file.write_bytes(b'original')
            (file.parent/'download.zjb').write_bytes(b'corrupted')
            with patch.object(run, 'run') as command:
                with self.assertRaises(RuntimeError):
                    run.upload(file)
                self.assertEqual(command.call_count, 2)


if __name__ == '__main__':
    unittest.main()
