import { chromium } from 'playwright';
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
await page.goto('http://127.0.0.1:3000/chat', { waitUntil: 'networkidle' });
await page.waitForTimeout(2500);
const state = await page.evaluate(() => {
  const page = document.querySelector('.page');
  const studio = document.querySelector('.studio');
  const head = document.querySelector('.studio__head');
  const body = document.querySelector('.studio__body');
  const proof = document.querySelector('.studio__proof');
  const log = document.querySelector('.studio__log');
  const composer = document.querySelector('.studio__composer');
  const r = (el) => el ? el.getBoundingClientRect().toJSON() : null;
  return {
    viewport: { w: innerWidth, h: innerHeight },
    page: { ...r(page), paddingBottom: getComputedStyle(page).paddingBottom },
    studio: { ...r(studio), paddingBottom: getComputedStyle(studio).paddingBottom, display: getComputedStyle(studio).display, gridTemplateRows: getComputedStyle(studio).gridTemplateRows },
    head: r(head),
    body: r(body),
    proof: r(proof),
    log: r(log),
    composer: r(composer),
  };
});
console.log(JSON.stringify(state, null, 2));
await browser.close();
