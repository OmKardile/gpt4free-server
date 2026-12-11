import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => errors.push(`${m.type()}: ${m.text()}`));
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);

// Inspect the DOM state
const state = await page.evaluate(() => {
  const loader = document.querySelector('[data-loader]');
  const html = document.documentElement;
  const h1 = document.querySelector('.hero__display');
  const heroSub = document.querySelector('.hero__sub');
  return {
    htmlClasses: html.className,
    loaderDisplay: loader ? getComputedStyle(loader).display : 'no loader',
    loaderBg: loader ? getComputedStyle(loader).backgroundColor : 'no loader',
    h1Text: h1 ? h1.textContent : 'no h1',
    h1HTML: h1 ? h1.innerHTML.slice(0, 200) : 'no h1',
    h1Opacity: h1 ? getComputedStyle(h1).opacity : 'no h1',
    heroSubOpacity: heroSub ? getComputedStyle(heroSub).opacity : 'no heroSub',
    heroSubDisplay: heroSub ? getComputedStyle(heroSub).display : 'no heroSub',
    bodyClass: document.body.className,
  };
});
console.log(JSON.stringify(state, null, 2));
console.log('--- errors ---');
errors.forEach((e) => console.log(e));
await browser.close();
