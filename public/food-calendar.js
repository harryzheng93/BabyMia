(function (global) {
  'use strict';
  const zone = 'Asia/Shanghai';
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  const pad = n => String(n).padStart(2, '0');
  function parts(instant) {
    const date = new Date(instant); if (!Number.isFinite(date.getTime())) return null;
    const p = Object.fromEntries(formatter.formatToParts(date).filter(x => x.type !== 'literal').map(x => [x.type, x.value]));
    return { date: p.year + '-' + p.month + '-' + p.day, minute: Number(p.hour) * 60 + Number(p.minute), time: p.hour + ':' + p.minute };
  }
  function calendarDate(value) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const [year, month, day] = value.split('-').map(Number);
    const date = new Date(0); date.setUTCFullYear(year, month - 1, day); date.setUTCHours(0, 0, 0, 0);
    return date.toISOString().slice(0, 10) === value ? date : null;
  }
  // UTC here is only a neutral calendar arithmetic carrier; recorded instants use Shanghai above.
  function addDays(value, amount) { const date = calendarDate(value); if (!date) return null; date.setUTCDate(date.getUTCDate() + amount); return date.toISOString().slice(0, 10); }
  function weekStart(value) { const date = calendarDate(value); return date ? addDays(value, -((date.getUTCDay() + 6) % 7)) : null; }
  function addMonths(value, amount) {
    const date = calendarDate(value); if (!date) return null;
    const day = date.getUTCDate(); date.setUTCDate(1); date.setUTCMonth(date.getUTCMonth() + amount);
    const next = new Date(date); next.setUTCMonth(next.getUTCMonth() + 1); next.setUTCDate(0);
    date.setUTCDate(Math.min(day, next.getUTCDate())); return date.toISOString().slice(0, 10);
  }
  function layout(events) {
    const rows = events.map(event => ({ event, ...parts(event.start_at) })).filter(row => row.date).sort((a, b) => a.minute - b.minute || String(a.event.id).localeCompare(String(b.event.id)));
    let cluster = [], ends = [], clusterEnd = -1;
    const finish = () => { const columns = ends.length; cluster.forEach(row => row.columns = columns); cluster = []; ends = []; clusterEnd = -1; };
    for (const row of rows) {
      if (cluster.length && row.minute >= clusterEnd) finish();
      let column = ends.findIndex(end => end <= row.minute); if (column < 0) column = ends.length;
      row.column = column; ends[column] = row.minute + 60; clusterEnd = Math.max(clusterEnd, row.minute + 60); cluster.push(row);
    }
    finish(); return rows;
  }
  function color(event) {
    if (event.details.observation === '有反应') return 'reaction';
    const name = event.details.food_name || ''; let hash = 0;
    for (const ch of name) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
    return ['teal', 'orange', 'purple', 'blue', 'rose'][hash % 5];
  }
  function create({ root, list, onEdit, onAdd }) {
    let selected = parts(new Date()).date, mode = 'month', month = selected.slice(0, 7) + '-01', events = [], lastRange = '', forceScroll = true;
    root.innerHTML = '<div class="food-record-toolbar"><div class="food-record-switch" role="group" aria-label="辅食记录展示方式"><button type="button" data-record-view="calendar" aria-pressed="true">日历</button><button type="button" data-record-view="list" aria-pressed="false">记录流</button></div><button type="button" class="text-button" data-add-food>＋ 新增记录</button></div>' +
      '<section class="food-calendar-panel"><div class="food-calendar-toolbar"><button type="button" class="food-month-button" data-month-toggle aria-expanded="false"></button><div class="food-month-controls"><button type="button" data-main-month-shift="-1" aria-label="上个月">‹</button><button type="button" data-today>今天</button><button type="button" data-main-month-shift="1" aria-label="下个月">›</button></div></div>' +
      '<div class="food-month-picker" hidden><div class="food-month-nav"><button type="button" data-month-shift="-1" aria-label="上个月">‹</button><strong></strong><button type="button" data-month-shift="1" aria-label="下个月">›</button></div><div class="food-weekday-labels" aria-hidden="true">' + ['一','二','三','四','五','六','日'].map(day => '<span>' + day + '</span>').join('') + '</div><div class="food-month-days" role="group" aria-label="选择日期"></div></div>' +
      '<div class="food-date-navigation"><button type="button" data-date-shift="-1" aria-label="上一天">‹</button><div class="food-week-strip" role="group" aria-label="本周日期"></div><button type="button" data-date-shift="1" aria-label="下一天">›</button></div>' +
      '<div class="food-calendar-caption"><div><strong class="food-selected-heading"></strong><span class="food-calendar-count" role="status"></span></div><div class="food-range-switch" role="group" aria-label="日历范围"><button type="button" data-range="month" aria-pressed="true">月历</button><button type="button" data-range="day" aria-pressed="false">当日</button></div></div>' +
      '<div class="food-month-view"><div class="food-weekday-labels" aria-hidden="true"><span>一</span><span>二</span><span>三</span><span>四</span><span>五</span><span>六</span><span>日</span></div><div class="food-month-records" role="group" aria-label="辅食月历"></div></div><p class="food-calendar-empty" role="status" hidden></p><div class="food-calendar-viewport" tabindex="0" aria-label="辅食时间日历，可上下滚动查看全天"><div class="food-calendar-grid"></div></div><p class="food-calendar-note">按北京时间展示 · 颜色区分食物，点击色块查看详情。色块高度仅用于展示，不表示进食时长。</p></section>';
    const $ = selector => root.querySelector(selector);
    const dialog = document.createElement('dialog'); dialog.className = 'food-meal-dialog'; dialog.setAttribute('aria-labelledby', 'foodMealTitle');
    dialog.innerHTML = '<div class="food-meal-content"><div class="food-meal-heading"><div><p>辅食记录</p><h2 id="foodMealTitle"></h2></div><button type="button" class="icon-button" data-close aria-label="关闭辅食详情">×</button></div><dl></dl><button type="button" class="primary" data-edit>修改这条记录</button></div>';
    document.body.append(dialog); let currentId = null;
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.querySelector('[data-edit]').onclick = () => { const event = events.find(event => event.id === currentId); dialog.close(); if (event) onEdit(event); };
    function detail(event) {
      currentId = event.id; const d = event.details, stamp = parts(event.start_at);
      dialog.querySelector('h2').textContent = d.food_name; const dl = dialog.querySelector('dl'); dl.replaceChildren();
      for (const [name, value] of [['时间', stamp.date + ' ' + stamp.time], ['摄入量', d.amount_text || '未填写'], ['质地', d.texture], ['首次尝试', d.first_try ? '是' : '否'], ['观察', d.observation], ['反应描述', d.reaction_desc], ['备注', event.note], ['记录人', event.created_by]]) {
        if (!value) continue; const dt = document.createElement('dt'); dt.textContent = name; const dd = document.createElement('dd'); dd.textContent = value; dl.append(dt, dd);
      }
      if (!dialog.open) dialog.showModal();
    }
    function dateButton(date, short, selectedState) {
      const button = document.createElement('button'); button.type = 'button'; button.dataset.date = date;
      button.className = (date === parts(new Date()).date ? 'is-today ' : '') + (selectedState ? 'is-selected' : '');
      button.setAttribute('aria-label', date + (counts.get(date) ? '，' + counts.get(date) + '条辅食记录' : '，无辅食记录'));
      button.setAttribute('aria-pressed', String(selectedState)); if (date === parts(new Date()).date) button.setAttribute('aria-current', 'date');
      const number = document.createElement('span'); number.textContent = Number(date.slice(-2));
      if (!short) { const label = document.createElement('small'); label.textContent = ['一','二','三','四','五','六','日'][(calendarDate(date).getUTCDay() + 6) % 7]; button.append(label); }
      const dot = document.createElement('i'); dot.className = 'food-date-dot'; dot.hidden = !counts.get(date); button.append(number, dot); return button;
    }
    let counts = new Map();
    function draw() {
      const previousScroll = $('.food-calendar-viewport').scrollTop;
      const previousHorizontal = $('.food-calendar-viewport').scrollLeft;
      counts = new Map(); for (const event of events) { const p = parts(event.start_at); if (p) counts.set(p.date, (counts.get(p.date) || 0) + 1); }
      const monthMode = mode === 'month';
      const headingDate = monthMode ? month : selected;
      root.dataset.calendarMode = mode;
      const yearLabel = document.createElement('small'); yearLabel.textContent = headingDate.slice(0,4) + '年';
      const monthLabel = document.createElement('span'); monthLabel.textContent = Number(headingDate.slice(5,7)) + '月' + (monthMode ? '' : ' ⌄');
      $('[data-month-toggle]').replaceChildren(yearLabel, monthLabel);
      root.querySelector('[data-main-month-shift="-1"]').setAttribute('aria-label', monthMode ? '上个月' : '上一天');
      root.querySelector('[data-main-month-shift="1"]').setAttribute('aria-label', monthMode ? '下个月' : '下一天');
      $('[data-month-toggle]').disabled = monthMode;
      $('.food-month-view').hidden = !monthMode;
      $('.food-date-navigation').hidden = monthMode;
      $('.food-calendar-viewport').hidden = monthMode;
      $('.food-calendar-note').textContent = monthMode ? '按北京时间展示 · 日期格内直接显示食物，点击颜色块查看详情；点击日期查看当天全部记录。' : '按北京时间展示 · 点击色块查看详情。色块高度仅用于展示，不表示进食时长。';
      if (monthMode) {
        drawMonthRecords();
        $('.food-selected-heading').textContent = Number(month.slice(5, 7)) + '月辅食记录';
        const count = events.filter(event => parts(event.start_at).date.slice(0, 7) === month.slice(0, 7)).length;
        $('.food-calendar-count').textContent = '本月 ' + count + ' 次辅食';
        $('.food-calendar-empty').hidden = count > 0;
        $('.food-calendar-empty').textContent = '本月还没有匹配的辅食记录。点击日期，可为那一天添加记录。';
        forceScroll = true; return;
      }
      $('.food-selected-heading').textContent = Number(selected.slice(5, 7)) + '月' + Number(selected.slice(8)) + '日 · 星期' + ['日','一','二','三','四','五','六'][calendarDate(selected).getUTCDay()];
      const start = weekStart(selected), days = [selected];
      $('.food-week-strip').replaceChildren(...Array.from({ length: 7 }, (_, i) => { const date = addDays(start, i); return dateButton(date, false, date === selected); }));
      const shown = events.filter(event => days.includes(parts(event.start_at)?.date));
      $('.food-calendar-count').textContent = '当天 ' + shown.length + ' 次辅食';
      $('.food-calendar-empty').hidden = shown.length > 0; $('.food-calendar-empty').textContent = '当天' + '没有匹配的辅食记录，可切换日期或新增记录。';
      const grid = $('.food-calendar-grid'); grid.replaceChildren();
      const dayRows = days.map(date => layout(shown.filter(event => parts(event.start_at)?.date === date)));
      const columns = Math.max(1, ...dayRows.flat().map(row => row.columns));
      grid.style.minWidth = (56 + Math.max(220, columns * 108)) + 'px';
      grid.style.gridTemplateColumns = '48px repeat(' + days.length + ', minmax(0, 1fr))';
      const corner = document.createElement('div'); corner.className = 'food-grid-corner'; corner.textContent = '时间'; grid.append(corner);
      for (const date of days) { const label = document.createElement('div'); label.className = 'food-grid-date'; label.textContent = Number(date.slice(5, 7)) + '/' + Number(date.slice(8)); grid.append(label); }
      const axis = document.createElement('div'); axis.className = 'food-time-axis';
      for (let hour = 0; hour <= 24; hour++) { const label = document.createElement('span'); label.style.top = hour * 72 + 'px'; label.textContent = pad(hour) + ':00'; axis.append(label); } grid.append(axis);
      for (const rows of dayRows) {
        const lane = document.createElement('div'); lane.className = 'food-day-lane'; grid.append(lane);
        for (const row of rows) {
          const event = row.event, d = event.details, button = document.createElement('button'); button.type = 'button'; button.className = 'food-calendar-block food-color-' + color(event); button.dataset.eventId = event.id;
          button.style.top = row.minute / 60 * 72 + 'px'; button.style.left = 'calc(' + row.column / row.columns * 100 + '% + 3px)'; button.style.width = 'calc(' + 100 / row.columns + '% - 6px)';
          button.setAttribute('aria-label', row.date + ' ' + row.time + '，' + d.food_name + (d.amount_text ? '，' + d.amount_text : '') + (d.first_try ? '，首次尝试' : '') + (d.observation ? '，' + d.observation : ''));
          const time = document.createElement('small'); time.textContent = row.time + (d.first_try ? ' · 首次' : '') + (d.observation === '有反应' ? ' · 有反应' : '');
          const title = document.createElement('strong'); title.textContent = d.food_name;
          const amount = document.createElement('span'); amount.textContent = d.amount_text || '摄入量未填写'; button.append(time, title, amount); button.onclick = () => detail(event); lane.append(button);
        }
      }
      const range = mode + ':' + days.join(',');
      const viewport = $('.food-calendar-viewport');
      if (forceScroll || range !== lastRange) { const first = shown.length ? Math.min(...shown.map(event => parts(event.start_at).minute)) : 7 * 60; viewport.scrollTop = Math.max(0, first / 60 * 72 - 48); viewport.scrollLeft = 0; }
      else { viewport.scrollTop = previousScroll; viewport.scrollLeft = previousHorizontal; }
      forceScroll = false; lastRange = range;
      if (!$('.food-month-picker').hidden) drawMonth();
    }
    function drawMonthRecords() {
      const start = weekStart(month), end = addDays(addMonths(month, 1), -1);
      const total = Math.ceil(((calendarDate(end) - calendarDate(start)) / 86400000 + 1) / 7) * 7;
      const board = $('.food-month-records'); board.replaceChildren();
      for (let i = 0; i < total; i++) {
        const date = addDays(start, i), cell = document.createElement('div');
        cell.className = 'food-month-cell' + (date.slice(0, 7) !== month.slice(0, 7) ? ' outside-month' : '');
        cell.dataset.calendarDate = date;
        const day = document.createElement('button'); day.type = 'button'; day.dataset.date = date;
        day.className = 'food-month-day-number' + (date === parts(new Date()).date ? ' is-today' : '');
        day.textContent = Number(date.slice(8)); day.setAttribute('aria-label', date + '，查看当天全部辅食记录');
        if (date === parts(new Date()).date) day.setAttribute('aria-current', 'date');
        cell.append(day);
        const meals = events.filter(event => parts(event.start_at).date === date).sort((a,b) => Date.parse(a.start_at) - Date.parse(b.start_at));
        for (const event of meals.slice(0, 3)) {
          const button = document.createElement('button'); button.type = 'button';
          button.className = 'food-month-meal food-color-' + color(event); button.dataset.eventId = event.id;
          const title = document.createElement('span'); title.textContent = event.details.food_name;
          button.append(title); button.title = parts(event.start_at).time + ' ' + event.details.food_name;
          button.setAttribute('aria-label', date + ' ' + parts(event.start_at).time + '，' + event.details.food_name + (event.details.first_try ? '，首次尝试' : '') + (event.details.observation === '有反应' ? '，有反应' : ''));
          button.onclick = () => detail(event); cell.append(button);
        }
        if (meals.length > 3) { const more = document.createElement('button'); more.type='button'; more.dataset.date=date; more.className='food-month-more'; more.textContent='+' + (meals.length-3) + '条'; more.setAttribute('aria-label', date + '，还有' + (meals.length-3) + '条记录，查看全部'); cell.append(more); }
        board.append(cell);
      }
    }
    function drawMonth() {
      $('.food-month-nav strong').textContent = month.slice(0, 4) + '年' + Number(month.slice(5, 7)) + '月';
      const start = weekStart(month), end = addDays(addMonths(month, 1), -1), total = Math.ceil(((calendarDate(end) - calendarDate(start)) / 86400000 + 1) / 7) * 7;
      const buttons = Array.from({ length: total }, (_, i) => { const date = addDays(start, i), button = dateButton(date, true, date === selected); button.classList.toggle('outside-month', date.slice(0, 7) !== month.slice(0, 7)); return button; });
      $('.food-month-days').replaceChildren(...buttons);
    }
    function choose(date) {
      if (!calendarDate(date)) return; selected = date; month = date.slice(0, 7) + '-01'; forceScroll = true; draw();
    }
    root.addEventListener('click', event => {
      const button = event.target.closest('button'); if (!button || !root.contains(button)) return;
      if (button.dataset.date) { if(button.closest('.food-month-records')) { mode='day'; root.querySelectorAll('[data-range]').forEach(b=>b.setAttribute('aria-pressed', String(b.dataset.range===mode))); } const fromMonth = Boolean(button.closest('.food-month-picker')); choose(button.dataset.date); if (fromMonth) { $('.food-month-picker').hidden = true; $('[data-month-toggle]').setAttribute('aria-expanded', 'false'); } }
      if (button.hasAttribute('data-today')) choose(parts(new Date()).date);
      if (button.dataset.dateShift) choose(addDays(selected, Number(button.dataset.dateShift)));
      if(button.dataset.mainMonthShift) { if(mode === 'month') { month=addMonths(month,Number(button.dataset.mainMonthShift)); draw(); } else choose(addDays(selected, Number(button.dataset.mainMonthShift))); }
      if (button.dataset.monthShift) { month = addMonths(month, Number(button.dataset.monthShift)); drawMonth(); }
      if (button.hasAttribute('data-month-toggle')) { const picker = $('.food-month-picker'); picker.hidden = !picker.hidden; button.setAttribute('aria-expanded', String(!picker.hidden)); if (!picker.hidden) drawMonth(); }
      if (button.dataset.range) { mode = button.dataset.range; $('.food-month-picker').hidden = true; $('[data-month-toggle]').setAttribute('aria-expanded','false'); root.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); root.querySelector('[data-date-shift="-1"]').setAttribute('aria-label', '上一天'); root.querySelector('[data-date-shift="1"]').setAttribute('aria-label', '下一天'); forceScroll = true; draw(); }
      if (button.dataset.recordView) { const calendar = button.dataset.recordView === 'calendar'; $('.food-calendar-panel').hidden = !calendar; list.hidden = calendar; root.querySelectorAll('[data-record-view]').forEach(b => b.setAttribute('aria-pressed', String(b === button))); }
      if (button.hasAttribute('data-add-food')) onAdd(selected);
    });
    list.hidden = true; draw();
    return { render(nextEvents) { events = nextEvents.filter(event => !event.revoked && parts(event.start_at)); draw(); if (dialog.open) { const event = events.find(e => e.id === currentId); if (event) detail(event); else dialog.close(); } } };
  }
  global.BABYMIA_FOOD_CALENDAR = { parts, addDays, addMonths, weekStart, layout, create };
})(typeof window !== 'undefined' ? window : globalThis);
