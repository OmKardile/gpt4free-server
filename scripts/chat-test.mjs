import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// Type a message and send
await page.fill('.studio__input', 'Reply with OK only.');
await page.click('.studio__send');

// Wait for the response (up to 30s)
await page.waitForSelector('.studio__msg--assistant', { timeout: 30000 });
await page.waitForTimeout(3000);  // give it time to stream
await page.screenshot({ path: '/tmp/render/chat-reply.png' });

const state = await page.evaluate(() => {
  const msgs = Array.from(document.querySelectorAll('.studio__msg'));
  return msgs.map(m => ({
    role: m.className.match(/studio__msg--(\w+)/)?.[1],
    text: m.textContent.replace(/\s+/g, ' ').slice(0, 200),
  }));
});
console.log('messages:', JSON.stringify(state, null, 2));
console.log('errors:', errors.filter(e => !e.includes('hmr')).length);

await browser.close();
