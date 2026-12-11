import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

// Home at top
await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/h2-home.png' });

// Models at top
await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/h2-models-top.png' });

// Models after scrolling down 400px (corners should hide)
await page.evaluate(() => window.scrollTo(0, 400));
await page.waitForTimeout(800);
await page.screenshot({ path: '/tmp/render/h2-models-scrolled.png' });

// Chat
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/h2-chat.png' });

console.log('errors:', errors.filter(e=>!e.includes('hmr')).length);
await browser.close();
