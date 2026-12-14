"""Public URL, legacy app launches and QR links with no live credentials."""
from pathlib import Path
import json, os, re
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
url = 'https://zoojournal.pl/'
legacy = 'https://demidius.github.io/bird-department-log/'
card = '11111111-2222-4333-8444-555555555555'
html = re.sub(r'<script src="https://cdn\.jsdelivr[^>]*></script>',
              '<script src="mock.js"></script>', (root/'index.html').read_text())


def serve(route):
    address = route.request.url.split('?')[0].split('#')[0]
    for base in (url, legacy):
        if address.startswith(base):
            path = address[len(base):]
            if not path:
                return route.fulfill(content_type='text/html', body=html)
            if path in ('v2/', 'v2/index.html'):
                return route.fulfill(path=root/'v2/index.html')
            if path == 'mock.js':
                return route.fulfill(path=root/'tests/mock_supabase.js')
            if (root/path).is_file():
                return route.fulfill(path=root/path)
    route.abort()


with sync_playwright() as pw:
    opts = {'executable_path': os.environ['CHROME']} if os.getenv('CHROME') else {}
    browser = pw.chromium.launch(**opts, args=['--no-sandbox'])
    p = browser.new_page(service_workers='block', is_mobile=True, has_touch=True,
                         viewport={'width': 390, 'height': 844})
    p.route('**/*', serve)
    for start, expected in [(url, url), (url+'v2/', url), (url+'v2/index.html?lang=pl#abc', url+'?lang=pl#abc'),
                            (legacy+'v2/', legacy), (legacy+'v2/#auth', legacy+'#auth'),
                            (legacy+'v2/?a='+card, url), (url+'v2/?a='+card, url)]:
        p.goto(start)
        p.wait_for_selector('#lgl', timeout=10000)
        assert p.url == expected, (start, p.url)
        assert p.evaluate("qrUrl({id:'abc'})") == url+'?a=abc'
        assert p.evaluate("APP_URL") == url
        if '?a=' in start:
            assert p.evaluate('QR_OPEN') == card
    browser.close()
for name in ['manifest.webmanifest','manifest-phone.webmanifest']:
    manifest = json.loads((root/name).read_text())
    assert manifest['id'] == manifest['start_url'] == manifest['scope'] == './'
print('Root and legacy URLs, QR, sharing and PWA OK')
