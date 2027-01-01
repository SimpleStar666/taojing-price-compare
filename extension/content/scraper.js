(() => {
  // 每次注入都换成最新脚本：扩展「重新加载」后，旧标签页里残留的旧监听会被替换掉，
  // 不用手动刷新淘宝/京东页面也能读到修改后的解析逻辑。
  const prevCleanup = window.__JIAOCHA_SCRAPER_CLEANUP__;
  if (typeof prevCleanup === 'function') {
    try { prevCleanup(); } catch { /* 旧的扩展上下文已失效，忽略 */ }
  }
  window.__JIAOCHA_SCRAPER__ = true;

  const host = location.hostname || '';
  const platform = /(^|\.)jd\.com$/i.test(host) ? 'jd' : /(taobao|tmall)\.com$/i.test(host) ? 'taobao' : null;
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const clean = (s) => String(s || '').replace(/\u00a0/g, ' ').replace(/[\t\r\n]+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  const toNum = (s) => {
    const m = String(s || '').replace(/,/g, '').match(/\d+(?:\.\d{1,2})?/);
    if (!m) return null;
    const v = parseFloat(m[0]);
    return Number.isFinite(v) && v > 0 ? v : null;
  };

  function absUrl(u) {
    if (!u) return '';
    u = String(u).trim();
    if (!u || /^data:/i.test(u) || /^javascript:/i.test(u)) return '';
    if (u.startsWith('//')) return 'https:' + u;
    try { return new URL(u, location.href).href; } catch { return ''; }
  }

  function pickText(root, selectors, min = 2, max = 220) {
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = root.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        const raw = (el.getAttribute && (el.getAttribute('title') || el.getAttribute('alt'))) || el.textContent;
        const t = clean(raw);
        if (t.length >= min && t.length <= max) return t;
      }
    }
    return '';
  }

  function looksLikeTitle(t) {
    if (!t || t.length < 4 || t.length > 200) return false;
    if (/^[¥￥]/.test(t)) return false;
    if (/^\d+(?:\.\d+)?$/.test(t)) return false;
    if (/^\d+(?:\.\d+)?[万亿+]?\s*(?:人付款|人收货|人加购|件已售|笔成交|条评价)/.test(t)) return false;
    // 商品标题常以年份/型号开头（如「2025新款罗技M650…」），不能因为以数字开头就丢弃
    if (/^(包邮|运费险|已售|月销|券后|再降价|广告)/.test(t)) return false;
    return /[\u4e00-\u9fffA-Za-z]{2,}/.test(t);
  }

  function parseMoney(raw, allowBare) {
    const s = clean(raw);
    if (!s || s.length > 80) return null;
    // 去掉空白再匹配，兼容价格被拆成「¥ / 79 / .00」多个节点的情况
    const compact = s.replace(/\s+/g, '');
    const m = compact.match(/[¥￥]([\d,]+(?:\.\d{1,2})?)/);
    if (m) return toNum(m[1]);
    if (allowBare && /^[\d,]+(?:\.\d{1,2})?$/.test(s)) return toNum(s);
    return null;
  }

  function findPrice(card, selectorGroups) {
    for (const group of selectorGroups) {
      for (const sel of group.selectors) {
        let nodes = [];
        try { nodes = card.querySelectorAll(sel); } catch { continue; }
        for (const el of nodes) {
          const v = parseMoney(el.textContent, group.bare);
          if (v && v >= 0.5 && v < 500000) return v;
        }
      }
    }
    const m = clean(card.innerText || '').match(/[¥￥]\s*([\d,]+(?:\.\d{1,2})?)/);
    if (m) {
      const v = toNum(m[1]);
      if (v && v >= 0.5 && v < 500000) return v;
    }
    return null;
  }

  function pickImg(card) {
    for (const img of card.querySelectorAll('img')) {
      const attrs = ['src', 'data-src', 'data-lazy-img', 'data-ks-lazyload', 'data-original', 'data-img'];
      for (const attr of attrs) {
        const raw = img.getAttribute(attr);
        if (!raw) continue;
        const url = absUrl(raw);
        if (url && !/loading|blank|spacer|placeholder|1x1\.|\.gif($|\?)/i.test(url)) return url;
      }
    }
    return '';
  }

  function climb(el, max = 7) {
    let cur = el;
    for (let i = 0; i < max && cur; i++) {
      cur = cur.parentElement;
      if (!cur || cur === document.body || cur === document.documentElement) break;
      const text = clean(cur.innerText || '');
      if (text.length > 4000) break;
      if (/[¥￥]\s*\d/.test(text) && cur.querySelector('img')) {
        const titleish = cur.querySelector('[class*="title" i], [class*="Title"], .p-name, a[title], img[alt]');
        if (titleish) return cur;
      }
    }
    return null;
  }

  /* ---------------- 淘宝 / 天猫 ---------------- */

  function pickTitleTaobao(card, anchor) {
    const selectors = [
      '[class*="Title--title"]', '[class*="title--"]', '[class*="Title"]', '[class*="title"]',
      'a[title]', 'img[alt]',
    ];
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = card.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        const t = clean(el.getAttribute('title') || el.getAttribute('alt') || el.textContent);
        if (looksLikeTitle(t)) return t;
      }
    }
    if (anchor) {
      const t = clean(anchor.getAttribute('title') || anchor.textContent);
      if (looksLikeTitle(t)) return t;
    }
    return '';
  }

  function pickLink(card, directAnchor, platformKey) {
    const pref = platformKey === 'jd'
      ? ['a[href*="item.jd.com"]', 'a[href*="item.m.jd.com"]', 'a[href*="npcitem.jd.hk"]']
      : ['a[href*="item.taobao.com/item.htm"]', 'a[href*="detail.tmall.com/item.htm"]', 'a[href*="item.tmall.com/item.htm"]', 'a[href*="click.simba.taobao.com"]', 'a[href*="//s.click.taobao.com"]'];
    for (const sel of pref) {
      let a = null;
      try { a = card.matches(sel) ? card : card.querySelector(sel); } catch { a = null; }
      if (a && a.href) return absUrl(a.href);
    }
    if (directAnchor && directAnchor.href && !/^javascript:/i.test(directAnchor.href)) return absUrl(directAnchor.href);
    const any = card.querySelector('a[href^="http"], a[href^="//"]');
    return any ? absUrl(any.href) : '';
  }

  function pickShop(card, selectors) {
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = card.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        const t = clean(el.getAttribute('title') || el.textContent);
        if (t.length >= 2 && t.length <= 32 && !/[¥￥]/.test(t)) return t;
      }
    }
    return '';
  }

  function parseRatingValue(raw) {
    const s = clean(raw);
    if (!s || s.length > 60) return null;
    const pm = s.match(/(?:^|[^\d])(\d{2,3}(?:\.\d+)?)\s*%/);
    if (pm) {
      const p = parseFloat(pm[1]);
      // 好评率折算成 5 分制：90% ≈ 4.5
      if (p >= 60 && p <= 100) return Math.round((p / 20) * 100) / 100;
    }
    const m = s.match(/(?:店铺评分|店铺星级|综合评分|评分|星级|好评率)?\s*[:：]?\s*([0-5](?:\.\d{1,2})?)\s*(?:分|星)?(?:\s|$|[，,。;；])/);
    if (m) {
      const v = parseFloat(m[1]);
      if (v >= 1 && v <= 5) return v;
    }
    if (/^[0-5](?:\.\d{1,2})?$/.test(s)) {
      const v = parseFloat(s);
      if (v >= 1 && v <= 5) return v;
    }
    return null;
  }

  function parseCountText(raw) {
    const s = clean(raw).replace(/,/g, '');
    const m = s.match(/(\d+(?:\.\d+)?)\s*(万|w)?\s*\+?/i);
    if (!m) return null;
    let v = parseFloat(m[1]);
    if (!Number.isFinite(v) || v < 0) return null;
    if (m[2]) v *= 10000;
    return Math.round(v);
  }

  function pickShopReviews(card, platformKey) {
    if (platformKey === 'jd') {
      // 京东新版卡片客服链接里带 commentNum（评价数，如 500+ / 1万+ / 50万+）
      for (const a of card.querySelectorAll('a[href*="chat.jd.com"]')) {
        try {
          const u = new URL(a.href, location.href);
          let raw = u.searchParams.get('commentNum') || '';
          // 京东该参数可能是双重编码（50%25E4%25B8%2587%252B），多解一次才能得到「50万+」
          if (/%[0-9a-f]{2}/i.test(raw)) {
            try { raw = decodeURIComponent(raw); } catch { /* ignore */ }
          }
          if (raw) {
            const n = parseCountText(raw);
            if (n !== null) return n;
          }
        } catch { /* ignore */ }
      }
      // 旧版京东评价数节点
      for (const sel of ['.p-commit strong', '.p-commit', '[class*="commentCount"]']) {
        let nodes = [];
        try { nodes = card.querySelectorAll(sel); } catch { continue; }
        for (const el of nodes) {
          const n = parseCountText(el.getAttribute('title') || el.textContent);
          if (n !== null) return n;
        }
      }
    }
    return null;
  }

  function pickShopRating(card, platformKey) {
    const selectors = [
      '[data-rating]', '[data-score]', '[class*="shopRate"]', '[class*="shopScore"]', '[class*="shop-score"]',
      '[class*="dsr"]', '[class*="rateValue"]', '[class*="rate-value"]', '[class*="Rating"]', '[class*="rating"]',
    ];
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = card.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        const raw = el.getAttribute('data-rating') || el.getAttribute('data-score') || el.getAttribute('title') || el.textContent;
        const v = parseRatingValue(raw);
        if (v !== null) return v;
      }
    }
    const shopBlock = card.querySelector('[class*="shopInfo"], [class*="_newStyle_3z0zc"], .p-shop, [class*="shopName"]');
    const blockText = clean((shopBlock && (shopBlock.getAttribute('title') || shopBlock.textContent)) || '');
    const tm = blockText.match(/(?:店铺评分|店铺星级|综合评分|评分|星级)\s*[:：]?\s*([0-5](?:\.\d{1,2})?)/);
    if (tm) {
      const v = parseFloat(tm[1]);
      if (v >= 1 && v <= 5) return v;
    }
    if (platformKey === 'jd') {
      // 京东新版卡片没有真实店铺评分；只用好评率折算（score 字段是商品星级标识，不能当店铺评分）
      for (const a of card.querySelectorAll('a[href*="chat.jd.com"]')) {
        try {
          const u = new URL(a.href, location.href);
          const er = parseFloat(u.searchParams.get('evaluationRate') || '');
          if (er >= 60 && er <= 100) return Math.round((er / 20) * 100) / 100;
        } catch { /* ignore */ }
      }
    }
    return null;
  }

  function pageQueryText() {
    try {
      const q = new URLSearchParams(location.search).get('q');
      if (q) return clean(q);
      const input = document.querySelector('input[name="q"], #q, input[type="search"], input[name="search"]');
      return clean(input && input.value ? input.value : '');
    } catch { return ''; }
  }

  function extractTaobao() {
    const out = [];
    const seenLinks = new Set();
    const seenTitles = new Set();
    const add = (it) => {
      if (!looksLikeTitle(it.title) || !it.price) return;
      const linkKey = it.link || '';
      const titleKey = it.title.replace(/\s+/g, '');
      if ((linkKey && seenLinks.has(linkKey)) || seenTitles.has(titleKey)) return;
      if (linkKey) seenLinks.add(linkKey);
      seenTitles.add(titleKey);
      out.push(it);
    };

    // 淘宝「好价商品推荐」模块：卡片只有标签（同款好评/百亿补贴）和价格，没有商品标题，
    // 但确实是搜索词对应的在售低价，用「搜索词 + 标签」合成标题保留下来，避免漏掉最低价。
    const queryText = pageQueryText();
    const modelTab = clean((document.querySelector('[class*="goodDealCard"] [class*="modelTab"][class*="active"]') || {}).textContent || '');
    const goodPriceGroups = [
      { selectors: ['[class*="priceValue"]', '[class*="priceInt"]', '[class*="itemPrice"]'], bare: true },
      { selectors: ['[class*="price"]'], bare: false },
    ];
    const seenGood = new Set();
    for (const a of document.querySelectorAll('[class*="goodDealCard"] a[class*="itemCard--"]')) {
      const link = absUrl(a.getAttribute('href') || '');
      const idMatch = link.match(/[?&]id=(\d{5,})/);
      const idKey = idMatch ? idMatch[1] : link;
      if (!idKey || seenGood.has(idKey)) continue;
      const label = clean((a.querySelector('[class*="itemTitle"]') || {}).textContent || '');
      const spec = clean((a.querySelector('[class*="itemSpec"]') || {}).textContent || '');
      const tag = clean((a.querySelector('[class*="itemTag"]') || {}).textContent || '');
      const priceDesc = clean((a.querySelector('[class*="priceDesc"]') || {}).textContent || '');
      const price = findPrice(a, goodPriceGroups);
      if (!price) continue;
      const parts = [queryText];
      if (modelTab && !queryText.toLowerCase().includes(modelTab.toLowerCase())) parts.push(modelTab);
      parts.push(spec || label || '好价推荐');
      let title = clean(parts.filter(Boolean).join(' '));
      if (tag && !title.includes(tag)) title = clean(`${title}（${tag}）`);
      if (!looksLikeTitle(title)) title = clean(`${queryText || '淘宝'} ${label || '好价推荐'}`);
      if (!looksLikeTitle(title)) continue;
      seenGood.add(idKey);
      out.push({
        platform: 'taobao',
        title,
        price,
        link,
        img: pickImg(a),
        shop: tag || priceDesc || '淘宝好价',
        recommend: true,
      });
    }
    const priceGroups = [
      { selectors: ['[class*="Price--priceWrapper"]', '[class*="priceWrapper"]', '[class*="Price--priceText"]', '[class*="priceText"]', '[class*="Price--price"]'], bare: true },
      { selectors: ['[class*="priceInt"]', '[class*="price" i]'], bare: true },
      { selectors: ['[class*="Price"]'], bare: false },
    ];
    const shopSels = ['[class*="shopNameText"]', '[class*="ShopInfo--Text"]', '[class*="shopName"]', '[class*="ShopInfo"]', '[class*="shop"]', 'a[href*="shop"]'];

    const anchorSel = 'a[href*="item.taobao.com/item.htm"], a[href*="detail.tmall.com/item.htm"], a[href*="item.tmall.com/item.htm"], a[href*="click.simba.taobao.com"]';
    for (const a of document.querySelectorAll(anchorSel)) {
      if (a.closest('[class*="goodDealCard"], [class*="itemCard--"]')) continue;
      let card = null;
      try { card = a.closest('[data-nid], [class*="doubleCard"], [class*="Card--"], [class*="item-card"], [class*="Card"]'); } catch { card = null; }
      // 淘宝真实卡片：a.doubleCardWrapperAdapt 只是内层链接，外层 div.doubleCard--* 才含店铺信息
      if (card && card.tagName === 'A' && card.parentElement) {
        const parentCls = String(card.parentElement.className || '');
        if (/doubleCard--|doubleCard\b|Card--|item-card/i.test(parentCls)) card = card.parentElement;
      }
      if (!card) card = climb(a, 7);
      if (!card) continue;
      const title = pickTitleTaobao(card, a);
      const price = findPrice(card, priceGroups);
      add({
        platform: 'taobao',
        title,
        price,
        link: pickLink(card, a, 'taobao'),
        img: pickImg(card),
        shop: pickShop(card, shopSels),
        shopRating: pickShopRating(card, 'taobao'),
      });
    }

    if (out.length < 4) {
      for (const card of document.querySelectorAll('[data-nid], [class*="doubleCardWrapper"], [class*="Card--doubleCard"], [class*="Card--doubleCardWrapper"]')) {
        const title = pickTitleTaobao(card, null);
        const price = findPrice(card, priceGroups);
        add({
          platform: 'taobao',
          title,
          price,
          link: pickLink(card, null, 'taobao'),
          img: pickImg(card),
          shop: pickShop(card, shopSels),
          shopRating: pickShopRating(card, 'taobao'),
        });
      }
    }
    return out;
  }

  /* ---------------- 京东 ---------------- */

  function pickTitleJd(card, anchor) {
    const selectors = [
      '.p-name em', '.p-name a', '.p-name', '[class*="p-name"]',
      // 京东 2026 新版搜索页（React）：标题在 goods_title_container 里，class 带哈希后缀，没有 a[title]
      '[class*="goods_title_container"] span[title]', '[class*="goods_title_container"] [title]', '[class*="goods_title_container"]',
      '[class*="sku-name"]', '[class*="_wrapper_"][title]', 'a[title]', 'img[alt]',
    ];
    for (const sel of selectors) {
      let nodes = [];
      try { nodes = card.querySelectorAll(sel); } catch { continue; }
      for (const el of nodes) {
        const t = clean(el.getAttribute('title') || el.getAttribute('alt') || el.textContent);
        if (looksLikeTitle(t)) return t;
      }
    }
    if (anchor) {
      const t = clean(anchor.getAttribute('title') || anchor.textContent);
      if (looksLikeTitle(t)) return t;
    }
    return '';
  }

  function extractJd() {
    const out = [];
    const seenLinks = new Set();
    const seenTitles = new Set();
    const add = (it) => {
      if (!looksLikeTitle(it.title) || !it.price) return;
      const linkKey = it.link || '';
      const titleKey = it.title.replace(/\s+/g, '');
      if ((linkKey && seenLinks.has(linkKey)) || seenTitles.has(titleKey)) return;
      if (linkKey) seenLinks.add(linkKey);
      seenTitles.add(titleKey);
      out.push(it);
    };
    const priceGroups = [
      { selectors: ['.p-price strong', '.p-price'], bare: true },
      // 新版卡片：span._price_xxx 内含 ¥ / 整数 / 小数，旁边还会有一个划线原价（_gray_xxx），只取到手价节点
      { selectors: ['[class*="_price_"]'], bare: false },
      { selectors: ['.p-price i', '.p-price .price', '[class*="p-price"] strong', '[class*="p-price"] i', '[class*="p-price"]'], bare: true },
      { selectors: ['[class*="price"]'], bare: false },
    ];
    const shopSels = ['.p-shop a', '.p-shop span', '.p-shop', '[class*="p-shop"]', '[class*="shopName"]', '[class*="_name_"]', '[class*="shop"]'];

    // 只抓真正的搜索结果区，排除「相关商品较少 / 猜你喜欢 / 为你推荐」等推荐广告模块。
    // 新版京东主结果卡片都在 _goodsContainer-box_* 里；推荐模块只有 plugin_goodsContainer，没有这层。
    let scopeRoots = [];
    let cards = [];
    const mainBoxes = [...document.querySelectorAll('[class*="goodsContainer-box"]')];
    if (mainBoxes.length) {
      scopeRoots = mainBoxes;
      for (const box of mainBoxes) cards.push(...box.querySelectorAll('[data-sku]'));
    }
    if (!cards.length) {
      const oldBox = document.querySelector('#J_goodsList') || document;
      const oldCards = [...oldBox.querySelectorAll('#J_goodsList li.gl-item, li.gl-item')];
      if (oldCards.length) {
        cards = oldCards;
        scopeRoots = [oldBox];
      }
    }
    if (!cards.length) {
      // 兜底：只取页面第一个商品容器（主搜索结果），不碰后面的推荐容器
      const firstContainer = document.querySelector('.plugin_goodsContainer');
      if (firstContainer) {
        cards = [...firstContainer.querySelectorAll('[data-sku]')];
        scopeRoots = [firstContainer];
      }
    }
    if (!scopeRoots.length) scopeRoots = [document];

    for (const card of cards) {
      // 大容器（包含多个商品）跳过：卡片内的标题/价格节点数量过多
      if (card.querySelectorAll('[data-sku]').length > 2) continue;
      const title = pickTitleJd(card, null);
      const price = findPrice(card, priceGroups);
      if (!looksLikeTitle(title) || !price) continue;
      const sku = card.getAttribute('data-sku') || card.getAttribute('data-skuid') || '';
      let link = '';
      try {
        const direct = card.querySelector('a[href*="item.jd.com"], a[href*="item.m.jd.com"], a[href*="npcitem.jd.hk"]');
        if (direct && direct.href) link = absUrl(direct.href);
      } catch { link = ''; }
      // 新版卡片整卡靠 JS 点击，没有商品详情 <a>，用 data-sku 还原商品链接
      if (!link && /^\d+$/.test(sku)) link = `https://item.jd.com/${sku}.html`;
      if (!link) link = pickLink(card, null, 'jd');
      add({
        platform: 'jd',
        title,
        price,
        link,
        img: pickImg(card),
        shop: pickShop(card, shopSels),
        shopRating: pickShopRating(card, 'jd'),
        shopReviews: pickShopReviews(card, 'jd'),
      });
    }

    if (out.length < 4) {
      for (const root of scopeRoots) {
        for (const a of root.querySelectorAll('a[href*="item.jd.com"], a[href*="item.m.jd.com"], a[href*="npcitem.jd.hk"]')) {
          const card = climb(a, 7);
          if (!card) continue;
          const title = pickTitleJd(card, a);
          const price = findPrice(card, priceGroups);
          let link = pickLink(card, a, 'jd');
          const sku = (link.match(/item\.(?:m\.)?jd\.com\/(?:product\/)?(\d+)\.html/) || [])[1];
          if (!link && sku) link = `https://item.jd.com/${sku}.html`;
          add({ platform: 'jd', title, price, link, img: pickImg(card), shop: pickShop(card, shopSels), shopRating: pickShopRating(card, 'jd'), shopReviews: pickShopReviews(card, 'jd') });
        }
      }
    }
    return out;
  }

  function bodyText() {
    if (!document.body) return '';
    const inner = clean(document.body.innerText || '');
    if (inner.length >= 20) return inner;
    // 后台标签页没有布局时 innerText 可能为空：遍历可见文本节点，跳过 script/style
    let out = '';
    try {
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const tag = node.parentElement && node.parentElement.tagName;
          if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT') return NodeFilter.FILTER_REJECT;
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let node = null;
      while ((node = walker.nextNode()) && out.length < 4000) out += ` ${node.nodeValue || ''}`;
    } catch { /* ignore */ }
    return clean(out);
  }

  function detectState(items) {
    if (items.length > 0) return { state: 'results', reason: '' };
    const url = location.href;
    const text = bodyText().slice(0, 3000);
    if (/login\.(taobao|tmall|jd)\.com|passport\.(jd|taobao)\.com|\/newlogin/i.test(url)
      || /扫码登录|密码登录|账号登录|手机号登录|登录后查看|请先登录|亲[，,]?请登录|立即登录|请登录后/.test(text)) {
      return { state: 'login', reason: '页面要求先登录，登录完成后再点“重新读取”' };
    }
    if (/punish|verify|captcha|risk_handler|_____tmd_____/i.test(url)
      || /滑动验证|拖动滑块|安全验证|人机验证|访问受限|请完成验证|验证码/.test(text)) {
      return { state: 'verify', reason: '页面要求完成安全验证，验证后再点“重新读取”' };
    }
    if (/没有找到|未找到相关|暂无相关|抱歉，没有|没有符合条件的/.test(text)) {
      return { state: 'empty', reason: '这一页没有返回商品' };
    }
    return { state: 'unknown', reason: '没有读到商品卡片，可能页面还没加载完或结构已变化' };
  }

  async function scrollAndExtract() {
    const merged = new Map();
    const grab = () => {
      const list = platform === 'jd' ? extractJd() : extractTaobao();
      for (const it of list) {
        if (!it || !it.title) continue;
        const key = it.title.replace(/\s+/g, '');
        const prev = merged.get(key);
        if (!prev || it.price < prev.price) merged.set(key, it);
      }
    };
    grab();
    try {
      window.scrollTo(0, 0);
      const total = Math.max(document.documentElement.scrollHeight || 0, document.body ? document.body.scrollHeight || 0 : 0);
      if (window.innerHeight > 0 && total > window.innerHeight * 1.4) {
        // 边滚边收：兼容懒加载和只渲染可视区域卡片的页面，避免只抓到首屏几条
        const steps = 3;
        for (let i = 1; i <= steps; i++) {
          window.scrollTo(0, Math.round(total * (i / steps)));
          await sleep(420);
          grab();
        }
        window.scrollTo(0, 0);
        await sleep(160);
      }
    } catch { /* ignore */ }
    return [...merged.values()];
  }

  const onMessage = (msg, sender, sendResponse) => {
    if (!msg || msg.type === 'JIAOCHA_PING') {
      sendResponse({ ok: true, platform, url: location.href, title: document.title });
      return true;
    }
    if (msg.type !== 'JIAOCHA_EXTRACT') return;
    (async () => {
      let items = [];
      if (msg.scroll !== false) {
        items = await scrollAndExtract();
      } else if (platform === 'jd') items = extractJd();
      else if (platform === 'taobao') items = extractTaobao();
      const info = detectState(items);
      sendResponse({
        ok: true,
        platform,
        url: location.href,
        title: document.title,
        items: items.slice(0, 200),
        count: items.length,
        state: info.state,
        reason: info.reason,
      });
    })().catch((error) => {
      sendResponse({ ok: false, platform, url: location.href, title: document.title, items: [], count: 0, state: 'error', reason: String(error && error.message ? error.message : error) });
    });
    return true;
  };
  chrome.runtime.onMessage.addListener(onMessage);
  window.__JIAOCHA_SCRAPER_CLEANUP__ = () => {
    try { chrome.runtime.onMessage.removeListener(onMessage); } catch { /* ignore */ }
  };
})();
