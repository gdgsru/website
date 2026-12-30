import os
import re
import json
import urllib.request
import urllib.error


def load_public_config():
    url = os.environ.get('SUPABASE_URL', '').strip()
    anon = os.environ.get('SUPABASE_ANON_KEY', '').strip()
    if url and anon:
        return url.rstrip('/'), anon

    cfg_path = os.path.join('cloudflare-pages-site', 'config.js')
    with open(cfg_path, 'r', encoding='utf-8') as f:
        cfg = f.read()
    m_url = re.search(r'''SUPABASE_URL\s*=\s*["']([^"']+)["']''', cfg)
    m_key = re.search(r'''SUPABASE_ANON_KEY\s*=\s*["']([^"']+)["']''', cfg)
    if not m_url or not m_key:
        raise RuntimeError('Set SUPABASE_URL and SUPABASE_ANON_KEY env vars or populate cloudflare-pages-site/config.js')
    return m_url.group(1).rstrip('/'), m_key.group(1)


schema_path = 'supabase/live-schema-reference.sql' if os.path.exists('supabase/live-schema-reference.sql') else 'supabase/full-setup.sql'
with open(schema_path, 'r', encoding='utf-8') as f:
    text = f.read()

tables = re.findall(r'(?:-- public\.([a-zA-Z0-9_]+)\s*\(|CREATE TABLE (?:IF NOT EXISTS )?public\.([a-zA-Z0-9_]+))', text, re.IGNORECASE)
tables = [a or b for a, b in tables]
print(f'Tables found in {schema_path}:', sorted(set(tables)))

base_url, anon = load_public_config()
url = f'{base_url}/rest/v1/'
headers = {'apikey': anon, 'Authorization': f'Bearer {anon}'}

for tbl in sorted(set(tables)):
    try:
        req = urllib.request.Request(f'{url}{tbl}?select=*&limit=1', headers=headers)
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode())
            if len(data) > 0:
                print(f'  [PUBLIC] Table {tbl}: readable ({len(data)} row sample)')
            else:
                print(f'  [EMPTY/RLS] Table {tbl}: HTTP 200 with 0 rows (empty or filtered by RLS)')
    except urllib.error.HTTPError as e:
        if e.code in (401, 403):
            print(f'  [SECURED] Table {tbl}: RLS restricted (HTTP {e.code})')
        else:
            print(f'  [FAIL] Table {tbl}: HTTP {e.code}')
    except Exception as e:
        print(f'  [FAIL] Table {tbl}: {e}')
