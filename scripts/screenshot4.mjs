import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();

// Home at top (corners should be visible)
await page.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.screenshot({ path: '/tmp/render/f-home-top.png' });

// Models at top (corners visible, may overlap with row 2 of catalog)
await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.screenshot({ path: '/tmp/render/f-models-top.png' });

// Models after wheel scroll (corners should hide)
await page.mouse.move(720, 450);
await page.mouse.wheel(0, 800);
await page.waitForTimeout(2500);  // wait for transition to complete
await page.screenshot({ path: '/tmp/render/f-models-scrolled.png' });

// Chat at top (corners hidden on studio page)
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(3000);
await page.screenshot({ path: '/tmp/render/f-chat.png' });

// 404
await page.goto('http://127.0.0.1:3000/no-such', { waitUntil: 'networkidle' });
await page.waitForTimeout(2000);
await page.screenshot({ path: '/tmp/render/f-404.png' });

// About
await page.goto('http://127.0.0.1:3000/about', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.screenshot({ path: '/tmp/render/f-about.png' });

// Mobile home
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const mpage = await mctx.newPage();
await mpage.goto('http://127.0.0.1:3000/', { waitUntil: 'networkidle' });
await mpage.waitForTimeout(2500);
await mpage.screenshot({ path: '/tmp/render/f-home-mobile.png' });

await browser.close();
