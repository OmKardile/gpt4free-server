import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('request', (r) => {
  if (r.url().includes('/v1/chat')) console.log('REQ:', r.method(), r.url());
});
page.on('response', (r) => {
  if (r.url().includes('/v1/chat')) console.log('RESP:', r.status(), r.url());
});

await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);

// Type with keyboard events (more realistic)
await page.click('.studio__input');
await page.keyboard.type('Reply with OK only.');
await page.waitForTimeout(200);
console.log('input value:', await page.inputValue('.studio__input'));
await page.click('.studio__send');
console.log('clicked send, waiting...');
await page.waitForTimeout(15000);

const state = await page.evaluate(() => {
  const msgs = Array.from(document.querySelectorAll('.studio__msg'));
  return msgs.map(m => ({
    role: m.className.match(/studio__msg--(\w+)/)?.[1],
    text: m.textContent.replace(/\s+/g, ' ').slice(0, 200),
  }));
});
console.log('messages:', JSON.stringify(state, null, 2));
console.log('errors:', errors.filter(e => !e.includes('hmr')).length);
errors.filter(e => !e.includes('hmr')).forEach((e) => console.log(' -', e));
await browser.close();
