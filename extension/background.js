import { analyzeQuery, buildComparison, detectItemCategory, filterRawItems, normalizeFilters } from './lib/engine.mjs';

const STORE_KEY = 'session';
const FILTER_KEY = 'filters';
const TAOBAO_MAX = 28;
const JD_MAX = 28;
const SEARCH_URL = {
  taobao: (q) => `https://s.taobao.com/search?q=${encodeURIComponent(q)}`,
  jd: (q) => `https://search.jd.com/Search?keyword=${encodeURIComponent(q)}&enc=utf-8`,
};
const PLATFORM_LABEL = { taobao: '淘宝', jd: '京东' };

let runSeq = 0;
let storeQueue = Promise.resolve();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const msgOf = (error) => String(error && error.message ? error.message : error || '未知错误');
const cleanQuery = (raw) => String(raw || '').replace(/\s+/g, ' ').trim().slice(0, 60);

async function getSession() {
  const data = await chrome.storage.local.get(STORE_KEY);
  return data[STORE_KEY] || null;
}

async function getFilters() {
  const data = await chrome.storage.local.get(FILTER_KEY);
  return normalizeFilters(data[FILTER_KEY]);
}

function updateSession(mutator) {
  const job = async () => {
    const current = await getSession();
    const draft = current ? structuredClone(current) : {};
    const next = mutator(draft, current);
    if (next === undefined) return current;
    if (next === null) {
      await chrome.storage.local.remove(STORE_KEY);
      return null;
    }
    next.updatedAt = Date.now();
    await chrome.storage.local.set({ [STORE_KEY]: next });
    return next;
  };
  storeQueue = storeQueue.then(job, job);
  return storeQueue;
}

/* ---------------- 页面读取 ---------------- */

async function waitTabComplete(tabId, timeoutMs = 28000) {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    let tab = null;
    try { tab = await chrome.tabs.get(tabId); } catch { return null; }
    if (tab && tab.status === 'complete' && tab.url && !/^(about:blank|chrome:|edge:)/i.test(tab.url)) {
      await sleep(1600);
      try {
        const again = await chrome.tabs.get(tabId);
        if (again && again.status !== 'complete') await sleep(900);
        return again || tab;
      } catch { return tab; }
    }
    await sleep(360);
  }
  return null;
}

async function captureTab(platform, tabId) {
  let injected = false;
  let lastError = '';
  for (let attempt = 0; attempt < 2 && !injected; attempt++) {
    try {
      await chrome.scripting.executeScript({ target: { tabId }, files: ['content/scraper.js'] });
      injected = true;
    } catch (error) {
      lastError = msgOf(error);
      await sleep(700);
    }
  }
  if (!injected) {
    return { ok: false, tabId, state: 'error', reason: `无法读取页面：${lastError}`, items: [], count: 0 };
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await chrome.tabs.sendMessage(tabId, { type: 'JIAOCHA_EXTRACT', scroll: true });
      if (response && response.ok) return { ...response, tabId, url: response.url || '' };
      if (response) return { ok: false, tabId, state: response.state || 'error', reason: response.reason || '页面没有返回商品', items: [], count: 0, url: response.url || '' };
    } catch (error) {
      lastError = msgOf(error);
      await sleep(650);
    }
  }
  return { ok: false, tabId, state: 'error', reason: `读取页面失败：${lastError}`, items: [], count: 0 };
}

async function openAndCapture(platform, query) {
  const url = SEARCH_URL[platform](query);
  let tab = null;
  try {
    tab = await chrome.tabs.create({ url, active: false });
  } catch (error) {
    return { ok: false, tabId: null, state: 'error', reason: `无法打开${PLATFORM_LABEL[platform]}标签页：${msgOf(error)}`, items: [], count: 0, url };
  }
  try { await chrome.tabs.update(tab.id, { autoDiscardable: false }); } catch { /* ignore */ }
  const loaded = await waitTabComplete(tab.id, 28000);
  if (!loaded) {
    return { ok: false, tabId: tab.id, state: 'timeout', reason: '页面加载超时，可点“查看页面”等加载完后重新读取', items: [], count: 0, url };
  }
  const capture = await captureTab(platform, tab.id);
  return { ...capture, tabId: tab.id, url: capture.url || loaded.url || url };
}

function normalizeCapture(platform, capture, owned) {
  const items = Array.isArray(capture?.items) ? capture.items.slice(0, 120) : [];
  return {
    platform,
    tabId: capture?.tabId || null,
    owned: Boolean(owned),
    url: capture?.url || '',
    title: capture?.title || '',
    state: capture?.state || 'error',
    reason: capture?.reason || '',
    count: Number(capture?.count) || items.length,
    items,
    capturedAt: Date.now(),
  };
}

function stepFromCapture(capture) {
  if (!capture) return { status: 'idle', message: '等待中' };
  const base = {
    tabId: capture.tabId || null,
    owned: Boolean(capture.owned),
    url: capture.url || '',
    state: capture.state || '',
    count: Number(capture.count) || 0,
  };
  if (capture.state === 'results') return { ...base, status: 'done', message: `读到 ${base.count} 件商品` };
  if (capture.state === 'empty') return { ...base, status: 'empty', message: '页面没有返回商品' };
  if (capture.state === 'login') return { ...base, status: 'blocked', message: capture.reason || '页面要求先登录' };
  if (capture.state === 'verify') return { ...base, status: 'blocked', message: capture.reason || '页面要求完成安全验证' };
  return { ...base, status: 'blocked', message: capture.reason || '没有读到商品卡片' };
}

function isUsableCapture(capture) {
  return Boolean(capture) && ['results', 'empty'].includes(capture.state);
}

async function closeOwnedTabs(session) {
  if (!session) return;
  const ids = new Set();
  for (const platform of ['taobao', 'jd']) {
    const cap = session.captures?.[platform];
    if (cap?.owned && cap.tabId) ids.add(cap.tabId);
  }
  for (const id of ids) {
    try { await chrome.tabs.remove(id); } catch { /* ignore */ }
  }
}

/* ---------------- 比价 ---------------- */

function buildResult(query, captures, rawFilters) {
  const rawItems = [];
  for (const platform of ['taobao', 'jd']) {
    const items = captures[platform]?.items || [];
    // 淘宝「好价商品推荐」只给了价格和标签、没有商品标题；按同页正常商品的主品类补一个品类提示，
    // 避免这些真实在售的低价被归到「其他」而漏算。
    const categoryCounts = new Map();
    for (const item of items) {
      if (item.recommend) continue;
      const key = detectItemCategory(item.title || '');
      if (key) categoryCounts.set(key, (categoryCounts.get(key) || 0) + 1);
    }
    let dominantCategory = '';
    for (const [key, count] of categoryCounts) {
      if (!dominantCategory || count > (categoryCounts.get(dominantCategory) || 0)) dominantCategory = key;
    }
    for (let index = 0; index < items.length; index++) {
      const item = items[index];
      rawItems.push({
        id: `${platform}-${index}`,
        platform,
        title: item.title,
        price: item.price,
        mall: item.shop || (platform === 'taobao' ? '淘宝 / 天猫' : '京东'),
        shopRating: item.shopRating ?? null,
        shopReviews: item.shopReviews ?? null,
        link: item.link || '',
        img: item.img || '',
        ended: false,
        time: '',
        tags: [],
        priceText: `¥${item.price}`,
        priceNote: '',
        categoryHint: item.recommend && dominantCategory ? dominantCategory : undefined,
      });
    }
  }
  const links = {
    taobao: captures.taobao?.url || SEARCH_URL.taobao(query),
    jd: captures.jd?.url || SEARCH_URL.jd(query),
  };
  const analysis = analyzeQuery(query);
  if (!analysis.raw) throw new Error('搜索词为空，无法比价');
  const filtered = filterRawItems(rawItems, rawFilters);
  const data = buildComparison(analysis, filtered.items, {
    name: '浏览器页面实时读取（淘宝 / 京东）',
    short: '页面读取',
    url: '',
    note: '数据来自你浏览器里打开的淘宝 / 天猫与京东搜索结果页，仅代表当时页面展示价，以结算页为准。',
    links,
    pagesScanned: 2,
    totalParsed: rawItems.length,
    queriesUsed: [query],
    partial: false,
    fallbackUsed: false,
  });
  if (filtered.active) {
    data.filters = filtered.filters;
    data.notes = [`已应用筛选：${filtered.desc}（命中 ${filtered.kept}/${filtered.total} 条页面报价）。`, ...(data.notes || [])];
    if (data.verdict?.kind === 'none' && filtered.excluded > 0) {
      data.verdict.subline = '当前筛选条件下没有符合条件的报价，试试放宽或清空筛选。';
      data.verdict.basisDetail = '当前筛选条件下没有符合条件的报价。';
      data.verdict.headline = '筛选后无报价';
    }
  }
  return data;
}

async function finalizeRun(runId, payload) {
  const filters = await getFilters();
  return updateSession((current) => {
    if (current.runId !== runId) return current;
    const captures = payload.captures;
    const steps = {
      taobao: stepFromCapture(captures.taobao),
      jd: stepFromCapture(captures.jd),
    };
    if (!isUsableCapture(captures.taobao) || !isUsableCapture(captures.jd)) {
      return { ...current, ...payload, captures, steps, status: 'blocked', result: null, error: null };
    }
    let result = null;
    let error = null;
    try {
      result = buildResult(payload.query, captures, filters);
    } catch (err) {
      error = msgOf(err) || '比价计算失败';
    }
    return { ...current, ...payload, captures, steps, result, error, status: error ? 'error' : 'done' };
  });
}

/* ---------------- 关键词提取 ---------------- */

const GENERIC_TOKENS = new Set([
  '男士', '女士', '男款', '女款', '男装', '女装', '儿童', '孩子', '学生', '夏季', '冬季', '春季', '秋季', '春秋', '新款', '正品', '官方',
  '旗舰', '包邮', '特价', '爆款', '热卖', '同款', '新品', '预售', '直播', '秒杀', '券后', '补贴', '百亿', '礼物', '礼品', '实用',
  '休闲', '商务', '时尚', '百搭', '高档', '高级', '加厚', '加绒', '保暖', '男女', '通用', '可爱', '创意', '生日', '装饰', '摆件',
]);

function stripTitle(title) {
  return String(title || '')
    .replace(/[【\[（(][^】\]）)]{0,24}[】\]）)]/g, ' ')
    .replace(/[¥￥]\s*\d[\d.,]*/g, ' ')
    .replace(/[\s\u3000]+/g, '');
}

function cjkOnly(text) {
  return String(text || '').replace(/[^\u4e00-\u9fff]/g, '');
}

export function deriveKeyword(titles) {
  const list = (titles || []).map(stripTitle).filter((t) => t.length >= 4).slice(0, 4);
  if (!list.length) return '';
  const analysis = analyzeQuery(list[0]);
  const brand = analysis.brand?.name || '';
  const category = analysis.category?.keyword || '';
  const excludeWords = new Set([
    brand, category, analysis.category?.label || '',
    ...(analysis.category?.query || []),
    ...GENERIC_TOKENS,
  ].filter(Boolean).map((w) => w.toLowerCase()));

  const isExcluded = (gram) => {
    if (GENERIC_TOKENS.has(gram)) return true;
    for (const word of excludeWords) {
      if (word && word.length >= 2 && (word.includes(gram) || gram.includes(word))) return true;
    }
    return false;
  };

  const sample = list.slice(0, 3).map(cjkOnly).filter((t) => t.length >= 3);
  const counts = new Map();
  const firstPos = new Map();
  for (const title of sample) {
    const seenHere = new Set();
    for (let n = 2; n <= 3; n++) {
      for (let i = 0; i + n <= title.length; i++) {
        const gram = title.slice(i, i + n);
        if (isExcluded(gram)) continue;
        if (!seenHere.has(gram)) {
          seenHere.add(gram);
          counts.set(gram, (counts.get(gram) || 0) + 1);
          if (!firstPos.has(gram)) firstPos.set(gram, i);
        }
      }
    }
  }
  let best = '';
  let bestScore = -1;
  for (const [gram, count] of counts) {
    if (count < 2) continue;
    const score = count * 100 + gram.length * 12 - Math.min(firstPos.get(gram) || 0, 20);
    if (score > bestScore || (score === bestScore && gram.length > best.length)) {
      best = gram;
      bestScore = score;
    }
  }
  const parts = [brand, best, category].filter(Boolean);
  if (parts.length) {
    const seen = new Set();
    return parts.filter((p) => { const k = p.toLowerCase(); if (seen.has(k)) return false; seen.add(k); return true; }).join(' ').slice(0, 24);
  }
  const fallback = list[0].replace(/[^\u4e00-\u9fffA-Za-z0-9]/g, '').slice(0, 12);
  return fallback;
}

/* ---------------- 对外流程 ---------------- */

async function runKeywordSearch(rawQuery) {
  const query = cleanQuery(rawQuery);
  if (!query) return { ok: false, error: '请先输入商品名称' };
  const runId = ++runSeq;
  const previous = await getSession();
  await closeOwnedTabs(previous);
  await updateSession(() => ({
    runId,
    mode: 'keyword',
    query,
    jdKeyword: query,
    status: 'running',
    createdAt: Date.now(),
    result: null,
    error: null,
    captures: {},
    steps: {
      taobao: { status: 'loading', message: '正在打开淘宝搜索…' },
      jd: { status: 'loading', message: '正在打开京东搜索…' },
    },
  }));
  const [taobaoRaw, jdRaw] = await Promise.all([
    openAndCapture('taobao', query),
    openAndCapture('jd', query),
  ]);
  if (runId !== runSeq) return { ok: false, stale: true };
  const captures = {
    taobao: normalizeCapture('taobao', taobaoRaw, true),
    jd: normalizeCapture('jd', jdRaw, true),
  };
  const final = await finalizeRun(runId, { mode: 'keyword', query, jdKeyword: query, captures });
  return { ok: true, status: final?.status || 'unknown' };
}

async function readCurrentTaobaoTab() {
  let tab = null;
  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    tab = tabs && tabs[0];
  } catch { tab = null; }
  if (!tab || !tab.id) return { ok: false, error: '没有找到当前标签页，请切到淘宝搜索结果页再试' };
  const url = tab.url || '';
  let host = '';
  try { host = new URL(url).hostname; } catch { host = ''; }
  if (!/(^|\.)(taobao|tmall)\.com$/i.test(host)) {
    return { ok: false, error: '请先切到淘宝 / 天猫的搜索结果页（拍立淘或关键词搜索），再回来点“读取当前淘宝页”。' };
  }
  const runId = ++runSeq;
  const capture = await captureTab('taobao', tab.id);
  capture.tabId = tab.id;
  capture.url = capture.url || url;
  const normalized = normalizeCapture('taobao', capture, false);
  if (normalized.state === 'unknown' && /^https?:\/\/(www\.)?taobao\.com\/?(\?.*)?$/i.test(url)) {
    normalized.reason = '当前是淘宝首页，请先用搜索框或拍立淘进入结果页，再回来读取';
  }
  if (normalized.state !== 'results') {
    const steps = { taobao: stepFromCapture(normalized), jd: { status: 'idle', message: '等待读取京东' } };
    await updateSession(() => ({
      runId, mode: 'image', query: '', jdKeyword: '', status: 'blocked', createdAt: Date.now(),
      captures: { taobao: normalized }, steps, result: null, error: null,
    }));
    return { ok: false, sessionChanged: true, error: normalized.reason || '没有从当前淘宝页读到商品，请确认停留在搜索结果页' };
  }
  const keyword = deriveKeyword(normalized.items.map((item) => item.title));
  await updateSession(() => ({
    runId, mode: 'image', query: keyword, jdKeyword: keyword, status: 'taobao_ready', createdAt: Date.now(),
    captures: { taobao: normalized },
    steps: { taobao: stepFromCapture(normalized), jd: { status: 'idle', message: '确认搜索词后搜京东' } },
    result: null, error: null,
  }));
  return { ok: true, keyword, count: normalized.count };
}

async function runJdFromTaobao(rawKeyword) {
  const keyword = cleanQuery(rawKeyword);
  if (!keyword) return { ok: false, error: '请填写要在京东搜索的关键词' };
  const current = await getSession();
  const taobao = current?.captures?.taobao;
  if (!taobao || taobao.state !== 'results' || !taobao.items?.length) {
    return { ok: false, error: '淘宝结果页还没读取成功，请先回到淘宝页点“读取当前淘宝页”。' };
  }
  const runId = ++runSeq;
  if (current.captures?.jd?.owned && current.captures.jd.tabId) {
    try { await chrome.tabs.remove(current.captures.jd.tabId); } catch { /* ignore */ }
  }
  await updateSession((session) => ({
    ...session,
    runId,
    mode: 'image',
    query: keyword,
    jdKeyword: keyword,
    status: 'running',
    result: null,
    error: null,
    captures: { taobao, jd: null },
    steps: { taobao: stepFromCapture(taobao), jd: { status: 'loading', message: '正在打开京东搜索…' } },
  }));
  const jdRaw = await openAndCapture('jd', keyword);
  if (runId !== runSeq) return { ok: false, stale: true };
  const jd = normalizeCapture('jd', jdRaw, true);
  const final = await finalizeRun(runId, { mode: 'image', query: keyword, jdKeyword: keyword, captures: { taobao, jd } });
  return { ok: true, status: final?.status || 'unknown' };
}

async function recapturePlatform(platform) {
  if (!['taobao', 'jd'].includes(platform)) return { ok: false, error: '平台参数无效' };
  const current = await getSession();
  if (!current) return { ok: false, error: '没有可以重试的比价任务' };
  const runId = ++runSeq;
  const existing = current.captures?.[platform];
  await updateSession((session) => ({
    ...session,
    runId,
    error: null,
    steps: {
      ...session.steps,
      [platform]: { ...(session.steps?.[platform] || {}), status: 'loading', message: `正在重新读取${PLATFORM_LABEL[platform]}页面…` },
    },
  }));

  let capture = null;
  if (existing?.tabId) {
    try {
      const tab = await chrome.tabs.get(existing.tabId);
      capture = await captureTab(platform, existing.tabId);
      if (['login', 'verify', 'unknown'].includes(capture.state)) {
        await chrome.tabs.reload(existing.tabId);
        const loaded = await waitTabComplete(existing.tabId, 22000);
        if (loaded) capture = await captureTab(platform, existing.tabId);
      }
      capture.tabId = existing.tabId;
      capture.url = capture.url || tab.url || existing.url;
    } catch { capture = null; }
  }
  if (!capture) {
    const query = platform === 'jd' ? (current.jdKeyword || current.query) : current.query;
    if (!query) return { ok: false, error: '搜索词为空，请重新开始比价' };
    capture = await openAndCapture(platform, query);
  }
  if (runId !== runSeq) return { ok: false, stale: true };
  const normalized = normalizeCapture(platform, capture, existing?.owned ?? true);
  const taobao = platform === 'taobao' ? normalized : current.captures?.taobao;
  const jd = platform === 'jd' ? normalized : current.captures?.jd;

  if (platform === 'taobao' && current.mode === 'image' && (!jd || !jd.tabId)) {
    const keyword = normalized.state === 'results' ? deriveKeyword(normalized.items.map((item) => item.title)) : '';
    const final = await updateSession((session) => {
      if (session.runId !== runId) return session;
      return {
        ...session,
        mode: 'image',
        query: keyword || session.query,
        jdKeyword: keyword || session.jdKeyword,
        captures: { taobao: normalized, jd: null },
        steps: { taobao: stepFromCapture(normalized), jd: { status: 'idle', message: '确认搜索词后搜京东' } },
        result: null,
        status: normalized.state === 'results' ? 'taobao_ready' : 'blocked',
        error: null,
      };
    });
    return { ok: true, status: final?.status || 'unknown' };
  }

  const final = await finalizeRun(runId, {
    mode: current.mode,
    query: current.query,
    jdKeyword: current.jdKeyword,
    captures: { taobao, jd },
  });
  return { ok: true, status: final?.status || 'unknown' };
}

async function setFilters(rawFilters) {
  const filters = normalizeFilters(rawFilters);
  await chrome.storage.local.set({ [FILTER_KEY]: filters });
  const current = await getSession();
  if (!current) return { ok: true, session: null, filters };
  if (!current.result || !isUsableCapture(current.captures?.taobao) || !isUsableCapture(current.captures?.jd)) {
    return { ok: true, session: current, filters };
  }
  let rebuildError = null;
  const updated = await updateSession((session) => {
    if (!session) return session;
    try {
      const result = buildResult(session.query, session.captures, filters);
      return { ...session, result, error: null, status: 'done' };
    } catch (err) {
      rebuildError = msgOf(err) || '筛选计算失败';
      return { ...session, error: rebuildError, status: 'error' };
    }
  });
  return { ok: !rebuildError, error: rebuildError || undefined, session: updated, filters };
}

async function focusTab(platform) {
  const current = await getSession();
  const tabId = current?.captures?.[platform]?.tabId || current?.steps?.[platform]?.tabId;
  if (!tabId) return { ok: false, error: `还没有${PLATFORM_LABEL[platform] || ''}页面，先搜一次` };
  try {
    const tab = await chrome.tabs.get(tabId);
    await chrome.tabs.update(tabId, { active: true });
    if (tab.windowId) await chrome.windows.update(tab.windowId, { focused: true });
    return { ok: true };
  } catch {
    return { ok: false, error: '对应的标签页已经关闭，请重新读取' };
  }
}

async function resetSession() {
  runSeq++;
  const current = await getSession();
  await closeOwnedTabs(current);
  await updateSession(() => null);
  return { ok: true };
}

globalThis.__jiaocha = {
  deriveKeyword,
  runKeywordSearch,
  readCurrentTaobaoTab,
  runJdFromTaobao,
  recapturePlatform,
  focusTab,
  resetSession,
  setFilters,
  buildResult,
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const handle = async () => {
    switch (message && message.type) {
      case 'JIAOCHA_RUN_KEYWORD': return runKeywordSearch(message.query);
      case 'JIAOCHA_READ_CURRENT_TAOBAO': return readCurrentTaobaoTab();
      case 'JIAOCHA_RUN_JD_FROM_TAOBAO': return runJdFromTaobao(message.keyword);
      case 'JIAOCHA_RECAPTURE': return recapturePlatform(message.platform);
      case 'JIAOCHA_FOCUS_TAB': return focusTab(message.platform);
      case 'JIAOCHA_RESET': return resetSession();
      case 'JIAOCHA_SET_FILTERS': return setFilters(message.filters);
      case 'JIAOCHA_GET_SESSION': {
        const [session, filters] = await Promise.all([getSession(), getFilters()]);
        return { ok: true, session, filters };
      }
      default: return { ok: false, error: '未知操作' };
    }
  };
  handle().then(sendResponse).catch((error) => sendResponse({ ok: false, error: msgOf(error) }));
  return true;
});
