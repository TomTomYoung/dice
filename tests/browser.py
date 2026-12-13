"""Run with python tests/browser.py after installing Playwright and Chromium."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('CHROMIUM'))
    errors = []
    for width in (320, 375, 1280):
        page = browser.new_page(viewport={'width': width, 'height': 800}, has_touch=True)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.set_default_timeout(4000)
        page.goto((root / 'index.html').as_uri())
        assert page.evaluate('document.documentElement.scrollWidth') == width
        page.click('#rollBtn')
        assert page.is_disabled('#diceCount')
        page.wait_for_selector('#history li')
        page.locator('.die').first.tap()
        held = page.locator('.die').first.get_attribute('aria-label')
        page.check('#quick')
        page.click('#rollBtn')
        assert page.locator('.die').first.get_attribute('aria-label') == held
        assert page.locator('#history li:first-child u').count() == 1
        page.click('#release')
        page.fill('#diceCount','12')
        page.press('#diceCount','Tab')
        assert page.locator('.die').count() == 12
        page.evaluate('''async () => {
            for (let i=0; i<24; i++) {
                await roll();
                const visible = dice.map(({cube}) => {
                    const transform = el => new DOMMatrix(getComputedStyle(el).transform);
                    return [...cube.children].find(face =>
                        transform(cube).multiply(transform(face)).m33 > 0.99
                    ).children.length;
                });
                if (visible.some((v,j)=>v!==dice[j].value)) throw Error('face mismatch');
                const total = Number(document.querySelector('#results strong').textContent);
                if (visible.reduce((a,b)=>a+b,0)!==total) throw Error('total mismatch');
            }
        }''')
        assert page.locator('#history li').count() == 20
        page.click('#clear')
        assert page.locator('#history li').count() == 0
        assert page.evaluate('document.documentElement.scrollWidth') == width
        print('Rolls, holds, totals, history', width)
        page.close()
    for demo in ('dice-2d.html','dice-css3d.html'):
        page = browser.new_page()
        page.set_default_timeout(5000)
        page.on('pageerror', lambda e: errors.append(str(e)))
        page.goto((root / demo).as_uri())
        page.check('#debugMode')
        page.fill('#debugValues','1,2,3,4,5,6')
        page.press('#debugValues','Space')
        assert not page.is_disabled('#rollBtn')
        page.evaluate("""() => {
            document.querySelector('#rollBtn').click();
            const count=document.querySelector('#diceCount');
            count.value=6;
            count.dispatchEvent(new Event('change'));
        }""")
        assert not page.is_disabled('#rollBtn')
        page.click('#rollBtn')
        page.click('#resetBtn')
        page.wait_for_timeout(1450)
        assert not page.is_visible('#results')
        page.click('#rollBtn')
        page.wait_for_selector('#results')
        assert page.text_content('#results strong') == '21'
        assert '1, 2, 3, 4, 5, 6' in page.text_content('#results')
        if 'css3d' in demo:
            page.check('#algVisual')
            page.click('#rollBtn')
            page.wait_for_selector('#results')
            assert page.text_content('#results strong') == '21'
        print('Count change, reset and fresh roll', demo)
        page.close()
    assert not errors, errors
    browser.close()
