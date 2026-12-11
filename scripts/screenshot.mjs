import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const consoleErrors = [];
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });

await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2800);
await page.screenshot({ path: '/tmp/render/home.png', fullPage: false });

const ctx2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
const page2 = await ctx2.newPage();
await page2.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page2.waitForTimeout(800);
await page2.screenshot({ path: '/tmp/render/home-rm.png', fullPage: false });

const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mpage = await mctx.newPage();
await mpage.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await mpage.waitForTimeout(1500);
await mpage.screenshot({ path: '/tmp/render/home-mobile.png', fullPage: false });

await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/chat.png', fullPage: false });

await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/models.png', fullPage: false });

await page.goto('http://127.0.0.1:3000/about', { waitUntil: 'networkidle' });
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/render/about.png', fullPage: false });

await page.goto('http://127.0.0.1:3000/no-such', { waitUntil: 'networkidle' });
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/render/404.png', fullPage: false });

console.log('console errors:', consoleErrors.length);
consoleErrors.forEach((e) => console.log(' -', e));
await browser.close();
