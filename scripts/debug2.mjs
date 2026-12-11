import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { const t = `${m.type()}: ${m.text()}`; errors.push(t); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

// Check React DevTools and any data attribute that proves hydration
const state = await page.evaluate(() => {
  return {
    hasReactRoot: !!document.querySelector('#__next'),
    bodyHTML: document.body.innerHTML.slice(0, 500),
    hasMotionBoot: !!document.querySelector('[data-motion-boot]'),
    scriptTags: Array.from(document.scripts).map(s => s.src?.slice(0, 80) || '(inline)').slice(0, 15),
  };
});
console.log(JSON.stringify(state, null, 2));
console.log('--- console errors ---');
errors.filter(e => !e.includes('hmr')).forEach(e => console.log(e));
await browser.close();
