import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:3000/models', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const state = await page.evaluate(() => {
  const frame = document.querySelector('.frame');
  const bl = document.querySelector('.frame__bl');
  const br = document.querySelector('.frame__br');
  const catalog = document.querySelector('.catalog');
  const firstCard = document.querySelector('.specimen-card');
  const cards = Array.from(document.querySelectorAll('.specimen-card')).slice(0, 12);
  const r = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  return {
    viewport: { w: innerWidth, h: innerHeight },
    scrollY: scrollY,
    frame_bl: r(bl),
    frame_br: r(br),
    catalog: r(catalog),
    firstCard: r(firstCard),
    cards: cards.map((c, i) => ({ i, name: c.querySelector('.specimen-card__name')?.textContent, rect: r(c) })),
  };
});
console.log(JSON.stringify(state, null, 2));
await page.screenshot({ path: '/tmp/render/models-debug.png' });
await browser.close();
