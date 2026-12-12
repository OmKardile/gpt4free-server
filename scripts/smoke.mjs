import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('hmr')) errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));

// Home
await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const homeOk = await page.evaluate(() => !!document.querySelector('.hero__display')?.textContent?.includes('g4f'));

// Catalog (live model list)
await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const catalogCount = await page.evaluate(() => document.querySelectorAll('.specimen-card').length);

// Studio (model picker populates from live API)
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
const studioPickerCount = await page.evaluate(() => document.querySelectorAll('.studio__picker-item').length);
const studioHeadText = await page.evaluate(() => document.querySelector('.studio__picker-head')?.textContent);

console.log(JSON.stringify({ homeOk, catalogCount, studioPickerCount, studioHeadText, errors }, null, 2));
await browser.close();
