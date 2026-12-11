"""Collection PDF: the complete visible collection, group counts and seven printable columns."""
import pathlib
import shutil
import subprocess
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
exec((HERE / 'test_newui.py').read_text().split('\nwith sync_playwright()')[0])

with sync_playwright() as pw:
    browser = pw.chromium.launch(**CHROME, args=['--no-sandbox'])
    p = page(browser)
    p.evaluate("""() => {
      const base = D.an[0], department = 'ptaszarnia';
      const card = (name, data) => ({...base, id: name, name, department, ring: '', chip: '', grp: null, ...data});
      D.an = [
        card('Indigo', {ring: '<blue>', chip: '123', age_class:'num', age_n:6, age_at:ymd(Date.now())}),
        card('Flock', {grp:{m:1, f:2, u:1, j:3}}),
        card('Estimate', {grp:{unk:true, about:'20'}}),
        card('Uncounted', {grp:{unk:true}}),
        card('Hatched', {born:ymd(Date.now())}),
        card('Recovered', {age_class:'adult', age_at:'2025-01-03'}),
        card('Archived', {status:'out'}),
        card('CitesOnly', {department:'cites'})];
      const rec = (id, bird, k, f, days=0) => ({id, bird, k, f, department, at:Date.now()-days*DAY, sp:base.species_id});
      D.rec = [rec('a','Indigo','tstart',{open:1}), rec('b','Indigo','watch',{until:3}),
        rec('c','Recovered','tend',{why:1}), rec('d','Recovered','tstart',{open:1},2),
        rec('e','Flock','injury',{},3), rec('f','Hatched','watch',{place:'Hatched'}),
        rec('g','Indigo','expo',{to:D.pl.find(p => p.parent_id).name})];
      go({scr:'animals'}); st.lq='no match'; render();
    }""")
    p.locator('[data-repcollection]').click()
    table = p.locator('.rpcollection table')
    assert table.locator('thead th').count() == 7
    assert table.locator('tbody tr').count() == 6 and table.locator('caption').count() == 0
    def cells(name):
        return table.locator('tbody tr').filter(has_text=name).locator('td').all_inner_texts()
    first = cells('Indigo')
    assert first[1] == '1' and ' / ' in first[3] and '<blue>' in first[4] and '123' in first[4]
    assert '≈ 6' in first[5] and 'leczeniu' in first[6] and 'obserwacją' in first[6]
    flock = cells('Flock')
    assert flock[1:3] == ['7', '1 ♂ · 2 ♀ · 4 ?'] and '3' in flock[5] and 'uraz' in flock[6]
    assert cells('Estimate')[1] == '≈ 20' and cells('Uncounted')[1] == 'Nieznana'
    assert cells('Hatched')[5:] == ['0 dni', 'Brak oceny']
    assert 'Dorosły' in cells('Recovered')[5] and 'wyzdrowienie' in cells('Recovered')[6]
    assert p.locator('.repdoc blue').count() == 0
    assert 'CitesOnly' not in table.inner_text() and 'Archived' not in table.inner_text()
    p.locator('[data-repclose]').click()
    p.evaluate("lang='ru'; myProfile.departments=['ptaszarnia','cites']; mutedDepartments=['ptaszarnia']; go({scr:'logs'})")
    p.locator('[data-repf]').click()
    p.fill('[data-rf=from]', '2099-01-01')
    p.locator('[data-rf=from]').dispatch_event('change')
    assert p.locator('[data-repmake]').is_disabled()
    p.locator('[data-repcollection]').click()
    assert table.locator('caption').inner_text() == 'CITES'
    assert table.locator('tbody tr').count() == 1 and 'CitesOnly' in table.inner_text()
    assert table.locator('th').all_inner_texts() == ['Вид','Количество','Пол','Вольер','Отличительная черта','Возраст','Состояние здоровья']
    p.locator('[data-repclose]').click()
    assert p.locator('.repm').is_visible()
    p.evaluate("""() => {
      lang='en'; mutedDepartments=[]; const base=D.an[0];
      D.an.push(...Array.from({length:100}, (_,i) => ({...base, id:'extra'+i, name:'Printed '+String(i).padStart(3,'0')})));
      render();
    }""")
    p.locator('[data-repcollection]').click()
    assert p.locator('.rpstock caption').all_inner_texts() == ['Bird House', 'CITES']
    p.evaluate('window.print = () => { window.printCalled = true; }')
    p.locator('[data-repprint]').click()
    p.wait_for_function('window.printCalled')
    assert 'Collection table' in p.title()
    with tempfile.TemporaryDirectory() as tmp:
        pdf = p.pdf(path=str(pathlib.Path(tmp) / 'collection.pdf'), prefer_css_page_size=True)
        assert pdf.startswith(b'%PDF')
        if shutil.which('pdfinfo'):
            info = subprocess.check_output(['pdfinfo', str(pathlib.Path(tmp) / 'collection.pdf')]).decode()
            size = re.search(r'Page size:\s+([\d.]+) x ([\d.]+)', info)
            assert size and float(size[1]) > float(size[2])
        if shutil.which('pdftotext'):
            pages = subprocess.check_output(['pdftotext','-layout',str(pathlib.Path(tmp) / 'collection.pdf'),'-']).decode().split('\f')
            pages = [page for page in pages if page.strip()]
            assert len(pages) >= 3 and all('Species' in page and 'Health status' in page for page in pages)
            raw = '\n'.join(pages)
            assert all(f'Printed {i:03d}' in raw for i in range(100)) and 'Archived' not in raw
    p.evaluate("window.dispatchEvent(new Event('afterprint')); D.an=[]; go({scr:'animals'})")
    p.locator('[data-repcollection]').click()
    assert 'No animals in the collection.' in p.locator('.repdoc').inner_text()
    assert not [e for e in errors if 'fetching the script' not in e], errors
    browser.close()
    print('Collection preview, access filters, all languages and multi-page PDF: OK')
