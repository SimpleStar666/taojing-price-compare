import { errorHTML, esc, fmtPrice, loadingHTML, resultsHTML } from '/render.js';

const $ = (sel, root = document) => root.querySelector(sel);
const HISTORY_KEY = 'jiacha_recent_v1';
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/bmp'];
const MAX_BYTES = 8 * 1024 * 1024;
const BASE_TITLE = '价差 · 同一件，哪边更低？';

const state = {
  view: 'hero',
  query: '',
  result: null,
  recognition: null,
  imagePreview: null,
  imageFilename: '',
  showHintForm: false,
  showOther: false,
  expanded: { taobao: false, jd: false },
  featured: null,
  abort: null,
  requestId: 0,
  loadingTimer: null,
  toastTimer: null,
  scan: { token: 0, active: false, startedAt: 0, dataUrl: '', filename: '', hint: '' },
  scanTimer: null,
  dragDepth: 0,
};

const els = {};

function cacheEls() {
  const ids = [
    'siteHeader', 'brandLink', 'livePill', 'methodBtn', 'sourceBtn', 'heroView', 'heroForm', 'heroInput', 'heroSubmit',
    'heroUploadBtn', 'exampleList', 'recentRow', 'sampleTicket', 'ticketKicker', 'ticketSeal', 'ticketHeadline',
    'ticketPrices', 'ticketTb', 'ticketJd', 'ticketCta', 'resultView', 'resultContent', 'infoDialog', 'infoMethod',
    'infoSource', 'dialogClose', 'fileInput', 'dragOverlay', 'scanOverlay', 'scanCancel', 'scanImg', 'scanTitle',
    'scanSub', 'scanSteps', 'scanError', 'scanErrorMsg', 'scanRetry', 'scanManual', 'toast', 'liveRegion', 'footerYear',
  ];
  for (const id of ids) els[id] = document.getElementById(id);
}

function ui() {
  return { showHintForm: state.showHintForm, showOther: state.showOther, expanded: state.expanded };
}

function toast(message) {
  els.toast.textContent = message;
  els.toast.classList.add('is-show');
  clearTimeout(state.toastTimer);
  state.toastTimer = setTimeout(() => els.toast.classList.remove('is-show'), 3200);
}

function announce(message) {
  els.liveRegion.textContent = '';
  setTimeout(() => { els.liveRegion.textContent = message; }, 40);
}

function syncModalClass() {
  document.body.classList.toggle('modal-open', Boolean(els.infoDialog.open || state.scan.active || !els.scanOverlay.hidden));
}

/* ---------- 最近搜索 ---------- */

function readHistory() {
  try {
    const arr = JSON.parse(localStorage.getItem(HISTORY_KEY) || '[]');
    return Array.isArray(arr) ? arr.filter((x) => x && typeof x.q === 'string' && x.q.trim()).slice(0, 6) : [];
  } catch { return []; }
}

function writeHistory(list) {
  try { localStorage.setItem(HISTORY_KEY, JSON.stringify(list.slice(0, 6))); } catch { /* ignore */ }
}

function rememberSearch(q, via) {
  const key = q.toLowerCase().replace(/\s+/g, ' ').trim();
  const list = readHistory().filter((x) => x.q.toLowerCase().replace(/\s+/g, ' ').trim() !== key);
  list.unshift({ q, at: Date.now(), via: via || 'text' });
  writeHistory(list);
  renderRecent();
}

function renderRecent() {
  if (!els.recentRow) return;
  const list = readHistory();
  if (!list.length) {
    els.recentRow.hidden = true;
    els.recentRow.innerHTML = '';
    return;
  }
  els.recentRow.hidden = false;
  els.recentRow.innerHTML = `<span class="recent-label">最近</span>${list.map((x) => `<button type="button" class="recent-item" data-recent="${esc(x.q)}">${esc(x.q)}</button>`).join('')}<button type="button" class="recent-clear" data-action="clear-recent">清空</button>`;
}

/* ---------- 首页实时样本票 ---------- */

function renderTicket(featured) {
  if (!featured) {
    els.ticketKicker.textContent = 'PRICE LEDGER · 比价样本';
    els.ticketHeadline.textContent = '同一件，哪边更低';
    els.ticketSeal.textContent = '比';
    els.ticketPrices.hidden = true;
    els.ticketCta.textContent = '输入商品名，开始比价';
    els.sampleTicket.dataset.q = '';
    els.sampleTicket.setAttribute('aria-label', '输入商品名，开始比价');
    return;
  }
  const v = featured.verdict || {};
  const tbLow = featured.platforms?.taobao?.low;
  const jdLow = featured.platforms?.jd?.low;
  els.ticketKicker.textContent = `此刻样本 · ${featured.query}`;
  els.ticketHeadline.textContent = v.headline || '同一件，哪边更低';
  els.ticketSeal.textContent = v.kind === 'winner' ? '低' : v.kind === 'tie' ? '平' : '价';
  els.ticketTb.textContent = tbLow !== null && tbLow !== undefined ? `¥${fmtPrice(tbLow)}` : '—';
  els.ticketJd.textContent = jdLow !== null && jdLow !== undefined ? `¥${fmtPrice(jdLow)}` : '—';
  const tbWrap = els.ticketTb.closest('.ticket-price');
  const jdWrap = els.ticketJd.closest('.ticket-price');
  if (tbWrap) tbWrap.classList.toggle('is-low', (v.kind === 'winner' && v.cheaper === 'taobao') || v.kind === 'tie');
  if (jdWrap) jdWrap.classList.toggle('is-low', (v.kind === 'winner' && v.cheaper === 'jd') || v.kind === 'tie');
  els.ticketPrices.hidden = false;
  els.ticketCta.textContent = '查看这单比价';
  els.sampleTicket.dataset.q = featured.query;
  els.sampleTicket.setAttribute('aria-label', `查看实时样本：${featured.query}，${v.headline || ''}`);
}

async function loadFeatured() {
  els.sampleTicket.classList.add('is-loading');
  try {
    const res = await fetch('/api/featured', { headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (data && data.ok && data.featured) {
      state.featured = data.featured;
      renderTicket(data.featured);
    } else {
      renderTicket(null);
    }
  } catch {
    renderTicket(null);
  } finally {
    els.sampleTicket.classList.remove('is-loading');
  }
}

async function checkHealth() {
  try {
    const res = await fetch('/api/health', { headers: { Accept: 'application/json' } });
    const data = await res.json();
    if (!data || !data.ok) throw new Error('offline');
  } catch {
    els.livePill.classList.add('is-offline');
    els.livePill.title = '比价服务暂时未连接，请确认本地服务正在运行';
    const label = els.livePill.querySelector('span');
    if (label) label.textContent = '服务未连接';
  }
}

/* ---------- 视图切换与搜索 ---------- */

function focusSearch() {
  if (!els.heroView.hidden) {
    els.heroInput.focus();
    els.heroInput.select();
    return;
  }
  const input = $('.result-mast-right input[name="q"]', els.resultContent);
  if (input) {
    input.focus();
    input.select();
    return;
  }
  goHome({ push: true, keepQuery: true, focus: true });
}

function goHome({ push = true, keepQuery = true, focus = false } = {}) {
  if (state.abort) state.abort.abort();
  state.requestId++;
  stopLoadingSteps();
  closeScan();
  closeDialog();
  state.view = 'hero';
  state.result = null;
  state.recognition = null;
  state.imagePreview = null;
  state.imageFilename = '';
  state.showHintForm = false;
  state.showOther = false;
  state.expanded = { taobao: false, jd: false };
  els.heroView.hidden = false;
  els.resultView.hidden = true;
  els.resultContent.innerHTML = '';
  document.body.classList.remove('has-results', 'is-loading');
  els.heroInput.value = keepQuery ? (state.query || '') : '';
  document.title = BASE_TITLE;
  if (push && location.search) history.pushState({}, '', location.pathname);
  window.scrollTo({ top: 0, behavior: 'auto' });
  renderRecent();
  if (focus) setTimeout(() => { els.heroInput.focus({ preventScroll: true }); els.heroInput.select(); }, 50);
}

function showResultShell() {
  els.heroView.hidden = true;
  els.resultView.hidden = false;
  document.body.classList.add('has-results');
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function setLoadingStep(step) {
  els.resultContent.querySelectorAll('.loading-step').forEach((el) => {
    const n = Number(el.dataset.step);
    el.classList.toggle('is-active', n === step);
    el.classList.toggle('is-done', n < step);
  });
}

function startLoadingSteps() {
  stopLoadingSteps();
  let step = 0;
  state.loadingTimer = setInterval(() => {
    step = Math.min(3, step + 1);
    setLoadingStep(step);
    if (step >= 3) stopLoadingSteps();
  }, 900);
}

function stopLoadingSteps() {
  if (state.loadingTimer) {
    clearInterval(state.loadingTimer);
    state.loadingTimer = null;
  }
}

async function runCompare(rawQuery, opts = {}) {
  const q = String(rawQuery || '').replace(/\s+/g, ' ').trim();
  if (!q) {
    toast('先输入一件商品，比如 森马 衬衫');
    if (!els.heroView.hidden) {
      els.heroForm.classList.remove('is-shaking');
      void els.heroForm.offsetWidth;
      els.heroForm.classList.add('is-shaking');
      els.heroInput.focus();
    }
    return;
  }
  if (q.length > 60) {
    toast('商品名称请控制在 60 个字以内');
    return;
  }
  const { refresh = false, via = 'text', recognition = null, imagePreview = null, push = true } = opts;
  state.query = q;
  state.recognition = recognition;
  state.imagePreview = imagePreview;
  state.showHintForm = false;
  state.showOther = false;
  state.expanded = { taobao: false, jd: false };
  if (state.abort) state.abort.abort();
  const controller = new AbortController();
  state.abort = controller;
  const requestId = ++state.requestId;

  if (push) {
    const target = `${location.pathname}?q=${encodeURIComponent(q)}`;
    if (`${location.pathname}${location.search}` !== target) history.pushState({ q }, '', target);
  }

  showResultShell();
  state.view = 'loading';
  els.resultContent.innerHTML = loadingHTML(q, state.recognition, state.imagePreview);
  startLoadingSteps();
  announce(`正在为「${q}」现场取数`);
  if (state.recognition) document.title = `识别为「${q}」· 正在比价 | 价差`;

  try {
    const res = await fetch(`/api/compare?q=${encodeURIComponent(q)}${refresh ? '&refresh=1' : ''}`, {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    let data = null;
    try { data = await res.json(); } catch { throw new Error('比价服务返回了无法解析的数据'); }
    if (requestId !== state.requestId) return;
    if (!res.ok || !data || !data.ok) throw new Error(data?.error || `请求失败（${res.status}）`);
    stopLoadingSteps();
    state.result = data;
    state.view = 'results';
    rememberSearch(q, via);
    paintResult();
    document.title = `${data.verdict.headline} · ${q} | 价差`;
    announce(`比价完成：${data.verdict.headline}。${data.verdict.basisLabel || ''}`);
  } catch (err) {
    if (err?.name === 'AbortError' || requestId !== state.requestId) return;
    stopLoadingSteps();
    state.result = null;
    state.view = 'error';
    els.resultContent.innerHTML = errorHTML(q, err?.message || '网络开小差了，请稍后再试', { recognition: state.recognition, imagePreview: state.imagePreview });
    document.title = `比价中断 · ${q} | 价差`;
    announce('比价中断，请稍后重试');
  }
}

function paintResult() {
  if (!state.result) return;
  els.resultContent.innerHTML = resultsHTML(state.result, { recognition: state.recognition, imagePreview: state.imagePreview }, ui());
}

/* ---------- 图片上传与识别 ---------- */

function openFilePicker() {
  els.fileInput.value = '';
  els.fileInput.click();
}

function handleFile(file) {
  if (!file) return;
  if (!ALLOWED_TYPES.includes(file.type)) {
    toast('请上传 JPG、PNG、WebP 或 BMP 图片');
    return;
  }
  if (file.size > MAX_BYTES) {
    toast('图片请控制在 8MB 以内');
    return;
  }
  const reader = new FileReader();
  reader.onerror = () => toast('这张图片读取失败，请换一张');
  reader.onload = () => {
    const dataUrl = String(reader.result || '');
    if (!dataUrl.startsWith('data:image/')) {
      toast('这张图片读取失败，请换一张');
      return;
    }
    state.imageFilename = file.name || '';
    openScan(dataUrl, file.name || '');
  };
  reader.readAsDataURL(file);
}

function setScanStep(step) {
  els.scanSteps.querySelectorAll('li').forEach((li) => {
    const i = Number(li.dataset.step);
    li.classList.toggle('is-done', i < step);
    li.classList.toggle('is-active', i === step);
  });
}

function stopScanTimer() {
  if (state.scanTimer) {
    clearInterval(state.scanTimer);
    state.scanTimer = null;
  }
}

function closeScan() {
  state.scan.token++;
  state.scan.active = false;
  stopScanTimer();
  els.scanOverlay.hidden = true;
  syncModalClass();
}

function openScan(dataUrl, filename, hint = '') {
  state.scan.token++;
  const token = state.scan.token;
  state.scan.active = true;
  state.scan.startedAt = Date.now();
  state.scan.dataUrl = dataUrl;
  state.scan.filename = filename || '';
  state.scan.hint = hint || '';
  els.scanImg.src = dataUrl;
  els.scanError.hidden = true;
  els.scanTitle.textContent = '正在看这张图…';
  els.scanSub.textContent = '先读图里的文字，再认商品品类，通常需要几秒。';
  setScanStep(0);
  els.scanOverlay.hidden = false;
  syncModalClass();
  stopScanTimer();
  state.scanTimer = setInterval(() => {
    if (!state.scan.active) return;
    const n = Math.min(2, Math.floor((Date.now() - state.scan.startedAt) / 950));
    setScanStep(n);
  }, 180);
  recognizeAndCompare(dataUrl, hint, filename, token);
}

async function callRecognize(image, hint, filename) {
  let res;
  try {
    res = await fetch('/api/recognize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image, hint: hint || '', filename: filename || '' }),
    });
  } catch {
    throw new Error('连不上识别服务，请确认本地服务正在运行');
  }
  let data = null;
  try { data = await res.json(); } catch { throw new Error('识别服务返回异常，请稍后再试'); }
  if (!res.ok || !data || data.ok === false) throw new Error(data?.error || '图片识别失败，请稍后再试');
  return data;
}

async function recognizeAndCompare(dataUrl, hint, filename, token) {
  try {
    const rec = await callRecognize(dataUrl, hint, filename);
    if (token !== state.scan.token) return;
    if (!rec || !rec.query) throw new Error('没有从图里认出商品关键词，试试手动输入商品名');
    state.scan.active = false;
    stopScanTimer();
    els.scanOverlay.hidden = true;
    syncModalClass();
    state.imagePreview = dataUrl;
    state.imageFilename = filename || '';
    await runCompare(rec.query, { via: 'image', recognition: rec, imagePreview: dataUrl, push: true });
  } catch (err) {
    if (token !== state.scan.token) return;
    state.scan.active = false;
    stopScanTimer();
    els.scanTitle.textContent = '这张图没认出来';
    els.scanSub.textContent = '可以重试一次，或直接手动输入商品名。';
    els.scanErrorMsg.textContent = err?.message || '图片识别失败，请稍后再试';
    els.scanError.hidden = false;
    els.scanSteps.querySelectorAll('li').forEach((li) => li.classList.remove('is-active', 'is-done'));
  }
}

async function refineByHint(rawHint) {
  const hint = String(rawHint || '').trim();
  if (!hint) {
    toast('写上品牌或款号，比如「森马」');
    return;
  }
  if (!state.imagePreview) {
    toast('原图已失效，请重新上传一张图片');
    return;
  }
  const form = $('[data-hint-form]', els.resultContent);
  const btn = form?.querySelector('button[type="submit"]');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '识别中…';
  }
  try {
    const rec = await callRecognize(state.imagePreview, hint, state.imageFilename);
    if (!rec || !rec.query) throw new Error('还是没认出来，换个更明确的品牌或款号试试');
    await runCompare(rec.query, { via: 'image', recognition: rec, imagePreview: state.imagePreview, push: true });
  } catch (err) {
    toast(err?.message || '重新识别失败，请稍后再试');
    if (btn) {
      btn.disabled = false;
      btn.textContent = '重新识别';
    }
  }
}

/* ---------- 结果页交互 ---------- */

function onResultClick(event) {
  const btn = event.target.closest('[data-action]');
  if (!btn || !els.resultContent.contains(btn)) return;
  const action = btn.dataset.action;

  if (action === 'retry') {
    runCompare(state.query, { refresh: true, via: 'retry', recognition: state.recognition, imagePreview: state.imagePreview, push: false });
  } else if (action === 'back-home') {
    goHome({ push: true, keepQuery: true, focus: true });
  } else if (action === 'refresh') {
    const q = state.result?.query || state.query;
    runCompare(q, { refresh: true, via: 'refresh', recognition: state.recognition, imagePreview: state.imagePreview, push: false });
  } else if (action === 'upload') {
    openFilePicker();
  } else if (action === 'expand-platform') {
    const key = btn.dataset.platform;
    state.expanded[key] = !state.expanded[key];
    const col = btn.closest('.offer-col');
    if (col) col.classList.toggle('is-expanded', state.expanded[key]);
    btn.setAttribute('aria-expanded', String(state.expanded[key]));
    const label = btn.querySelector('span');
    const totalShown = state.result?.platforms?.[key]?.offers?.length || 0;
    if (label) label.textContent = state.expanded[key] ? '收起' : `展开其余 ${Math.max(0, totalShown - 4)} 条报价`;
  } else if (action === 'toggle-other' || action === 'open-other') {
    const block = $('#otherBlock', els.resultContent);
    if (!block) return;
    state.showOther = action === 'open-other' ? true : !state.showOther;
    block.classList.toggle('is-open', state.showOther);
    const panel = $('#otherPanel', block);
    const toggle = $('.other-toggle', block);
    if (panel) panel.hidden = !state.showOther;
    if (toggle) toggle.setAttribute('aria-expanded', String(state.showOther));
    if (action === 'open-other' && state.showOther) {
      requestAnimationFrame(() => block.scrollIntoView({ behavior: 'smooth', block: 'center' }));
    }
  } else if (action === 'toggle-hint') {
    state.showHintForm = !state.showHintForm;
    paintResult();
    if (state.showHintForm) {
      const input = $('[data-hint-form] input', els.resultContent);
      if (input) {
        input.focus({ preventScroll: true });
        input.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  } else if (action === 'use-code') {
    const code = btn.dataset.code || state.recognition?.modelCode || '';
    if (!code) return;
    const brand = state.recognition?.brand || state.result?.analysis?.brand?.name || '';
    const target = [brand, code].filter(Boolean).join(' ').trim();
    runCompare(target, { via: 'image', recognition: state.recognition, imagePreview: state.imagePreview, push: true });
  } else if (action === 'suggest') {
    const q = btn.dataset.q || '';
    if (!q) return;
    els.heroInput.value = q;
    runCompare(q, { via: 'suggestion' });
  }
}

function onResultSubmit(event) {
  const form = event.target;
  if (!form || !(form instanceof HTMLFormElement)) return;
  if (form.matches('[data-search-form]')) {
    event.preventDefault();
    const input = form.querySelector('input[name="q"]');
    runCompare(input?.value || '', { via: 'text' });
  } else if (form.matches('[data-hint-form]')) {
    event.preventDefault();
    const input = form.querySelector('input[name="hint"]');
    refineByHint(input?.value || '');
  }
}

/* ---------- 弹窗 ---------- */

function openDialog(sectionId) {
  if (!els.infoDialog.open) els.infoDialog.showModal();
  syncModalClass();
  const target = document.getElementById(sectionId);
  if (target) {
    requestAnimationFrame(() => target.scrollIntoView({ block: 'start', behavior: 'smooth' }));
  }
}

function closeDialog() {
  if (els.infoDialog.open) els.infoDialog.close();
  syncModalClass();
}

/* ---------- 事件绑定 ---------- */

function bindEvents() {
  els.brandLink.addEventListener('click', (e) => {
    e.preventDefault();
    if (state.view === 'hero' && !location.search) {
      els.heroInput.value = '';
      window.scrollTo({ top: 0, behavior: 'smooth' });
      els.heroInput.focus({ preventScroll: true });
      return;
    }
    goHome({ push: true, keepQuery: false, focus: false });
  });

  els.heroForm.addEventListener('submit', (e) => {
    e.preventDefault();
    runCompare(els.heroInput.value, { via: 'text' });
  });

  els.heroUploadBtn.addEventListener('click', openFilePicker);

  els.exampleList.addEventListener('click', (e) => {
    const chip = e.target.closest('.example-chip');
    if (!chip) return;
    const q = chip.dataset.q || '';
    els.heroInput.value = q;
    runCompare(q, { via: 'example' });
  });

  els.recentRow.addEventListener('click', (e) => {
    const clear = e.target.closest('[data-action="clear-recent"]');
    if (clear) {
      writeHistory([]);
      renderRecent();
      return;
    }
    const item = e.target.closest('.recent-item');
    if (!item) return;
    const q = item.dataset.recent || '';
    els.heroInput.value = q;
    runCompare(q, { via: 'recent' });
  });

  els.sampleTicket.addEventListener('click', () => {
    const q = els.sampleTicket.dataset.q;
    if (q) {
      els.heroInput.value = q;
      runCompare(q, { via: 'example' });
    } else {
      focusSearch();
    }
  });

  els.resultContent.addEventListener('click', onResultClick);
  els.resultContent.addEventListener('submit', onResultSubmit);

  els.fileInput.addEventListener('change', () => {
    const file = els.fileInput.files?.[0];
    if (file) handleFile(file);
    els.fileInput.value = '';
  });

  els.scanCancel.addEventListener('click', closeScan);
  els.scanRetry.addEventListener('click', () => {
    if (state.scan.dataUrl) openScan(state.scan.dataUrl, state.scan.filename, state.scan.hint);
  });
  els.scanManual.addEventListener('click', () => {
    closeScan();
    focusSearch();
  });

  els.methodBtn.addEventListener('click', () => openDialog('infoMethod'));
  els.sourceBtn.addEventListener('click', () => openDialog('infoSource'));
  els.dialogClose.addEventListener('click', closeDialog);
  els.infoDialog.addEventListener('click', (e) => { if (e.target === els.infoDialog) closeDialog(); });
  els.infoDialog.addEventListener('close', syncModalClass);

  window.addEventListener('popstate', () => {
    const q = new URLSearchParams(location.search).get('q');
    if (q && q.trim()) {
      runCompare(q.trim(), { push: false, via: 'history' });
    } else {
      goHome({ push: false, keepQuery: false, focus: false });
    }
  });

  // 图片加载失败时露出兜底标签
  document.addEventListener('error', (e) => {
    const target = e.target;
    if (target && target.tagName === 'IMG') {
      const wrap = target.closest('.thumb');
      if (wrap) wrap.classList.add('is-failed');
    }
  }, true);

  // 拖拽上传
  const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
  window.addEventListener('dragenter', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    state.dragDepth++;
    els.dragOverlay.hidden = false;
  });
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  });
  window.addEventListener('dragleave', (e) => {
    if (!hasFiles(e)) return;
    state.dragDepth = Math.max(0, state.dragDepth - 1);
    if (state.dragDepth === 0) els.dragOverlay.hidden = true;
  });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    state.dragDepth = 0;
    els.dragOverlay.hidden = true;
    const files = Array.from(e.dataTransfer?.files || []);
    const file = files.find((f) => f.type.startsWith('image/')) || files[0];
    if (file) handleFile(file);
    else toast('请拖入一张图片');
  });

  // 粘贴截图
  document.addEventListener('paste', (e) => {
    const items = Array.from(e.clipboardData?.items || []);
    const item = items.find((it) => it.kind === 'file' && it.type.startsWith('image/'));
    if (!item) return;
    const file = item.getAsFile();
    if (file) {
      e.preventDefault();
      handleFile(file);
    }
  });

  // 快捷键
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      focusSearch();
    }
  });
}

function init() {
  cacheEls();
  bindEvents();
  if (els.footerYear) els.footerYear.textContent = String(new Date().getFullYear());
  renderRecent();
  checkHealth();
  loadFeatured();
  const q = new URLSearchParams(location.search).get('q');
  if (q && q.trim()) {
    runCompare(q.trim(), { via: 'init', push: false });
  }
}

init();
