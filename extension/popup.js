let session = null;
let localView = null;      // 'form' 强制显示输入页
let localReady = false;    // 图片模式下“改词重搜京东”
let localError = '';
let pending = null;        // null | 'kw' | 'read' | 'jd' | 'refresh' | 'retry-taobao' | 'retry-jd'
let lastRunId = null;
let toastTimer = null;
const SHOP_FILTER_DEFS = [
  { key: 'flagship', label: '旗舰店/官方店' },
  { key: 'self', label: '自营/超市' },
  { key: 'subsidy', label: '百亿补贴/补贴' },
];
let filters = { shops: [], minPrice: '', maxPrice: '' };

const app = document.getElementById('app');
const newBtn = document.getElementById('newBtn');

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function normalizeFiltersLocal(raw) {
  const valid = new Set(SHOP_FILTER_DEFS.map((d) => d.key));
  const shops = Array.isArray(raw?.shops) ? [...new Set(raw.shops.filter((key) => valid.has(key)))] : [];
  const num = (value) => {
    if (value === '' || value === null || value === undefined) return '';
    const n = Number(value);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : '';
  };
  return { shops, minPrice: num(raw?.minPrice), maxPrice: num(raw?.maxPrice) };
}
function hasActiveFilters() {
  return filters.shops.length > 0 || filters.minPrice !== '' || filters.maxPrice !== '';
}
async function pullSession() {
  const response = await send({ type: 'JIAOCHA_GET_SESSION' });
  if (response && response.ok) {
    session = response.session || null;
    filters = normalizeFiltersLocal(response.filters);
    lastRunId = session?.runId || null;
  }
}
const safeUrl = (value) => {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch { /* ignore */ }
  return '';
};
const fmtPrice = (n) => (n === null || n === undefined || Number.isNaN(Number(n)) ? '—' : Number(n).toFixed(2));
const fmtTime = (ts) => {
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const same = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  return same ? `今天 ${time}` : `${d.getMonth() + 1}月${d.getDate()}日 ${time}`;
};
const shortName = (key) => (key === 'taobao' ? '淘宝' : '京东');
const sealText = (v) => {
  if (v.mode === 'model') return '同款';
  if (v.mode === 'subgroup') return '同属性';
  if (v.mode === 'category') return '同类';
  if (v.mode === 'related') return '相关';
  return '结论';
};

function toast(message) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = message;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

function send(message) {
  return new Promise((resolve) => {
    try {
      chrome.runtime.sendMessage(message, (response) => {
        if (chrome.runtime.lastError) resolve({ ok: false, error: chrome.runtime.lastError.message });
        else resolve(response || { ok: false, error: '后台没有响应，请重试' });
      });
    } catch (error) {
      resolve({ ok: false, error: String(error && error.message ? error.message : error) });
    }
  });
}

/* ---------------- 视图 ---------------- */

function viewForm() {
  const busyRead = pending === 'read';
  const busyKw = pending === 'kw';
  return `<section class="form-view">
    <p class="eyebrow">输入商品名 · 关键词比价</p>
    <form id="kwForm" class="slip" novalidate>
      <input id="kwInput" name="q" maxlength="60" placeholder="比如：森马 衬衫" autocomplete="off" spellcheck="false" ${busyKw ? 'disabled' : ''}>
      <button class="btn-primary" type="submit" ${busyKw ? 'disabled' : ''}>${busyKw ? '正在搜两边…' : '两边一起搜'} <span>→</span></button>
    </form>
    <p class="hint">在你已登录的浏览器里后台各开一个淘宝、京东搜索页读取结果，不打断当前页面。</p>
    ${localError ? `<div class="error-box">${esc(localError)}</div>` : ''}
    <div class="imgbox">
      <div class="imgbox-head">
        <span class="step-no">图</span>
        <div><b>用图片找同款</b><small>先在淘宝用「拍立淘 / 相机」上传图片、停留在结果页，再回来读取。</small></div>
      </div>
      <button type="button" class="btn-outline" data-act="read-tb" ${busyRead ? 'disabled' : ''}>${busyRead ? '正在读取当前淘宝页…' : '读取当前淘宝页'}</button>
      <p class="hint">读取后从淘宝结果标题里自动提取京东搜索词，你可以修改后再搜京东。点之前请先切到淘宝 / 天猫的结果页。</p>
    </div>
  </section>`;
}

function stepRow(platform, step) {
  const st = step?.status || 'idle';
  const label = platform === 'taobao' ? '淘宝 / 天猫' : '京东';
  const dotClass = st === 'loading' ? 'loading' : st === 'done' ? 'done' : st === 'blocked' ? 'blocked' : 'empty';
  const message = step?.message || (st === 'idle' ? '等待中' : '');
  return `<div class="step"><span class="dot ${dotClass}"></span><div class="step-main"><b>${label}</b><small>${esc(message)}</small></div></div>`;
}

function viewRunning() {
  const steps = session.steps || {};
  return `<p class="eyebrow">正在读取两边页面</p>
    <h2 class="run-head">「${esc(session.query || '…')}」<br><span>正在比价</span></h2>
    <div class="steps">${stepRow('taobao', steps.taobao)}${stepRow('jd', steps.jd)}</div>
    <p class="hint">两边页面在后台打开并读取，通常需要几秒。若页面要求登录或验证，完成后会出现“查看页面 / 重新读取”。</p>
    ${localError ? `<div class="error-box">${esc(localError)}</div>` : ''}`;
}

function platformNotice(platform, step) {
  const label = platform === 'taobao' ? '淘宝 / 天猫' : '京东';
  const st = step?.status || 'idle';
  const dotClass = st === 'done' ? 'done' : st === 'blocked' ? 'blocked' : st === 'loading' ? 'loading' : 'empty';
  const stateText = st === 'done' ? '已读取' : st === 'empty' ? '没有商品' : st === 'blocked' ? '被拦住' : st === 'loading' ? '读取中' : '未读取';
  const tabId = step?.tabId || session.captures?.[platform]?.tabId;
  const q = platform === 'jd' ? (session.jdKeyword || session.query) : session.query;
  const canRetry = Boolean(tabId || q);
  const retrying = pending === `retry-${platform}`;
  const buttons = [];
  if (tabId) buttons.push(`<button class="mini" type="button" data-act="focus" data-platform="${platform}">查看页面</button>`);
  if (canRetry && st !== 'done') {
    buttons.push(`<button class="mini mini-ink" type="button" data-act="retry" data-platform="${platform}" ${retrying ? 'disabled' : ''}>${retrying ? '读取中…' : '重新读取'}</button>`);
  }
  return `<div class="notice">
    <div class="notice-head"><span class="dot ${dotClass}"></span><b>${label}</b><span class="state">${stateText}</span></div>
    <p>${esc(step?.message || '还没有读取')}</p>
    ${buttons.length ? `<div class="btn-row">${buttons.join('')}</div>` : ''}
  </div>`;
}

function viewBlocked() {
  const steps = session.steps || {};
  const readFail = session.mode === 'image' && !session.query;
  return `<p class="eyebrow">${readFail ? '图片比价 · 还没读到淘宝页' : '需要你搭把手'}</p>
    <h2 class="section-title">${readFail ? '当前页面没读到商品' : '有一边页面没读顺利'}</h2>
    <p class="hint">${readFail ? '请确认已经用拍立淘或搜索进入淘宝结果页；如果页面要求登录或验证，处理完再回来重读。' : '点“查看页面”完成登录或安全验证，再点“重新读取”。插件只读取当前页面上的商品与价格，不会改动你的账号。'}</p>
    <div>${platformNotice('taobao', steps.taobao)}${platformNotice('jd', steps.jd)}</div>
    ${localError ? `<div class="error-box">${esc(localError)}</div>` : ''}
    <div class="actions"><button class="btn-outline" type="button" data-act="reset">换成输入商品名</button></div>`;
}

function viewTaobaoReady() {
  const cap = session.captures?.taobao;
  const items = (cap?.items || []).slice(0, 4);
  const keyword = localReady && session.jdKeyword ? session.jdKeyword : (session.jdKeyword || session.query || '');
  const busy = pending === 'jd';
  return `<p class="eyebrow">图片搜同款 · 已读取淘宝页</p>
    <h2 class="section-title">淘宝读到 ${Number(cap?.count) || items.length} 件，<br>下一步搜京东</h2>
    <div class="tb-preview">${items.map((item, index) => `<div class="tb-row"><span class="idx">${String(index + 1).padStart(2, '0')}</span><span class="t">${esc(item.title)}</span><span class="p">¥${fmtPrice(item.price)}</span></div>`).join('')}</div>
    <form id="jdForm" class="jd-form" novalidate>
      <label for="jdKw">京东搜索词（从淘宝标题自动提取，可修改）</label>
      <div class="slip">
        <input id="jdKw" name="jdKw" maxlength="60" value="${esc(keyword)}" placeholder="比如：小黄鸭 毛绒玩具" autocomplete="off" spellcheck="false" ${busy ? 'disabled' : ''}>
        <button class="btn-primary" type="submit" ${busy ? 'disabled' : ''}>${busy ? '正在搜京东…' : '搜京东并比价 →'}</button>
      </div>
    </form>
    ${localError ? `<div class="error-box">${esc(localError)}</div>` : ''}
    <p class="hint">如果自动提取的词太宽或不对，直接改成更具体的款式词再搜。京东页同样会在后台打开读取，你可以在结果里点开原页面核对。</p>
    <div class="row-links">
      <button class="mini" type="button" data-act="focus" data-platform="taobao">查看淘宝页</button>
      <button class="mini" type="button" data-act="reset">放弃，重新开始</button>
    </div>`;
}

function priceBlock(key, data, v) {
  const p = data.platforms[key];
  const missing = !p.matched || p.low === null;
  const isLow = (v.kind === 'winner' && v.cheaper === key) || v.kind === 'tie';
  const best = p.offers?.[0];
  const tag = v.kind === 'winner' && v.cheaper === key ? '<em>更低</em>' : v.kind === 'tie' ? '<em>同价</em>' : '';
  const meta = missing ? '暂未找到计入对比的同类报价' : [best?.mall, best?.attrSummary].filter(Boolean).join(' · ');
  return `<div class="pblock ${missing ? 'is-missing' : isLow ? 'is-low' : ''}">
    <div class="phead"><span class="pdot ${key}"></span>${esc(p.label)}${tag}</div>
    <div class="pnum">${missing ? '—' : `<small>¥</small>${fmtPrice(p.low)}`}</div>
    <div class="pmeta">${esc(meta)}</div>
  </div>`;
}

function offerCol(key, p, data, v) {
  const label = p.label;
  const pageLink = safeUrl(data.links?.[key]);
  const win = (v.kind === 'winner' && v.cheaper === key) || v.kind === 'tie';
  if (!p.offers?.length) {
    return `<div class="ocol ${win ? 'is-win' : ''}">
      <div class="ocol-head"><b>${esc(label)}</b><span>暂无</span></div>
      <p class="oempty">没有读到可计入对比的${esc(label)}报价。</p>
      ${pageLink ? `<a class="olink" href="${esc(pageLink)}" target="_blank" rel="noopener noreferrer">去${esc(p.short)}看看 ↗</a>` : ''}
    </div>`;
  }
  const rows = p.offers.slice(0, 10).map((o, index) => {
    const href = safeUrl(o.link) || pageLink || '#';
    const img = safeUrl(o.img);
    const fallback = key === 'taobao' ? '淘' : '京';
    const ratingNum = Number(o.shopRating);
    const ratingText = Number.isFinite(ratingNum) && ratingNum > 0 ? ` · 店铺${Number(ratingNum.toFixed(2))}分` : '';
    const reviewsNum = Number(o.shopReviews);
    const reviewText = Number.isFinite(reviewsNum) && reviewsNum > 0
      ? ` · 评价${reviewsNum >= 10000 ? `${Number((reviewsNum / 10000).toFixed(1))}万+` : `${reviewsNum}+`}`
      : '';
    return `<a class="oitem" href="${esc(href)}" target="_blank" rel="noopener noreferrer nofollow" title="${esc(o.title)}">
      <span class="othumb">${img ? `<img src="${esc(img)}" alt="" referrerpolicy="no-referrer" loading="lazy" data-fallback="${fallback}">` : fallback}</span>
      <span class="obody"><b class="otitle">${esc(o.title)}</b><small>${index === 0 ? '最低 · ' : ''}${esc(o.mall || label)}${ratingText}${reviewText}${o.attrSummary ? ` · ${esc(o.attrSummary)}` : ''}</small></span>
      <span class="oprice">¥${fmtPrice(o.price)}</span>
    </a>`;
  }).join('');
  return `<div class="ocol ${win ? 'is-win' : ''}">
    <div class="ocol-head"><b>${esc(label)}</b><span>最低 ¥${fmtPrice(p.low)}</span></div>
    ${rows}
    ${p.count > 10 ? `<div class="omore">另有 ${p.count - 10} 条可计入，点开${esc(p.short)}页查看</div>` : ''}
  </div>`;
}

function filterBar() {
  const active = hasActiveFilters();
  const chips = SHOP_FILTER_DEFS.map((def) => {
    const on = filters.shops.includes(def.key);
    return `<button type="button" class="fchip${on ? ' is-on' : ''}" data-act="toggle-filter" data-filter="${def.key}" aria-pressed="${on}">${esc(def.label)}</button>`;
  }).join('');
  return `<div class="filter-box" aria-label="结果筛选">
    <div class="filter-head"><b>筛选</b><span>店铺类型可多选，价格区间可组合</span>${active ? '<button type="button" class="filter-clear" data-act="clear-filters">清空</button>' : ''}</div>
    <div class="fchips">${chips}</div>
    <div class="fprice">
      <span>价格</span>
      <input id="fMin" type="number" min="0" step="1" inputmode="decimal" placeholder="最低" value="${filters.minPrice === '' ? '' : esc(filters.minPrice)}" aria-label="最低价">
      <i>–</i>
      <input id="fMax" type="number" min="0" step="1" inputmode="decimal" placeholder="最高" value="${filters.maxPrice === '' ? '' : esc(filters.maxPrice)}" aria-label="最高价">
      <span>元</span>
      <button type="button" class="fapply" data-act="apply-price">应用</button>
    </div>
  </div>`;
}

function viewResult() {
  const data = session.result;
  const v = data.verdict;
  const tb = data.platforms.taobao;
  const jd = data.platforms.jd;
  let titleHTML = '';
  let subHTML = '';
  if (v.kind === 'winner') {
    const other = shortName(v.cheaper === 'taobao' ? 'jd' : 'taobao');
    titleHTML = `${shortName(v.cheaper)}<span class="hl">更低</span>`;
    subHTML = `比${other}低 <strong>¥${fmtPrice(v.diff)}</strong>（省 ${v.savePct}%）`;
  } else if (v.kind === 'tie') {
    titleHTML = '两边<span class="hl">同价</span>';
    subHTML = '同口径最低价打平';
  } else if (v.kind === 'single') {
    titleHTML = `${shortName(v.available)}<span class="hl">有货</span>`;
    subHTML = esc(v.subline || '');
  } else {
    titleHTML = '暂无可比<span class="hl">报价</span>';
    subHTML = esc(v.subline || '没有读到可比较的同类报价');
  }
  const stamp = v.kind === 'winner'
    ? `<span class="save-stamp"><small>省</small><b>${v.savePct}%</b></span>`
    : v.kind === 'tie' ? '<span class="save-stamp"><b>同价</b></span>' : '';
  const outside = (data.outsideLows || []).length
    ? `<div class="outside">还有没算进对比的低价：${data.outsideLows.map((o) => `${shortName(o.platform)} ¥${fmtPrice(o.price)} <em>${esc(o.attrSummary || '属性不同')}</em>`).join(' · ')}</div>`
    : '';
  const notes = (data.notes || []).slice(0, 4).map((n) => `<span>※ ${esc(n)}</span>`).join('');
  const suggestions = v.kind === 'none' && data.suggestions?.length
    ? `<div class="sug-row">${data.suggestions.map((s) => `<button class="sug" type="button" data-act="search" data-q="${esc(s)}">试试「${esc(s)}」</button>`).join('')}</div>`
    : '';
  const offers = v.kind === 'none'
    ? ''
    : `<div class="offer-sec">
        <div class="offer-sec-head"><h3>两边最低报价</h3><small>各取最低 10 条，点开可核对</small></div>
        <div class="ocols">${offerCol('taobao', tb, data, v)}${offerCol('jd', jd, data, v)}</div>
      </div>`;
  let actions = '';
  if (session.mode === 'image') {
    actions = `<div class="actions">
      <button class="btn-dark" type="button" data-act="edit-jd">改词重搜京东</button>
      <button class="btn-outline" type="button" data-act="retry" data-platform="jd" ${pending === 'retry-jd' ? 'disabled' : ''}>${pending === 'retry-jd' ? '读取中…' : '重新读取京东'}</button>
      <button class="btn-outline" type="button" data-act="focus" data-platform="taobao">看淘宝页</button>
      <button class="btn-outline" type="button" data-act="reset">重新开始</button>
    </div>`;
  } else {
    actions = `<div class="actions">
      <button class="btn-dark" type="button" data-act="refresh" ${pending === 'refresh' ? 'disabled' : ''}>${pending === 'refresh' ? '正在重新读取…' : '重新读取两边'}</button>
      <button class="btn-outline" type="button" data-act="focus" data-platform="taobao">看淘宝页</button>
      <button class="btn-outline" type="button" data-act="focus" data-platform="jd">看京东页</button>
      <button class="btn-outline" type="button" data-act="reset">换个商品</button>
    </div>`;
  }
  const fetchedTs = data.fetchedAt ? Date.parse(data.fetchedAt) : Date.now();
  return `<p class="eyebrow">比价结果 · ${fmtTime(fetchedTs)} 读取${session.mode === 'image' ? ' · 图片找同款' : ''}</p>
    <h2 class="result-q">「${esc(data.query)}」</h2>
    <div class="verdict">
      <div class="v-kicker"><span class="seal-mini">${sealText(v)}</span><span class="chip">${esc(v.basisLabel || '比价结论')}</span></div>
      <div class="v-title">${titleHTML}${stamp}</div>
      <div class="v-sub">${subHTML}</div>
      ${v.kind === 'none' ? '' : `<div class="price-row">${priceBlock('taobao', data, v)}${priceBlock('jd', data, v)}</div>`}
      <div class="v-detail">${esc(v.basisDetail || '')}</div>
      ${notes ? `<div class="v-notes">${notes}</div>` : ''}
      ${outside}
    </div>
    ${filterBar()}
    ${suggestions}
    ${offers}
    ${localError ? `<div class="error-box">${esc(localError)}</div>` : ''}
    ${actions}
    <p class="source-line">来源：${esc(data.source?.name || '浏览器页面实时读取')} · ${fmtTime(fetchedTs)} · 仅代表你浏览器里页面的展示价，不含运费 / 凑单 / 会员价，以结算页为准。</p>`;
}

function viewError() {
  const retryAction = session.mode === 'image'
    ? `<button class="btn-dark" type="button" data-act="edit-jd">改词重搜京东</button>`
    : `<button class="btn-dark" type="button" data-act="refresh" ${pending === 'refresh' ? 'disabled' : ''}>再试一次</button>`;
  return `<p class="eyebrow">比价中断</p>
    <h2 class="section-title">这次没算出来</h2>
    <div class="error-box">${esc(session.error || '比价计算出错，请重试')}</div>
    <div class="actions">${retryAction}<button class="btn-outline" type="button" data-act="reset">重新开始</button></div>`;
}

function render() {
  newBtn.hidden = !(session && localView !== 'form');
  if (localView === 'form' || !session) {
    app.innerHTML = viewForm();
    return;
  }
  if (localReady && session.mode === 'image' && session.captures?.taobao?.state === 'results') {
    app.innerHTML = viewTaobaoReady();
    return;
  }
  switch (session.status) {
    case 'running':
      app.innerHTML = viewRunning();
      break;
    case 'taobao_ready':
      app.innerHTML = viewTaobaoReady();
      break;
    case 'blocked':
      app.innerHTML = viewBlocked();
      break;
    case 'done':
      app.innerHTML = session.result ? viewResult() : viewBlocked();
      break;
    case 'error':
      app.innerHTML = viewError();
      break;
    default:
      app.innerHTML = viewForm();
  }
}

/* ---------------- 交互 ---------------- */

function readPriceInputs() {
  const minEl = document.getElementById('fMin');
  const maxEl = document.getElementById('fMax');
  return {
    minPrice: minEl ? minEl.value.trim() : filters.minPrice,
    maxPrice: maxEl ? maxEl.value.trim() : filters.maxPrice,
  };
}

async function applyFilters(next) {
  if (pending) return;
  const clean = normalizeFiltersLocal(next);
  if (clean.minPrice !== '' && clean.maxPrice !== '' && clean.minPrice > clean.maxPrice) {
    toast('最低价不能高于最高价');
    return;
  }
  filters = clean;
  localError = '';
  pending = 'filter';
  render();
  const response = await send({ type: 'JIAOCHA_SET_FILTERS', filters });
  pending = null;
  if (response && response.ok) {
    if (response.session) {
      session = response.session;
      lastRunId = session.runId || lastRunId;
    }
    if (response.filters) filters = normalizeFiltersLocal(response.filters);
  } else {
    toast((response && response.error) || '筛选应用失败');
    await pullSession();
  }
  render();
}

async function handleClick(event) {
  const btn = event.target.closest('[data-act]');
  if (!btn) return;
  const act = btn.dataset.act;

  if (act === 'toggle-filter') {
    const key = btn.dataset.filter;
    if (!SHOP_FILTER_DEFS.some((d) => d.key === key)) return;
    const prices = readPriceInputs();
    const shops = filters.shops.includes(key)
      ? filters.shops.filter((k) => k !== key)
      : [...filters.shops, key];
    await applyFilters({ shops, ...prices });
    return;
  }

  if (act === 'apply-price') {
    await applyFilters({ shops: filters.shops, ...readPriceInputs() });
    return;
  }

  if (act === 'clear-filters') {
    await applyFilters({ shops: [], minPrice: '', maxPrice: '' });
    return;
  }

  if (act === 'reset') {
    if (pending) return;
    localView = 'form';
    localReady = false;
    localError = '';
    render();
    await send({ type: 'JIAOCHA_RESET' });
    render();
    return;
  }

  if (act === 'focus') {
    const response = await send({ type: 'JIAOCHA_FOCUS_TAB', platform: btn.dataset.platform });
    if (response && !response.ok) toast(response.error || '对应标签页已经关闭');
    return;
  }

  if (act === 'read-tb') {
    if (pending) return;
    pending = 'read';
    localError = '';
    render();
    const response = await send({ type: 'JIAOCHA_READ_CURRENT_TAOBAO' });
    pending = null;
    if (response && response.ok) {
      localView = null;
      localReady = false;
    } else if (response && !response.ok && !response.sessionChanged) {
      localError = response.error || '没有读到淘宝页，请确认停留在搜索结果页';
    } else if (response && response.sessionChanged) {
      localError = '';
    }
    render();
    return;
  }

  if (act === 'retry') {
    if (pending) return;
    const platform = btn.dataset.platform;
    pending = `retry-${platform}`;
    localError = '';
    render();
    const response = await send({ type: 'JIAOCHA_RECAPTURE', platform });
    pending = null;
    if (response && !response.ok) localError = response.error || '重新读取失败，请再试一次';
    render();
    return;
  }

  if (act === 'refresh') {
    if (pending || !session) return;
    pending = 'refresh';
    localError = '';
    render();
    const response = await send({ type: 'JIAOCHA_RUN_KEYWORD', query: session.query });
    pending = null;
    if (response && !response.ok) localError = response.error || '重新读取失败，请再试一次';
    render();
    return;
  }

  if (act === 'edit-jd') {
    localReady = true;
    localError = '';
    render();
    const input = document.getElementById('jdKw');
    if (input) { input.focus(); input.select(); }
    return;
  }

  if (act === 'search') {
    if (pending) return;
    const q = btn.dataset.q || '';
    if (!q) return;
    pending = 'kw';
    localView = null;
    localReady = false;
    localError = '';
    session = { ...(session || {}), status: 'running', query: q, steps: { taobao: { status: 'loading', message: '正在打开淘宝搜索…' }, jd: { status: 'loading', message: '正在打开京东搜索…' } } };
    render();
    const response = await send({ type: 'JIAOCHA_RUN_KEYWORD', query: q });
    pending = null;
    if (response && !response.ok) {
      await pullSession();
      localError = response.error || '搜索失败，请重试';
      if (!session) localView = 'form';
    }
    render();
  }
}

async function handleSubmit(event) {
  const form = event.target;
  if (!form || !(form instanceof HTMLFormElement)) return;

  if (form.id === 'kwForm') {
    event.preventDefault();
    if (pending) return;
    const q = String(form.querySelector('input[name="q"]')?.value || '').replace(/\s+/g, ' ').trim();
    if (!q) {
      localView = 'form';
      localError = '先输入一件商品，比如「森马 衬衫」';
      render();
      return;
    }
    pending = 'kw';
    localView = null;
    localReady = false;
    localError = '';
    session = {
      ...(session || {}),
      status: 'running', mode: 'keyword', query: q, jdKeyword: q, result: null, error: null,
      steps: { taobao: { status: 'loading', message: '正在打开淘宝搜索…' }, jd: { status: 'loading', message: '正在打开京东搜索…' } },
    };
    render();
    const response = await send({ type: 'JIAOCHA_RUN_KEYWORD', query: q });
    pending = null;
    if (response && !response.ok) {
      await pullSession();
      localError = response.error || '搜索失败，请重试';
      if (!session) localView = 'form';
    }
    render();
    return;
  }

  if (form.id === 'jdForm') {
    event.preventDefault();
    if (pending) return;
    const keyword = String(form.querySelector('input[name="jdKw"]')?.value || '').replace(/\s+/g, ' ').trim();
    if (!keyword) {
      localError = '写一个京东搜索词，比如「小黄鸭 毛绒玩具」';
      render();
      return;
    }
    pending = 'jd';
    localError = '';
    localReady = false;
    const tbCount = Number(session?.captures?.taobao?.count) || 0;
    session = {
      ...(session || {}),
      status: 'running', mode: 'image', query: keyword, jdKeyword: keyword, result: null, error: null,
      steps: {
        taobao: session?.steps?.taobao?.status === 'done' ? session.steps.taobao : { status: 'done', message: `读到 ${tbCount} 件商品` },
        jd: { status: 'loading', message: '正在打开京东搜索…' },
      },
    };
    render();
    const response = await send({ type: 'JIAOCHA_RUN_JD_FROM_TAOBAO', keyword });
    pending = null;
    if (response && !response.ok) {
      await pullSession();
      localError = response.error || '京东读取失败，请再试一次';
    }
    render();
  }
}

document.addEventListener('click', (event) => { handleClick(event).catch(() => {}); });
document.addEventListener('submit', (event) => { handleSubmit(event).catch(() => {}); });
document.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && (event.target.id === 'fMin' || event.target.id === 'fMax')) {
    event.preventDefault();
    const btn = app.querySelector('[data-act="apply-price"]');
    if (btn) btn.click();
  }
});
document.addEventListener('error', (event) => {
  const img = event.target;
  if (img && img.tagName === 'IMG' && img.closest('.othumb')) {
    const wrap = img.closest('.othumb');
    wrap.textContent = img.dataset.fallback || '价';
  }
}, true);

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local') return;
  let shouldRender = false;
  if (changes.filters) {
    filters = normalizeFiltersLocal(changes.filters.newValue);
    shouldRender = true;
  }
  if (changes.session) {
    const next = changes.session.newValue || null;
    session = next;
    shouldRender = true;
    if (!next) {
      lastRunId = null;
      localReady = false;
    } else {
      if (next.runId !== lastRunId) {
        lastRunId = next.runId;
        localReady = false;
        if (localView === 'form') localView = null;
        localError = '';
      }
      if (next.status === 'running' || next.status === 'taobao_ready') localReady = false;
    }
  }
  if (shouldRender) render();
});

(async function init() {
  try {
    const data = await chrome.storage.local.get(['session', 'filters']);
    session = data.session || null;
    filters = normalizeFiltersLocal(data.filters);
    lastRunId = session?.runId || null;
  } catch { session = null; }
  render();
})();
