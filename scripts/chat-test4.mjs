import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.click('.studio__input');
await page.keyboard.type('hi');
await page.click('.studio__send');
// Wait 45s for the g4f API timeout
await page.waitForTimeout(45000);
const state = await page.evaluate(() => {
  const msgs = Array.from(document.querySelectorAll('.studio__msg'));
  return msgs.map(m => ({
    role: m.className.match(/studio__msg--(\w+)/)?.[1],
    text: m.textContent.replace(/\s+/g, ' ').slice(0, 250),
  }));
});
console.log('messages:', JSON.stringify(state, null, 2));
await page.screenshot({ path: '/tmp/render/chat-final.png' });
await browser.close();
