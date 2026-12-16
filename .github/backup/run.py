"""Run only on an ephemeral runner. Never log query output, paths or credentials."""
import datetime as dt
import hashlib
from archive import encrypt, decrypt
import json
import os
from pathlib import Path
import re
import ssl
import subprocess
import sys
import tempfile
from urllib.parse import quote
from urllib.request import Request, HTTPRedirectHandler, build_opener
from zoneinfo import ZoneInfo

ROOT = 'zj:ZooJournal Backups/'
WARSAW = ZoneInfo('Europe/Warsaw')
NAME = re.compile(r'zj-(\d{8}T\d{6}Z)-\d+-\d+\.zjb')
BASE = Path('v2/js/base.js')
ENV = {'PATH': os.environ['PATH'], 'LANG': 'C.UTF-8'}


def run(*cmd, env=None, data=None, out=subprocess.PIPE):
    return subprocess.run(cmd, env={**ENV, **(env or {})}, input=data,
                          stdout=out, stderr=subprocess.PIPE, check=True).stdout


def failure_category(error):
    # Only emit fixed labels. stderr may include names, account data or credentials.
    if isinstance(error, subprocess.CalledProcessError):
        detail = (error.stderr or b'').lower()
        for label, fragments in (
            ('CA bundle', (b'root certificate file', b'could not read root certificate')),
            ('TLS validation', (b'certificate verify failed', b'does not match host name', b'self-signed')),
            ('database login', (b'password authentication failed', b'wrong password', b'invalid password', b'sasl authentication failed')),
            ('database address', (b'tenant or user not found', b'could not translate host name', b'tenant not found')),
            ('connection limit', (b'max client', b'too many connections', b'pool_size', b'circuit breaker')),
            ('connection options', (b'unsupported startup parameter', b'unsupported parameter', b'options parameter')),
            ('database privileges', (b'permission denied', b'row-level security')),
            ('network', (b'timeout', b'timed out', b'connection refused', b'network is unreachable')),
            ('database TLS', (b'ssl error', b'ssl connection', b'ssl handshake')),
            ('client version', (b'version mismatch', b'unsupported version')),
            ('Drive authorization', (b'invalid_grant', b'invalid_client', b'failed to refresh', b'configure drive')),
            ('Drive quota', (b'storagequotaexceeded', b'quota exceeded')),
            ('container', (b'docker:', b'cannot connect to the docker daemon')),
            ('connection rejected', (b'fatal:', b'connection to server')),
        ):
            if any(part in detail for part in fragments):
                return label
        return 'external tool exit ' + str(int(error.returncode))
    return type(error).__name__


def drive_env():
    # Keep OAuth credentials out of argv, files and public logs. Start with
    # a refresh so the first verification cannot pass on a short-lived token.
    bundle = json.loads(os.environ['DRIVE_TOKEN'])
    if not isinstance(bundle, dict) or not all(
        isinstance(bundle.get(field), str) and re.fullmatch(r'[!-~]+', bundle[field])
        for field in ('client_id', 'client_secret', 'refresh_token')
    ):
        raise ValueError('Incomplete Drive credentials')
    if not re.fullmatch(r'[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com', bundle['client_id']):
        raise ValueError('Invalid Google OAuth client')
    # A blank access token triggers rclone's legacy format, losing refresh_token.
    token = dict(refresh_token=bundle['refresh_token'], token_type='Bearer',
                 expiry='2000-01-01T00:00:00Z', access_token='expired')
    return dict(RCLONE_CONFIG_ZJ_TYPE='drive', RCLONE_CONFIG_ZJ_SCOPE='drive.file',
                RCLONE_CONFIG_ZJ_CLIENT_ID=bundle['client_id'],
                RCLONE_CONFIG_ZJ_CLIENT_SECRET=bundle['client_secret'],
                RCLONE_CONFIG_ZJ_TOKEN=json.dumps(token))


def config():
    keys = 'DB_HOST DB_PASSWORD VIEWER_LOGIN VIEWER_PASSWORD DRIVE_TOKEN PASSPHRASE'.split()
    for key in keys:
        if not os.getenv(key):
            raise ValueError('Missing ' + key)
    if not re.fullmatch(r'aws-\d+-[a-z0-9-]+\.pooler\.supabase\.com', os.environ['DB_HOST']):
        raise ValueError('Use Session pooler host only')
    drive_env()
    pw = os.environ['PASSPHRASE']
    if len(pw) < 32 or '\n' in pw or '\r' in pw:
        raise ValueError('Use a random single-line passphrase of at least 32 characters')


# Official SSL configuration link in the project's Supabase Database Settings.
SUPABASE_CA = 'https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt'


def fetch_ca(target):
    with build_opener(NoRedirect()).open(SUPABASE_CA, timeout=30) as resp:
        pem = resp.read(16385).strip()
    if len(pem) > 16384 or pem.count(b'-----BEGIN CERTIFICATE-----') != 1:
        raise ValueError('Unexpected certificate bundle')
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
    context.load_verify_locations(cadata=pem.decode('ascii'))
    if context.cert_store_stats()['x509_ca'] != 1:
        raise ValueError('Invalid Supabase CA')
    target.write_bytes(pem+b'\n')


def pg(cmd, *args, **kw):
    env = dict(PGHOST=os.environ['DB_HOST'], PGUSER='postgres.nszeqgopzonpplfznaat',
               PGPASSWORD=os.environ['DB_PASSWORD'], PGDATABASE='postgres', PGPORT='5432',
               PGSSLMODE='verify-full', PGSSLROOTCERT='/supabase.crt',
               PGCONNECT_TIMEOUT='20', PGOPTIONS='-c default_transaction_read_only=on')
    flags = [part for key in env for part in ('-e', key)]
    ca = str(Path(os.environ['ZJ_CA_DIR']) / 'supabase.crt')
    return run('docker', 'run', '--rm', '-v', ca+':/supabase.crt:ro', *flags,
               'postgres:17', cmd, *args, env=env, **kw)


def inventory():
    sql = """select coalesce(json_agg(json_build_array(bucket_id,name,metadata->>'size',
               updated_at) order by bucket_id,name),'[]') from storage.objects"""
    result = json.loads(pg('psql', '-XAt', '-v', 'ON_ERROR_STOP=1', '-c', sql))
    # The report mailer generates these temporary Excel files from the database.
    # Require the approved legacy photo as well as a nonempty current journal.
    if any(row[0] not in ('report-inventory', 'bird-photos', 'journal-photos') for row in result):
        raise RuntimeError('Review new storage bucket')
    if not any(row[0] == 'journal-photos' for row in result):
        raise RuntimeError('Empty storage')
    if sum(row[0] == 'bird-photos' for row in result) != 1:
        raise RuntimeError('Review legacy photo inventory')
    return [row for row in result if row[0] != 'report-inventory']


def dump(folder):
    target = folder / 'database.dump'
    with target.open('wb') as f:
        pg('pg_dump', '-Fc', '--schema=public', '--schema=app', '--schema=auth',
           '--schema=storage', '--schema=supabase_migrations', out=f)
    print('Validating database archive', flush=True)
    # Read every compressed segment locally. Do not execute SQL on the source.
    run('docker', 'run', '--rm', '-v', str(target)+':/dump:ro', 'postgres:17',
        'pg_restore', '-f', '/dev/null', '/dump')
    listing = run('docker', 'run', '--rm', '-v', str(target)+':/dump:ro',
                  'postgres:17', 'pg_restore', '-l', '/dump')
    for item in (b'public records', b'public species', b'auth users', b'storage objects'):
        if b'TABLE DATA '+item+b' ' not in listing:
            raise RuntimeError('Incomplete table list')
    (folder / 'contents.txt').write_bytes(listing)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def digest(path):
    with path.open('rb') as f:
        return hashlib.file_digest(f, 'sha256').hexdigest()


def photos(folder, rows):
    src = BASE.read_text()
    url = re.search(r"const SB_URL = '([^']+)'", src)[1]
    if url != 'https://nszeqgopzonpplfznaat.supabase.co':
        raise ValueError('Unexpected project')
    headers = {'apikey': re.search(r"const SB_KEY = '([^']+)'", src)[1]}
    login = os.environ['VIEWER_LOGIN']
    payload = json.dumps(dict(email=login if '@' in login else login+'@zoo-log.invalid',
                              password=os.environ['VIEWER_PASSWORD'])).encode()
    client = build_opener(NoRedirect())
    req = Request(url+'/auth/v1/token?grant_type=password', payload,
                  {**headers, 'Content-Type': 'application/json'})
    with client.open(req, timeout=30) as resp:
        headers['Authorization'] = 'Bearer '+json.load(resp)['access_token']
    manifest = []
    objects = folder/'objects'
    objects.mkdir()
    for i, (bucket, key, size, updated) in enumerate(rows):
        if any(s in ('', '.', '..') for s in [bucket, *key.split('/')]):
            raise ValueError('Unsupported object name')
        endpoint = url+'/storage/v1/object/authenticated/'+quote(bucket, safe='')+'/'+quote(key)
        # Numeric local names keep arbitrary Storage names out of filesystem paths.
        path = objects/str(i)
        with client.open(Request(endpoint, headers=headers), timeout=60) as resp, path.open('wb') as f:
            while chunk := resp.read(1024*1024):
                f.write(chunk)
            mime = resp.headers.get_content_type()
        if path.stat().st_size != int(size):
            raise RuntimeError('Wrong object length')
        manifest.append(dict(bucket=bucket, key=key, size=int(size), updated=updated,
                             mime=mime, file='objects/'+str(i), sha256=digest(path)))
    (folder/'objects.json').write_text(json.dumps(manifest))


def seal(folder, dest):
    tar = folder.parent/'plain.tar.gz'
    run('tar', '-czf', tar, '-C', folder, '.')
    pw = os.environ['PASSPHRASE']
    dest.write_bytes(encrypt(tar.read_bytes(), pw))
    if hashlib.sha256(decrypt(dest.read_bytes(), pw)).hexdigest() != digest(tar):
        raise RuntimeError('Decryption check failed')
    tar.unlink()


def expired(names):
    dated = {}
    for name in names:
        if m := NAME.fullmatch(name):
            dated[name] = dt.datetime.strptime(m[1], '%Y%m%dT%H%M%SZ').replace(
                tzinfo=dt.timezone.utc).astimezone(WARSAW).date()
    keep = set()
    for count, group in [(14, lambda d: d), (8, lambda d: d.isocalendar()[:2]),
                         (12, lambda d: (d.year, d.month))]:
        seen = set()
        for name in sorted(dated, reverse=True):
            tag = group(dated[name])
            if tag not in seen:
                keep.add(name)
                seen.add(tag)
            if len(seen) == count:
                break
    return sorted(set(dated)-keep)


def upload(file):
    env = drive_env()
    def drive(*args):
        return run('rclone', '--config', '/dev/null', *args, env=env)
    drive('copyto', file, ROOT+file.name, '--immutable')
    check = file.parent/'download.zjb'
    drive('copyto', ROOT+file.name, check)
    if digest(check) != digest(file):
        raise RuntimeError('Drive verification failed')
    print('Encrypted Drive copy verified.')
    if os.getenv('PRUNE') == 'true' and os.getenv('GITHUB_EVENT_NAME') == 'schedule':
        names = drive('lsf', ROOT, '--files-only').decode().splitlines()
        if file.name not in names or len(names) != len(set(names)):
            raise RuntimeError('Unexpected Drive listing')
        for old in expired(names):
            if old != file.name:
                drive('deletefile', ROOT+old, '--drive-use-trash=true')


def main():
    config()
    os.umask(0o077)
    with tempfile.TemporaryDirectory() as work:
        print('Checking Supabase CA', flush=True)
        os.environ['ZJ_CA_DIR'] = work
        fetch_ca(Path(work)/'supabase.crt')
        folder = Path(work)/'backup'
        folder.mkdir()
        now = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
        file = Path(work)/f"zj-{now}-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}.zjb"
        if not NAME.fullmatch(file.name):
            raise ValueError('Unexpected run ID')
        print('Checking database and Storage inventory', flush=True)
        rows = inventory()
        print('Exporting database', flush=True)
        dump(folder)
        print('Checking Storage downloads', flush=True)
        photos(folder, rows)
        if rows != inventory():
            raise RuntimeError('Storage changed during export')
        (folder/'database.sha256').write_text(digest(folder/'database.dump')+'  database.dump\n')
        print('Checking encryption', flush=True)
        seal(folder, file)
        print('Uploading ciphertext', flush=True)
        upload(file)


if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Logs of this repository are public.
        print('Backup failed:', failure_category(error), file=sys.stderr)
        sys.exit(1)
