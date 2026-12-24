// آزمون نسخهٔ ۰.۳۰ — داشبورد ۳تایی، نمای بازشدهٔ کارت، اشتراک/ذخیره، پنل
const { chromium } = require('playwright');
const API = 'https://yxmtq3caijh0fao8kfiu.baas.arianet.app/rest/v1';

const bizs = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1, name: 'کسب‌وکار ' + (i + 1), text: 'توضیح کسب‌وکار ' + (i + 1),
  icon: 'store', category: 'shopping', link: 'https://eitaa.com/b' + (i + 1),
  created_at: new Date(Date.now() - i * 86400000).toISOString(),
}));
const needs = Array.from({ length: 5 }, (_, i) => ({
  id: i + 1, title: 'نیاز ' + (i + 1), description: 'شرح نیاز ' + (i + 1),
  category: 'service', location: 'مشهد', created_at: new Date(Date.now() - i * 3600000).toISOString(),
  creator_user_id: 'u1',
}));
const chans = [
  { id: 10, name: 'کانال آزمون', kind: 'channel', category: 'news', link: 'https://eitaa.com/testchan', description: 'توضیح کانال', avatar_char: 'ک', avatar_url: '', eitaa_verified: true, member_count: 500, member_count_prev: 480, votes: 12, views_avg: 300, last_post_at: new Date().toISOString(), created_at: new Date().toISOString() },
];

let bookmarkPosted = null;

async function mockRoutes(page) {
  await page.route('**/rest/v1/**', async (route) => {
    const url = route.request().url();
    const path = url.split('/rest/v1/')[1].split('?')[0];
    const r = (data, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(data) });
    if (path === 'channels') return r(chans);
    if (path === 'needs') return r(needs);
    if (path === 'businesses') return r(bizs);
    if (path === 'slides') return r([]);
    if (path === 'need_answers') return r([{ need_id: 1 }, { need_id: 1 }]);
    if (path === 'rpc/channel_click_stats') return r([{ channel_id: 10, unique_clicks: 7 }]);
    if (path === 'bookmarks') {
      if (route.request().method() === 'POST') {
        bookmarkPosted = route.request().postDataJSON();
        return r(null, 201);
      }
      return r(bookmarkPosted ? [{ id: 1, entity_type: bookmarkPosted[0].entity_type, entity_id: bookmarkPosted[0].entity_id, entity_title: bookmarkPosted[0].entity_title, created_at: new Date().toISOString() }] : []);
    }
    if (path === 'ads') return r([]);
    if (path === 'notifications') return r([]);
    return r([]);
  });
}

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/thaura/tools/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
  await mockRoutes(page);
  await page.goto('file:///home/thaura/mini-vitrin/index.html');
  await page.waitForTimeout(800);

  // ۱) داشبورد: فقط ۳ کارت کسب‌وکار و ۳ کارت نیاز
  const bizCount = await page.locator('#bizList .biz-card').count();
  const needCount = await page.locator('#needPreview .need-card').count();
  console.log('biz cards on home:', bizCount, '| need cards on home:', needCount);
  if (bizCount !== 3 || needCount !== 3) throw new Error('DASHBOARD LIMIT FAILED');

  // ۲) کلیک روی کارت کسب‌وکار → نمای بازشده با اشتراک/ذخیره
  await page.locator('#bizList .biz-card[data-id]').first().click();
  await page.waitForTimeout(500);
  const detailVisible = await page.locator('.detail-card').count();
  const shareBtns = await page.locator('.detail-card .share-btn').count();
  const bmBtns = await page.locator('.detail-card .bm-btn').count();
  console.log('biz detail visible:', detailVisible, '| share:', shareBtns, '| bookmark:', bmBtns);
  if (!detailVisible || shareBtns !== 1 || bmBtns !== 1) throw new Error('BIZ DETAIL FAILED');

  // ۳) ذخیره: POST به bookmarks و تغییر وضعیت دکمه
  await page.locator('.detail-card .bm-btn').click();
  await page.waitForTimeout(500);
  console.log('bookmark POST body:', JSON.stringify(bookmarkPosted));
  if (!bookmarkPosted || bookmarkPosted[0].entity_type !== 'business') throw new Error('BOOKMARK POST FAILED');
  const saved = await page.locator('.detail-card .bm-btn.saved').count();
  console.log('bookmark button saved state:', saved);
  if (saved !== 1) throw new Error('BOOKMARK STATE FAILED');

  // ۴) پاسپورت کانال: اشتراک/ذخیره
  await page.goto('file:///home/thaura/mini-vitrin/index.html#channel/10');
  await page.reload();
  await page.waitForTimeout(800);
  const pShare = await page.locator('.passport .share-btn').count();
  const pBm = await page.locator('.passport .bm-btn').count();
  console.log('passport share:', pShare, '| bookmark:', pBm);
  if (pShare !== 1 || pBm !== 1) throw new Error('PASSPORT ACTIONS FAILED');

  // ۵) جزئیات نیاز: اشتراک/ذخیره
  await page.goto('file:///home/thaura/mini-vitrin/index.html#need/1');
  await page.reload();
  await page.waitForTimeout(800);
  const nShare = await page.locator('#needDetailBox .share-btn').count();
  const nBm = await page.locator('#needDetailBox .bm-btn').count();
  console.log('need detail share:', nShare, '| bookmark:', nBm);
  if (nShare !== 1 || nBm !== 1) throw new Error('NEED DETAIL ACTIONS FAILED');

  // ۶) صفحهٔ کسب‌وکار: کسب‌وکار هفته + فهرست کامل
  await page.goto('file:///home/thaura/mini-vitrin/index.html#biz');
  await page.reload();
  await page.waitForTimeout(800);
  const week = await page.locator('.biz-week__badge').count();
  const fullList = await page.locator('#bizPageList .biz-card').count();
  console.log('biz-of-week badge:', week, '| full biz list:', fullList);
  if (week !== 1 || fullList !== 6) throw new Error('BIZ WEEK FAILED'); // ۵ کارت + ۱ ویژه

  // ۷) پروفایل: بخش «ذخیره‌شده‌های من» (شبیه‌سازی نشست ایتا)
  await page.route('**/rest/v1/rpc/my_submissions*', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
  await page.evaluate(() => {
    Object.assign(window.VMiniAuth, {
      current: () => ({ token: 't', user: { id: 'u1', display_name: 'تستر', eitaa_user_id: 1 } }),
      inEitaa: () => true,
      syncEitaaSession: async () => {},
      logout: async () => {},
    });
    location.hash = '#account';
  });
  await page.waitForTimeout(800);
  const bmSection = await page.locator('#myBookmarksBox .mysub-item').count();
  console.log('profile bookmark rows:', bmSection);
  if (bmSection !== 1) throw new Error('PROFILE BOOKMARKS FAILED');

  console.log('FRONTEND TESTS PASSED', errors.length ? '| JS ERRORS: ' + errors.join(' ; ') : '| no JS errors');
  await browser.close();
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
