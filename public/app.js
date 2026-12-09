const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const connectionNotice = document.createElement('div');
connectionNotice.className = 'connection-notice';
connectionNotice.textContent = '未连接，数据未同步';
connectionNotice.hidden = true;
document.body.prepend(connectionNotice);

let state = null;
let currentView = 'home';
let companionPage = 'hub';
let historyFilter = 'all';
let foodViewMode = 'calendar';
let settingsDirty = false;
let pendingSignature = '';
let pendingMutationId = '';

const labels = {
  bottle: ['🍼', '瓶喂'],
  breast: ['🤱', '亲喂'],
  sleep: ['☾', '睡眠'],
  diaper: ['◈', '尿布'],
  supplement: ['✦', '补剂'],
  play: ['✿', '玩耍'],
  outing: ['☀', '外出'],
  growth: ['⌁', '生长'],
  vaccine: ['＋', '疫苗'],
  food: ['◇', '辅食']
};

const TIMER_TYPES = new Set(['breast', 'sleep', 'play', 'outing']);
const ONE_TAP_TIMER_TYPES = new Set(['sleep', 'play', 'outing']);
const healthTypes = new Set(['growth', 'vaccine', 'food']);

const careSvg = (type) => {
  const map = {
    bottle: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M13 6.5C13 4.8 14.3 3.5 16 3.5C17.7 3.5 19 4.8 19 6.5V9H13V6.5Z" fill="url(#g-amber)"/><rect x="10.5" y="8" width="11" height="3.8" rx="1.9" fill="url(#g-peach)"/><rect x="9.5" y="11" width="13" height="17" rx="5" fill="url(#g-peach-soft)"/><path d="M10.5 17.5H21.5V23.2C21.5 25.3 19.8 27 17.7 27H14.3C12.2 27 10.5 25.3 10.5 23.2V17.5Z" fill="url(#g-peach)"/><rect x="12" y="13" width="2.2" height="11.5" rx="1.1" fill="#fff" fill-opacity="0.55"/><path d="M17.5 14.5H19.5M17.5 17.5H19.5M17.5 20.5H19.5" stroke="#fff" stroke-width="1.3" stroke-linecap="round" stroke-opacity="0.8"/></svg>',
    breast: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M16 27.5C16 27.5 5.5 21 5.5 12.8C5.5 8.8 8.6 5.8 12.2 5.8C14.3 5.8 15.6 6.8 16 7.8C16.4 6.8 17.7 5.8 19.8 5.8C23.4 5.8 26.5 8.8 26.5 12.8C26.5 21 16 27.5 16 27.5Z" fill="url(#g-rose)"/><ellipse cx="11.2" cy="11" rx="2.4" ry="1.4" transform="rotate(-28 11.2 11)" fill="#fff" fill-opacity="0.48"/><path d="M16 14C16 14 13.5 17.2 13.5 19.1C13.5 20.6 14.6 21.8 16 21.8C17.4 21.8 18.5 20.6 18.5 19.1C18.5 17.2 16 14 16 14Z" fill="url(#g-cream)"/></svg>',
    sleep: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M24.2 18.5A9.8 9.8 0 1 1 13.5 7.8A7.6 7.6 0 0 0 24.2 18.5Z" fill="url(#g-lavender)"/><path d="M11.5 11.2C10.1 13.2 10.2 16.4 11.7 18.7" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-opacity="0.45"/><path d="M22.2 6.5L23.1 8.8L25.4 9.7L23.1 10.6L22.2 12.9L21.3 10.6L19 9.7L21.3 8.8L22.2 6.5Z" fill="url(#g-amber)"/><circle cx="26.2" cy="14" r="1.4" fill="url(#g-amber)"/></svg>',
    diaper: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M5.5 9.5C5.5 8.4 6.4 7.5 7.5 7.5H24.5C25.6 7.5 26.5 8.4 26.5 9.5L24.8 19.8C24.2 23.1 21.3 25.5 17.9 25.5H14.1C10.7 25.5 7.8 23.1 7.2 19.8L5.5 9.5Z" fill="url(#g-aqua)"/><rect x="5" y="10" width="5.5" height="3.2" rx="1.6" fill="url(#g-cream)"/><rect x="21.5" y="10" width="5.5" height="3.2" rx="1.6" fill="url(#g-cream)"/><path d="M10.5 16.2C12.2 18.8 14.2 21.2 16 22.8C17.8 21.2 19.8 18.8 21.5 16.2" stroke="#fff" stroke-width="1.8" stroke-linecap="round" stroke-opacity="0.5"/><circle cx="16" cy="13.5" r="2.1" fill="#fff" fill-opacity="0.75"/></svg>',
    supplement: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><g transform="rotate(-42 16 16)"><rect x="10.5" y="5" width="11" height="22" rx="5.5" fill="url(#g-cream)"/><path d="M10.5 16H21.5V21.5C21.5 24.5 19 27 16 27C13 27 10.5 24.5 10.5 21.5V16Z" fill="url(#g-amber)"/><rect x="13" y="8" width="2.2" height="14" rx="1.1" fill="#fff" fill-opacity="0.55"/></g><circle cx="24" cy="9" r="2" fill="url(#g-peach)"/></svg>',
    play: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><circle cx="16" cy="11.5" r="7.2" fill="url(#g-mint)"/><ellipse cx="13.5" cy="9" rx="2.3" ry="1.4" transform="rotate(-25 13.5 9)" fill="#fff" fill-opacity="0.5"/><rect x="13.8" y="17.8" width="4.4" height="7" rx="2.2" fill="url(#g-amber)"/><circle cx="16" cy="25.2" r="3" fill="url(#g-peach)"/><circle cx="13.5" cy="12" r="1.2" fill="#fff" fill-opacity="0.85"/><circle cx="18.5" cy="12" r="1.2" fill="#fff" fill-opacity="0.85"/></svg>',
    outing: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M8 14.5C8 9.8 11.8 6 16.5 6H18V14.5H8Z" fill="url(#g-sage)"/><path d="M7.5 14.5H23.5L21.5 21.5C21.1 22.8 19.9 23.6 18.6 23.6H11.2C9.6 23.6 8.3 22.5 8 20.9L7.5 14.5Z" fill="url(#g-cream)"/><path d="M23.5 14.5L25.5 9.5H27.8" stroke="#48A89B" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="11.5" cy="25.8" r="2.4" fill="url(#g-sage)"/><circle cx="20.5" cy="25.8" r="2.4" fill="url(#g-sage)"/><circle cx="11.5" cy="25.8" r="0.9" fill="#fff"/><circle cx="20.5" cy="25.8" r="0.9" fill="#fff"/></svg>',
    ai: '<svg class="care-svg skeuo-icon" viewBox="0 0 32 32" fill="none" aria-hidden="true"><rect x="6" y="5" width="18" height="22" rx="4.5" fill="url(#g-cream)"/><rect x="9.5" y="10" width="9" height="2" rx="1" fill="#C9A88C"/><rect x="9.5" y="14.5" width="11" height="2" rx="1" fill="#C9A88C"/><rect x="9.5" y="19" width="7" height="2" rx="1" fill="#C9A88C"/><path d="M23.5 15L24.8 18.2L28 19.5L24.8 20.8L23.5 24L22.2 20.8L19 19.5L22.2 18.2L23.5 15Z" fill="url(#g-amber)"/></svg>'
  };
  return map[type] || '';
};

const controlIcon = (type) => ({
  stop: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h10v10H7z"/></svg>',
  pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6v12M16 6v12"/></svg>',
  resume: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m8 5 11 7-11 7z"/></svg>',
  edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 16-.8 3.8L8 19l10.5-10.5-3-3zM14 6l3 3"/></svg>',
  revoke: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m7 7 10 10M17 7 7 17"/></svg>'
}[type] || '');

const eventControl = (type, label, attrs) =>
  `<button type="button" class="mini icon-mini ${type}" ${attrs} title="${label}" aria-label="${label}">${controlIcon(type)}<span>${label}</span></button>`;

const controlButton = (type, label) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = `mini icon-mini ${type}`;
  button.title = label;
  button.ariaLabel = label;
  button.innerHTML = `${controlIcon(type)}<span>${label}</span>`;
  return button;
};

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => globalThis.crypto?.randomUUID?.() || [...crypto.getRandomValues(new Uint8Array(16))].map((n) => n.toString(16).padStart(2, '0')).join('');
const fmtTime = (iso) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(iso));
const fmtDate = (iso) => new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(new Date(iso));
const mins = (n) => n < 60 ? `${n} 分钟` : `${Math.floor(n / 60)}小时${n % 60 ? `${n % 60}分` : ''}`;
const shanghaiDateParts = (date = new Date()) => Object.fromEntries(
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(date)
    .filter(({ type }) => ['year', 'month', 'day'].includes(type))
    .map(({ type, value }) => [type, Number(value)])
);

const shanghaiDayKey = (value) => {
  const p = shanghaiDateParts(new Date(value));
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
};

const ageText = (birthDate, today = shanghaiDateParts()) => {
  const [birthYear, birthMonth, birthDay] = String(birthDate || '').split('-').map(Number);
  const current = Date.UTC(today.year, today.month - 1, today.day);
  const birth = Date.UTC(birthYear, birthMonth - 1, birthDay);
  if (![birthYear, birthMonth, birthDay].every(Number.isFinite) || current < birth) return '出生日期待到达';
  let months = (today.year - birthYear) * 12 + today.month - birthMonth;
  const anchor = () => Date.UTC(
    birthYear + Math.floor(months / 12),
    (birthMonth - 1 + months) % 12,
    Math.min(birthDay, new Date(Date.UTC(birthYear + Math.floor(months / 12), (birthMonth - 1 + months) % 12 + 1, 0)).getUTCDate())
  );
  if (current < anchor()) months -= 1;
  const days = Math.floor((current - anchor()) / 86400000);
  return `${months}个月${days}天`;
};

const percentileDisplay = (value) => value || '无适用参考';

function toast(message) {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('show'), 3200);
}

/* Theme (Daylight / Nightlight / Auto) */
const THEME_KEY = 'babymia_theme';
const systemDarkQuery = window.matchMedia?.('(prefers-color-scheme: dark)');

function currentThemeSetting() {
  const saved = localStorage.getItem(THEME_KEY);
  return ['auto', 'light', 'dark'].includes(saved) ? saved : 'auto';
}

function isEffectiveDark(setting = currentThemeSetting()) {
  if (setting === 'dark') return true;
  if (setting === 'light') return false;
  return Boolean(systemDarkQuery?.matches);
}

function applyTheme(setting = currentThemeSetting()) {
  if (setting === 'light' || setting === 'dark') document.documentElement.dataset.theme = setting;
  else delete document.documentElement.dataset.theme;
  const dark = isEffectiveDark(setting);
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', dark ? '#1a1514' : '#fffbf5');
  const toggle = $('#themeToggle');
  if (toggle) {
    toggle.setAttribute('aria-label', dark ? '切换为日间晨光模式' : '切换为夜灯深色模式');
    toggle.title = dark ? '切换为日间晨光模式' : '切换为夜灯深色模式';
    toggle.innerHTML = dark
      ? '<svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"/></svg>'
      : '<svg class="tool-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a6.8 6.8 0 0 0 10.5 10.5Z"/></svg>';
  }
  $$('[data-theme-choice]').forEach((b) => b.classList.toggle('active', b.dataset.themeChoice === setting));
}

function setTheme(setting) {
  localStorage.setItem(THEME_KEY, setting);
  applyTheme(setting);
}

applyTheme();
systemDarkQuery?.addEventListener?.('change', () => { if (currentThemeSetting() === 'auto') applyTheme('auto'); });
$('#themeToggle')?.addEventListener('click', () => {
  const next = isEffectiveDark() ? 'light' : 'dark';
  setTheme(next);
  toast(next === 'dark' ? '已切换至夜灯深色模式' : '已切换至日间晨光模式');
});
$$('[data-theme-choice]').forEach((b) => b.addEventListener('click', () => {
  setTheme(b.dataset.themeChoice);
  toast(b.dataset.themeChoice === 'dark' ? '已切换至夜灯深色模式' : b.dataset.themeChoice === 'light' ? '已切换至日间晨光模式' : '已设为跟随系统外观');
}));

/* API & Helpers */
async function api(path, options = {}) {
  let res;
  try {
    res = await fetch(path, {
      credentials: 'same-origin',
      ...options,
      headers: { ...(typeof options.body === 'string' ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) }
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    connectionNotice.hidden = false;
    throw new Error('网络未连接，请检查服务后重试');
  }
  let body = {};
  try { body = await res.json(); } catch {}
  connectionNotice.hidden = true;
  if (!res.ok) {
    if (res.status === 401) showAuth(false);
    throw Object.assign(new Error(body.error || '请求未完成'), { status: res.status });
  }
  return body;
}

const formObject = (form) => Object.fromEntries(new FormData(form).entries());

const extraVaccineOptions = ['13价肺炎球菌结合疫苗', '23价肺炎球菌多糖疫苗', '五价轮状病毒疫苗', '三价轮状病毒疫苗', '单价轮状病毒疫苗'];
document.querySelector('#vaccineNames')?.insertAdjacentHTML('beforeend', extraVaccineOptions.map((name) => `<option value="${name}">`).join(''));

if (!$('#loginForm').elements.caregiverName) {
  const wrap = document.createElement('label');
  wrap.htmlFor = 'loginCaregiverName';
  wrap.textContent = '你的署名（可选）';
  const name = document.createElement('input');
  name.id = 'loginCaregiverName';
  name.name = 'caregiverName';
  name.placeholder = '例如：爸爸 / 妈妈';
  name.maxLength = 80;
  wrap.append(name);
  $('#loginForm').prepend(wrap);
}

const passwordPanel = document.createElement('form');
passwordPanel.className = 'panel form-grid';
passwordPanel.innerHTML = '<h3>修改家庭访问口令</h3><label>旧口令<input name="oldPassword" type="password" autocomplete="current-password" required></label><label>新口令<input name="newPassword" type="password" minlength="8" autocomplete="new-password" required></label><button class="primary">修改口令</button>';
$('#profileForm').after(passwordPanel);
passwordPanel.addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = formObject(passwordPanel);
  try {
    await api('/api/password', { method: 'PATCH', body: JSON.stringify({ ...b, mutationId: uid() }) });
    passwordPanel.reset();
    state = null;
    showAuth(false);
    toast('访问口令已修改，请重新登录');
  } catch (x) {
    toast(x.message);
  }
});

function showAuth(isSetup) {
  state = null;
  $$('dialog[open]').forEach((d) => d.close());
  $('#auth').hidden = false;
  $('#app').hidden = true;
  $('#setupForm').hidden = !isSetup;
  $('#loginForm').hidden = isSetup;
  $('#authIntro').textContent = isSetup
    ? '先建立宝宝档案，之后家庭成员使用同一个访问口令进入。'
    : '这个家庭工作台需要访问口令才能继续。';
}

function showApp() {
  $('#auth').hidden = true;
  $('#app').hidden = false;
  setupNativeLivePhoto();
  loadLivePhotos().catch(() => {});
}

async function boot() {
  try {
    const s = await api('/api/status');
    if (!s.setup) return showAuth(true);
    try {
      await loadState();
      showApp();
    } catch {
      showAuth(false);
    }
  } catch (e) {
    toast(e.message);
  }
}

async function loadState() {
  state = await api('/api/state');
  render();
}

/* Duration & Breast Helpers */
const breastIntervals = (e) => Array.isArray(e.details?.intervals) && e.details.intervals.length
  ? e.details.intervals
  : [{ start_at: e.start_at, end_at: e.end_at }];

const eventDurationMinutes = (e) => Math.max(0, Math.round(
  breastIntervals(e).reduce((sum, part) => sum + Math.max(0, Date.parse(part.end_at || new Date().toISOString()) - Date.parse(part.start_at)), 0) / 60000
));

const elapsedClock = (e) => {
  const parts = e.type === 'breast' ? breastIntervals(e) : [{ start_at: e.start_at, end_at: e.end_at }];
  const ms = parts.reduce((sum, part) => sum + Math.max(0, Date.parse(part.end_at || new Date().toISOString()) - Date.parse(part.start_at)), 0);
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};

const relativeBefore = (iso) => {
  if (!iso) return '暂无记录';
  const minutes = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 60000));
  if (minutes < 1) return '刚刚';
  if (minutes < 60) return `${minutes}分钟前`;
  const hours = Math.floor(minutes / 60);
  return `${hours}小时${minutes % 60 ? `${minutes % 60}分钟` : ''}前`;
};

function handoffRecency(events) {
  const feeding = events.find((e) => ['breast', 'bottle'].includes(e.type) && (e.end_at || e.type === 'bottle')) || events.find((e) => ['breast', 'bottle'].includes(e.type));
  const sleep = events.find((e) => e.type === 'sleep' && e.end_at);
  const feedPart = feeding ? `上次喂养：${relativeBefore(feeding.end_at || feeding.start_at)}` : '暂无喂养记录';
  const sleepPart = sleep ? `上次醒来：${relativeBefore(sleep.end_at)}` : '暂无醒来记录';
  return `${feedPart} · ${sleepPart}`;
}

function activeDisplayList() {
  const active = (state?.summary?.active || []).filter((e) => !healthTypes.has(e.type));
  const activeBreast = active.filter((e) => e.type === 'breast');
  return activeBreast.length
    ? [{ ...activeBreast[0], _breastPeers: activeBreast }, ...active.filter((e) => e.type !== 'breast')]
    : active;
}

/* Main Render */
function render() {
  const p = state.profile;
  const age = ageText(p.birth_date);
  $('#babyTitle').textContent = p.baby_name;
  $('#babyAgeBadge').textContent = age;
  $('#babyMeta').textContent = `${age} · ${p.caregiver_name} 记录中`;
  $('#caregiverChipName').textContent = p.caregiver_name || '照护者';
  $('#companionAgeSub').textContent = `${age} · 跟着宝宝兴趣，慢慢来`;

  renderSummary();
  renderActions();
  const dailyEvents = state.events.filter((e) => !healthTypes.has(e.type));
  renderTimeline($('#timeline'), dailyEvents.slice(0, 12), false);
  renderHistory();
  renderHandoff();
  renderActiveStrip();
  renderHealth();
  renderCompanion();

  if (!settingsDirty) {
    $('#profileForm').babyName.value = p.baby_name;
    $('#profileForm').birthDate.value = p.birth_date;
    $('#profileForm').gender.value = p.gender;
    $('#profileForm').caregiverName.value = p.caregiver_name;
  }
}

function renderSummary() {
  const s = state.summary;
  const breastEvents = state.events.filter((e) => e.type === 'breast');
  const sideMinutes = (side) => breastEvents.filter((e) => e.details.side === side).reduce((sum, e) => sum + eventDurationMinutes(e), 0);
  const leftMinutes = s.breast_left_minutes ?? sideMinutes('左');
  const rightMinutes = s.breast_right_minutes ?? sideMinutes('右');
  const totalBreastMinutes = Number.isFinite(s.breast_minutes) ? s.breast_minutes : breastEvents.reduce((sum, e) => sum + eventDurationMinutes(e), 0);
  const cards = [
    { type: 'bottle', value: `${s.bottle_ml} ml`, label: '今日瓶喂', detail: s.bottle_ml ? '已同步汇总' : '等待记录' },
    { type: 'breast', value: mins(totalBreastMinutes), label: '今日亲喂', detail: `左${leftMinutes} / 右${rightMinutes} 分` },
    { type: 'sleep', value: mins(s.sleep_minutes), label: '今日睡眠', detail: s.active?.some((x) => x.type === 'sleep') ? '计时进行中' : '按自然日统计' },
    { type: 'diaper', value: `${s.diaper_count} 次`, label: '今日尿布', detail: `尿量 ${Number(s.urine_grams || 0)} 克` }
  ];
  $('#stats').innerHTML = cards.map(({ type, value, label, detail }) =>
    `<div class="stat"><span class="stat-icon icon-${type}">${careSvg(type)}</span><div class="stat-copy"><strong>${esc(value)}</strong><span>${esc(label)}</span><small>${esc(detail)}</small></div></div>`
  ).join('');
}

function renderHandoff() {
  const activeDisplay = activeDisplayList();
  const dailyEvents = state.events.filter((e) => !healthTypes.has(e.type));
  const recentBottle = dailyEvents.find((e) => e.type === 'bottle');
  const recent = dailyEvents[0];
  const sub = $('#handoffSub');
  const recency = handoffRecency(dailyEvents);
  sub.textContent = '';

  if (activeDisplay.length) {
    $('#handoffText').textContent = `${activeDisplay.length} 项计时进行中`;
    activeDisplay.forEach((e) => {
      const peers = e._breastPeers || [e];
      const line = document.createElement('div');
      line.className = 'handoff-timer-line';
      const dot = document.createElement('span');
      dot.className = 'action-live-dot';
      const txt = document.createElement('span');
      txt.dataset.handoffClock = e.id;
      txt.textContent = e.type === 'breast'
        ? `${labels[e.type][1]} ${peers.map((peer) => `${peer.details.side || ''}侧 ${elapsedClock(peer)}`).join(' · ')} · ${e.created_by}`
        : `${labels[e.type][1]} ${fmtTime(e.start_at)} · 已持续 ${elapsedClock(e)} · ${e.created_by}`;
      const controls = peers.flatMap((peer) => {
        const stop = controlButton('stop', '结束');
        stop.addEventListener('click', () => stopEvent(peer));
        const toggle = peer.type === 'breast'
          ? controlButton(peer.details.paused ? 'resume' : 'pause', peer.details.paused ? '继续' : '暂停')
          : null;
        toggle?.addEventListener('click', () => updateBreastTimer(peer, peer.details.paused ? 'resume' : 'pause'));
        return toggle ? [toggle, stop] : [stop];
      });
      line.append(dot, txt, ...controls);
      sub.append(line);
    });
  } else {
    $('#handoffText').textContent = recentBottle
      ? `上次瓶喂 ${fmtTime(recentBottle.start_at)} · ${recentBottle.details.amount_ml} ml`
      : '现在没有进行中的计时';
    const recentLine = document.createElement('span');
    recentLine.className = 'handoff-recent';
    recentLine.textContent = recent
      ? (recent.modified_by && recent.modified_by !== recent.created_by
        ? `最近更新：${recent.modified_by}（${recent.created_by} 创建） · ${fmtTime(recent.start_at)}`
        : `最近记录由 ${recent.created_by} 完成 · ${fmtTime(recent.start_at)}`)
      : '还没有日常记录，轻点下方入口开始';
    sub.append(recentLine);
  }
  const note = document.createElement('span');
  note.className = 'handoff-recency';
  note.textContent = recency;
  sub.append(note);
}

function renderActiveStrip() {
  const strip = $('#activeStrip');
  const activeDisplay = activeDisplayList();
  if (!state || currentView === 'home' || !activeDisplay.length) {
    strip.hidden = true;
    strip.replaceChildren();
    return;
  }
  const first = activeDisplay[0];
  const peers = first._breastPeers || [first];
  const summaryText = first.type === 'breast'
    ? `亲喂进行中 · ${peers.map((p) => `${p.details.side || ''} ${elapsedClock(p)}`).join(' / ')}`
    : `${labels[first.type][1]}进行中 · ${elapsedClock(first)}`;
  strip.hidden = false;
  strip.replaceChildren();
  const info = document.createElement('div');
  info.className = 'active-strip-info';
  const dot = document.createElement('i');
  dot.className = 'action-live-dot';
  const span = document.createElement('span');
  span.dataset.stripClock = first.id;
  span.textContent = activeDisplay.length > 1 ? `${summaryText}（共 ${activeDisplay.length} 项）` : summaryText;
  info.append(dot, span);

  const actions = document.createElement('div');
  actions.className = 'active-strip-actions';
  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'active-strip-btn';
  stopBtn.textContent = '结束';
  stopBtn.addEventListener('click', () => first.type === 'breast' && peers.length > 1 ? stopBreastSession(peers) : stopEvent(first));
  actions.append(stopBtn);
  strip.append(info, actions);
}

function refreshActionTimers() {
  if (!state?.summary?.active) return;
  $$('[data-action-clock]').forEach((clock) => {
    const events = state.summary.active.filter((e) => e.type === clock.dataset.actionClock);
    if (clock.dataset.actionClock === 'breast') {
      clock.innerHTML = events.map((e, index) => `${index ? '<span class="action-side-sep">·</span>' : ''}<span class="action-side-clock">${esc(e.details.side || '')} ${elapsedClock(e)}</span>`).join('');
    } else {
      clock.textContent = events[0] ? elapsedClock(events[0]) : '';
    }
  });
  const activeDisplay = activeDisplayList();
  activeDisplay.forEach((e) => {
    const peers = e._breastPeers || [e];
    const hc = document.querySelector(`[data-handoff-clock="${e.id}"]`);
    if (hc) {
      hc.textContent = e.type === 'breast'
        ? `${labels[e.type][1]} ${peers.map((peer) => `${peer.details.side || ''}侧 ${elapsedClock(peer)}`).join(' · ')} · ${e.created_by}`
        : `${labels[e.type][1]} ${fmtTime(e.start_at)} · 已持续 ${elapsedClock(e)} · ${e.created_by}`;
    }
    const sc = document.querySelector(`[data-strip-clock="${e.id}"]`);
    if (sc) {
      const txt = e.type === 'breast'
        ? `亲喂进行中 · ${peers.map((p) => `${p.details.side || ''} ${elapsedClock(p)}`).join(' / ')}`
        : `${labels[e.type][1]}进行中 · ${elapsedClock(e)}`;
      sc.textContent = activeDisplay.length > 1 ? `${txt}（共 ${activeDisplay.length} 项）` : txt;
    }
  });
}

async function startOneTapTimer(type) {
  try {
    await api('/api/events', {
      method: 'POST',
      body: JSON.stringify({
        type,
        start_at: new Date().toISOString(),
        end_at: null,
        note: '',
        details: {},
        mutationId: uid()
      })
    });
    await loadState();
    toast(`${labels[type][1]}计时已开始 · 再次点击可修改或结束`);
  } catch (e) {
    toast(e.message);
  }
}

function renderActions() {
  const activeByType = (type) => state.summary.active.filter((e) => e.type === type);
  const dailyTypes = ['bottle', 'breast', 'sleep', 'diaper', 'supplement', 'play', 'outing'];
  const cardsHtml = dailyTypes.map((type) => {
    const [, label] = labels[type];
    const active = activeByType(type);
    const timer = TIMER_TYPES.has(type) && active.length > 0;
    const hint = type === 'bottle' ? '记录毫升'
      : type === 'diaper' ? '嘘嘘便便'
      : ONE_TAP_TIMER_TYPES.has(type) ? (timer ? '进行中' : '一键计时')
      : type === 'breast' ? (timer ? '进行中' : '左右计时')
      : '快速保存';
    return `<button type="button" class="action${timer ? ' is-active' : ''}" data-type="${type}"><span class="symbol icon-${type}">${careSvg(type)}</span><strong>${label}</strong>${timer ? `<span class="action-live"><i class="action-live-dot"></i><span data-action-clock="${type}"></span></span>` : `<small class="action-status">${hint}</small>`}</button>`;
  }).join('');

  const aiCard = `<button type="button" class="action" data-open-ai="true"><span class="symbol icon-ai">${careSvg('ai')}</span><strong>交接摘要</strong><small class="action-status">脱敏预览</small></button>`;
  $('#quickActions').innerHTML = cardsHtml + aiCard;

  $$('[data-type]').forEach((b) => b.addEventListener('click', () => {
    const type = b.dataset.type;
    const active = activeByType(type);
    const current = active[0];
    if (!current && ONE_TAP_TIMER_TYPES.has(type)) {
      startOneTapTimer(type);
      return;
    }
    const event = type === 'breast' && active.length ? { ...current, _breastPeers: active } : current;
    openEvent(current && TIMER_TYPES.has(type) ? 'edit' : type, event || null);
  }));
  $('[data-open-ai]')?.addEventListener('click', openAiDialog);

  refreshActionTimers();
  clearInterval(renderActions.ticker);
  renderActions.ticker = setInterval(refreshActionTimers, 1000);
}

/* Timeline & History */
const breastPeersFor = (e, events = state?.events || []) => {
  if (!e || e.type !== 'breast') return [e];
  const rows = events.filter((x) => x.type === 'breast' && !x.revoked);
  if (e.details?.session_id) {
    const session = rows.filter((x) => x.details?.session_id === e.details.session_id);
    if (session.length > 1) return session;
  }
  const active = rows.filter((x) => !x.end_at);
  if (!e.end_at && active.length > 1) return active;
  const side = e.details?.side;
  const nearby = rows.filter((x) => !x.details?.session_id && x.id !== e.id && x.details?.side && x.details.side !== side && x.created_by === e.created_by && (x.note || '') === (e.note || '') && Math.abs(Date.parse(x.start_at) - Date.parse(e.start_at)) <= 10 * 60 * 1000)
    .sort((a, b) => Math.abs(Date.parse(a.start_at) - Date.parse(e.start_at)) - Math.abs(Date.parse(b.start_at) - Date.parse(e.start_at)));
  return nearby[0] ? [e, nearby[0]] : [e];
};

const timelineEvents = (events) => {
  const seen = new Set();
  const allEvents = state?.events || events;
  return events.flatMap((e) => {
    if (seen.has(e.id)) return [];
    if (e.type !== 'breast') return [e];
    const peers = breastPeersFor(e, allEvents);
    peers.forEach((peer) => seen.add(peer.id));
    return peers.length > 1 ? [{ ...e, _breastPeers: peers }] : [e];
  });
};

function eventTitle(e) {
  let extra = '';
  const peers = e._breastPeers;
  if (e.type === 'bottle') extra = `${e.details.kind || '奶'} ${e.details.amount_ml} ml`;
  if (e.type === 'breast') extra = peers ? peers.map((peer) => `${peer.details.side || ''}侧 ${elapsedClock(peer)}`).join(' · ') : (e.details.side ? `${e.details.side}侧 ${elapsedClock(e)}` : '');
  if (e.type === 'diaper') extra = { pee: '仅嘘嘘', poop: '仅便便', both: '嘘嘘 + 便便' }[e.details.kind] || '';
  if (e.details.urine_amount) extra += ` · 尿量${e.details.urine_amount}${/^\d+(?:\.\d+)?$/.test(String(e.details.urine_amount)) ? '克' : ''}`;
  if (e.details.stool_texture) extra += ` · ${e.details.stool_texture}`;
  if (e.type === 'supplement') extra = `${e.details.name || ''}${e.details.amount_text ? ` · ${e.details.amount_text}` : ''}`;
  if (e.type === 'growth') extra = Object.entries(e.details).filter(([k, v]) => ['weight_kg', 'length_cm', 'head_cm'].includes(k) && v !== '').map(([k, v]) => `${k === 'weight_kg' ? '体重' : k === 'length_cm' ? '身长' : '头围'} ${v} ${k === 'weight_kg' ? 'kg' : 'cm'}`).join(' · ');
  if (e.type === 'vaccine') extra = `${e.details.name || ''} · ${e.details.status === 'completed' ? '已接种' : e.details.status === 'deferred' ? '延期' : '预约'}`;
  if (e.type === 'food') extra = `${e.details.food_name || ''} · ${e.details.observation || '未观察'}`;
  if ((e.end_at || (e.type === 'breast' && e.details.paused)) && !peers && !['bottle', 'diaper', 'supplement', 'breast', ...healthTypes].includes(e.type)) {
    extra += `${extra ? ' · ' : ''}${mins(eventDurationMinutes(e))}`;
  }
  return `${labels[e.type][1]}${extra ? ` · ${extra}` : ''}`;
}

function rowHtml(e) {
  const peers = e._breastPeers || [e];
  const inProgress = peers.some((peer) => !peer.end_at);
  const sideControls = e.type === 'breast'
    ? peers.filter((peer) => !peer.end_at).map((peer) => eventControl(peer.details.paused ? 'resume' : 'pause', `${peer.details.side || ''}${peer.details.paused ? '继续' : '暂停'}`, `data-${peer.details.paused ? 'resume' : 'pause'}="${esc(peer.id)}"`)).join('')
    : '';
  const stop = e.type === 'breast' && peers.length > 1
    ? (inProgress ? eventControl('stop', '结束', `data-breast-stop="${esc(e.id)}"`) : '')
    : (!e.end_at ? eventControl('stop', '结束', `data-stop="${esc(e.id)}"`) : '');
  const revoke = peers.length > 1
    ? eventControl('revoke', '删除', `data-breast-revoke="${esc(e.id)}"`)
    : eventControl('revoke', '删除', `data-revoke="${esc(e.id)}"`);
  const iconHtml = healthTypes.has(e.type)
    ? `<span class="health-glyph" aria-hidden="true">${labels[e.type][0]}</span>`
    : `<span class="event-title-icon icon-${e.type}">${careSvg(e.type)}</span>`;
  return `<div class="event-row"><div class="event-time">${esc(fmtTime(e.start_at))}<br><small>${esc(fmtDate(e.start_at))}</small></div><div class="event-main"><strong class="event-title">${iconHtml}<span>${esc(eventTitle(e))}${inProgress ? ' · 进行中' : ''}</span></strong><small>${esc(e.created_by)}${e.note ? ` · ${esc(e.note)}` : ''}</small></div><div class="event-actions">${sideControls}${stop}${eventControl('edit', '修改', `data-edit="${esc(e.id)}"`)}${revoke}</div></div>`;
}

function renderTimeline(target, events, groupByDay = false) {
  if (!events.length) {
    target.innerHTML = '<div class="panel muted">还没有符合条件的记录。</div>';
    return;
  }
  const rows = timelineEvents(events);
  if (!groupByDay) {
    target.innerHTML = rows.map(rowHtml).join('');
  } else {
    const groups = new Map();
    for (const r of rows) {
      const k = shanghaiDayKey(r.start_at);
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(r);
    }
    target.innerHTML = [...groups.entries()].map(([, list]) => {
      const head = `<div class="timeline-day-head"><span>${esc(albumDayLabel(list[0].start_at))}</span><small>${list.length} 条记录</small></div>`;
      return head + list.map(rowHtml).join('');
    }).join('');
  }

  target.querySelectorAll('[data-pause]').forEach((b) => b.addEventListener('click', () => updateBreastTimer(state.events.find((e) => e.id === b.dataset.pause), 'pause')));
  target.querySelectorAll('[data-resume]').forEach((b) => b.addEventListener('click', () => updateBreastTimer(state.events.find((e) => e.id === b.dataset.resume), 'resume')));
  target.querySelectorAll('[data-stop]').forEach((b) => b.addEventListener('click', () => stopEvent(state.events.find((e) => e.id === b.dataset.stop))));
  target.querySelectorAll('[data-breast-stop]').forEach((b) => b.addEventListener('click', () => stopBreastSession(breastPeersFor(state.events.find((e) => e.id === b.dataset.breastStop)))));
  target.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => {
    const e = state.events.find((x) => x.id === b.dataset.edit);
    if (!e) return;
    if (healthTypes.has(e.type)) openHealthModal(e.type, e);
    else openEvent('edit', e.type === 'breast' ? { ...e, _breastPeers: breastPeersFor(e) } : e);
  }));
  target.querySelectorAll('[data-revoke]').forEach((b) => b.addEventListener('click', () => revokeEvent(state.events.find((e) => e.id === b.dataset.revoke))));
  target.querySelectorAll('[data-breast-revoke]').forEach((b) => b.addEventListener('click', () => revokeBreastSession(breastPeersFor(state.events.find((e) => e.id === b.dataset.breastRevoke)))));
}

function renderHistory() {
  const chips = [
    ['all', '全部'], ['bottle', '瓶喂'], ['breast', '亲喂'], ['sleep', '睡眠'],
    ['diaper', '尿布'], ['supplement', '补剂'], ['play', '玩耍'], ['outing', '外出'], ['health', '健康']
  ];
  $('#historyFilters').innerHTML = chips.map(([id, text]) =>
    `<button type="button" class="filter-chip${historyFilter === id ? ' active' : ''}" data-history-filter="${id}">${text}</button>`
  ).join('');
  $$('[data-history-filter]').forEach((b) => b.addEventListener('click', () => {
    historyFilter = b.dataset.historyFilter;
    renderHistory();
  }));
  const list = (state?.events || []).filter((e) => {
    if (historyFilter === 'all') return true;
    if (historyFilter === 'health') return healthTypes.has(e.type);
    return e.type === historyFilter;
  });
  renderTimeline($('#historyList'), list, true);
}

/* Event Dialog & Breast Timer */
const localDateTime = (iso) => iso
  ? new Date(Date.parse(iso) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19)
  : new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 19);

const localToIso = (value) => value ? new Date(value).toISOString() : null;

function eventFields(type, e = {}) {
  const d = e.details || {};
  if (type === 'edit') type = e.type;
  const start = localDateTime(e.start_at);
  const end = e.end_at && e.end_at !== e.start_at ? localDateTime(e.end_at) : '';
  let html = `<input type="hidden" name="type" value="${esc(type)}"><label>开始时间<input name="start" type="datetime-local" step="1" value="${esc(start)}" required></label>`;
  if (TIMER_TYPES.has(type)) html += `<label>结束时间<input name="end" type="datetime-local" step="1" value="${esc(end)}"><span class="muted small">留空即可保持计时进行中</span></label>`;
  if (type === 'bottle') {
    const presets = [60, 90, 120, 150, 180];
    html += `<label>喂养方式<select name="kind"><option ${d.kind === '配方奶' ? 'selected' : ''}>配方奶</option><option ${d.kind === '母乳冻奶' ? 'selected' : ''}>母乳冻奶</option><option ${d.kind === '母乳瓶喂' ? 'selected' : ''}>母乳瓶喂</option></select></label>`;
    html += `<label>奶量（ml）<input name="amount" type="number" min="1" max="2000" inputmode="numeric" value="${esc(d.amount_ml || '')}" required placeholder="例如 120"><div class="choice-row bottle-presets">${presets.map((ml) => `<button type="button" class="choice" data-bottle-ml="${ml}">${ml} ml</button>`).join('')}</div></label>`;
  }
  if (type === 'diaper') {
    html += `<label>尿布类型<div class="choice-row">${[['pee', '仅嘘嘘'], ['poop', '仅便便'], ['both', '嘘嘘 + 便便']].map(([v, t]) => `<button type="button" class="choice ${(d.kind || 'pee') === v ? 'selected' : ''}" data-choice="${v}">${t}</button>`).join('')}</div><input type="hidden" name="kind" value="${esc(d.kind || 'pee')}"></label>`;
    html += `<label>尿量（克，可选）<input name="urineAmount" type="number" min="0" max="5000" step="1" inputmode="numeric" autocomplete="off" value="${esc(d.urine_amount || '')}" placeholder="例如 120"></label>`;
    html += `<label>便便性状（可选）<input name="stoolTexture" maxlength="40" value="${esc(d.stool_texture || '')}" placeholder="例如：金黄糊状"></label>`;
  }
  if (type === 'supplement') {
    html += `<label>补剂名称<input name="name" list="supplementNames" autocomplete="off" spellcheck="false" maxlength="80" value="${esc(d.name || '')}" required></label><label>用量文字<input name="amountText" maxlength="80" value="${esc(d.amount_text || '')}" placeholder="按医生或包装标示记录"></label>`;
  }
  return html;
}

let breastDraft = null;
let breastTicker = null;
const breastClock = (side) => {
  const ms = breastDraft.sides[side].intervals.reduce((sum, part) => sum + Math.max(0, Date.parse(part.end_at || new Date().toISOString()) - Date.parse(part.start_at)), 0);
  const seconds = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
};
const breastSideCard = (side, label) =>
  `<section class="breast-side-card" data-side-card="${side}"><div class="breast-side-head"><strong>${label}</strong><span class="breast-status" data-side-status="${side}">未开始</span></div><div class="breast-elapsed" data-side-elapsed="${side}">00:00</div><button type="button" class="breast-toggle" data-breast-toggle="${side}">${controlIcon('resume')}<span>开始</span></button></section>`;

const breastFields = (e = {}) => {
  const peers = Array.isArray(e._breastPeers) ? e._breastPeers : (e.id ? [e] : []);
  const sideEvent = (side) => peers.find((x) => x.details?.side === side);
  const start = localDateTime(sideEvent('左')?.start_at || sideEvent('右')?.start_at || e.start_at);
  const leftMinutes = sideEvent('左') ? eventDurationMinutes(sideEvent('左')) : '';
  const rightMinutes = sideEvent('右') ? eventDurationMinutes(sideEvent('右')) : '';
  return `<div data-breast-form="true"><input type="hidden" name="type" value="breast"><label>开始时间<input name="start" type="datetime-local" value="${esc(start)}" required></label><div class="breast-mode" role="tablist" aria-label="亲喂记录方式"><button type="button" class="breast-mode-button active" data-breast-mode="timer">计时</button><button type="button" class="breast-mode-button" data-breast-mode="manual">手动输入</button></div><div class="breast-timer-grid">${breastSideCard('左', '左侧')}${breastSideCard('右', '右侧')}</div><div class="breast-manual-panel" hidden><p class="muted small">分别填写左右侧的实际喂奶分钟数</p><div class="breast-manual-grid"><label>左侧（分钟）<input name="leftMinutes" type="number" min="0" max="600" step="1" inputmode="numeric" autocomplete="off" value="${esc(leftMinutes)}" placeholder="0"></label><label>右侧（分钟）<input name="rightMinutes" type="number" min="0" max="600" step="1" inputmode="numeric" autocomplete="off" value="${esc(rightMinutes)}" placeholder="0"></label></div></div><p class="breast-help">左右侧不能同时计时；点击一侧开始或继续，会自动暂停另一侧。</p></div>`;
};

function setupBreastForm(e = null) {
  clearInterval(breastTicker);
  const peers = Array.isArray(e?._breastPeers) ? e._breastPeers : (e?.id ? [e] : []);
  const editEvents = Object.fromEntries(peers.filter((x) => ['左', '右'].includes(x.details?.side)).map((x) => [x.details.side, x]));
  const sideDraft = (side) => {
    const source = editEvents[side];
    const intervals = source ? breastIntervals(source).map((part) => ({ ...part })) : [];
    return { intervals, paused: source ? Boolean(source.details.paused) : false };
  };
  breastDraft = {
    mode: 'timer',
    editSide: e?.details?.side || '',
    editEvents,
    canEnd: !e?.end_at,
    sessionId: peers.find((x) => x.details?.session_id)?.details.session_id || uid(),
    sides: { 左: sideDraft('左'), 右: sideDraft('右') }
  };
  const f = $('#eventForm');
  f.querySelectorAll('[data-breast-mode]').forEach((b) => b.addEventListener('click', () => {
    breastDraft.mode = b.dataset.breastMode;
    f.querySelectorAll('[data-breast-mode]').forEach((x) => x.classList.toggle('active', x === b));
    f.querySelector('.breast-timer-grid').hidden = breastDraft.mode !== 'timer';
    f.querySelector('.breast-manual-panel').hidden = breastDraft.mode !== 'manual';
  }));
  f.querySelectorAll('[data-breast-toggle]').forEach((b) => b.addEventListener('click', () => {
    const side = b.dataset.breastToggle;
    const draft = breastDraft.sides[side];
    const other = breastDraft.sides[side === '左' ? '右' : '左'];
    const active = draft.intervals.find((part) => !part.end_at);
    const now = new Date().toISOString();
    if (active) {
      active.end_at = now;
      draft.paused = true;
    } else {
      const otherActive = other.intervals.find((part) => !part.end_at);
      if (otherActive) { otherActive.end_at = now; other.paused = true; }
      draft.intervals.push({ start_at: now, end_at: null });
      draft.paused = false;
    }
    refreshBreastCards();
  }));
  breastTicker = setInterval(refreshBreastCards, 1000);
  refreshBreastCards();
}

function refreshBreastCards() {
  if (!breastDraft) return;
  const f = $('#eventForm');
  let started = false;
  for (const side of ['左', '右']) {
    const draft = breastDraft.sides[side];
    const card = f.querySelector(`[data-side-card="${side}"]`);
    if (!card) return;
    const active = draft.intervals.some((part) => !part.end_at);
    const hasTime = draft.intervals.length > 0;
    started ||= hasTime;
    card.querySelector('[data-side-elapsed]').textContent = breastClock(side);
    card.querySelector('[data-side-status]').textContent = active ? '进行中' : hasTime ? '已暂停' : '未开始';
    const button = card.querySelector('[data-breast-toggle]');
    button.classList.toggle('running', active);
    button.innerHTML = `${controlIcon(active ? 'pause' : 'resume')}<span>${active ? '暂停' : hasTime ? '继续' : '开始'}</span>`;
  }
  $('#endTimerBtn').hidden = !(breastDraft.canEnd && started);
}

function stopBreastTicker() {
  clearInterval(breastTicker);
  breastTicker = null;
  breastDraft = null;
}

function breastSaveBodies(f, o, finish = false) {
  const mode = breastDraft?.mode || 'timer';
  const note = o.note || '';
  const bodies = [];
  const manual = { 左: Number(o.leftMinutes || 0), 右: Number(o.rightMinutes || 0) };
  for (const side of ['左', '右']) {
    const existingEvent = breastDraft?.editEvents?.[side] || null;
    let intervals;
    let endAt = null;
    if (mode === 'manual') {
      if (!manual[side]) continue;
      const startAt = localToIso(o.start);
      endAt = new Date(Date.parse(startAt) + manual[side] * 60000).toISOString();
      intervals = [{ start_at: startAt, end_at: endAt }];
    } else {
      intervals = breastDraft.sides[side].intervals.map((part) => ({ ...part }));
      if (!intervals.length) continue;
      if (finish) endAt = new Date().toISOString();
    }
    const startAt = intervals[0].start_at;
    bodies.push({
      eventId: existingEvent?.id || null,
      body: {
        type: 'breast',
        start_at: startAt,
        end_at: mode === 'manual' ? endAt : finish ? endAt : null,
        note,
        details: { side, session_id: breastDraft.sessionId, paused: mode === 'timer' && !intervals.some((part) => !part.end_at), intervals },
        ...(existingEvent ? { expectedVersion: Number(existingEvent.version) } : {})
      }
    });
  }
  return bodies;
}

async function saveBreastForm(f, finish = false) {
  const o = formObject(f);
  if (finish && breastDraft?.mode === 'timer') {
    const now = new Date().toISOString();
    for (const side of ['左', '右']) {
      const active = breastDraft.sides[side].intervals.find((part) => !part.end_at);
      if (active) active.end_at = now;
      breastDraft.sides[side].paused = true;
    }
  }
  const bodies = breastSaveBodies(f, o, finish);
  if (!bodies.length) { toast('请先开始计时，或填写分钟数'); return; }
  const submit = f.querySelector('button.primary');
  const end = f.querySelector('#endTimerBtn');
  submit.disabled = true;
  if (end) end.disabled = true;
  try {
    for (const entry of bodies) {
      await api(entry.eventId ? `/api/events/${entry.eventId}` : '/api/events', {
        method: entry.eventId ? 'PATCH' : 'POST',
        body: JSON.stringify({ ...entry.body, mutationId: uid() })
      });
    }
    stopBreastTicker();
    $('#eventDialog').close();
    await loadState();
    toast(finish ? '亲喂已结束并保存' : '亲喂已保存');
  } catch (e) {
    toast(e.message);
  } finally {
    submit.disabled = false;
    if (end) end.disabled = false;
  }
}

async function finishTimerForm(f) {
  const o = formObject(f);
  const id = f.dataset.id;
  if (!id) return toast('请先保存并开始计时');
  const submit = f.querySelector('button.primary');
  const end = f.querySelector('#endTimerBtn');
  submit.disabled = true;
  if (end) end.disabled = true;
  try {
    await api(`/api/events/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({
        type: o.type,
        start_at: localToIso(o.start),
        end_at: new Date().toISOString(),
        note: o.note || '',
        details: {},
        expectedVersion: Number(f.dataset.version),
        mutationId: uid()
      })
    });
    $('#eventDialog').close();
    await loadState();
    toast('已结束并保存');
  } catch (e) {
    toast(e.message);
  } finally {
    submit.disabled = false;
    if (end) end.disabled = false;
  }
}

function openEvent(type, e = null) {
  stopBreastTicker();
  const actualType = type === 'edit' ? e?.type : type;
  const isBreast = actualType === 'breast';
  const isActiveTimer = TIMER_TYPES.has(actualType) && Boolean(e?.id) && !e?.end_at;
  $('#dialogTitle').textContent = type === 'edit' ? `修改${labels[actualType]?.[1] || '记录'}` : labels[type][1];
  $('#eventFields').innerHTML = isBreast ? breastFields(e || {}) : eventFields(type, e || {});
  $('#eventForm').dataset.id = e?.id || '';
  $('#eventForm').dataset.version = e?.version || '';
  $('#eventForm').note.value = e?.note || '';
  $('#endTimerBtn').hidden = !(isActiveTimer && !isBreast);
  $('#eventDialog').showModal();
  if (isBreast) setupBreastForm(e);
  $$('#eventFields [data-choice]').forEach((b) => b.addEventListener('click', () => {
    $('#eventFields [name="kind"]').value = b.dataset.choice;
    $$('#eventFields [data-choice]').forEach((x) => x.classList.toggle('selected', x === b));
  }));
  $$('#eventFields [data-bottle-ml]').forEach((b) => b.addEventListener('click', () => {
    const input = $('#eventFields [name="amount"]');
    if (input) input.value = b.dataset.bottleMl;
    $$('#eventFields [data-bottle-ml]').forEach((x) => x.classList.toggle('selected', x === b));
  }));
}

$('#eventForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = ev.currentTarget;
  const o = formObject(f);
  const type = o.type;
  if (type === 'breast') return saveBreastForm(f);
  const body = {
    type,
    start_at: localToIso(o.start),
    end_at: o.end ? localToIso(o.end) : null,
    note: o.note || '',
    details: type === 'bottle' ? { kind: o.kind, amount_ml: Number(o.amount) }
      : type === 'diaper' ? { kind: o.kind, urine_amount: o.urineAmount || '', stool_texture: o.stoolTexture || '' }
      : type === 'supplement' ? { name: o.name, amount_text: o.amountText || '' }
      : {}
  };
  const id = f.dataset.id;
  if (id) body.expectedVersion = Number(f.dataset.version);
  const signature = JSON.stringify({ id, body });
  if (signature !== pendingSignature) { pendingSignature = signature; pendingMutationId = uid(); }
  body.mutationId = pendingMutationId;
  const submit = f.querySelector('button.primary');
  submit.disabled = true;
  try {
    await api(id ? `/api/events/${id}` : '/api/events', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    pendingSignature = '';
    pendingMutationId = '';
    $('#eventDialog').close();
    await loadState();
    toast('已保存，下一位照护者能看到了');
  } catch (e) {
    toast(e.message);
  } finally {
    submit.disabled = false;
  }
});

const breastTimerBody = (e, action, now = new Date().toISOString(), sessionId = '') => {
  const intervals = breastIntervals(e).map((part) => ({ ...part }));
  const active = intervals.find((part) => !part.end_at);
  if (action === 'pause' && active) active.end_at = now;
  else if (action === 'resume' && !active) intervals.push({ start_at: now, end_at: null });
  else if (action === 'stop' && active) active.end_at = now;
  return {
    mutationId: uid(),
    expectedVersion: e.version,
    start_at: e.start_at,
    end_at: action === 'stop' ? now : null,
    details: { ...e.details, session_id: e.details?.session_id || sessionId || undefined, paused: action === 'pause', intervals },
    note: e.note || ''
  };
};

async function updateBreastTimer(e, action) {
  if (!e) return;
  const now = new Date().toISOString();
  const peers = action === 'resume' ? breastPeersFor(e) : [e];
  const sessionId = peers.find((peer) => peer.details?.session_id)?.details.session_id || e.details?.session_id || uid();
  try {
    await Promise.all(peers.filter((peer) => peer.id !== e.id && !peer.end_at).map((peer) =>
      api(`/api/events/${peer.id}`, { method: 'PATCH', body: JSON.stringify(breastTimerBody(peer, 'pause', now, sessionId)) })
    ));
    await api(`/api/events/${e.id}`, { method: 'PATCH', body: JSON.stringify(breastTimerBody(e, action, now, sessionId)) });
    await loadState();
    toast(action === 'pause' ? '计时已暂停' : action === 'resume' ? '计时已继续，另一侧已暂停' : '亲喂已结束');
  } catch (x) {
    toast(x.message);
  }
}

async function stopBreastSession(peers) {
  const activePeers = (peers || []).filter((e) => e && !e.end_at);
  if (!activePeers.length) return;
  const sessionId = activePeers.find((peer) => peer.details?.session_id)?.details.session_id || uid();
  try {
    await Promise.all(activePeers.map((e) =>
      api(`/api/events/${e.id}`, { method: 'PATCH', body: JSON.stringify(breastTimerBody(e, 'stop', undefined, sessionId)) })
    ));
    await loadState();
    toast('亲喂已结束');
  } catch (x) {
    toast(x.message);
  }
}

async function stopEvent(e) {
  if (e?.type === 'breast') return updateBreastTimer(e, 'stop');
  try {
    await api(`/api/events/${e.id}/stop`, { method: 'PATCH', body: JSON.stringify({ mutationId: uid(), expectedVersion: e.version, end_at: new Date().toISOString() }) });
    await loadState();
    toast('计时已结束');
  } catch (x) {
    toast(x.message);
  }
}

async function revokeEvent(e) {
  if (!e || !confirm('删除这条记录？它会保留在备份里，但不再计入汇总。')) return;
  try {
    await api(`/api/events/${e.id}/revoke`, { method: 'PATCH', body: JSON.stringify({ mutationId: uid(), expectedVersion: e.version }) });
    await loadState();
    toast('记录已删除');
  } catch (x) {
    toast(x.message);
  }
}

async function revokeBreastSession(peers) {
  if (!confirm('删除这条亲喂记录？左右两侧都会从汇总中移除。')) return;
  const rows = (peers || []).filter(Boolean);
  try {
    await Promise.all(rows.map((e) => api(`/api/events/${e.id}/revoke`, { method: 'PATCH', body: JSON.stringify({ mutationId: uid(), expectedVersion: e.version }) })));
    await loadState();
    toast('亲喂记录已删除');
  } catch (x) {
    toast(x.message);
  }
}

/* Quick Caregiver Switcher */
function openCaregiverDialog() {
  if (!state?.profile) return;
  const current = state.profile.caregiver_name || '';
  $('#caregiverQuickInput').value = current;
  $$('[data-caregiver-preset]').forEach((b) => b.classList.toggle('selected', b.dataset.caregiverPreset === current));
  $('#caregiverDialog').showModal();
}

async function switchCaregiverName(newName) {
  const trimmed = String(newName || '').trim();
  if (!trimmed || !state?.profile) return;
  const p = state.profile;
  try {
    await api('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        babyName: p.baby_name,
        birthDate: p.birth_date,
        gender: p.gender,
        caregiverName: trimmed,
        mutationId: uid()
      })
    });
    settingsDirty = false;
    $('#caregiverDialog').close();
    await loadState();
    toast(`已切换为「${trimmed}」记录中`);
  } catch (x) {
    toast(x.message);
  }
}

$('#caregiverChip').addEventListener('click', openCaregiverDialog);
$('#caregiverDialogClose').addEventListener('click', () => $('#caregiverDialog').close());
$('#caregiverQuickCancel').addEventListener('click', () => $('#caregiverDialog').close());
$$('[data-caregiver-preset]').forEach((b) => b.addEventListener('click', () => switchCaregiverName(b.dataset.caregiverPreset)));
$('#caregiverQuickForm').addEventListener('submit', (e) => {
  e.preventDefault();
  switchCaregiverName($('#caregiverQuickInput').value);
});

/* Light-dismiss non-destructive dialogs on backdrop click */
for (const id of ['caregiverDialog', 'aiDialog', 'healthDialog']) {
  const dlg = $('#' + id);
  dlg?.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
}

/* Auth & Core Navigation */
$('#setupForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = formObject(e.currentTarget);
  try {
    await api('/api/setup', { method: 'POST', body: JSON.stringify({ mutationId: uid(), babyName: b.babyName, birthDate: b.birthDate, gender: b.gender, caregiverName: b.caregiverName, password: b.password }) });
    await api('/api/login', { method: 'POST', body: JSON.stringify({ caregiverName: b.caregiverName, password: b.password }) });
    await loadState();
    showApp();
    toast('档案已建立');
  } catch (x) {
    toast(x.message);
  }
});

$('#loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = formObject(e.currentTarget);
  try {
    await api('/api/login', { method: 'POST', body: JSON.stringify({ caregiverName: b.caregiverName, password: b.password }) });
    await loadState();
    showApp();
  } catch (x) {
    toast(x.message);
  }
});

$('#closeDialog').addEventListener('click', () => $('#eventDialog').close());
$('#endTimerBtn').addEventListener('click', () => {
  const f = $('#eventForm');
  return f.querySelector('[name=type]')?.value === 'breast' ? saveBreastForm(f, true) : finishTimerForm(f);
});
$('#refreshBtn').addEventListener('click', () => loadState().then(() => toast('数据已同步')).catch((e) => toast(e.message)));
$('#historyBtn').addEventListener('click', () => switchView('history'));
$('#historyBack').addEventListener('click', () => switchView('home'));
$('#historyAiBtn').addEventListener('click', openAiDialog);
$('#logoutBtn').addEventListener('click', async () => {
  try {
    await api('/api/logout', { method: 'POST', body: '{}' });
    showAuth(false);
  } catch (e) {
    toast(e.message);
  }
});

function switchView(name) {
  currentView = name;
  const appEl = $('#app');
  if (appEl) appEl.dataset.activeView = name;
  if (name === 'companion') loadStoryLibrary();
  if (name === 'album') loadLivePhotos().catch(() => {});
  if (name !== 'companion') stopSpeech();
  $$('.view').forEach((x) => { x.hidden = x.id !== `view-${name}`; });
  $$('.bottom-nav button[data-view]').forEach((x) => {
    const active = x.dataset.view === name;
    x.classList.toggle('active', active);
    if (active) x.setAttribute('aria-current', 'page');
    else x.removeAttribute('aria-current');
  });
  renderActiveStrip();
  window.scrollTo({ top: 0, behavior: 'instant' });
}
$$('.bottom-nav [data-view]').forEach((b) => b.addEventListener('click', () => switchView(b.dataset.view)));

$('#profileForm').addEventListener('input', () => { settingsDirty = true; });
$('#profileForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const b = formObject(e.currentTarget);
  try {
    await api('/api/profile', { method: 'PATCH', body: JSON.stringify({ ...b, mutationId: uid() }) });
    settingsDirty = false;
    await loadState();
    toast('档案已保存');
  } catch (x) {
    toast(x.message);
  }
});

$('#exportBtn').addEventListener('click', async () => {
  try {
    const data = await api('/api/export');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `babymia-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  } catch (e) {
    toast(e.message);
  }
});

$('#restoreFile').addEventListener('change', async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const backup = JSON.parse(await file.text());
    if (prompt('恢复会覆盖当前数据。请输入：覆盖并恢复') !== '覆盖并恢复') return;
    await api('/api/restore', { method: 'POST', body: JSON.stringify({ ...backup, mutationId: uid(), confirm: '覆盖并恢复' }) });
    settingsDirty = false;
    state = null;
    showAuth(false);
    toast('备份已恢复，请重新登录');
  } catch (x) {
    toast(x.message);
  }
  e.target.value = '';
});

/* Companion Hub-and-Spoke */
const { bands: interactionBands } = window.BABYMIA_COMPANION;
let stories = [];
let storyLibraryLoaded = false;
let storyLibraryLoading = false;
const officialResources = [
  { title: 'Super Simple Songs 官方歌曲', url: 'https://supersimple.com/super-simple-songs/', description: '官方歌曲与动作歌页面' },
  { title: 'UNICEF Baby tips', url: 'https://www.unicef.org/parenting/child-development/baby-tips', description: '按月龄的亲子互动提示' }
];
let selectedActivityBand = null;
let storyIndex = 0;
let storySegmentIndex = 0;
let speechBusy = false;
let aiPreview = null;
let aiGenerateMutationId = '';
const RESUME_KEY = 'babymia_companion_resume';

function saveCompanionResume(payload) {
  try { localStorage.setItem(RESUME_KEY, JSON.stringify(payload)); } catch {}
  renderCompanionResume();
}

function loadCompanionResume() {
  try {
    const saved=JSON.parse(localStorage.getItem(RESUME_KEY) || 'null'); if(saved) return saved;
    const old=JSON.parse(localStorage.getItem('babymia:companion-progress') || 'null');
    if(old?.last==='video' && old.video) return {kind:'video',videoId:old.video.id,time:old.video.time||0};
    if(old?.story) return {kind:'story',storyId:old.story.id,segmentIndex:old.story.segment||0};
    return null;
  } catch { return null; }
}

function renderCompanionResume() {
  const saved = loadCompanionResume();
  const label = $('#companionResumeLabel');
  const title = $('#companionResumeTitle');
  const sub = $('#companionResumeSub');
  const btn = $('#companionResumeBtn');
  if (saved?.kind === 'video' && videoItems.some((v) => v.id === saved.videoId)) {
    const idx = videoItems.findIndex((v) => v.id === saved.videoId);
    label.textContent = '继续上次 · 视频';
    title.textContent = videoItems[idx].title;
    const seconds=Math.max(0,Math.floor(Number(saved.time)||0));
    sub.textContent = `第 ${idx + 1} / ${videoItems.length} 首 · ${Math.floor(seconds/60)}:${String(seconds%60).padStart(2,"0")}`;
    btn.textContent = '继续播放 →';
    btn.onclick = () => { switchCompanionPage('video'); selectVideo(idx, true, Number(saved.time)||0); };
    return;
  }
  const story = (saved?.kind === 'story' && stories.find((s) => s.id === saved.storyId)) || stories[storyIndex] || stories[0];
  if (story) {
    const segIdx = saved?.storyId === story.id ? Math.min(saved.segmentIndex || 0, story.segments.length - 1) : storySegmentIndex;
    label.textContent = '继续上次 · 故事';
    title.textContent = story.title;
    sub.textContent = `第 ${segIdx + 1} / ${story.segments.length} 段 · 中英共读`;
    btn.textContent = '继续共读 →';
    btn.onclick = () => {
      storyIndex = Math.max(0, stories.indexOf(story));
      storySegmentIndex = segIdx;
      renderStory();
      switchCompanionPage('stories');
    };
  } else {
    label.textContent = '陪宝宝一起探索';
    title.textContent = '按月龄选一个轻柔小游戏';
    sub.textContent = '跟着宝宝兴趣，随时开始随时停下';
    btn.textContent = '去一起玩 →';
    btn.onclick = () => switchCompanionPage('play');
  }
}

function switchCompanionPage(page) {
  companionPage = page;
  if (page !== 'stories') stopSpeech();
  $$('[data-companion-page]').forEach((el) => { el.hidden = el.dataset.companionPage !== page; });
  if (page === 'video' && !videoLibraryLoaded) loadVideoLibrary();
  if (page === 'stories' && !storyLibraryLoaded) loadStoryLibrary();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

$$('[data-companion-go]').forEach((b) => b.addEventListener('click', () => switchCompanionPage(b.dataset.companionGo)));

const currentStory = () => stories[storyIndex];
$('#storySelect').addEventListener('change', (e) => {
  stopSpeech();
  storyIndex = Number(e.target.value);
  storySegmentIndex = 0;
  renderStory();
  if (currentStory()) saveCompanionResume({ kind: 'story', storyId: currentStory().id, segmentIndex: 0 });
});

function renderStory() {
  const story = currentStory();
  $('#storySelect').innerHTML = stories.map((s, i) => `<option value="${i}">${esc(s.title)} · ${s.segments.length} 段</option>`).join('');
  for (const id of ['storyEdit', 'storyDelete', 'storyExport', 'storySpeak', 'storyStop', 'storySelect']) $('#' + id).disabled = !story;
  if (!story) {
    $('#storyTitle').textContent = storyLibraryLoaded ? '故事库还是空的' : '正在读取故事库';
    $('#storySubtitle').textContent = '可以在下方「管理故事库」新增或导入故事。';
    $('#storySegments').replaceChildren();
    $('#storyCount').textContent = '0 / 0';
    $('#storyPrev').disabled = true;
    $('#storyNext').disabled = true;
    renderCompanionResume();
    return;
  }
  storySegmentIndex = Math.min(storySegmentIndex, story.segments.length - 1);
  const segment = story.segments[storySegmentIndex];
  $('#storyTitle').textContent = story.title;
  $('#storySubtitle').textContent = story.subtitle;
  $('#storyCount').textContent = `${storySegmentIndex + 1} / ${story.segments.length}`;
  const box = $('#storySegments');
  box.replaceChildren();
  const zh = document.createElement('p'); zh.className = 'story-zh'; zh.textContent = segment.zh;
  const en = document.createElement('p'); en.className = 'story-en'; en.textContent = segment.en;
  box.append(zh, en);
  if (segment.prompt) {
    const prompt = document.createElement('p');
    prompt.className = 'story-prompt';
    prompt.textContent = '共读提示 · ' + segment.prompt;
    box.append(prompt);
  }
  $('#storySelect').value = String(storyIndex);
  $('#storyPrev').disabled = storySegmentIndex === 0;
  $('#storyNext').disabled = storySegmentIndex === story.segments.length - 1;
  renderCompanionResume();
}

function stopSpeech() {
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  speechBusy = false;
  if ($('#storySpeak')) $('#storySpeak').textContent = '朗读这一段';
}

function speakStory() {
  if (!currentStory()) return;
  stopSpeech();
  if (!('speechSynthesis' in window) || typeof window.SpeechSynthesisUtterance !== 'function') {
    $('#voiceFallback').hidden = false;
    return;
  }
  const segment = currentStory().segments[storySegmentIndex];
  const zh = new SpeechSynthesisUtterance(segment.zh); zh.lang = 'zh-CN';
  const en = new SpeechSynthesisUtterance(segment.en); en.lang = 'en-US';
  const fail = () => { speechBusy = false; $('#voiceFallback').hidden = false; $('#storySpeak').textContent = '朗读这一段'; };
  zh.onerror = fail; en.onerror = fail;
  en.onend = () => { speechBusy = false; $('#storySpeak').textContent = '朗读这一段'; };
  speechBusy = true;
  $('#storySpeak').textContent = '正在朗读…';
  window.speechSynthesis.speak(zh);
  zh.onend = () => { if (speechBusy) window.speechSynthesis.speak(en); };
}

function renderOfficialResources() {
  const box = $('#officialResources');
  box.replaceChildren();
  for (const resource of officialResources) {
    const card = document.createElement('article'); card.className = 'resource-card';
    const title = document.createElement('strong'); title.textContent = resource.title;
    const desc = document.createElement('small'); desc.textContent = resource.description;
    const actions = document.createElement('div'); actions.className = 'resource-actions';
    const link = document.createElement('a'); link.href = resource.url; link.target = '_blank'; link.rel = 'noreferrer'; link.textContent = '打开官方页面 ↗';
    const favorite = document.createElement('button'); favorite.type = 'button'; favorite.className = 'mini'; favorite.textContent = '收藏';
    favorite.addEventListener('click', () => fillFavorite({ title: resource.title, url: resource.url, kind: 'official' }));
    actions.append(link, favorite);
    card.append(title, desc, actions);
    box.append(card);
  }
}

function resetFavorite() {
  const form = $('#favoriteForm');
  form.reset();
  form.elements.id.value = '';
  form.elements.version.value = '';
  $('#favoriteCancel').hidden = true;
}

function fillFavorite(item) {
  const form = $('#favoriteForm');
  form.elements.id.value = item.id || '';
  form.elements.version.value = item.version || '';
  form.elements.title.value = item.title || '';
  form.elements.url.value = item.url || '';
  form.elements.kind.value = item.kind || 'other';
  $('#favoriteCancel').hidden = !item.id;
  $('#favoriteDrawer').open = true;
  form.scrollIntoView({ behavior: 'smooth', block: 'center' });
  form.elements.title.focus();
}

function renderFavorites() {
  const box = $('#favoriteList');
  box.replaceChildren();
  const favorites = state?.favorites || [];
  if (!favorites.length) {
    const empty = document.createElement('p');
    empty.className = 'muted small';
    empty.textContent = '还没有家庭收藏链接，可展开下方「添加或编辑收藏链接」保存。';
    box.append(empty);
    return;
  }
  for (const item of favorites) {
    const row = document.createElement('div'); row.className = 'favorite-row';
    const main = document.createElement('div');
    const link = document.createElement('a'); link.href = item.url; link.target = '_blank'; link.rel = 'noreferrer'; link.textContent = item.title + ' ↗';
    const meta = document.createElement('small');
    let host = item.url;
    try { host = new URL(item.url).host; } catch {}
    meta.textContent = `${item.kind === 'official' ? '官方资源' : item.kind === 'story' ? '故事' : '其他'} · ${host}`;
    main.append(link, meta);
    const actions = document.createElement('div'); actions.className = 'event-actions';
    const edit = document.createElement('button'); edit.className = 'mini'; edit.type = 'button'; edit.textContent = '修改';
    edit.addEventListener('click', () => fillFavorite(item));
    const remove = document.createElement('button'); remove.className = 'mini icon-mini revoke'; remove.type = 'button'; remove.textContent = '删除';
    remove.addEventListener('click', async () => {
      if (!confirm('删除这个收藏？')) return;
      try {
        await api(`/api/favorites/${item.id}`, { method: 'DELETE', body: JSON.stringify({ mutationId: uid(), expectedVersion: item.version }) });
        await loadState();
        toast('收藏已删除');
      } catch (e) {
        toast(e.message);
      }
    });
    actions.append(edit, remove);
    row.append(main, actions);
    box.append(row);
  }
}

function ageMonthsNumber(birthDate) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate || '')) return null;
  const [year, month, day] = birthDate.split('-').map(Number);
  const today = shanghaiDateParts();
  const current = Number(today.year) * 10000 + Number(today.month) * 100 + Number(today.day);
  if (year * 10000 + month * 100 + day > current) return null;
  return Math.max(0, (Number(today.year) - year) * 12 + Number(today.month) - month - (Number(today.day) < day ? 1 : 0));
}

function renderInteractions() {
  const months = ageMonthsNumber(state?.profile?.birth_date);
  const current = months === null ? null : interactionBands.find((b) => months >= b.min && months < b.max);
  const band = selectedActivityBand === null ? current : interactionBands.find((b) => b.min === selectedActivityBand);
  const select = $('#activityAge');
  select.innerHTML = '<option value="current">跟随档案月龄</option>' + interactionBands.map((b) => `<option value="${b.min}">浏览 ${esc(b.label)}</option>`).join('');
  select.value = selectedActivityBand === null ? 'current' : String(selectedActivityBand);
  $('#activityAgeLabel').textContent = months === null ? '请在设置中完善出生日期' : `档案月龄 · ${months} 个月`;
  $('#activityMode').textContent = selectedActivityBand === null ? '按出生日期计算；选择与宝宝当前能力相符的玩法。' : '正在浏览其他阶段，未更改档案，也不代表宝宝已适合这些动作。';
  $('#activityReturn').hidden = selectedActivityBand === null;
  const box = $('#interactionCards');
  const opened = new Set([...box.querySelectorAll('details[open]')].map((d) => d.dataset.title));
  box.replaceChildren();
  if (!band) {
    $('#activityFocus').textContent = months === null ? '先确定月龄，再选择适合的活动' : '当前内容覆盖出生至未满 24 个月';
    $('#activityAbilities').replaceChildren();
    $('#activityPace').textContent = '可以选择月龄浏览内容。早产或有特殊健康情况时，请与儿保医生确认适用月龄和活动。';
    $('#activitySource').hidden = true;
    return;
  }
  $('#activityFocus').textContent = band.focus;
  $('#activityAbilities').innerHTML = band.abilities.map((x) => `<span>${esc(x)}</span>`).join('');
  $('#activityPace').textContent = band.min < 12
    ? '分散到清醒、舒适的片刻，每次先短一点，跟随宝宝反应。WHO 建议未能移动的婴儿每天累计至少 30 分钟清醒俯卧活动，分多次进行；逐渐适应，不强撑、不一次做完。'
    : '把活动穿插进日常生活。WHO 建议 1–2 岁每天累计至少 180 分钟多种身体活动，分散进行，包括走动和玩耍，不是连续训练。';
  band.activities.forEach((activity, index) => {
    const card = document.createElement('details');
    card.className = 'activity-card';
    card.dataset.title = activity.title;
    card.open = opened.size ? opened.has(activity.title) : index === 0;
    card.innerHTML = `<summary><span class="activity-kind">${esc(activity.kind)}</span><strong>${esc(activity.title)}</strong><span class="activity-goal">练习 · ${esc(activity.goal)}</span><span class="activity-expand" aria-hidden="true">›</span></summary><div class="activity-body"><p><b>什么时候适合</b>${esc(activity.ready)}</p><b>陪宝宝这样做</b><ol>${activity.steps.map((s) => `<li>${esc(s)}</li>`).join('')}</ol><p><b>观察与调整</b>${esc(activity.observe)}</p><p class="activity-safety"><b>注意</b>${esc(activity.safety)}</p></div>`;
    box.append(card);
  });
  const source = $('#activitySource');
  source.hidden = false;
  source.href = band.source;
  source.textContent = `${band.sourceLabel} · 查看分龄活动依据`;
}

$('#activityAge').addEventListener('change', (e) => {
  selectedActivityBand = e.target.value === 'current' ? null : Number(e.target.value);
  $('#interactionCards').replaceChildren();
  renderInteractions();
});
$('#activityReturn').addEventListener('click', () => {
  selectedActivityBand = null;
  $('#interactionCards').replaceChildren();
  renderInteractions();
});

/* AI Handoff Summary Dialog */
function openAiDialog() {
  $('#aiDialog').showModal();
}
$('#aiDialogClose').addEventListener('click', () => $('#aiDialog').close());

function renderAiPreview(result) {
  aiPreview = result;
  aiGenerateMutationId = uid();
  const p = result.provider || {};
  const statusEl = $('#aiProviderStatus');
  statusEl.hidden = false;
  statusEl.textContent = p.configured
    ? `服务已配置：${p.model || '模型'}${p.endpointHost ? ` · ${p.endpointHost}` : ''}。点击“手动生成摘要”后才会请求服务。`
    : 'AI 服务未配置或 endpoint 不受支持；可以继续查看脱敏预览，手动生成按钮保持禁用。';
  const snapshot = result.snapshot;
  const preview = $('#aiPreview');
  preview.replaceChildren();
  preview.hidden = false;
  const heading = document.createElement('strong');
  heading.textContent = `将使用 ${snapshot.returned_events} 条日常记录（${snapshot.range.start} 至 ${snapshot.range.end}）`;
  const detail = document.createElement('p');
  detail.className = 'muted small';
  const typeNames = { bottle: '瓶喂', breast: '亲喂', sleep: '睡眠', diaper: '尿布', supplement: '补剂', play: '玩耍', outing: '外出' };
  detail.textContent = `类型：${snapshot.types.map((type) => typeNames[type]).join('、')}。已排除姓名、署名、备注与健康记录。${snapshot.truncated ? `共有 ${snapshot.total_events} 条，预览上限返回 ${snapshot.returned_events} 条。` : ''} 捕获于 ${snapshot.captured_at || '刚刚'}`;
  preview.append(heading, detail);
  const disclosure = document.createElement('details');
  const summary = document.createElement('summary');
  summary.textContent = `展开查看脱敏明细（${snapshot.returned_events} 条）`;
  disclosure.append(summary);
  const list = document.createElement('div');
  list.className = 'ai-event-list';
  for (const event of snapshot.events) {
    const row = document.createElement('div');
    row.textContent = `${typeNames[event.type] || event.type} · ${event.start_at}${event.end_at ? ` → ${event.end_at}` : ' · 进行中'} · ${event.duration_seconds} 秒`;
    list.append(row);
  }
  disclosure.append(list);
  preview.append(disclosure);
  const generate = $('#aiGenerateBtn');
  generate.hidden = false;
  generate.disabled = !p.configured;
  $('#aiResult').hidden = true;
}

const aiForm = $('#aiForm');
const todayShanghai = () => {
  const p = shanghaiDateParts();
  return `${p.year}-${String(p.month).padStart(2, '0')}-${String(p.day).padStart(2, '0')}`;
};
aiForm.elements.startDate.value = todayShanghai();
aiForm.elements.endDate.value = todayShanghai();
let aiPreviewRevision = 0;
const clearAiPreview = () => {
  aiPreviewRevision += 1;
  aiPreview = null;
  aiGenerateMutationId = '';
  $('#aiPreview').hidden = true;
  $('#aiGenerateBtn').hidden = true;
  $('#aiGenerateBtn').disabled = false;
  $('#aiResult').hidden = true;
  $('#aiResult').textContent = '';
  $('#aiProviderStatus').hidden = true;
  $('#aiProviderStatus').textContent = '';
};
aiForm.addEventListener('input', clearAiPreview);
$('#aiPreviewBtn').addEventListener('click', async (e) => {
  e.preventDefault();
  const values = formObject(aiForm);
  const types = [...aiForm.querySelectorAll('input[name="types"]:checked')].map((input) => input.value);
  if (!types.length) return toast('至少选择一种记录类型');
  const revision = aiPreviewRevision;
  const button = e.currentTarget;
  button.disabled = true;
  try {
    const result = await api('/api/ai/preview', { method: 'POST', body: JSON.stringify({ mutationId: uid(), startDate: values.startDate, endDate: values.endDate, types }) });
    if (revision !== aiPreviewRevision) return;
    renderAiPreview(result);
    toast('预览已生成，请检查后再决定');
  } catch (x) {
    toast(x.message);
  } finally {
    button.disabled = false;
  }
});
$('#aiGenerateBtn').addEventListener('click', async (e) => {
  if (!aiPreview?.snapshotHash) return toast('请先预览数据');
  const previewHash = aiPreview.snapshotHash;
  const button = e.currentTarget;
  button.disabled = true;
  $('#aiResult').hidden = false;
  $('#aiResult').textContent = '正在请求已配置的 AI 服务…';
  try {
    const result = await api('/api/ai/generate', { method: 'POST', body: JSON.stringify({ mutationId: aiGenerateMutationId || uid(), snapshotHash: aiPreview.snapshotHash }) });
    if (aiPreview?.snapshotHash !== previewHash) return;
    $('#aiResult').textContent = result.text;
    toast('摘要已生成');
  } catch (x) {
    if (aiPreview?.snapshotHash !== previewHash) return;
    $('#aiResult').textContent = `未生成：${x.message}`;
    toast(x.message);
  } finally {
    button.disabled = !aiPreview?.provider?.configured;
  }
});

/* Media Inspector (in Settings Diagnostics) */
let mediaInspectItems = [];
const mediaInspectBytes = (value) => {
  const n = Number(value || 0);
  if (n < 1024) return n + ' B';
  if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10 * 1024 ? 1 : 0) + ' KB';
  return (n / (1024 * 1024)).toFixed(1) + ' MB';
};
function mediaInspectSignal(label, stateName, detail) {
  const cell = document.createElement('span');
  cell.className = 'media-signal-cell ' + stateName;
  const strong = document.createElement('strong'); strong.textContent = label;
  const small = document.createElement('small'); small.textContent = detail;
  cell.append(strong, small);
  return cell;
}
function mediaInspectConclusion() {
  const completed = mediaInspectItems.filter((item) => item.result);
  const errors = mediaInspectItems.filter((item) => item.error);
  const pending = mediaInspectItems.some((item) => ['waiting', 'uploading'].includes(item.status));
  const summary = $('#mediaInspectSummary');
  if (!mediaInspectItems.length) { summary.textContent = '等待选择样本'; summary.dataset.state = 'plain'; return; }
  if (pending) { summary.textContent = `正在检查 ${mediaInspectItems.length} 个文件；检测期间请保持页面打开。`; summary.dataset.state = 'working'; return; }
  const motion = completed.find((item) => item.result.motion?.detected);
  const suspected = completed.find((item) => item.result.motion?.suspected);
  const images = completed.filter((item) => item.result.kind === 'image');
  const videos = completed.filter((item) => item.result.kind === 'video');
  summary.dataset.state = motion ? 'success' : suspected || (images.length && videos.length) ? 'possible' : errors.length === mediaInspectItems.length ? 'error' : 'plain';
  if (motion) summary.textContent = '已确认：浏览器保留了 Motion Photo 的静态封面和内嵌动态视频。';
  else if (suspected) summary.textContent = '发现内嵌媒体片段，可能是非标准动态照片；需要用该样本继续适配。';
  else if (images.length && videos.length) summary.textContent = `浏览器交出了 ${images.length} 个图片文件和 ${videos.length} 个视频文件，具备配对式 Live Photo 的条件。`;
  else if (images.length) summary.textContent = '只收到静态图片，没有发现动态片段；当前选择路径可能丢失了 Live 内容。';
  else if (videos.length) summary.textContent = '只收到独立视频，没有同时收到静态封面。';
  else summary.textContent = errors.length ? '文件没有完成检测，请查看下方原因。' : '等待选择样本';
}
function renderMediaInspectItems() {
  const list = $('#mediaInspectList');
  list.replaceChildren();
  $('#mediaInspectClear').hidden = !mediaInspectItems.length;
  for (const item of mediaInspectItems) {
    const result = item.result;
    const row = document.createElement('article'); row.className = 'media-inspect-row'; row.dataset.state = item.status;
    const head = document.createElement('div'); head.className = 'media-inspect-head';
    const mark = document.createElement('span'); mark.className = 'media-file-mark'; mark.textContent = result?.kind === 'video' ? '▶' : result?.kind === 'image' ? '▧' : '…';
    const copy = document.createElement('div');
    const title = document.createElement('strong'); title.textContent = item.file.name;
    const meta = document.createElement('small'); meta.textContent = `${item.file.type || '浏览器未提供类型'} · ${mediaInspectBytes(item.file.size)}`;
    copy.append(title, meta);
    const status = document.createElement('b'); status.textContent = item.status === 'waiting' ? '等待' : item.status === 'uploading' ? '分析中' : item.status === 'done' ? result.format : '未完成';
    head.append(mark, copy, status);
    const signal = document.createElement('div'); signal.className = 'media-signal';
    const stillState = result ? (result.kind === 'image' ? 'on' : 'off') : 'pending';
    const motionState = result ? (result.motion?.detected ? 'on' : result.motion?.suspected || result.kind === 'video' ? 'possible' : 'off') : 'pending';
    signal.append(
      mediaInspectSignal('静态封面', stillState, result ? (result.kind === 'image' ? '已收到' : '未收到') : '等待检测'),
      mediaInspectSignal('动态片段', motionState, result ? (result.motion?.detected ? '已内嵌' : result.motion?.suspected ? '疑似内嵌' : result.kind === 'video' ? '独立视频' : '未发现') : '等待检测')
    );
    const note = document.createElement('p'); note.className = 'media-inspect-note';
    note.textContent = item.error || result?.conclusion || (item.status === 'uploading' ? '正在分析样本…' : '等待检测');
    row.append(head, signal, note);
    list.append(row);
  }
  mediaInspectConclusion();
}
async function inspectMediaSelection(files) {
  mediaInspectItems = files.slice(0, 6).map((file) => ({ file, status: file.size > 128 * 1024 * 1024 ? 'error' : 'waiting', error: file.size > 128 * 1024 * 1024 ? '文件超过 128 MB，没有发送。' : '' }));
  renderMediaInspectItems();
  const input = $('#mediaInspectInput');
  input.disabled = true;
  for (const item of mediaInspectItems) {
    if (item.error) continue;
    item.status = 'uploading';
    renderMediaInspectItems();
    const query = new URLSearchParams({ name: item.file.name, type: item.file.type || '', modified: item.file.lastModified ? new Date(item.file.lastModified).toISOString() : '' });
    try {
      item.result = await api('/api/media/inspect?' + query, { method: 'POST', body: item.file, headers: { 'content-type': 'application/octet-stream' } });
      item.status = 'done';
    } catch (error) {
      item.status = 'error';
      item.error = error.message;
    }
    renderMediaInspectItems();
  }
  input.disabled = false;
  input.value = '';
}
$('#mediaInspectInput').addEventListener('change', (event) => {
  const files = [...event.target.files];
  if (!files.length) return;
  if (files.length > 6) toast('一次只检测前 6 个文件');
  inspectMediaSelection(files);
});
$('#mediaInspectClear').addEventListener('click', () => { mediaInspectItems = []; renderMediaInspectItems(); });

/* Family Album & Native Live Photo */
let nativeLivePhotoReady = false;
let nativeLivePhotoRestoreReady = false;
function setupNativeLivePhoto() {
  nativeLivePhotoReady = typeof window.BabyMiaNative?.selectLivePhoto === 'function';
  nativeLivePhotoRestoreReady = typeof window.BabyMiaNative?.restoreLivePhoto === 'function';
  $('#nativeLivePhotoPanel').hidden = !nativeLivePhotoReady;
}
let albumViewerItems = [];
let albumViewerIndex = 0;
let albumViewerStartX = null;
function renderAlbumViewer() {
  const item = albumViewerItems[albumViewerIndex];
  if (!item) return;
  const image = $('#albumViewerImage');
  image.src = item.url;
  image.alt = item.caption || '家庭照片原图';
  $('#albumViewerCaption').textContent = item.caption || '家庭照片';
  $('#albumViewerCounter').textContent = albumViewerItems.length > 1 ? `${albumViewerIndex + 1} / ${albumViewerItems.length}` : '';
  $('#albumViewerDownload').href = item.url + '?download=1';
  const single = albumViewerItems.length < 2;
  $('#albumViewerPrev').hidden = single;
  $('#albumViewerNext').hidden = single;
}
function openAlbumViewer(items, index = 0) {
  albumViewerItems = items.filter(Boolean);
  if (!albumViewerItems.length) return;
  albumViewerIndex = Math.min(Math.max(0, index), albumViewerItems.length - 1);
  renderAlbumViewer();
  $('#albumViewer').showModal();
}
function stepAlbumViewer(delta) {
  if (albumViewerItems.length < 2) return;
  albumViewerIndex = (albumViewerIndex + delta + albumViewerItems.length) % albumViewerItems.length;
  renderAlbumViewer();
}
function closeAlbumViewer() {
  const viewer = $('#albumViewer');
  viewer.close();
  $('#albumViewerImage').removeAttribute('src');
  albumViewerItems = [];
  albumViewerIndex = 0;
  albumViewerStartX = null;
}
$('#albumViewerClose').addEventListener('click', closeAlbumViewer);
$('#albumViewerPrev').addEventListener('click', () => stepAlbumViewer(-1));
$('#albumViewerNext').addEventListener('click', () => stepAlbumViewer(1));
$('#albumViewer').addEventListener('click', (event) => { if (event.target === $('#albumViewer')) closeAlbumViewer(); });
$('#albumViewerStage').addEventListener('pointerdown', (event) => { if (event.pointerType !== 'mouse') albumViewerStartX = event.clientX; });
$('#albumViewerStage').addEventListener('pointerup', (event) => {
  if (albumViewerStartX === null) return;
  const distance = event.clientX - albumViewerStartX;
  albumViewerStartX = null;
  if (Math.abs(distance) >= 45) stepAlbumViewer(distance < 0 ? 1 : -1);
});
$('#albumViewerStage').addEventListener('pointercancel', () => { albumViewerStartX = null; });
document.addEventListener('keydown', (event) => {
  if (!$('#albumViewer').open) return;
  if (event.key === 'ArrowLeft') stepAlbumViewer(-1);
  if (event.key === 'ArrowRight') stepAlbumViewer(1);
});

function albumMediaTile(item, viewerItems = [], viewerIndex = -1) {
  const tile = document.createElement('div'); tile.className = 'album-media-tile';
  const badge = document.createElement('span'); badge.className = 'live-photo-badge';
  if (item.kind === 'live-photo') {
    const image = document.createElement('img'); image.src = item.imageUrl; image.alt = item.filename || 'Live Photo'; image.loading = 'lazy';
    const video = document.createElement('video'); video.src = item.videoUrl; video.muted = true; video.playsInline = true; video.preload = 'metadata'; video.hidden = true;
    const stop = () => { video.pause(); video.currentTime = 0; video.hidden = true; image.hidden = false; };
    const play = () => { image.hidden = true; video.hidden = false; video.currentTime = 0; video.play().catch(stop); };
    tile.addEventListener('pointerdown', play);
    ['pointerup', 'pointercancel', 'pointerleave'].forEach((name) => tile.addEventListener(name, stop));
    badge.textContent = 'LIVE';
    tile.append(image, video, badge);
  } else if (item.kind === 'video') {
    const video = document.createElement('video'); video.src = item.mediaUrl; video.controls = true; video.playsInline = true; video.preload = 'metadata';
    badge.textContent = '视频';
    tile.append(video, badge);
  } else {
    const image = document.createElement('img'); image.src = item.mediaUrl; image.alt = item.filename || '家庭照片'; image.loading = 'lazy';
    image.tabIndex = 0; image.setAttribute('role', 'button'); image.setAttribute('aria-label', '查看原尺寸图片');
    const open = () => openAlbumViewer(viewerItems, viewerIndex);
    image.addEventListener('click', open);
    image.addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); open(); } });
    tile.append(image);
  }
  if (item.kind === 'live-photo') {
    const view = document.createElement('button'); view.type = 'button'; view.className = 'album-view-original'; view.textContent = '查看原图';
    view.addEventListener('pointerdown', (event) => event.stopPropagation());
    view.addEventListener('click', (event) => { event.stopPropagation(); openAlbumViewer(viewerItems, viewerIndex); });
    tile.append(view);
  }
  if (item.kind === 'live-photo' && nativeLivePhotoRestoreReady) {
    const restore = document.createElement('button'); restore.type = 'button'; restore.className = 'album-restore-live'; restore.textContent = '保存动态照片';
    ['pointerdown', 'pointerup', 'pointercancel'].forEach((name) => restore.addEventListener(name, (event) => event.stopPropagation()));
    restore.addEventListener('click', (event) => { event.stopPropagation(); try { window.BabyMiaNative.restoreLivePhoto(item.id); } catch { toast('原生保存入口暂不可用'); } });
    tile.append(restore);
  }
  const links = document.createElement('div'); links.className = 'album-media-downloads';
  const downloads = item.kind === 'live-photo' ? (nativeLivePhotoRestoreReady ? [] : [['JPG', item.imageUrl], ['MP4', item.videoUrl]]) : [['原件', item.mediaUrl]];
  for (const [label, url] of downloads) {
    const link = document.createElement('a'); link.textContent = label; link.href = url + '?download=1';
    links.append(link);
  }
  if (links.childElementCount) tile.append(links);
  return tile;
}

function albumDateParts(value) {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(value));
  return Object.fromEntries(parts.filter((x) => x.type !== 'literal').map((x) => [x.type, x.value]));
}
function albumDayKey(value) { const p = albumDateParts(value); return `${p.year}-${p.month}-${p.day}`; }
function albumDayLabel(value) {
  const key = albumDayKey(value);
  const today = albumDayKey(new Date());
  const yesterday = albumDayKey(new Date(Date.now() - 86400000));
  if (key === today) return '今天';
  if (key === yesterday) return '昨天';
  const p = albumDateParts(value);
  return `${Number(p.month)}月${Number(p.day)}日`;
}
function albumEntryTime(value) { return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(value)); }
function albumFullDayLabel(value) { const p = albumDateParts(value); return `${p.year}年${Number(p.month)}月${Number(p.day)}日`; }
function groupAlbumItems(items) {
  const batches = new Map();
  for (const item of items) {
    const key = item.batchId || (`legacy-${item.kind}-${item.id}`);
    if (!batches.has(key)) batches.set(key, { id: key, description: item.description || '', createdBy: item.createdBy || '', createdAt: item.createdAt, items: [] });
    const entry = batches.get(key);
    entry.items.push(item);
    if (String(item.createdAt) > String(entry.createdAt)) entry.createdAt = item.createdAt;
    if (!entry.description && item.description) entry.description = item.description;
  }
  return [...batches.values()].sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}
function albumEntryCard(entry) {
  const card = document.createElement('article'); card.className = 'album-entry';
  const media = document.createElement('div'); media.className = 'album-entry-media album-entry-count-' + Math.min(entry.items.length, 4);
  const viewerItems = entry.items.filter((item) => item.kind !== 'video').map((item) => ({ id: item.id, url: item.kind === 'live-photo' ? item.imageUrl : item.mediaUrl, caption: item.filename || '家庭照片' }));
  entry.items.forEach((item) => media.append(albumMediaTile(item, viewerItems, viewerItems.findIndex((viewer) => viewer.id === item.id))));
  const body = document.createElement('div'); body.className = 'album-entry-body';
  if (entry.description) {
    const description = document.createElement('p'); description.className = 'album-entry-description'; description.textContent = entry.description;
    body.append(description);
  }
  const footer = document.createElement('div'); footer.className = 'album-entry-footer';
  const author = document.createElement('span'); author.textContent = entry.createdBy || '家人';
  const time = document.createElement('time'); time.dateTime = entry.createdAt; time.textContent = `${albumDayLabel(entry.createdAt)} ${albumEntryTime(entry.createdAt)}`;
  footer.append(author, time);
  body.append(footer);
  card.append(media, body);
  return card;
}
function renderAlbumTimeline(items) {
  const list = $('#livePhotoList');
  list.replaceChildren();
  const days = new Map();
  for (const entry of groupAlbumItems(items)) {
    const key = albumDayKey(entry.createdAt);
    if (!days.has(key)) days.set(key, []);
    days.get(key).push(entry);
  }
  for (const [dayKey, entries] of days) {
    const section = document.createElement('section'); section.className = 'album-day'; section.dataset.day = dayKey;
    const heading = document.createElement('header'); heading.className = 'album-day-heading';
    const label = document.createElement('div'); label.className = 'album-day-label';
    const title = document.createElement('h3'); title.textContent = albumDayLabel(entries[0].createdAt);
    const date = document.createElement('time'); date.className = 'album-day-date'; date.dateTime = dayKey; date.textContent = albumFullDayLabel(entries[0].createdAt);
    const count = document.createElement('span'); count.textContent = entries.length + ' 条记录';
    label.append(title, date);
    heading.append(label, count);
    section.append(heading, ...entries.map(albumEntryCard));
    list.append(section);
  }
}
async function loadLivePhotos() {
  if (!state) return;
  const status = $('#livePhotoStatus');
  status.textContent = '正在读取家庭相册…';
  try {
    const data = await api('/api/family-media');
    const items = data.items || [];
    renderAlbumTimeline(items);
    const counts = { photo: 0, video: 0, 'live-photo': 0 };
    items.forEach((item) => { if (counts[item.kind] !== undefined) counts[item.kind] += 1; });
    const entries = groupAlbumItems(items).length;
    status.textContent = items.length
      ? `${entries} 条记录 · ${counts.photo} 张照片 · ${counts.video} 个视频 · ${counts['live-photo']} 个 Live Photo`
      : '相册还是空的，先上传今天的第一张照片吧。';
  } catch (error) {
    status.textContent = error.message;
  }
}
let albumPendingFiles = [];
let albumUploadController = null;
let albumUploadBatchId = null;
const albumUploadedFiles = new Set();
let albumPendingUrls = [];
function clearAlbumComposer() {
  albumPendingUrls.forEach((url) => URL.revokeObjectURL(url));
  albumPendingUrls = [];
  albumPendingFiles = [];
  albumUploadBatchId = null;
  albumUploadedFiles.clear();
  $('#albumUploadProgress').hidden = true;
  $('#albumComposerSave').textContent = '保存这一刻';
  $('#albumPendingPreview').replaceChildren();
  $('#familyMediaDescription').value = '';
  $('#familyMediaInput').value = '';
  $('#albumComposer').hidden = true;
  $('#albumComposerCount').textContent = '';
  $('#familyMediaUploadStatus').textContent = '';
}
function stageAlbumFiles(files) {
  if (files.some(file => !file.size || file.size > BabyMiaUploads.MAX_FILE_SIZE)) { toast('单个文件不能超过 2 GB，且不能为空'); $('#familyMediaInput').value = ''; return; }
  clearAlbumComposer();
  albumPendingFiles = files.slice(0, 6);
  albumPendingUrls = albumPendingFiles.map((file) => URL.createObjectURL(file));
  const preview = $('#albumPendingPreview');
  albumPendingFiles.forEach((file, index) => {
    const item = document.createElement('figure'); item.className = 'album-pending-item';
    const media = file.type.startsWith('video/') ? document.createElement('video') : document.createElement('img');
    media.src = albumPendingUrls[index];
    if (media.tagName === 'VIDEO') { media.muted = true; media.playsInline = true; media.preload = 'metadata'; }
    else media.alt = file.name;
    const name = document.createElement('figcaption'); name.textContent = file.name;
    item.append(media, name);
    preview.append(item);
  });
  $('#albumComposerCount').textContent = albumPendingFiles.length + ' 项';
  $('#albumComposer').hidden = false;
  $('#familyMediaDescription').focus();
}
async function uploadFamilyMedia(files) {
  if (albumUploadController) return;
  const selected = files.slice(0, 6);
  const status = $('#familyMediaUploadStatus');
  const progress = $('#albumUploadProgress');
  const input = $('#familyMediaInput');
  const save = $('#albumComposerSave');
  const cancel = $('#albumComposerCancel');
  const descriptionInput = $('#familyMediaDescription');
  const controller = new AbortController(); albumUploadController = controller;
  input.disabled = true; save.disabled = true; descriptionInput.disabled = true;
  cancel.textContent = '暂停上传';
  progress.max = Math.max(1, selected.reduce((sum, file) => sum + file.size, 0)); progress.value = 0; progress.hidden = false;
  let savedBytes = 0;
  try {
    albumUploadBatchId ||= await BabyMiaUploads.prepare(selected, uid());
    for (let index = 0; index < selected.length; index++) {
      const file = selected[index];
      if (albumUploadedFiles.has(file)) { savedBytes += file.size; progress.value = savedBytes; continue; }
      await BabyMiaUploads.upload(file, {
        request: api, batchId: albumUploadBatchId, description: descriptionInput.value.trim(), signal: controller.signal,
        onProgress(bytes) {
          progress.value = savedBytes + Math.min(bytes, file.size);
          status.textContent = file.name + '（' + (index + 1) + '/' + selected.length + '）' + Math.floor(bytes / file.size * 100) + '%' + (bytes >= file.size ? ' · 正在校验并保存…' : '');
        }
      });
      albumUploadedFiles.add(file); savedBytes += file.size;
    }
    clearAlbumComposer();
    await loadLivePhotos();
    status.textContent = '这一刻已保存';
    toast('这一刻已保存');
  } catch (error) {
    const paused = controller.signal.aborted;
    status.textContent = (paused ? '上传已暂停。' : '上传未完成：' + error.message + '。') + '点击“继续上传”保留已有进度；关闭页面后，7 天内重新选择同一文件也可续传。';
    save.textContent = '继续上传';
    if (!paused) toast(error.message);
  } finally {
    albumUploadController = null;
    input.disabled = false; save.disabled = false; descriptionInput.disabled = false;
    cancel.textContent = '取消';
  }
}
$('#familyMediaInput').addEventListener('change', (event) => {
  const files = [...event.target.files];
  if (!files.length) return;
  if (files.length > 6) toast('一次只选择前 6 个文件');
  stageAlbumFiles(files);
});
$('#albumComposerCancel').addEventListener('click', () => { if (albumUploadController) albumUploadController.abort(); else clearAlbumComposer(); });
$('#albumComposerSave').addEventListener('click', () => { if (albumPendingFiles.length) uploadFamilyMedia([...albumPendingFiles]); });
$('#nativeLivePhotoUpload').addEventListener('click', () => { try { window.BabyMiaNative.selectLivePhoto(); } catch { toast('原生上传入口暂不可用'); } });
$('#nativeServerConfig').addEventListener('click', () => { try { window.BabyMiaNative.configureServer(); } catch { toast('服务器设置暂不可用'); } });
$('#livePhotoRefresh').addEventListener('click', () => loadLivePhotos());
window.addEventListener('babymia:live-photo-uploaded', (event) => { const detail = event.detail || {}; toast(detail.message || (detail.success ? 'Live Photo 已上传' : 'Live Photo 上传失败')); if (detail.success) loadLivePhotos(); });
window.addEventListener('babymia:live-photo-restored', (event) => { const detail = event.detail || {}; toast(detail.message || (detail.success ? 'Live Photo 已保存到系统相册' : 'Live Photo 保存失败')); });
setupNativeLivePhoto();

/* Video Library (Companion Subpage) */
let videoItems = [];
let videoCurrentId = '';
let videoIndex = -1;
let videoLibraryLoaded = false;
let videoLibraryLoading = false;

const videoBytes = (value) => {
  const n = Number(value || 0);
  if (n < 1024 * 1024) return Math.max(1, Math.round(n / 1024)) + ' KB';
  return (n / (1024 * 1024)).toFixed(n >= 100 * 1024 * 1024 ? 0 : 1) + ' MB';
};
const videoDate = (value) => {
  try { return new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai', month: 'numeric', day: 'numeric' }).format(new Date(value)); } catch { return ''; }
};

function renderVideos() {
  const list = $('#videoList');
  list.replaceChildren(); list.hidden = true;
  const player = $('#videoPlayer');
  const empty = $('#videoEmpty');
  const now = $('#videoNow');
  const selectWrap = $('#videoSelectWrap');
  const select = $('#videoSelect');
  const transport = $('#videoTransport');

  const selected = videoItems.findIndex((item) => item.id === videoCurrentId);
  videoIndex = selected;
  empty.hidden = videoItems.length > 0 && selected >= 0;
  player.hidden = selected < 0;
  now.hidden = selected < 0;
  selectWrap.hidden = !videoItems.length;
  transport.hidden = !videoItems.length;

  if (videoItems.length) {
    select.innerHTML = videoItems.map((item, i) => `<option value="${i}" ${i === selected ? 'selected' : ''}>${i + 1}. ${esc(item.title)}</option>`).join('');
    $('#videoCounter').textContent = `${selected >= 0 ? selected + 1 : 0} / ${videoItems.length}`;
    $('#videoPrev').disabled = selected <= 0;
    $('#videoNext').disabled = selected < 0 || selected >= videoItems.length - 1;
  }

  if (selected >= 0) {
    const item = videoItems[selected];
    $('#videoTitle').textContent = item.title;
    $('#videoMeta').textContent = videoBytes(item.size_bytes) + (item.updated_at ? ' · 更新于 ' + videoDate(item.updated_at) : '');
  }
  if (!videoItems.length) {
    $('#videoLibraryStatus').textContent = '家庭视频目录目前为空。放入 MP4 文件后点右上角「刷新」。';
    renderCompanionResume();
    return;
  }
  $('#videoLibraryStatus').textContent = `共 ${videoItems.length} 个视频`;
  renderCompanionResume();
}

async function loadVideoLibrary() {
  if (videoLibraryLoading) return false;
  videoLibraryLoading = true;
  try {
    const result = await api('/api/videos');
    videoItems = Array.isArray(result.videos) ? result.videos : [];
    videoLibraryLoaded = true;
    if (!videoItems.some((item) => item.id === videoCurrentId)) {
      videoCurrentId = '';
      videoIndex = -1;
      $('#videoPlayer').removeAttribute('src');
      $('#videoPlayer').load();
    }
    if (videoItems.length && !videoCurrentId) {
      const saved=loadCompanionResume(); const index=videoItems.findIndex(item=>item.id===saved?.videoId);
      selectVideo(index>=0?index:0, false, index>=0?Number(saved.time)||0:0, false);
    }
    else renderVideos();
    return true;
  } catch (e) {
    $('#videoLibraryStatus').textContent = '视频列表读取失败：' + e.message;
    return false;
  } finally {
    videoLibraryLoading = false;
  }
}

function selectVideo(index, autoplay = false, startTime = 0, remember = true) {
  const item = videoItems[index];
  if (!item) return;
  const player = $('#videoPlayer');
  videoIndex = index;
  videoCurrentId = item.id;
  player.src = item.stream;
  player.onloadedmetadata=()=>{if(videoCurrentId===item.id && startTime>0 && Number.isFinite(player.duration)){player.currentTime=Math.min(startTime,Math.max(0,player.duration-0.1)); if(remember) saveVideoProgress();}};
  player.load();
  if(remember) saveCompanionResume({ kind: 'video', videoId: item.id, time: startTime });
  renderVideos();
  if (autoplay) {
    player.play()?.catch(() => { $('#videoLibraryStatus').textContent = `已选择《${item.title}》，请点击播放器开始。`; });
  }
}

$('#videoSelect').addEventListener('change', (e) => selectVideo(Number(e.target.value), true));
$('#videoPrev').addEventListener('click', () => { if (videoIndex > 0) selectVideo(videoIndex - 1, true); });
$('#videoNext').addEventListener('click', () => { if (videoIndex + 1 < videoItems.length) selectVideo(videoIndex + 1, true); });
$('#videoRefresh').addEventListener('click', () => loadVideoLibrary());
$('#videoStop').addEventListener('click', () => {
  const player = $('#videoPlayer');
  player.pause();
  player.currentTime = 0;
  $('#videoLibraryStatus').textContent = '已停止播放 · ' + (videoItems[videoIndex]?.title || '');
});
try {
  const saved=localStorage.getItem('babymia:video-mode');
  $('#videoPlaybackMode').value=['sequence','single','stop'].includes(saved)?saved:localStorage.getItem('babymia:video-autonext')==='false'?'stop':'sequence';
} catch {}
$('#videoPlayer').loop=$('#videoPlaybackMode').value==='single';
$('#videoPlaybackMode').addEventListener('change',()=>{const mode=$('#videoPlaybackMode').value;$('#videoPlayer').loop=mode==='single';try{localStorage.setItem('babymia:video-mode',mode);}catch{}});
function saveVideoProgress(){if(videoCurrentId)saveCompanionResume({kind:'video',videoId:videoCurrentId,time:Math.max(0,$('#videoPlayer').currentTime||0)});}
let videoProgressSavedAt=0;
$('#videoPlayer').addEventListener('timeupdate',()=>{if($('#videoPlayer').paused||Date.now()-videoProgressSavedAt<5000)return;videoProgressSavedAt=Date.now();saveVideoProgress();});
['pause','playing'].forEach(event=>$('#videoPlayer').addEventListener(event,saveVideoProgress));
window.addEventListener('pagehide',()=>{if(videoCurrentId&&!$('#videoPlayer').paused)saveVideoProgress();});
$('#videoPlayer').addEventListener('ended', () => {
  const mode=$('#videoPlaybackMode').value;
  if(mode==='single'&&videoCurrentId){const player=$('#videoPlayer');player.currentTime=0;player.play()?.catch(()=>toast('请点击播放器继续播放'));}
  else if(mode==='sequence'&&videoIndex+1<videoItems.length)selectVideo(videoIndex+1,true);
  else $('#videoLibraryStatus').textContent='本首播放结束';
});
$('#videoPlayer').addEventListener('error', () => {
  if (videoCurrentId) $('#videoLibraryStatus').textContent = '这个文件无法播放，请确认是 MP4（H.264 视频 + AAC 音频）。';
});

function renderCompanion() {
  if (!storyLibraryLoaded) loadStoryLibrary();
  if (!videoLibraryLoaded) loadVideoLibrary();
  renderStory();
  renderOfficialResources();
  renderFavorites();
  renderInteractions();
  renderCompanionResume();
}

$('#storyPrev').addEventListener('click', () => {
  if (storySegmentIndex > 0) storySegmentIndex -= 1;
  stopSpeech();
  renderStory();
  if (currentStory()) saveCompanionResume({ kind: 'story', storyId: currentStory().id, segmentIndex: storySegmentIndex });
});
$('#storyNext').addEventListener('click', () => {
  if (currentStory() && storySegmentIndex < currentStory().segments.length - 1) storySegmentIndex += 1;
  stopSpeech();
  renderStory();
  if (currentStory()) saveCompanionResume({ kind: 'story', storyId: currentStory().id, segmentIndex: storySegmentIndex });
});
$('#storySpeak').addEventListener('click', speakStory);
$('#storyStop').addEventListener('click', stopSpeech);
$('#favoriteCancel').addEventListener('click', resetFavorite);
$('#favoriteForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.currentTarget;
  const submit = form.querySelector('button.primary');
  const values = formObject(form);
  const id = values.id;
  const body = { mutationId: uid(), url: values.url, title: values.title, kind: values.kind };
  if (id) body.expectedVersion = Number(values.version);
  submit.disabled = true;
  try {
    await api(id ? `/api/favorites/${id}` : '/api/favorites', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    resetFavorite();
    $('#favoriteDrawer').open = false;
    await loadState();
    toast('收藏已保存');
  } catch (x) {
    toast(x.message);
  } finally {
    submit.disabled = false;
  }
});

/* Story Library CRUD & Import */
async function loadStoryLibrary(preferredId) {
  if (storyLibraryLoading) return false;
  storyLibraryLoading = true;
  try {
    const old = currentStory();
    const result = await api('/api/stories');
    stories = result.stories;
    storyLibraryLoaded = true;
    const selected = stories.findIndex((s) => s.id === (preferredId || old?.id));
    storyIndex = Math.max(0, selected);
    if (old?.id !== currentStory()?.id || old?.version !== currentStory()?.version) { stopSpeech(); storySegmentIndex = 0; }
    $('#storyLibraryStatus').textContent = `故事库 · ${stories.length} 篇 · 保存在家庭数据中`;
    renderStory();
    return true;
  } catch (e) {
    $('#storyLibraryStatus').textContent = '故事库未更新：' + e.message;
    return false;
  } finally {
    storyLibraryLoading = false;
  }
}
$('#companionRefresh').addEventListener('click', () => Promise.all([loadStoryLibrary(), loadVideoLibrary()]).then(() => toast('陪伴内容已刷新')));

let editingStory = null;
let storyDraftDirty = false;
let storySaving = false;
let storyPendingSignature = '';
let storyPendingId = '';
function storyRequestBody(path, value) {
  const signature = JSON.stringify({ path, value });
  if (signature !== storyPendingSignature) { storyPendingSignature = signature; storyPendingId = uid(); }
  return { ...value, mutationId: storyPendingId };
}
function storyDraftRows() {
  return [...$('#storyEditorSegments').children].map((row) => ({
    zh: row.querySelector('[name=zh]').value,
    en: row.querySelector('[name=en]').value,
    prompt: row.querySelector('[name=prompt]').value
  }));
}
function renderStoryDraft(rows) {
  $('#storyEditorSegments').innerHTML = rows.map((s, i) =>
    `<section class="story-draft-row"><div class="story-draft-head"><strong>第 ${i + 1} 段</strong><div><button type="button" data-move="-1" ${i === 0 ? 'disabled' : ''}>上移</button><button type="button" data-move="1" ${i === rows.length - 1 ? 'disabled' : ''}>下移</button><button type="button" data-remove="1" ${rows.length === 1 ? 'disabled' : ''}>删除段落</button></div></div><label>中文<textarea name="zh" rows="4" maxlength="4000" required>${esc(s.zh)}</textarea></label><label>English<textarea name="en" lang="en" rows="4" maxlength="6000" required>${esc(s.en)}</textarea></label><label>共读提示（可选）<textarea name="prompt" rows="2" maxlength="500">${esc(s.prompt)}</textarea></label></section>`
  ).join('');
  $('#storySegmentAdd').disabled = rows.length >= 50;
}
function openStoryEditor(story) {
  editingStory = story ? { id: story.id, version: story.version } : null;
  storyDraftDirty = false;
  $('#storyEditorTitle').textContent = story ? '编辑故事' : '新增故事';
  $('#storyForm').elements.title.value = story?.title || '';
  $('#storyForm').elements.subtitle.value = story?.subtitle || '';
  $('#storyEditorError').textContent = '';
  renderStoryDraft(story?.segments || [{ zh: '', en: '', prompt: '' }]);
  $('#storyEditor').showModal();
}
$('#storyAdd').addEventListener('click', () => openStoryEditor(null));
$('#storyEdit').addEventListener('click', () => { if (currentStory()) openStoryEditor(currentStory()); });
$('#storyForm').addEventListener('input', () => { storyDraftDirty = true; });
function closeStoryEditor() { if (storySaving) return; if (!storyDraftDirty || confirm('放弃尚未保存的故事修改？')) $('#storyEditor').close(); }
$('#storyEditorClose').addEventListener('click', closeStoryEditor);
$('#storyEditor').addEventListener('cancel', (e) => { e.preventDefault(); closeStoryEditor(); });
$('#storySegmentAdd').addEventListener('click', () => {
  const rows = storyDraftRows();
  if (rows.length < 50) {
    rows.push({ zh: '', en: '', prompt: '' });
    renderStoryDraft(rows);
    storyDraftDirty = true;
    $('#storyEditorSegments').lastElementChild.querySelector('textarea').focus();
  }
});
$('#storyEditorSegments').addEventListener('click', (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const rows = storyDraftRows();
  const index = [...$('#storyEditorSegments').children].indexOf(button.closest('section'));
  if (button.dataset.remove && rows.length > 1) {
    if ((rows[index].zh || rows[index].en || rows[index].prompt) && !confirm('删除这一段尚未保存的内容？')) return;
    rows.splice(index, 1);
  } else if (button.dataset.move) {
    const target = index + Number(button.dataset.move);
    if (target < 0 || target >= rows.length) return;
    [rows[index], rows[target]] = [rows[target], rows[index]];
  }
  renderStoryDraft(rows);
  storyDraftDirty = true;
});
$('#storyForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (storySaving) return;
  const form = e.currentTarget;
  const value = { title: form.elements.title.value, subtitle: form.elements.subtitle.value, segments: storyDraftRows() };
  if (editingStory) value.expectedVersion = editingStory.version;
  const path = editingStory ? '/api/stories/' + editingStory.id : '/api/stories';
  storySaving = true;
  $('#storyEditorFields').disabled = true;
  $('#storySave').disabled = true;
  $('#storyEditorError').textContent = '';
  try {
    const result = await api(path, { method: editingStory ? 'PATCH' : 'POST', body: JSON.stringify(storyRequestBody(path, value)) });
    storyPendingSignature = '';
    storyDraftDirty = false;
    $('#storyEditor').close();
    await loadStoryLibrary(result.story.id);
    toast('故事已保存');
  } catch (err) {
    $('#storyEditorError').textContent = err.message + '。编辑内容已保留。';
  } finally {
    storySaving = false;
    $('#storyEditorFields').disabled = false;
    $('#storySave').disabled = false;
  }
});
$('#storyDelete').addEventListener('click', async (e) => {
  const story = currentStory();
  if (!story || !confirm(`从家庭故事库删除《${story.title}》？`)) return;
  const button = e.currentTarget;
  button.disabled = true;
  try {
    await api('/api/stories/' + story.id, { method: 'DELETE', body: JSON.stringify(storyRequestBody('/api/stories/' + story.id, { expectedVersion: story.version })) });
    storyPendingSignature = '';
    stopSpeech();
    await loadStoryLibrary();
    toast('故事已删除');
  } catch (err) {
    toast(err.message);
  } finally {
    button.disabled = !currentStory();
  }
});
function downloadStoryPack(storyList, name) {
  const clean = storyList.map(({ title, subtitle, segments }) => ({ title, subtitle, segments }));
  const url = URL.createObjectURL(new Blob([JSON.stringify({ format: 'babymia-stories', version: 1, stories: clean }, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
$('#storyExport').addEventListener('click', () => { if (currentStory()) downloadStoryPack([currentStory()], 'babymia-story.json'); });
$('#storyTemplate').addEventListener('click', () => downloadStoryPack([{ title: '请填写故事标题', subtitle: '可选简介', segments: [{ zh: '第一段中文内容。', en: 'The first paragraph in English.', prompt: '可选共读提示' }] }], 'babymia-story-template.json'));

let storyImportPack = null;
let storyImportRevision = 0;
$('#storyImportFile').addEventListener('change', async (e) => {
  const revision = ++storyImportRevision;
  storyImportPack = null;
  $('#storyImportConfirm').hidden = true;
  $('#storyImportPreview').hidden = true;
  const file = e.target.files[0];
  if (!file) return;
  try {
    if (file.size > 4 * 1024 * 1024) throw Error('文件不能超过 4 MB');
    const pack = JSON.parse(await file.text());
    if (revision !== storyImportRevision) return;
    if (pack.format !== 'babymia-stories' || pack.version !== 1 || !Array.isArray(pack.stories) || !pack.stories.length || pack.stories.length > 20) {
      throw Error('请选择故事包 v1，一次 1–20 篇；可先下载模板');
    }
    for (const s of pack.stories) {
      if (!s || typeof s.title !== 'string' || !s.title.trim() || !Array.isArray(s.segments) || !s.segments.length || s.segments.length > 50 || s.segments.some((p) => !p || typeof p.zh !== 'string' || !p.zh.trim() || typeof p.en !== 'string' || !p.en.trim())) {
        throw Error('每篇需有标题，每段需同时填写中文和英文');
      }
    }
    storyImportPack = pack;
    $('#storyImportPreview').textContent = `将追加 ${pack.stories.length} 篇：\n` + pack.stories.map((s) => `《${s.title}》 · ${s.segments.length} 段`).join('\n');
    $('#storyImportPreview').hidden = false;
    $('#storyImportConfirm').hidden = false;
  } catch (err) {
    if (revision !== storyImportRevision) return;
    $('#storyImportPreview').textContent = err.message;
    $('#storyImportPreview').hidden = false;
  }
});
$('#storyImportConfirm').addEventListener('click', async (e) => {
  if (!storyImportPack) return;
  const button = e.currentTarget;
  button.disabled = true;
  $('#storyImportFile').disabled = true;
  try {
    const result = await api('/api/stories/import', { method: 'POST', body: JSON.stringify(storyRequestBody('/api/stories/import', storyImportPack)) });
    storyPendingSignature = '';
    storyImportPack = null;
    button.hidden = true;
    $('#storyImportFile').value = '';
    $('#storyImportPreview').textContent = `已导入 ${result.stories.length} 篇故事`;
    await loadStoryLibrary(result.stories[0].id);
    toast('故事已导入');
  } catch (err) {
    toast(err.message);
  } finally {
    button.disabled = false;
    $('#storyImportFile').disabled = false;
  }
});

/* Health (Data-First Modals + Conditional Fields + Food Calendar) */
let selectedGrowthMetric = 'weight';
const healthPending = new Map();
const healthNow = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const dateToIso = (value) => value ? new Date(`${value}T00:00:00+08:00`).toISOString() : null;
const isoToDate = (value) => value ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai' }).format(new Date(value)) : '';
const foodDateTimeInput=value=>{const date=new Date(value);return shanghaiDayKey(date)+'T'+new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Shanghai',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(date);};
const foodTimeToIso=value=>value?new Date(value+'+08:00').toISOString():null;
const healthForm = (type) => $(`#${type}Form`);
const healthEvent = (type, id) => (state.health?.[type] || []).find((event) => event.id === id);

const todayParts = shanghaiDateParts();
let foodCalYear = todayParts.year;
let foodCalMonth = todayParts.month;
let foodSelectedDay = todayShanghai();

function syncVaccineFields() {
  const status = $('#vaccineStatusSelect')?.value || 'planned';
  $$('#vaccineForm [data-vac-field]').forEach((el) => {
    const allowed = el.dataset.vacField.split(' ');
    el.hidden = !allowed.includes(status);
  });
}

function syncFoodFields() {
  const obs = $('#foodObsSelect')?.value || '未观察';
  $('#foodReactionFields').hidden = obs !== '有反应';
}

$('#vaccineStatusSelect')?.addEventListener('change', syncVaccineFields);
$('#foodObsSelect')?.addEventListener('change', syncFoodFields);

const resetHealthForm = (type) => {
  const form = healthForm(type);
  form.reset();
  form.elements.namedItem('id').value = '';
  form.elements.namedItem('version').value = '';
  if (type === 'growth') form.elements.namedItem('start').value = healthNow();
  if (type === 'food') form.elements.namedItem('start').value = foodDateTimeInput(new Date());
  if (type === 'vaccine') syncVaccineFields();
  if (type === 'food') syncFoodFields();
};

const fillHealthForm = (type, event) => {
  const f = healthForm(type);
  const field = (name) => f.elements.namedItem(name);
  const d = event.details || {};
  field('id').value = event.id;
  field('version').value = event.version;
  if (type === 'growth') {
    field('start').value = new Date(Date.parse(event.start_at) - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    field('weight_kg').value = d.weight_kg || '';
    field('length_cm').value = d.length_cm || '';
    field('head_cm').value = d.head_cm || '';
    field('note').value = event.note || '';
  }
  if (type === 'vaccine') {
    for (const key of ['name', 'dose', 'category', 'status', 'original_appointment_date', 'appointment_date', 'actual_date', 'clinic', 'brand_batch', 'observation']) {
      field(key).value = d[key] ?? '';
    }
    field('note').value = event.note || '';
    syncVaccineFields();
  }
  if (type === 'food') {
    field('food_name').value = d.food_name || '';
    field('start').value = foodDateTimeInput(event.start_at);
    field('amount_text').value = d.amount_text || '';
    field('texture').value = d.texture || '';
    field('first_try').checked = Boolean(d.first_try);
    field('observation').value = d.observation || '未观察';
    field('reaction_at').value = d.reaction_at ? foodDateTimeInput(d.reaction_at) : '';
    field('reaction_desc').value = d.reaction_desc || '';
    field('note').value = event.note || '';
    syncFoodFields();
  }
};

function openHealthModal(type, event = null) {
  const titles = { growth: '生长测量', vaccine: '疫苗记录', food: '辅食记录' };
  $('#healthDialogTitle').textContent = (event ? '编辑' : '新增') + titles[type];
  $$('.health-modal-form').forEach((f) => { f.hidden = f.getAttribute('id') !== `${type}Form`; });
  resetHealthForm(type);
  if (event) fillHealthForm(type, event);
  $('#healthDialog').showModal();
}

$$('[data-health-add]').forEach((b) => b.addEventListener('click', () => openHealthModal(b.dataset.healthAdd)));
$('#healthDialogClose').addEventListener('click', () => $('#healthDialog').close());

const healthBody = (type, f) => {
  const o = formObject(f);
  let start;
  let details;
  if (type === 'growth') {
    start = localToIso(o.start);
    details = { weight_kg: o.weight_kg, length_cm: o.length_cm, head_cm: o.head_cm };
  }
  if (type === 'food') {
    start = foodTimeToIso(o.start);
    details = {
      food_name: o.food_name,
      amount_text: o.amount_text,
      texture: o.texture,
      first_try: Boolean(f.first_try.checked),
      observation: o.observation,
      reaction_at: o.observation === '有反应' ? foodTimeToIso(o.reaction_at) : null,
      reaction_desc: o.observation === '有反应' ? o.reaction_desc : ''
    };
  }
  if (type === 'vaccine') {
    const date = o.status === 'completed' ? o.actual_date : o.appointment_date;
    start = dateToIso(date);
    details = {
      name: o.name,
      dose: Number(o.dose),
      category: o.category,
      status: o.status,
      original_appointment_date: o.original_appointment_date,
      appointment_date: o.appointment_date,
      actual_date: o.actual_date,
      next_appointment_date: o.status === 'deferred' ? o.appointment_date : '',
      clinic: o.clinic,
      brand_batch: o.brand_batch,
      observation: o.observation
    };
  }
  return { type, start_at: start, end_at: start, note: o.note || '', details, ...(o.id ? { expectedVersion: Number(o.version) } : {}) };
};

async function saveHealth(type) {
  const f = healthForm(type);
  const body = healthBody(type, f);
  const id = f.elements.namedItem('id').value;
  const signature = JSON.stringify({ id, body });
  const pending = healthPending.get(type);
  if (!pending || pending.signature !== signature) healthPending.set(type, { signature, mutationId: uid() });
  body.mutationId = healthPending.get(type).mutationId;
  const button = f.querySelector('button.primary');
  button.disabled = true;
  try {
    await api(id ? `/api/events/${id}` : '/api/events', { method: id ? 'PATCH' : 'POST', body: JSON.stringify(body) });
    healthPending.delete(type);
    resetHealthForm(type);
    $('#healthDialog').close();
    await loadState();
    toast('健康记录已保存');
  } catch (e) {
    toast(e.message);
  } finally {
    button.disabled = false;
  }
}

function chartSvg(metric, events) {
  const reference = state.reference;
  const table = reference?.tables?.[metric];
  const sex = state.profile.gender === '男' ? 'boys' : state.profile.gender === '女' ? 'girls' : '';
  if (!table || !sex) return `<div class="muted">${sex ? '暂无适用参考数据' : '请先在设置档案中补充性别，才会显示百分位参考'}</div>`;
  const rows = table[sex] || [];
  if (!rows.length) return '<div class="muted">暂无适用参考数据（当前日龄可能超出 0–730 日）</div>';
  const zs = [-1.8808, -1.0364, 0, 1.0364, 1.8808];
  const pLabels = ['P3', 'P15', 'P50', 'P85', 'P97'];
  const samples = rows.filter((r) => r[0] % 10 === 0);
  const vals = samples.map((r) => zs.map((z) => Math.abs(r[1]) < 1e-8 ? r[2] * Math.exp(r[3] * z) : r[2] * Math.pow(Math.max(0.001, 1 + r[1] * r[3] * z), 1 / r[1])));
  const key = metric === 'weight' ? 'weight_kg' : metric === 'length' ? 'length_cm' : 'head_cm';
  const points = events.flatMap((e) => {
    const d = e.growth?.age_days;
    const raw = e.details?.[key];
    const v = raw === '' || raw === null || raw === undefined ? NaN : Number(raw);
    return Number.isInteger(d) && Number.isFinite(v) && d >= 0 && d <= 730 ? [[d, v]] : [];
  });
  const all = vals.flat().concat(points.map((x) => x[1]));
  const min = Math.min(...all) * 0.9;
  const max = Math.max(...all) * 1.05;
  const x = (d) => 52 + d / 730 * 548;
  const y = (v) => 206 - (v - min) / (max - min || 1) * 170;
  const paths = zs.map((_, i) => `<path d="${samples.map((r, j) => `${j ? 'L' : 'M'}${x(r[0]).toFixed(1)},${y(vals[j][i]).toFixed(1)}`).join(' ')}" class="growth-line line-${i}"/>`).join('');
  const dots = points.map(([d, v]) => `<circle cx="${x(d).toFixed(1)}" cy="${y(v).toFixed(1)}" r="4.5" class="growth-point"><title>${d}日 ${v}</title></circle>`).join('');
  const ticks = [0, 1, 2, 3].map((i) => {
    const value = min + (max - min) * i / 3;
    return `<line x1="46" y1="${y(value).toFixed(1)}" x2="52" y2="${y(value).toFixed(1)}" class="axis"/><text x="2" y="${(y(value) + 4).toFixed(1)}">${value.toFixed(1)}</text>`;
  }).join('');
  return `<svg class="growth-chart" viewBox="0 0 620 240" role="img" aria-label="WHO 生长参考曲线">${ticks}<line x1="52" y1="206" x2="600" y2="206" class="axis"/><line x1="52" y1="36" x2="52" y2="206" class="axis"/>${paths}${dots}<text x="54" y="225">0日</text><text x="562" y="225">730日</text><text x="58" y="30">${metric === 'weight' ? 'kg' : 'cm'}</text></svg><div class="chart-legend">${pLabels.map((label, i) => `<span class="legend-${i}">${label}</span>`).join('　')}</div>`;
}

function foodColorIndex(name) {
  let hash = 0;
  for (const ch of String(name || '')) hash = (hash * 31 + ch.charCodeAt(0)) % 5;
  return Math.abs(hash) % 5;
}

function foodRowMarkup(e) {
  return `<div class="event-row"><div class="event-time">${esc(fmtDate(e.start_at))}<br><small>${esc(fmtTime(e.start_at))}</small></div><div class="event-main"><strong class="health-row-title"><span class="health-glyph" aria-hidden="true">◇</span><span>${esc(e.details.food_name)}${e.details.first_try ? ' · 首次' : ''}</span></strong><small>${esc([e.details.amount_text, e.details.texture, e.details.observation, e.details.reaction_desc].filter(Boolean).join(' · '))}</small></div><div class="event-actions">${eventControl('edit', '修改', `data-health-edit="food" data-id="${esc(e.id)}"`)}${eventControl('revoke', '删除', `data-health-revoke="${esc(e.id)}"`)}</div></div>`;
}

function renderFoodCalendar() {
  const allFoods = state?.health?.food || [];
  $('#foodCalYear').textContent = `${foodCalYear}年`;
  $('#foodCalMonth').textContent = `${foodCalMonth}月`;

  const monthPrefix = `${foodCalYear}-${String(foodCalMonth).padStart(2, '0')}-`;
  const byDay = new Map();
  let monthCount = 0;
  for (const e of allFoods) {
    const key = shanghaiDayKey(e.start_at);
    if (!byDay.has(key)) byDay.set(key, []);
    byDay.get(key).push(e);
    if (key.startsWith(monthPrefix)) monthCount += 1;
  }
  for (const items of byDay.values()) items.sort((a, b) => Date.parse(a.start_at) - Date.parse(b.start_at));
  $('#foodCalCount').textContent = `本月 ${monthCount} 次辅食`;

  const firstDay = new Date(Date.UTC(foodCalYear, foodCalMonth - 1, 1));
  const startOffset = (firstDay.getUTCDay() + 6) % 7; // Monday = 0
  const daysInMonth = new Date(Date.UTC(foodCalYear, foodCalMonth, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;
  const todayKey = todayShanghai();
  const grid = $('#foodCalGrid');
  grid.replaceChildren();

  for (let i = 0; i < totalCells; i += 1) {
    const cellDate = new Date(Date.UTC(foodCalYear, foodCalMonth - 1, 1 - startOffset + i));
    const y = cellDate.getUTCFullYear();
    const m = cellDate.getUTCMonth() + 1;
    const d = cellDate.getUTCDate();
    const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const outside = m !== foodCalMonth;
    const items = byDay.get(key) || [];

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'food-cal-cell' + (outside ? ' is-outside' : '') + (key === todayKey ? ' is-today' : '') + (key === foodSelectedDay ? ' is-selected' : '');
    btn.setAttribute('aria-label', `${m}月${d}日，${items.length}条辅食记录`);

    const num = document.createElement('span');
    num.className = 'food-cal-day';
    num.textContent = String(d);
    btn.append(num);

    if (items.length) {
      const pills = document.createElement('div');
      pills.className = 'food-cal-pills';
      items.slice(0, 3).forEach((item) => {
        const pill = document.createElement('span');
        pill.className = `food-cal-pill food-pill-${foodColorIndex(item.details.food_name)}`;
        pill.textContent = item.details.food_name;
        pills.append(pill);
      });
      if (items.length > 3) {
        const more = document.createElement('span');
        more.className = 'food-cal-more';
        more.textContent = `+${items.length - 3}条`;
        pills.append(more);
      }
      btn.append(pills);
    }

    btn.addEventListener('click', () => {
      foodSelectedDay = key;
      if (outside) { foodCalYear = y; foodCalMonth = m; }
      renderFoodCalendar();
    });
    grid.append(btn);
  }

  const selectedItems = byDay.get(foodSelectedDay) || [];
  const detail = $('#foodDayDetail');
  const [, sm, sd] = foodSelectedDay.split('-').map(Number);
  detail.innerHTML = `<div class="timeline-day-head"><span>${sm}月${sd}日 辅食记录</span><small>${selectedItems.length} 条</small></div>` +
    (selectedItems.length
      ? selectedItems.map(foodRowMarkup).join('')
      : '<div class="panel muted">这一天还没有辅食记录，可点击右上角「+ 新增记录」。</div>');
  bindHealthRowButtons(detail);
}

$('#foodCalPrev').addEventListener('click', () => {
  foodCalMonth -= 1;
  if (foodCalMonth < 1) { foodCalMonth = 12; foodCalYear -= 1; }
  renderFoodCalendar();
});
$('#foodCalNext').addEventListener('click', () => {
  foodCalMonth += 1;
  if (foodCalMonth > 12) { foodCalMonth = 1; foodCalYear += 1; }
  renderFoodCalendar();
});
$('#foodCalToday').addEventListener('click', () => {
  const p = shanghaiDateParts();
  foodCalYear = p.year;
  foodCalMonth = p.month;
  foodSelectedDay = todayShanghai();
  renderFoodCalendar();
});
$$('[data-food-view]').forEach((b) => b.addEventListener('click', () => {
  foodViewMode = b.dataset.foodView;
  $$('[data-food-view]').forEach((x) => {
    const active = x === b;
    x.classList.toggle('active', active);
    x.setAttribute('aria-selected', String(active));
  });
  $('#foodCalendarPane').hidden = foodViewMode !== 'calendar';
  $('#foodFeedPane').hidden = foodViewMode !== 'feed';
}));

function bindHealthRowButtons(root = document) {
  root.querySelectorAll('[data-health-edit]').forEach((b) => b.addEventListener('click', () => {
    const ev = healthEvent(b.dataset.healthEdit, b.dataset.id);
    if (ev) openHealthModal(b.dataset.healthEdit, ev);
  }));
  root.querySelectorAll('[data-health-revoke]').forEach((b) => b.addEventListener('click', () => {
    const type = b.parentElement.querySelector('[data-health-edit]')?.dataset.healthEdit;
    if (type) revokeEvent(healthEvent(type, b.dataset.healthRevoke));
  }));
}

function renderHealth() {
  if (!state?.health) return;
  const growth = state.health.growth || [];
  const metrics = [['weight', '体重'], ['length', '卧位身长'], ['head', '头围']];
  const unavailable = growth.some((e) => e.growth?.age_days < 0 || e.growth?.age_days > 730 || Object.values(e.growth?.scores || {}).some((score) => !score.available));

  $('#growthSummary').innerHTML = `<div class="chart-switch">${metrics.map(([key, label]) => `<button type="button" class="choice ${key === selectedGrowthMetric ? 'selected' : ''}" data-chart-metric="${key}">${label}</button>`).join('')}</div><div id="growthChart">${chartSvg(selectedGrowthMetric, growth)}</div><p class="muted small">${esc(state.reference?.source || 'WHO Child Growth Standards')} · 按上海自然日期计算日龄${unavailable ? ' · 某些测量暂无适用参考，不外推' : ''}</p>`;

  $('#growthList').innerHTML = growth.length
    ? growth.map((e) => `<div class="event-row"><div class="event-time">${esc(fmtDate(e.start_at))}<br><small>${e.growth?.age_days ?? '—'}日龄</small></div><div class="event-main"><strong class="health-row-title"><span class="health-glyph" aria-hidden="true">⌁</span><span>${esc(Object.entries(e.details).filter(([k, v]) => ['weight_kg', 'length_cm', 'head_cm'].includes(k) && v !== '').map(([k, v]) => `${k === 'weight_kg' ? '体重' : k === 'length_cm' ? '身长' : '头围'} ${v} ${k === 'weight_kg' ? 'kg' : 'cm'}`).join(' · '))}</span></strong><small>${esc(Object.entries(e.growth?.scores || {}).map(([k, v]) => `${k === 'weight' ? '体重' : k === 'length' ? '身长' : '头围'} ${v.percentile ? percentileDisplay(v.percentile) : '无适用参考'}`).join(' · '))}</small></div><div class="event-actions">${eventControl('edit', '修改', `data-health-edit="growth" data-id="${esc(e.id)}"`)}${eventControl('revoke', '删除', `data-health-revoke="${esc(e.id)}"`)}</div></div>`).join('')
    : '<div class="panel muted">还没有生长测量，点右上角「+ 记录测量」。</div>';

  const vaccines = [...(state.health.vaccine || [])];
  const vaccineOrder = { planned: 0, completed: 1, deferred: 2 };
  vaccines.sort((a, b) => vaccineOrder[a.details.status] - vaccineOrder[b.details.status] || Date.parse(a.start_at) - Date.parse(b.start_at));
  $('#vaccineList').innerHTML = vaccines.length
    ? vaccines.map((e) => `<div class="event-row"><div class="event-time">${esc(isoToDate(e.start_at))}</div><div class="event-main"><strong class="health-row-title"><span class="health-glyph" aria-hidden="true">＋</span><span>${esc(e.details.name)} · 第${e.details.dose}剂</span></strong><small>${esc({ planned: '即将预约', completed: '已接种', deferred: '延期' }[e.details.status] || '')}${e.details.original_appointment_date ? ` · 原预约 ${esc(e.details.original_appointment_date)}` : ''}</small></div><div class="event-actions">${eventControl('edit', '修改', `data-health-edit="vaccine" data-id="${esc(e.id)}"`)}${eventControl('revoke', '删除', `data-health-revoke="${esc(e.id)}"`)}</div></div>`).join('')
    : '<div class="panel muted">还没有疫苗记录，点右上角「+ 记录疫苗」。</div>';

  const filter = ($('#foodFilter')?.value || '').trim().toLowerCase();
  const allFoods = state.health.food || [];
  const foods = allFoods.filter((e) => !filter || e.details.food_name.toLowerCase().includes(filter));
  $('#foodList').innerHTML = foods.length
    ? foods.map(foodRowMarkup).join('')
    : `<div class="panel muted">${allFoods.length ? '没有匹配的辅食记录。' : '还没有辅食记录，点右上角「+ 新增记录」。'}</div>`;

  renderFoodCalendar();
  $$('[data-chart-metric]').forEach((b) => b.addEventListener('click', () => { selectedGrowthMetric = b.dataset.chartMetric; renderHealth(); }));
  bindHealthRowButtons($('#view-health'));
}

$$('[data-health-tab]').forEach((b) => b.addEventListener('click', () => {
  $$('[data-health-tab]').forEach((x) => {
    const active = x === b;
    x.classList.toggle('active', active);
    x.setAttribute('aria-selected', String(active));
  });
  $$('[data-health-panel]').forEach((x) => { x.hidden = x.dataset.healthPanel !== b.dataset.healthTab; });
}));

for (const type of ['growth', 'vaccine', 'food']) {
  healthForm(type).addEventListener('submit', (e) => { e.preventDefault(); saveHealth(type); });
  document.querySelector(`[data-health-cancel="${type}"]`).addEventListener('click', () => { resetHealthForm(type); $('#healthDialog').close(); });
  resetHealthForm(type);
}

$('#healthRefresh').addEventListener('click', () => loadState().then(() => toast('健康记录已同步')).catch((e) => toast(e.message)));
$('#foodFilter').addEventListener('input', () => renderHealth());

setInterval(() => state && loadState().catch(() => {
  if (navigator.onLine === false) toast('网络未连接，记录表单仍保留');
}), 30000);

boot();
