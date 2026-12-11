import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// Use mouse.wheel which Lenis picks up as a real wheel event
await page.mouse.move(720, 450);
await page.mouse.wheel(0, 600);
await page.waitForTimeout(1500);
await page.screenshot({ path: '/tmp/render/h3-models-scrolled.png' });

// Check html classes
const htmlClass = await page.evaluate(() => document.documentElement.className);
console.log('html class after scroll:', htmlClass);

// Chat
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/h3-chat.png' });

await browser.close();
