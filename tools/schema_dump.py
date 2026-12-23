#!/usr/bin/env python3
"""supabase/schema.sql from the live database. An agent runs the query tools/schema_dump.sql through the Supabase MCP (execute_sql, saved to a
file; it only reads) and then:  python3 tools/schema_dump.py <saved file>
Check that the file really builds an empty database:  node tools/schema_check.mjs"""
import json, pathlib, re, sys
ROOT = pathlib.Path(__file__).resolve().parent.parent
raw = json.loads(pathlib.Path(sys.argv[1]).read_text(encoding='utf-8'))
raw = raw['result'] if isinstance(raw, dict) else raw
rows = json.loads(re.search(r'<untrusted-data-[\w-]+>\n(\[.*\])\n</untrusted-data', raw, re.S)[1])
# functions go before the tables: columns have defaults that call them
rows.sort(key=lambda r: (7 if r['o'] == 40 else r['o'], r['k']))
TITLE = {5: 'Sequences', 10: 'Tables', 20: 'Primary keys', 21: 'Unique', 22: 'Checks', 30: 'Indexes', 40: 'Functions', 50: 'Triggers', 60: 'Foreign keys', 70: 'Row level security', 75: 'Policies',
         79: 'Rights', 90: 'Realtime', 95: 'Storage buckets'}
out = ['-- The whole schema of the live database: tables, functions, policies, rights. Written by tools/schema_dump.py, do not edit.',
       '-- For reading and for building an empty database; the data and the accounts are only in the backup.',
       '-- Change the database with a migration in supabase/migrations/, apply it, then write this file again (docs/db.md).',
       '-- Not here: the extensions, the cron jobs (notify-tick every minute, report-tick every hour) and the keys in Vault.', '',
       'create schema if not exists app;', 'set check_function_bodies = off;', '']
for r in rows:
    if r['o'] in TITLE: out += ['', f'-- ===== {TITLE.pop(r["o"])} =====', '']
    out.append(r['d'].replace('\r', ''))
text = '\n'.join(out) + '\n'
secret = [m for m in re.findall(r"eyJhbGci[\w.-]+|sb_secret_\w+|'[A-Za-z0-9_-]{40,}'", text)]
if secret: sys.exit(f'Looks like a key in the schema, not written: {[s[:12] for s in secret]}')
(ROOT / 'supabase' / 'schema.sql').write_text(text, encoding='utf-8'); print(len(rows), 'objects,', len(text) // 1024, 'KB')
