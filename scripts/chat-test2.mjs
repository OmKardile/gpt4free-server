import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
const requests = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('requestfailed', (r) => errors.push('REQFAIL: ' + r.url()));
page.on('response', (r) => {
  if (r.url().includes('/v1/')) requests.push(`${r.status()} ${r.url()}`);
});

await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
await page.fill('.studio__input', 'Reply with OK only.');
await page.click('.studio__send');

// Wait longer for the response (up to 60s)
await page.waitForSelector('.studio__msg--assistant', { timeout: 30000 });
await page.waitForTimeout(8000);  // wait for streaming to complete
await page.screenshot({ path: '/tmp/render/chat-reply2.png' });

const state = await page.evaluate(() => {
  const msgs = Array.from(document.querySelectorAll('.studio__msg'));
  return msgs.map(m => ({
    role: m.className.match(/studio__msg--(\w+)/)?.[1],
    text: m.textContent.replace(/\s+/g, ' ').slice(0, 200),
  }));
});
console.log('messages:', JSON.stringify(state, null, 2));
console.log('--- requests to /v1/ ---');
requests.forEach((r) => console.log(r));
console.log('--- errors ---');
errors.filter(e => !e.includes('hmr')).forEach((e) => console.log(e));
await browser.close();
