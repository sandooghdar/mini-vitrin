// آزمون ۰.۳۱ — باز شدن کارت کسب‌وکار از تب کسب‌وکار + سد لینک غیرایتا
const { chromium } = require('playwright');
const bizs = Array.from({ length: 4 }, (_, i) => ({
  id: i + 1, name: 'کسب‌وکار ' + (i + 1), text: 'توضیح', icon: 'store',
  category: 'shopping', link: 'https://eitaa.com/b' + (i + 1),
  created_at: new Date().toISOString(),
}));

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/thaura/tools/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/rest/v1/**', async (route) => {
    const path = route.request().url().split('/rest/v1/')[1].split('?')[0];
    const r = (data) => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(data) });
    if (path === 'channels') return r([{ id: 10, name: 'کانال', kind: 'channel', category: 'news', link: 'https://eitaa.com/t', description: '', avatar_char: 'ک', avatar_url: '', eitaa_verified: false, member_count: 1, member_count_prev: null, votes: 0, views_avg: null, last_post_at: null, created_at: new Date().toISOString() }]);
    if (path === 'needs') return r([]);
    if (path === 'businesses') return r(bizs);
    if (path === 'slides') return r([]);
    if (path === 'rpc/channel_click_stats') return r([]);
    if (path === 'bookmarks') return r([]);
    if (path === 'ads') return r([]);
    return r([]);
  });
  await page.goto('file:///home/thaura/mini-vitrin/index.html#biz');
  await page.waitForTimeout(800);

  // ۱) کلیک روی کارت در تب کسب‌وکار → نمای بازشده (باگ گزارش‌شده)
  await page.locator('#bizPageList .biz-card[data-id="3"]').click();
  await page.waitForTimeout(500);
  const detail = await page.locator('.detail-card').count();
  const hash = await page.evaluate(() => location.hash);
  console.log('biz tab click → detail:', detail, '| hash:', hash);
  if (detail !== 1 || hash !== '#biz/3') throw new Error('BIZ TAB CLICK FAILED');

  // ۲) سد لینک غیرایتا در فرم ثبت
  await page.goto('file:///home/thaura/mini-vitrin/index.html#register');
  await page.waitForTimeout(600);
  await page.fill('#regName', 'آزمون ثبت');
  await page.fill('#regLink', 'https://example.com/shop');
  let posted = null;
  await page.route('**/rest/v1/channel_submissions', async (route) => {
    if (route.request().method() === 'POST') { posted = true; return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' }); }
    return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
  });
  await page.click('#registerForm button[type=submit]');
  await page.waitForTimeout(400);
  const toastText = await page.locator('#toast').innerText().catch(() => '');
  console.log('non-eitaa link → POST sent:', posted, '| toast:', toastText);
  if (posted) throw new Error('NON-EITAA LINK ACCEPTED');
  if (!toastText.includes('ایتا')) throw new Error('NO EITAA TOAST');

  // ۳) لینک ایتا می‌گذرد
  await page.fill('#regLink', 'https://eitaa.com/mychannel');
  await page.click('#registerForm button[type=submit]');
  await page.waitForTimeout(500);
  console.log('eitaa link → POST sent:', posted);
  if (!posted) throw new Error('EITAA LINK REJECTED');

  console.log('V031 TESTS PASSED', errors.length ? '| JS ERRORS: ' + errors.join(' ; ') : '| no JS errors');
  await browser.close();
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
