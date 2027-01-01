const OTHER_LIMIT = 12;

export function esc(value) {
  return String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

export function safeUrl(value) {
  const raw = String(value || '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw, location.origin);
    if (u.protocol === 'http:' || u.protocol === 'https:') return u.href;
  } catch { /* ignore */ }
  return '';
}

export function searchLinks(q) {
  const e = encodeURIComponent(q || '');
  return { taobao: `https://s.taobao.com/search?q=${e}`, jd: `https://search.jd.com/Search?keyword=${e}&enc=utf-8` };
}

export function fmtPrice(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '—';
  return Number(value).toFixed(2);
}

export function fmtDateTime(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
  const time = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });
  if (sameDay) return `今天 ${time}`;
  return `${d.getMonth() + 1}月${d.getDate()}日 ${time}`;
}

function truncate(text, max) {
  const str = String(text || '');
  return str.length > max ? `${str.slice(0, max - 1)}…` : str;
}

function thumbHTML(url, label, cls = '') {
  const u = safeUrl(url);
  const fallback = esc(String(label || '价').replace(/\s+/g, '').slice(0, 2) || '价');
  return `<span class="thumb ${cls} ${u ? '' : 'is-failed'}" data-label="${fallback}">${u ? `<img src="${esc(u)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ''}</span>`;
}

const FAIRNESS = {
  high: { bars: 3, label: '可比性 高' },
  medium: { bars: 2, label: '可比性 中' },
  low: { bars: 1, label: '可比性 低' },
  none: { bars: 0, label: '仅供参考' },
};

function fairnessHTML(level) {
  const meta = FAIRNESS[level] || FAIRNESS.medium;
  return `<span class="fairness" title="口径越具体，可比性越高"><i class="${meta.bars >= 1 ? 'on' : ''}"></i><i class="${meta.bars >= 2 ? 'on' : ''}"></i><i class="${meta.bars >= 3 ? 'on' : ''}"></i><span>${meta.label}</span></span>`;
}

function sealMiniText(v) {
  if (v.mode === 'model') return '同款';
  if (v.mode === 'subgroup') return '同属性';
  if (v.mode === 'category') return '同类';
  if (v.mode === 'related') return '相关';
  return '结论';
}

function verdictTitleHTML(v) {
  if (v.kind === 'winner') {
    const short = v.cheaper === 'taobao' ? '淘宝' : '京东';
    return `${short}<span class="hl-accent">更低</span>`;
  }
  if (v.kind === 'tie') return `两边<span class="hl-accent">同价</span>`;
  if (v.kind === 'single') return `${v.available === 'taobao' ? '淘宝' : '京东'}<span class="hl-accent">有货</span>`;
  return v.mode === 'model-missing' ? `没找到这个<span class="hl-accent">款号</span>` : `暂无可比<span class="hl-accent">报价</span>`;
}

function priceBlockHTML(platform, data, v) {
  const p = data.platforms[platform];
  const isLow = v.kind === 'winner' && v.cheaper === platform;
  const isTie = v.kind === 'tie';
  const isExpensive = v.kind === 'winner' && v.cheaper !== platform;
  const head = `<div class="price-block-head"><span class="plat-dot ${platform}" aria-hidden="true"></span><span class="price-plat">${esc(p.label)}</span>${isLow ? '<span class="tag-low">更低</span>' : ''}${isTie ? '<span class="tag-high">同价</span>' : ''}</div>`;
  if (!p.matched || p.low === null) {
    return `<div class="price-block is-missing">${head}<div class="price-num">—</div><p class="price-meta">暂未找到计入对比的同类报价</p></div>`;
  }
  const best = p.offers[0];
  const meta = [best?.mall, best?.attrSummary].filter(Boolean).join(' · ');
  return `<div class="price-block ${isLow || isTie ? 'is-cheap' : ''} ${isExpensive ? 'is-expensive' : ''}">${head}<div class="price-num"><span class="cur">¥</span>${fmtPrice(p.low)}</div><p class="price-meta">${esc(meta || '来源页面展示价')}</p></div>`;
}

function outsideLowsHTML(data) {
  const list = data.outsideLows || [];
  if (!list.length) return '';
  const parts = list.map((o) => {
    const short = o.platform === 'taobao' ? '淘宝 / 天猫' : '京东';
    return `<button type="button" class="outside-btn" data-action="open-other" data-platform="${esc(o.platform)}">${short} ¥${fmtPrice(o.price)}<em>${esc(o.attrSummary || '属性不同')}</em></button>`;
  }).join('<span aria-hidden="true"> · </span>');
  return `<div class="outside-note"><svg class="icon" aria-hidden="true"><use href="#i-info"/></svg><div><b>还有没算进对比的更低价：</b>${parts}<small>属性或品类不同，不参与上面的同口径结论；点开可看全部。</small></div></div>`;
}

function winnerVisualHTML(data, v) {
  let winKey = null;
  if (v.kind === 'winner') winKey = v.cheaper;
  else if (v.kind === 'tie') winKey = 'taobao';
  else if (v.kind === 'single') winKey = v.available;
  if (!winKey) return '';
  const p = data.platforms[winKey];
  const best = p.offers[0];
  if (!best) return '';
  const otherKey = winKey === 'taobao' ? 'jd' : 'taobao';
  const other = data.platforms[otherKey];
  const otherBest = other.offers[0];
  const bestLink = safeUrl(best.link) || safeUrl(data.links?.[winKey]) || searchLinks(data.query)[winKey];
  const flag = v.kind === 'single' ? `仅此一方 · ${p.short}` : v.kind === 'tie' ? `最低之一 · ${p.short}` : `胜出报价 · ${p.short}`;
  const eyebrow = v.kind === 'tie' ? '两边同价，这条是其中一边的最低价' : v.kind === 'single' ? '只找到这一边的可比报价' : '计入对比的最低价报价';
  let runner = '';
  if (otherBest) {
    const otherLink = safeUrl(otherBest.link) || safeUrl(data.links?.[otherKey]) || searchLinks(data.query)[otherKey];
    const label = v.kind === 'tie' ? `对照 · ${other.short}同价` : `对照 · ${other.short}最低 ¥${fmtPrice(other.low)}`;
    runner = `<a class="runner-up" href="${esc(otherLink)}" target="_blank" rel="noopener noreferrer nofollow">
      ${thumbHTML(otherBest.img, otherBest.attrSummary || otherBest.platformLabel, 'tiny')}
      <span class="runner-text"><small>${esc(label)}</small><b>${esc(otherBest.title)}</b></span>
      <span class="runner-price">¥${fmtPrice(otherBest.price)}</span>
    </a>`;
  } else if (v.kind === 'single') {
    runner = `<div class="runner-up" aria-label="另一边暂无可比报价">
      <span class="runner-text"><small>${esc(other.label)}</small><b>暂未找到计入对比的同类报价</b></span>
      <span class="runner-price">—</span>
    </div>`;
  }
  return `<figure class="winner-figure">
    <div class="winner-frame">
      <span class="winner-flag">${esc(flag)}</span>
      <span class="winner-mall">${esc(best.mall || best.platformLabel)}</span>
      ${thumbHTML(best.img, best.attrSummary || p.short, 'big')}
      <figcaption class="winner-caption">
        <p class="winner-eyebrow">${esc(eyebrow)}</p>
        <h3 class="winner-title">${esc(best.title)}</h3>
        <div class="winner-foot">
          <span class="winner-price"><small>¥</small>${fmtPrice(best.price)}</span>
          <a class="link-out" href="${esc(bestLink)}" target="_blank" rel="noopener noreferrer nofollow">查看报价<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
        </div>
      </figcaption>
    </div>
    ${runner}
  </figure>`;
}

function verdictHTML(data) {
  const v = data.verdict;
  if (v.kind === 'none') {
    const links = searchLinks(data.query);
    const taobaoLink = safeUrl(data.links?.taobao) || links.taobao;
    const jdLink = safeUrl(data.links?.jd) || links.jd;
    const suggestions = (data.suggestions || []).map((s) => `<button type="button" class="suggestion-chip" data-action="suggest" data-q="${esc(s)}">试试「${esc(s)}」</button>`).join('');
    const notes = (data.notes || []).length ? `<p class="none-tip">${data.notes.map((n) => `※ ${esc(n)}`).join('<br>')}</p>` : '';
    return `<section class="verdict is-none anim-up" aria-labelledby="verdictTitle">
      <div class="verdict-main">
        <div class="verdict-kicker"><span class="seal-mini">${sealMiniText(v)}</span>${v.basisLabel ? `<span class="basis-chip">${esc(v.basisLabel)}</span>` : ''}</div>
        <div class="verdict-head"><h2 class="verdict-title" id="verdictTitle">${verdictTitleHTML(v)}</h2></div>
        <p class="verdict-sub">${esc(v.subline || '')}</p>
        ${v.basisDetail ? `<p class="basis-detail">${esc(v.basisDetail)}</p>` : ''}
        <div class="none-actions">
          ${suggestions}
          <a class="btn-dark" href="${esc(taobaoLink)}" target="_blank" rel="noopener noreferrer">去淘宝 / 天猫搜「${esc(data.query)}」<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
          <a class="btn-outline" href="${esc(jdLink)}" target="_blank" rel="noopener noreferrer">去京东搜「${esc(data.query)}」<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
        </div>
        ${notes}
      </div>
    </section>`;
  }

  const stamp = v.kind === 'winner'
    ? `<span class="save-stamp" aria-label="比另一边省 ${v.savePct}%"><small>省</small><b>${v.savePct}%</b></span>`
    : v.kind === 'tie' ? '<span class="save-stamp is-tie" aria-label="两边同价"><b>同价</b></span>' : '';
  let sub = esc(v.subline || '');
  if (v.kind === 'winner') {
    const expShort = v.cheaper === 'taobao' ? '京东' : '淘宝';
    sub = `比${expShort}低 <strong>¥${fmtPrice(v.diff)}</strong><span>（省 ${v.savePct}%）</span>`;
  } else if (v.kind === 'tie') {
    sub = '两边同口径最低价打平';
  }
  const notes = (data.notes || []).slice(0, 3).map((n) => `<span>※ ${esc(n)}</span>`).join('');
  return `<section class="verdict anim-up" aria-labelledby="verdictTitle">
    <div class="verdict-main">
      <div class="verdict-kicker"><span class="seal-mini">${sealMiniText(v)}</span><span class="basis-chip">${esc(v.basisLabel)}</span>${fairnessHTML(v.fairness)}</div>
      <div class="verdict-head"><h2 class="verdict-title" id="verdictTitle">${verdictTitleHTML(v)}</h2>${stamp}</div>
      <p class="verdict-sub">${sub}</p>
      <div class="price-row">${priceBlockHTML('taobao', data, v)}${priceBlockHTML('jd', data, v)}</div>
      <p class="basis-detail">${esc(v.basisDetail)}</p>
      ${notes ? `<div class="verdict-notes">${notes}</div>` : ''}
      ${outsideLowsHTML(data)}
    </div>
    <aside class="verdict-visual" aria-label="最低价报价">${winnerVisualHTML(data, v)}</aside>
  </section>`;
}

function offerRowHTML(o, index, data) {
  const fallback = searchLinks(data.query)[o.platform] || '';
  const link = safeUrl(o.link) || safeUrl(data.links?.[o.platform]) || fallback;
  const tags = (o.tags || []).slice(0, 2).map((t) => `<span>#${esc(t)}</span>`).join('');
  const note = o.priceNote ? truncate(o.priceNote, 14) : `去${o.platform === 'taobao' ? '淘宝' : '京东'}看 ↗`;
  return `<a class="offer-row ${index === 0 ? 'is-best' : ''} ${index >= 4 ? 'is-extra' : ''}" href="${esc(link)}" target="_blank" rel="noopener noreferrer nofollow" aria-label="${esc(o.title)}，${fmtPrice(o.price)} 元，前往${esc(o.platformLabel)}查看">
    <span class="offer-rank" aria-hidden="true">${String(index + 1).padStart(2, '0')}</span>
    ${thumbHTML(o.img, o.attrSummary || (o.platform === 'taobao' ? '淘' : '京'), 'offer-thumb')}
    <span class="offer-body">
      <span class="offer-title">${esc(o.title)}</span>
      <span class="offer-meta">${index === 0 ? '<em class="best-tag">最低</em>' : ''}<span>${esc(o.mall || o.platformLabel)}</span>${o.time ? `<i>·</i><span>${esc(o.time)}</span>` : ''}${tags ? `<i>·</i>${tags}` : ''}</span>
    </span>
    <span class="offer-price-wrap">
      <span class="offer-price"><small>¥</small>${fmtPrice(o.price)}</span>
      <span class="offer-note">${esc(note)}</span>
    </span>
  </a>`;
}

function platformColumnHTML(key, data, v, ui) {
  const p = data.platforms[key];
  const isWinner = v.kind === 'winner' && v.cheaper === key;
  const isTie = v.kind === 'tie';
  const expanded = Boolean(ui.expanded?.[key]);
  const shown = p.offers.length;
  const extra = Math.max(0, shown - 4);
  const low = p.low !== null ? `<b><i>¥</i>${fmtPrice(p.low)}</b>` : '<b>—</b>';
  const countText = p.count > shown ? `计入对比 ${p.count} 条 · 展示最低 ${shown} 条` : `计入对比 ${p.count} 条`;
  const empty = `<div class="col-empty"><p>暂未找到计入对比的${esc(p.label)}报价</p><a class="text-link" href="${esc(safeUrl(data.links?.[key]) || searchLinks(data.query)[key])}" target="_blank" rel="noopener noreferrer">直接去${esc(p.short)}搜索「${esc(data.query)}」↗</a></div>`;
  return `<div class="offer-col plat-${key} ${isWinner || isTie ? 'is-winner' : ''} ${expanded ? 'is-expanded' : ''}" data-col="${key}">
    <header class="col-head">
      <div class="col-name"><span class="plat-mark" aria-hidden="true">${key === 'taobao' ? '淘' : '京'}</span><div><h4>${esc(p.label)}</h4><p>${countText}${p.otherCount ? ` · 另有 ${p.otherCount} 条未计入` : ''}</p></div></div>
      <div class="col-low"><small>最低</small>${low}</div>
    </header>
    ${p.count ? `<div class="offer-list">${p.offers.map((o, i) => offerRowHTML(o, i, data)).join('')}</div>${extra ? `<button type="button" class="more-btn" data-action="expand-platform" data-platform="${key}" aria-expanded="${expanded}"><span>${expanded ? '收起' : `展开其余 ${extra} 条报价`}</span><svg class="icon" aria-hidden="true"><use href="#i-chevron"/></svg></button>` : ''}` : empty}
  </div>`;
}

function otherRowsHTML(list, data, standalone) {
  if (!list || !list.length) return '<p class="other-empty">这个平台没有其它相关报价。</p>';
  return list.map((o) => {
    const fallback = searchLinks(data.query)[o.platform] || '';
    const link = safeUrl(o.link) || safeUrl(data.links?.[o.platform]) || fallback;
    const reason = o.excludedReason || o.attrSummary || '口径不同';
    return `<a class="other-row" href="${esc(link)}" target="_blank" rel="noopener noreferrer nofollow">
      ${thumbHTML(o.img, reason, '')}
      <span class="other-body"><span class="other-title">${esc(o.title)}</span><span class="other-reason"><em>${esc(reason)}</em><span>${esc(o.mall || o.platformLabel)}</span></span></span>
      <span class="other-price">¥${fmtPrice(o.price)}</span>
    </a>`;
  }).join('');
}

function otherBlockHTML(data, v, ui) {
  const taobao = data.platforms.taobao;
  const jd = data.platforms.jd;
  const total = (taobao.otherCount || 0) + (jd.otherCount || 0);
  if (!total) return '';
  const standalone = v.kind === 'none';
  const open = standalone || Boolean(ui.showOther);
  const summary = ['taobao', 'jd'].filter((k) => data.platforms[k].otherCount > 0).map((k) => {
    const p = data.platforms[k];
    const min = p.otherOffers?.[0]?.price;
    return `<span class="other-pill">${esc(p.short)} ${p.otherCount} 条${min !== undefined ? ` · 最低 ¥${fmtPrice(min)}` : ''}</span>`;
  }).join('');
  const cols = ['taobao', 'jd'].map((k) => {
    const p = data.platforms[k];
    return `<div class="other-col">
      <div class="other-col-head"><span>${esc(p.label)}</span><span>${p.otherCount ? `${p.otherCount} 条${p.otherCount > OTHER_LIMIT ? ` · 展示最低 ${OTHER_LIMIT} 条` : ''}` : '0 条'}</span></div>
      ${otherRowsHTML(p.otherOffers, data, standalone)}
    </div>`;
  }).join('');
  return `<section class="other-block ${standalone ? 'is-standalone' : ''} ${open ? 'is-open' : ''}" id="otherBlock">
    <button type="button" class="other-toggle" data-action="toggle-other" aria-expanded="${open}" aria-controls="otherPanel">
      <span class="other-toggle-main"><b>${standalone ? '相关报价，先看一眼' : '未计入对比的相关报价'}</b><small>${standalone ? '没凑齐两边同口径的商品，下面只作参考，不参与结论。' : '属性或品类不同，不参与上面的结论；点开可核对。'}</small></span>
      <span class="other-toggle-side"><span class="other-summary">${summary}</span><span class="chev" aria-hidden="true"><svg class="icon"><use href="#i-chevron"/></svg></span></span>
    </button>
    <div class="other-panel" id="otherPanel" ${open ? '' : 'hidden'}>
      <div class="other-cols">${cols}</div>
      <p class="other-foot">每个平台最多展示最低的 ${OTHER_LIMIT} 条；价格为来源页面展示价，以平台结算页为准。</p>
    </div>
  </section>`;
}

function offersHTML(data, v, ui) {
  if (v.kind === 'none') return otherBlockHTML(data, v, ui);
  return `<section class="offers anim-up" style="--d:.1s" id="offers">
    <div class="section-head">
      <div><p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span>报价单</p><h3 class="section-title">两边都有些什么</h3></div>
      <p class="section-note">只列出计入上面结论的报价：${esc(data.verdict.basisLabel)}，各自按价格从低到高。</p>
    </div>
    <div class="offers-grid">${platformColumnHTML('taobao', data, v, ui)}${platformColumnHTML('jd', data, v, ui)}</div>
    ${otherBlockHTML(data, v, ui)}
  </section>`;
}

function methodHTML(data) {
  const v = data.verdict;
  const s = data.source || {};
  const links = data.links || searchLinks(data.query);
  const queries = (s.queriesUsed && s.queriesUsed.length ? s.queriesUsed : [data.query]).map((q) => `「${esc(q)}」`).join('、');
  const fairness = FAIRNESS[v.fairness]?.label || '仅供参考';
  const notes = (data.notes || []).map((n) => `<span>※ ${esc(n)}</span>`).join('');
  return `<section class="method anim-up" style="--d:.16s" id="method">
    <div class="section-head">
      <div><p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span>比价手记</p><h3 class="section-title">这次是怎么比的</h3></div>
    </div>
    <div class="method-grid">
      <article><span class="method-no">01</span><h4>取数</h4><p>现场读取 ${queries} 的公开优惠，扫描 ${s.pagesScanned ?? '—'} 页 / ${s.totalParsed ?? '—'} 条，筛出淘宝 / 天猫与京东有效报价 ${data.activeScanned ?? '—'} 条${s.partial ? '（部分分页未取到）' : ''}。</p><p class="method-small">${s.fallbackUsed ? '完整关键词命中较少，已自动用更短关键词补取并合并。' : '只保留淘宝 / 天猫与京东，已剔除已结束报价。'}</p></article>
      <article><span class="method-no">02</span><h4>口径</h4><p>${esc(v.basisDetail || '这次没有找到在售报价，未生成对比口径。')}</p><p class="method-small">款号同款 → 同类同属性 → 同类最低价 → 相关参考；本次可比性：${esc(fairness)}。</p></article>
      <article><span class="method-no">03</span><h4>价格与出处</h4><p>页面展示价，已尽量保留券后 / 补贴 / 淘金币后的标价，未计运费、凑单与会员价；优惠随时变动，请以平台结算页为准。</p><p class="method-small">数据来自 <a href="${esc(safeUrl(s.url) || 'https://www.manmanbuy.com/')}" target="_blank" rel="noopener noreferrer nofollow">${esc(s.name || '慢慢买公开优惠数据')}</a> · ${esc(fmtDateTime(data.fetchedAt))} 取数 · 无广告竞价</p></article>
    </div>
    ${notes ? `<div class="method-notes">${notes}</div>` : ''}
    <div class="platform-links">
      <a class="btn-outline" href="${esc(safeUrl(links.taobao) || searchLinks(data.query).taobao)}" target="_blank" rel="noopener noreferrer">去淘宝 / 天猫搜「${esc(data.query)}」<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
      <a class="btn-outline" href="${esc(safeUrl(links.jd) || searchLinks(data.query).jd)}" target="_blank" rel="noopener noreferrer">去京东搜「${esc(data.query)}」<svg class="icon" aria-hidden="true"><use href="#i-arrow-up-right"/></svg></a>
    </div>
  </section>`;
}

export function recogStripHTML(recognition, preview, ui, currentQuery = '') {
  if (!recognition) return '';
  const tags = [];
  if (recognition.brand) tags.push(`品牌 ${esc(recognition.brand)}`);
  if (recognition.category?.label) tags.push(`品类 ${esc(recognition.category.label)}`);
  if (recognition.modelCode) tags.push(`款号 ${esc(recognition.modelCode)}`);
  const code = recognition.modelCode;
  const previewUrl = String(preview || '').startsWith('data:image/') ? preview : '';
  const isRefined = Boolean(currentQuery && recognition.query && currentQuery !== recognition.query);
  const line = isRefined
    ? `图片原识别为 <strong>「${esc(recognition.query)}」</strong>，当前按「${esc(currentQuery)}」比价`
    : `已按 <strong>「${esc(recognition.query)}」</strong> 比价`;
  return `<section class="recog-strip" aria-label="图片识别结果">
    <div class="recog-thumb">${previewUrl ? `<img src="${esc(previewUrl)}" alt="上传的商品图片">` : ''}</div>
    <div class="recog-main">
      <span class="recog-kicker">由图片识别 · IMAGE MATCH</span>
      <p class="recog-line">${line} ${tags.map((t) => `<span class="recog-tag">${t}</span>`).join('')}</p>
      <p class="recog-note">${esc(recognition.note || '识别结果可直接在上方搜索框修改。')}</p>
      <div class="recog-actions">
        ${code ? `<button type="button" class="recog-link" data-action="use-code" data-code="${esc(code)}">按款号 ${esc(code)} 精准比价 →</button>` : ''}
        <button type="button" class="recog-link" data-action="toggle-hint">${ui.showHintForm ? '收起补充' : '补充品牌或款号，重新识别'}</button>
      </div>
      ${ui.showHintForm ? `<form class="recog-hint-form" data-hint-form novalidate><input type="text" name="hint" maxlength="24" placeholder="比如：森马 / 森马 101325105101" aria-label="补充品牌或款号（可选）" autocomplete="off"><button type="submit">重新识别</button></form>` : ''}
    </div>
    <div class="recog-side"><small>${recognition.ocrUsed ? '图内文字 + 视觉模型' : '视觉模型识别'}</small><button type="button" class="text-action" data-action="upload"><svg class="icon" aria-hidden="true"><use href="#i-upload"/></svg><span>换一张图</span></button></div>
  </section>`;
}

export function resultsHTML(data, ctx, ui) {
  const v = data.verdict;
  const recognition = ctx?.recognition || null;
  const preview = ctx?.imagePreview || '';
  const subtitle = v.kind === 'none' ? '这次没翻到可比报价' : v.kind === 'single' ? '先看看这一边的报价' : v.kind === 'tie' ? '两边打成平手' : '哪边更低？';
  return `<div class="result-inner">
    <div class="result-mast">
      <div class="result-mast-left">
        <p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span>比价结果 · ${esc(fmtDateTime(data.fetchedAt))} 取数</p>
        <h2 class="result-query">「${esc(data.query)}」<span>${subtitle}</span></h2>
      </div>
      <div class="result-mast-right">
        <form class="search-slip compact" data-search-form novalidate>
          <svg class="icon search-icon" aria-hidden="true"><use href="#i-search"/></svg>
          <input type="search" name="q" data-search-input value="${esc(data.query)}" maxlength="60" placeholder="换一件商品试试" aria-label="修改商品名称重新比价" autocomplete="off" spellcheck="false">
          <button class="btn-compare" type="submit"><span>比价</span><svg class="icon" aria-hidden="true"><use href="#i-arrow"/></svg></button>
        </form>
        <button type="button" class="tool-btn" data-action="refresh" title="重新取一次最新报价"><svg class="icon" aria-hidden="true"><use href="#i-refresh"/></svg><span>重新取数</span></button>
        <button type="button" class="tool-btn" data-action="upload" title="上传图片搜同款"><svg class="icon" aria-hidden="true"><use href="#i-upload"/></svg><span>传图</span></button>
      </div>
    </div>
    ${recogStripHTML(recognition, preview, ui, data.query)}
    ${verdictHTML(data)}
    ${offersHTML(data, v, ui)}
    ${methodHTML(data)}
  </div>`;
}

export function loadingHTML(q, recognition, preview) {
  const steps = [
    `读取「${q}」的公开优惠报价`,
    '只留淘宝 / 天猫和京东',
    '对齐同款与同属性',
    '算清楚谁更便宜',
  ];
  const previewUrl = String(preview || '').startsWith('data:image/') ? preview : '';
  return `<div class="result-inner">
    <div class="loading-stage" role="status" aria-live="polite">
      <div class="loading-head">
        <p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span>现场取数 · 正在比价</p>
        <h2 class="result-query">「${esc(q)}」<span><i class="loading-dot" aria-hidden="true"></i>正在翻两边的货架…</span></h2>
        ${recognition ? `<div class="loading-recog">${previewUrl ? `<img src="${esc(previewUrl)}" alt="">` : ''}<span>由图片识别为「${esc(recognition.query)}」${recognition.note ? ` · ${esc(recognition.note)}` : ''}</span></div>` : ''}
      </div>
      <div class="loading-body">
        <div class="loading-stamp" aria-hidden="true"><span class="brand-seal">差</span></div>
        <div class="loading-steps">${steps.map((s, i) => `<p class="loading-step ${i === 0 ? 'is-active' : ''}" data-step="${i}"><b>0${i + 1}</b><span>${esc(s)}</span></p>`).join('')}</div>
        <div class="skeleton-lines" aria-hidden="true"><span class="sk-line w40"></span><span class="sk-line w85"></span><span class="sk-line w70"></span><span class="sk-line w55"></span><span class="sk-block"></span></div>
      </div>
    </div>
  </div>`;
}

export function errorHTML(q, message, ctx = {}) {
  const links = searchLinks(q);
  const previewUrl = String(ctx.imagePreview || '').startsWith('data:image/') ? ctx.imagePreview : '';
  return `<div class="result-inner">
    <div class="error-stage">
      <p class="eyebrow"><span class="eyebrow-rule" aria-hidden="true"></span>比价中断</p>
      <h2 class="result-query">「${esc(q)}」<span>这次没取到数据</span></h2>
      ${ctx.recognition ? `<div class="loading-recog">${previewUrl ? `<img src="${esc(previewUrl)}" alt="">` : ''}<span>由图片识别为「${esc(ctx.recognition.query)}」</span></div>` : ''}
      <div class="error-box">${esc(message || '网络开小差了，请稍后再试。')}<small>可以再试一次，或者直接去平台搜索；数据源恢复后这里会自动更新。</small></div>
      <div class="none-actions">
        <button type="button" class="btn-dark" data-action="retry">再试一次</button>
        <button type="button" class="btn-outline" data-action="back-home">换个商品</button>
        <a class="btn-outline" href="${esc(links.taobao)}" target="_blank" rel="noopener noreferrer">去淘宝 / 天猫搜「${esc(q)}」</a>
        <a class="btn-outline" href="${esc(links.jd)}" target="_blank" rel="noopener noreferrer">去京东搜「${esc(q)}」</a>
      </div>
    </div>
  </div>`;
}
