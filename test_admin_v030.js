// آزمون پنل ادمین ۰.۳۰ — جست‌وجوی سمت مرورگر + شمارندهٔ مصرف
const { chromium } = require('playwright');
const FN = 'https://yxmtq3caijh0fao8kfiu.baas.arianet.app/functions/v1/admin';

const data = {
  submissions: [
    { id: 1, name: 'نانوایی بربری', status: 'pending', link: 'https://eitaa.com/nan1', kind: 'business', created_at: '2026-12-20T10:00:00Z' },
    { id: 2, name: 'کانال خبری', status: 'approved', link: 'https://eitaa.com/news2', kind: 'channel', created_at: '2026-12-21T10:00:00Z' },
  ],
  channels: [
    { id: 10, name: 'دیوار مشکات', kind: 'group', link: 'https://eitaa.com/joinchat/abc', status: 'approved', member_count: 336, eitaa_gid: '44434462', votes: 5 },
    { id: 11, name: 'کانال آگهی', kind: 'channel', link: 'https://eitaa.com/ad3', status: 'approved', member_count: 1200, votes: 40 },
  ],
  needs: [{ id: 5, title: 'دنبال معلم ریاضی', status: 'open', category: 'education', created_at: '2026-12-22T08:00:00Z' }],
  businesses: [{ id: 3, name: 'قهوه‌خانه مدرن', category: 'service', link: 'https://eitaa.com/cafe', status: 'approved' }],
  ads: [],
  usage: [
    { fn: 'admin', day: '2026-12-24', n: 7 },
    { fn: 'admin', day: '2026-12-23', n: 5 },
    { fn: 'admin', day: '2026-11-30', n: 9 },
  ],
};

(async () => {
  const browser = await chromium.launch({
    executablePath: '/opt/thaura/tools/ms-playwright/chromium_headless_shell-1248/chrome-headless-shell-linux64/chrome-headless-shell',
  });
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  let fnCalls = 0;
  await page.route('**/functions/v1/admin*', async (route) => {
    fnCalls++;
    if (route.request().method() === 'POST') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, ...(route.request().postDataJSON().action === 'load' ? data : {}) }) });
    return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
  });
  await page.goto('file:///home/thaura/mini-vitrin/admin.html');
  await page.fill('#pw', 'test-pw');
  await page.click('#loginBtn');
  await page.waitForTimeout(600);

  // ۱) شمارندهٔ مصرف: امروز ۷، این ماه ۱۲ (نوامبر نباید جمع شود)
  const usageText = await page.locator('#usageBox').innerText();
  console.log('usage box:', usageText);
  if (!usageText.includes('۷') || !usageText.includes('۱۲')) throw new Error('USAGE COUNTER FAILED: ' + usageText);

  // ۲) جست‌وجو در تب ثبت‌ها
  const before = await page.locator('#list .card:not(.meta)').count();
  await page.fill('#adminSearch', 'نانوایی');
  await page.waitForTimeout(300);
  const after = await page.locator('#list .card:not(.meta)').count();
  const hasNan = await page.locator('#list', { hasText: 'نانوایی بربری' }).count();
  console.log('cards before:', before, '| after search:', after, '| has نانوایی:', hasNan);
  if (after !== 1 || !hasNan) throw new Error('ADMIN SEARCH FAILED');

  // ۳) جست‌وجو در تب کانال‌ها (بدون فراخوانی تازهٔ تابع — از کش)
  await page.click('[data-tab="chans"]');
  await page.waitForTimeout(200);
  const callsAfterTab = fnCalls;
  await page.fill('#adminSearch', 'مشکات');
  await page.waitForTimeout(300);
  const chanHit = await page.locator('#list', { hasText: 'دیوار مشکات' }).count();
  console.log('channel search hit:', chanHit, '| fn calls (tab+search, باید برابر باشد):', callsAfterTab, '==', fnCalls);
  if (!chanHit || fnCalls !== callsAfterTab) throw new Error('CHANNEL SEARCH FAILED');

  console.log('ADMIN TESTS PASSED', errors.length ? '| JS ERRORS: ' + errors.join(' ; ') : '| no JS errors');
  await browser.close();
})().catch((e) => { console.error('FAIL:', e.message); process.exit(1); });
