const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { mkdtemp, rm, mkdir } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join, resolve } = require('node:path');
const { spawn } = require('node:child_process');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('../public/food-calendar.js');
const model = globalThis.BABYMIA_FOOD_CALENDAR;
(async () => {
  const directory = await mkdtemp(join(tmpdir(), 'babymia-food-'));
  const port = 24800 + Math.floor(Math.random() * 600), base = 'http://127.0.0.1:' + port;
  const server = spawn(process.execPath, ['server.mjs'], { cwd: resolve(__dirname, '..'), env: { ...process.env, HOST: '127.0.0.1', PORT: String(port), DATA_DIR: directory, ANDROID_UPDATE_ENABLED: 'false' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let output = ''; server.stderr.on('data', data => output += data); let browser;
  try {
    let ready = false;
    for (let i = 0; i < 100; i++) { try { ready = (await fetch(base + '/api/status')).ok; } catch {} if (ready) break; await new Promise(r => setTimeout(r, 100)); }
    assert(ready, output);
    const setup = await fetch(base + '/api/setup', { method: 'POST', headers: { 'content-type': 'application/json', origin: base }, body: JSON.stringify({ mutationId: randomUUID(), babyName: '日历测试', birthDate: '2026-04-10', caregiverName: '测试', password: 'local-test-pass' }) });
    assert.equal(setup.status, 201);
    browser = await chromium.launch({ executablePath: process.env.BROWSER_PATH || undefined, headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, timezoneId: 'America/Los_Angeles' });
    const errors = []; page.on('pageerror', e => errors.push(e.message));
    const fixtureToday = model.addDays(model.parts(new Date()).date, -3);
    await page.addInitScript(({ now }) => { const NativeDate = Date; window.Date = class extends NativeDate { constructor(...args) { super(...(args.length ? args : [now])); } static now() { return now; } }; }, { now: Date.parse(fixtureToday + 'T20:00:00+08:00') });
    await page.goto(base); await page.locator('#loginForm').waitFor({ state: 'visible' });
    await page.locator('#loginForm [name=password]').fill('local-test-pass'); await page.locator('#loginForm button').click(); await page.locator('#app').waitFor({ state: 'visible' });
    const today = fixtureToday, yesterday = model.addDays(today, -1), tomorrow = model.addDays(today, 1);
    const fixtures = [
      [today, '00:05', '苹果泥', '10 g'], [today, '08:00', '南瓜小米粥', '60 g'],
      [today, '12:30', '胡萝卜土豆泥', '40 g'], [today, '12:35', '鸡肉西蓝花米糊', '50 g'],
      [today, '18:00', '香蕉酸奶', '30 g'], [today, '23:55', '晚间米糊', '20 g'],
      [yesterday, '23:59', '昨日辅食', '10 g'], [tomorrow, '00:05', '明日辅食', '10 g'],
      [model.addDays(today,-7),'08:00','南瓜小米粥','50 g'], [model.addDays(today,-7),'12:00','苹果泥','20 g'],
      [model.addDays(today,-10),'12:00','菠菜猪肝米粉','40 g'], [model.addDays(today,-13),'08:00','红薯燕麦粥','45 g'],
      [model.addDays(today,-5),'12:00','山药牛肉泥','40 g'], [model.addDays(today,-5),'18:00','梨泥','20 g'],
    ];
    const saved = [];
    for (const [date, time, food, amount] of fixtures) {
      const response = await page.request.post(base + '/api/events', { headers: { origin: base }, data: { mutationId: randomUUID(), type: 'food', start_at: new Date(date + 'T' + time + ':00+08:00').toISOString(), end_at: new Date(date + 'T' + time + ':00+08:00').toISOString(), note: '浏览器示例', details: { food_name: food, amount_text: amount, texture: '泥糊', first_try: food === '鸡肉西蓝花米糊', observation: '观察中' } } });
      assert.equal(response.status(), 201, await response.text()); saved.push((await response.json()).event);
    }
    await page.reload(); await page.locator('#app').waitFor({ state: 'visible' }); await page.locator('[data-view=health]').click(); await page.locator('[data-health-tab=food]').click();
    const todayCell = page.locator('[data-calendar-date="' + today + '"]');
    await todayCell.locator('.food-month-meal').first().waitFor({state:'visible'});
    assert(await page.locator('.food-month-records').isVisible());
    await page.locator('[data-main-month-shift="-1"]').click();
    const previousMonth = model.addMonths(today.slice(0,7)+'-01',-1);
    assert.match(await page.locator('.food-month-button').innerText(), new RegExp(Number(previousMonth.slice(5,7)) + '月'));
    await page.locator('[data-main-month-shift="1"]').click();
    const contrastChecks = await page.locator('.food-month-meal').evaluateAll(nodes => nodes.map(node => {
      const css=getComputedStyle(node);
      const luminance=color=>{const rgb=color.match(/[0-9.]+/g).slice(0,3).map(Number).map(v=>{v/=255;return v<=0.04045?v/12.92:((v+0.055)/1.055)**2.4});return rgb[0]*0.2126+rgb[1]*0.7152+rgb[2]*0.0722};
      const a=luminance(css.color),b=luminance(css.backgroundColor);return (Math.max(a,b)+0.05)/(Math.min(a,b)+0.05);
    }));
    assert(contrastChecks.every(ratio=>ratio>=4.5),'food labels must have readable text contrast');
    await page.emulateMedia({forcedColors:'active'});
    assert.notEqual(await todayCell.locator('.food-month-meal').first().evaluate(node=>getComputedStyle(node).borderLeftStyle),'none');
    await page.emulateMedia({forcedColors:'none'});
    assert.match(await todayCell.innerText(), /南瓜小米粥/);
    assert.match(await todayCell.innerText(), /胡萝卜土豆泥/);
    assert.equal(await todayCell.locator('.food-month-meal').count(), 3);
    assert.match(await todayCell.locator('.food-month-more').innerText(), /3/);
    await todayCell.locator('.food-month-meal').filter({hasText:'南瓜小米粥'}).click();
    assert.match(await page.locator('.food-meal-content dl').innerText(), /60 g/); await page.keyboard.press('Escape');
    await todayCell.locator('.food-month-day-number').click();
    await page.waitForFunction(() => document.querySelectorAll('.food-calendar-block').length === 6);
    assert.equal((await page.request.get(base + '/assets/food-calendar.css')).status(), 200);
    assert.equal(await page.locator('#foodEntryPanel').getAttribute('open'), null);
    const firstDate = await page.locator('.food-calendar-block').first().getAttribute('aria-label'); assert(firstDate.startsWith(today));
    const lunch = page.locator('.food-calendar-block').filter({ hasText: '胡萝卜土豆泥' });
    const otherLunch = page.locator('.food-calendar-block').filter({ hasText: '鸡肉西蓝花米糊' });
    const positions = await Promise.all([lunch, otherLunch].map(locator => locator.evaluate(node => ({ left: node.style.left, width: node.style.width }))));
    assert.notEqual(positions[0].left, positions[1].left); assert.equal(positions[0].width, positions[1].width);
    await lunch.click(); await page.locator('.food-meal-dialog').waitFor({ state: 'visible' }); assert.match(await page.locator('.food-meal-content dl').innerText(), /40 g/);
    await page.locator('.food-meal-dialog [data-edit]').click(); await page.locator('#foodForm [name=amount_text]').fill('45 g'); await page.locator('#foodForm button.primary').click();
    await page.waitForFunction(() => !document.querySelector('#foodEntryPanel').open); await page.locator('.food-calendar-block').filter({hasText:'45 g'}).waitFor({state:'attached'});
    await page.locator('.food-calendar-block').filter({ hasText: '胡萝卜土豆泥' }).click(); assert.match(await page.locator('.food-meal-content dl').innerText(), /45 g/); await page.keyboard.press('Escape');
    await page.locator('[data-record-view=list]').click(); assert.equal(await page.locator('#foodList .event-row').count(), fixtures.length); assert.match(await page.locator('#foodList').innerText(), /45 g/);
    await page.locator('[data-record-view=calendar]').click();
    await page.locator('#foodFilter').fill('南瓜'); assert.equal(await page.locator('.food-calendar-block').count(), 1); await page.locator('#foodFilter').fill('');
    await page.locator('[data-date-shift="-1"]').click(); assert.equal(await page.locator('.food-calendar-block').count(), 1); assert.match(await page.locator('.food-calendar-block').innerText(), /昨日辅食/);
    await page.locator('[data-today]').click(); assert.equal(await page.locator('.food-calendar-block').count(), 6);

    await page.locator('[data-range=day]').click(); await page.locator('[data-month-toggle]').click(); assert(await page.locator('.food-month-picker').isVisible());
    await page.locator('.food-month-days [data-date="' + yesterday + '"]').click(); assert.equal(await page.locator('.food-month-picker').isVisible(), false); assert.match(await page.locator('.food-calendar-block').innerText(), /昨日辅食/);
    await page.locator('[data-today]').click();
    for (const width of [320, 390, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'day view fits ' + width);
      await page.locator('[data-range=month]').click(); assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'month view contained at ' + width + ' ' + JSON.stringify(await page.evaluate(() => [...document.querySelectorAll("body *")].filter(n => !n.closest("[hidden]") && n.getBoundingClientRect().right > innerWidth + 2).slice(0,8).map(n => [n.tagName,n.id,n.className,n.getBoundingClientRect().width])))); await page.locator('[data-range=day]').click();
    }
    await page.setViewportSize({ width: 390, height: 844 });
    await page.locator('.food-calendar-viewport').evaluate(node => node.scrollTop = 7 * 72);
    if (process.env.SCREENSHOT_DIR) { await mkdir(process.env.SCREENSHOT_DIR, { recursive: true }); await page.locator('[data-range=month]').click(); await page.locator('#foodCalendar').evaluate(node => node.scrollIntoView({block:'start'})); await page.locator('#toast').evaluate(node => { node.classList.remove('show'); node.style.display='none'; }); await page.waitForTimeout(100); await page.locator('#foodCalendar').screenshot({ path: join(process.env.SCREENSHOT_DIR, 'food-calendar-mobile.png'), style: '.bottom-nav,#toast{visibility:hidden}' }); await page.locator('[data-range=day]').click(); }
    await page.locator('[data-date-shift="-1"]').click(); await page.locator('[data-date-shift="-1"]').click(); assert(await page.locator('.food-calendar-empty').isVisible());
    await page.locator('[data-add-food]').click(); assert.equal(await page.locator('#foodForm [name=start]').inputValue(), model.addDays(today, -2) + 'T12:00');
    await page.locator('#foodForm [name=food_name]').fill('新增日历辅食'); await page.locator('#foodForm [name=amount_text]').fill('15 g'); await page.locator('#foodForm button.primary').click();
    await page.locator('.food-calendar-block').waitFor({ state: 'visible' }); assert.match(await page.locator('.food-calendar-block').innerText(), /新增日历辅食/);
    // Cancel through the existing stream action; the same event must disappear from the calendar.
    await page.locator('[data-record-view=list]').click(); page.once('dialog', dialog => dialog.accept());
    const added = page.locator('#foodList .event-row').filter({ hasText: '新增日历辅食' }); await added.locator('[data-health-revoke]').click(); await added.waitFor({ state: 'detached' });
    await page.locator('[data-record-view=calendar]').click(); assert.equal(await page.locator('.food-calendar-block').count(), 0);
    assert.deepEqual(errors, []); console.log('Food calendar browser checks passed');
  } finally {
    if (browser) await browser.close(); server.kill(); await new Promise(r => { if (server.exitCode !== null) return r(); server.once('exit', r); setTimeout(r, 2000); }); await rm(directory, { recursive: true, force: true });
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
