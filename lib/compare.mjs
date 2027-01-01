import {
  norm,
  compact,
  BRANDS,
  CATEGORY_MAP,
  APPAREL_KEYS,
  SLEEVE_KEYS,
  detectCategoryFromQuery,
  matchBrandInText,
  itemMatchesBrand,
  detectItemCategory,
  extractAttrs,
} from './catalog.mjs';
import { fetchDeals, platformOfMall, SOURCE, DealsSourceError } from './mmb.mjs';

const PLATFORM_LABELS = {
  taobao: { full: '淘宝 / 天猫', short: '淘宝' },
  jd: { full: '京东', short: '京东' },
};
const MAX_PAGES_TOTAL = 12;
const MATCHED_LIMIT = 30;
const OTHER_LIMIT = 12;
const MIN_SHOP_REVIEWS = 200;
// 京东搜索页只给单商品评价数，不给店铺累计评价数；官方/自营/旗舰店不按单商品评价数误杀
const TRUSTED_SHOP_RE = /旗舰店|官方店|官方旗舰|自营|天猫自营|天猫超市|百亿补贴/;

// 严格比价：排除二手、拆封、官翻、展示机等非全新报价
const NON_NEW_RE = /二手|2手|官翻|官方翻新|翻新|翻修|官换|官保|资源机|权益机|演示机|展示机|样机|体验机|试用|试用品|出租|租赁|押金|夺宝岛|备件库|拍拍|拆封|拆包|拆过|拆了|开封|拆机|拆盒|已拆|无盒|裸机|准新|微瑕|瑕疵|划痕|磕碰|磨损|成色|成新|非全新|(?:99|98|97|96|95|94|93|92|91|90)新/;
// 带数字的限定词按完整型号匹配（如 M650 不匹配 M650L/M650M/M750）
const MODEL_TOKEN_RE = /^[a-z]{1,4}\d{2,5}[a-z]{0,3}$/;

function isNonNewItem(raw) {
  if (!raw) return false;
  const text = norm([raw.title, raw.shop, raw.mall].filter(Boolean).join(' '));
  // “全新未拆封/未拆/未开封”是全新品，先去掉这几个词再检查
  const cleaned = text.replace(/全新未拆封?|未拆封?|未开封/g, '');
  return NON_NEW_RE.test(cleaned);
}

function shopRatingOf(raw) {
  if (!raw || raw.shopRating === undefined || raw.shopRating === null || raw.shopRating === '') return null;
  const v = Number(raw.shopRating);
  return Number.isFinite(v) && v > 0 ? v : null;
}

function isLowRatedShop(raw) {
  const rating = shopRatingOf(raw);
  return rating !== null && rating < 4.5;
}

function shopReviewsOf(raw) {
  if (!raw || raw.shopReviews === undefined || raw.shopReviews === null || raw.shopReviews === '') return null;
  const v = Number(raw.shopReviews);
  return Number.isFinite(v) && v >= 0 ? v : null;
}

function isTrustedShop(raw) {
  if (!raw) return false;
  const shopText = norm([raw.shop, raw.mall].filter(Boolean).join(' '));
  return TRUSTED_SHOP_RE.test(shopText);
}

function isLowReviewShop(raw) {
  const count = shopReviewsOf(raw);
  return count !== null && count < MIN_SHOP_REVIEWS && !isTrustedShop(raw);
}

function isOrderedSubsequence(needle, haystack) {
  let i = 0;
  for (const ch of haystack) {
    if (ch === needle[i]) i += 1;
    if (i === needle.length) return true;
  }
  return false;
}

function matchesCjkQualifier(item, p) {
  const title = item.searchText || '';
  if (title.includes(p) || isOrderedSubsequence(p, title)) return true;
  // 同品牌同系列的近似款（如「探刻秋冬撞色哈苏线圆领…」没有「暖绒」二字但仍是探刻官方旗舰店同系列）：
  // 取限定词开头能在标题/店铺名里找到的品牌前缀（至少 2 字），再要求标题命中剩余描述词里的连续两字
  const shop = compact([item.shop, item.mall].filter(Boolean).join(''));
  let brandPart = '';
  for (let len = Math.min(p.length - 1, 6); len >= 2; len -= 1) {
    const prefix = p.slice(0, len);
    if (title.includes(prefix) || shop.includes(prefix)) {
      brandPart = prefix;
      break;
    }
  }
  if (!brandPart) return false;
  const rest = p.slice(brandPart.length);
  for (let i = 0; i + 2 <= rest.length; i += 1) {
    if (title.includes(rest.slice(i, i + 2))) return true;
  }
  return false;
}

function matchesQualifierPart(item, part) {
  const p = compact(part);
  if (!p) return false;
  if (!item.searchText.includes(p)) {
    const cjkPhrase = /^[\u4e00-\u9fff]{4,}$/.test(p);
    if (!cjkPhrase || !matchesCjkQualifier(item, p)) return false;
  }
  if (!MODEL_TOKEN_RE.test(p)) return true;
  const text = norm(item.title);
  const escaped = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (!new RegExp(`(^|[^a-z0-9])${escaped}(?![a-z0-9])`).test(text)) return false;
  // “M650 M / M650 L”这类空格分隔的衍生型号也按不匹配处理
  if (/\d$/.test(p) && new RegExp(`(^|[^a-z0-9])${escaped}[\\s-]+[ml](?![a-z0-9])`).test(text)) return false;
  // “M650/650L”“M650/L”这类一个链接混卖大小手型号的报价也剔除
  if (new RegExp(`(^|[^a-z0-9])${escaped}\\s*/\\s*(?=[a-z0-9])`).test(text)) return false;
  const tokens = text.match(/[a-z]{1,4}\d{2,5}[a-z]{0,3}/g) || [];
  return tokens.every((t) => t === p);
}

const STOP_WORDS = [
  '旗舰店', '官方', '正品', '包邮', '新款', '特价', '清仓', '爆款', '热卖', '同款', '春秋', '春季', '夏季', '秋季', '冬季', '四季',
  '男士', '女士', '男款', '女款', '男装', '女装', '童装', '儿童', '长袖', '短袖', '2024', '2025', '2026', '2027', '男', '女', '的', '款', '装',
].sort((a, b) => b.length - a.length);

function round2(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function round1(value) {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

function unique(list) {
  return [...new Set(list.filter(Boolean))];
}

export function analyzeQuery(rawQuery) {
  const raw = String(rawQuery || '').replace(/\s+/g, ' ').trim();
  const normalized = norm(raw);
  const brandHit = matchBrandInText(normalized);
  const categoryHit = detectCategoryFromQuery(normalized);
  const attrs = extractAttrs(normalized);
  const modelCodes = unique(normalized.match(/\d{6,}/g) || []);

  let residue = compact(normalized);
  const strip = (value) => {
    const c = compact(value);
    if (c) residue = residue.split(c).join('');
  };
  if (brandHit) {
    for (const alias of brandHit.brand.aliases) strip(alias);
  }
  if (categoryHit) {
    strip(categoryHit.keyword);
    for (const kw of CATEGORY_MAP.get(categoryHit.key)?.query || []) strip(kw);
  }
  for (const code of modelCodes) strip(code);
  for (const word of STOP_WORDS) strip(word);
  const qualifiers = residue
    .split(/[^a-z0-9\u4e00-\u9fff]+/g)
    .filter((part) => part.length >= 2 && !/^\d+$/.test(part));
  for (const q of [...qualifiers]) strip(q);

  return {
    raw,
    normalized,
    brand: brandHit
      ? { name: brandHit.name, alias: brandHit.alias, brand: brandHit.brand }
      : null,
    category: categoryHit
      ? { key: categoryHit.key, keyword: categoryHit.keyword, label: CATEGORY_MAP.get(categoryHit.key)?.label || categoryHit.keyword }
      : null,
    qualifiers: unique(qualifiers),
    modelCodes,
    explicitAudience: attrs.audience !== 'any' ? attrs.audience : null,
    explicitSleeve: attrs.sleeve !== 'unknown' ? attrs.sleeve : null,
  };
}

export function prepareItems(rawItems, brand = null) {
  const map = new Map();
  for (const raw of rawItems || []) {
    if (!raw || raw.ended) continue;
    const platform = raw.platform || platformOfMall(raw.mall);
    if (platform !== 'taobao' && platform !== 'jd') continue;
    if (!raw.title || !Number.isFinite(Number(raw.price)) || Number(raw.price) <= 0) continue;
    if (isNonNewItem(raw)) continue;
    if (isLowRatedShop(raw)) continue;
    if (isLowReviewShop(raw)) continue;
    if (brand && !itemMatchesBrand(raw.title, brand.brand || brand)) continue;

    const categoryKey = raw.categoryHint || detectItemCategory(raw.title);
    const attrs = extractAttrs(raw.title);
    const dedupeKey = `${platform}|${compact(raw.title)}`;
    const item = {
      ...raw,
      platform,
      platformLabel: PLATFORM_LABELS[platform].full,
      price: Number(raw.price),
      categoryKey,
      categoryLabel: categoryKey ? CATEGORY_MAP.get(categoryKey)?.label || categoryKey : null,
      audience: attrs.audience,
      sleeve: attrs.sleeve,
      searchText: compact(raw.title),
      dedupeKey,
    };
    const prev = map.get(dedupeKey);
    if (!prev || item.price < prev.price - 0.001) map.set(dedupeKey, item);
  }
  return [...map.values()].sort((a, b) => a.price - b.price);
}

export function attrLabel(item) {
  const audience = { men: '男款', women: '女款', kids: '童装', any: '' }[item.audience] ?? '';
  const sleeve = SLEEVE_KEYS.has(item.categoryKey) && item.sleeve !== 'unknown'
    ? { long: '长袖', short: '短袖' }[item.sleeve]
    : '';
  const cat = item.categoryLabel || '';
  return `${audience}${sleeve}${cat}` || '其他商品';
}

function attrParts(item) {
  return {
    audience: item.audience || 'any',
    sleeve: SLEEVE_KEYS.has(item.categoryKey) ? item.sleeve || 'unknown' : 'unknown',
  };
}

function countPlatforms(items) {
  return {
    taobao: items.filter((i) => i.platform === 'taobao').length,
    jd: items.filter((i) => i.platform === 'jd').length,
  };
}

function choosePrimary(pool, analysis, { keepSeriesPool = false } = {}) {
  if (!pool.length) {
    return {
      mode: 'empty', items: [], itemsForOffers: [], label: '', basisLabel: '',
      fairness: 'none', detail: '没有找到在售的相关报价。', modelMissing: analysis.modelCodes.length > 0,
    };
  }

  if (analysis.modelCodes.length) {
    const codes = analysis.modelCodes;
    const exact = pool.filter((it) => codes.some((code) => it.searchText.includes(code)));
    if (exact.length) {
      const counts = countPlatforms(exact);
      const label = `款号 ${codes[0]}`;
      return {
        mode: 'model',
        items: exact,
        label,
        basisLabel: `同款 · ${label}`,
        fairness: 'high',
        detail: counts.taobao && counts.jd
          ? `两边都找到款号 ${codes.join(' / ')} 的报价，直接按同款最低价对比。`
          : `只在一方找到款号 ${codes.join(' / ')} 的报价，另一方暂未见到同款。`,
      };
    }
    return {
      mode: 'model-missing',
      items: [],
      label: `款号 ${codes[0]}`,
      basisLabel: `指定款号 ${codes[0]}`,
      fairness: 'none',
      detail: `没有找到款号 ${codes.join(' / ')} 的在售报价，可以去掉款号后按品类再比一次。`,
      modelMissing: true,
    };
  }

  const byCategory = new Map();
  for (const item of pool) {
    if (!item.categoryKey) continue;
    if (!byCategory.has(item.categoryKey)) byCategory.set(item.categoryKey, []);
    byCategory.get(item.categoryKey).push(item);
  }

  let targetCategory = analysis.category?.key || null;
  let categoryItems = targetCategory ? pool.filter((it) => it.categoryKey === targetCategory) : [];
  let autoPickedCategory = false;

  if (!targetCategory && !keepSeriesPool) {
    const shared = [...byCategory.entries()]
      .map(([key, items]) => ({ key, items, counts: countPlatforms(items) }))
      .filter((entry) => entry.counts.taobao > 0 && entry.counts.jd > 0)
      .sort((a, b) => (b.items.length - a.items.length) || (a.items[0].price - b.items[0].price));
    if (shared.length) {
      targetCategory = shared[0].key;
      categoryItems = shared[0].items;
      autoPickedCategory = true;
    }
  }

  if (targetCategory && categoryItems.length) {
    const catDef = CATEGORY_MAP.get(targetCategory);
    const counts = countPlatforms(categoryItems);
    const isApparel = APPAREL_KEYS.has(targetCategory);
    const sleeveRelevant = SLEEVE_KEYS.has(targetCategory);
    const knownSleeve = categoryItems.filter((i) => i.sleeve !== 'unknown').length;
    const includeSleeve = sleeveRelevant && knownSleeve / categoryItems.length >= 0.7;

    if (counts.taobao > 0 && counts.jd > 0 && isApparel) {
      const groups = new Map();
      for (const item of categoryItems) {
        const parts = attrParts(item);
        const key = `${targetCategory}|${parts.audience}|${includeSleeve ? parts.sleeve : 'all'}`;
        if (!groups.has(key)) groups.set(key, { key, audience: parts.audience, sleeve: includeSleeve ? parts.sleeve : 'all', items: [] });
        groups.get(key).items.push(item);
      }
      const sharedGroups = [...groups.values()].map((group) => {
        const gc = countPlatforms(group.items);
        const specificity = (group.audience !== 'any' ? 0.75 : 0) + (includeSleeve && group.sleeve !== 'unknown' ? 0.35 : 0);
        return { ...group, counts: gc, score: group.items.length + specificity };
      }).filter((g) => g.counts.taobao > 0 && g.counts.jd > 0)
        .sort((a, b) => (b.score - a.score) || (b.items.length - a.items.length));

      if (sharedGroups.length) {
        const best = sharedGroups[0];
        const audienceLabel = { men: '男款', women: '女款', kids: '童装', any: '' }[best.audience] || '';
        const sleeveLabel = includeSleeve && best.sleeve !== 'unknown' ? { long: '长袖', short: '短袖' }[best.sleeve] : '';
        const label = `${audienceLabel}${sleeveLabel}${catDef.label}`;
        const prefix = autoPickedCategory ? `未指定品类，先看优惠最多的「${catDef.label}」。` : '';
        return {
          mode: 'subgroup',
          items: best.items,
          categoryKey: targetCategory,
          label,
          basisLabel: `同类同属性 · ${label}`,
          fairness: audienceLabel && sleeveLabel ? 'high' : 'medium',
          detail: `${prefix}两边没有完全同款，按「${label}」各自最低价对比。`,
          subgroup: { audience: best.audience, sleeve: best.sleeve, categoryKey: targetCategory },
        };
      }
      return {
        mode: 'category',
        items: categoryItems,
        categoryKey: targetCategory,
        label: catDef.label,
        basisLabel: `同类最低价 · ${catDef.label}`,
        fairness: 'medium',
        detail: `${autoPickedCategory ? `未指定品类，先看优惠最多的「${catDef.label}」。` : ''}两边的款式属性不一致，按「${catDef.label}」各自最低价对比。`,
      };
    }

    return {
      mode: 'category',
      items: categoryItems,
      categoryKey: targetCategory,
      label: catDef.label,
      basisLabel: `同类最低价 · ${catDef.label}`,
      fairness: counts.taobao && counts.jd ? 'medium' : 'low',
      detail: counts.taobao && counts.jd
        ? `按「${catDef.label}」同类最低价对比。`
        : `「${catDef.label}」只在${counts.taobao ? '淘宝 / 天猫' : '京东'}找到报价。`,
    };
  }

  const counts = countPlatforms(pool);
  return {
    mode: 'related',
    items: pool,
    label: analysis.category?.label || '相关商品',
    basisLabel: analysis.category
      ? `相关报价 · ${analysis.category.label}`
      : '相关商品最低价（口径较宽）',
    fairness: counts.taobao && counts.jd ? 'low' : 'low',
    detail: counts.taobao && counts.jd
      ? (keepSeriesPool
        ? '未指定具体品类，按命中的同品牌 / 同系列报价各自最低价对比。'
        : '没有找到两边都有的严格同类，先按相关商品的最低价作参考。')
      : `只在一方找到相关报价。`,
  };
}

function needFallback(items, analysis) {
  if (items.length < 4) return true;
  const counts = countPlatforms(items);
  if (!counts.taobao || !counts.jd) return true;
  if (analysis.category) {
    const catCounts = countPlatforms(items.filter((it) => it.categoryKey === analysis.category.key));
    if (!catCounts.taobao || !catCounts.jd) return true;
  }
  return false;
}

function serializeOffer(item, { isBest = false, inPrimary = true, excludedReason = null } = {}) {
  return {
    id: item.id,
    platform: item.platform,
    platformLabel: item.platformLabel,
    mall: item.mall,
    title: item.title,
    price: round2(item.price),
    priceText: item.priceText,
    priceNote: item.priceNote || '',
    time: item.time,
    tags: item.tags || [],
    img: item.img || '',
    link: item.link || '',
    categoryLabel: item.categoryLabel,
    attrSummary: attrLabel(item),
    shopRating: shopRatingOf(item),
    shopReviews: shopReviewsOf(item),
    isBest,
    inPrimary,
    excludedReason,
  };
}

export function buildComparison(analysis, rawItems, meta = {}) {
  const baseItems = prepareItems(rawItems, analysis.brand);
  // 合并多个查询来源后 prepareItems 已按 平台+标题 去重
  let workingBase = baseItems;
  let qualifiersApplied = false;
  let qualifierNote = null;

  if (analysis.qualifiers.length) {
    const qParts = analysis.qualifiers.map((q) => compact(q));
    const qualified = baseItems.filter((it) => qParts.every((part) => matchesQualifierPart(it, part)));
    const qc = countPlatforms(qualified);
    if (qualified.length >= 2 && qc.taobao > 0 && qc.jd > 0) {
      workingBase = qualified;
      qualifiersApplied = true;
    } else if (qualified.length > 0) {
      workingBase = qualified;
      qualifiersApplied = true;
      qualifierNote = `「${analysis.qualifiers.join(' ')}」只在一方命中，口径已尽量收紧。`;
    } else {
      qualifierNote = baseItems.length
        ? `「${analysis.qualifiers.join(' ')}」在两边都没有命中，已放宽为更宽口径。`
        : `「${analysis.qualifiers.join(' ')}」在两边都没有命中，建议换个更短或更通用的关键词。`;
    }
  }

  let categoryPool = analysis.category
    ? workingBase.filter((it) => it.categoryKey === analysis.category.key)
    : workingBase;

  let attrsApplied = { audience: false, sleeve: false };
  if (categoryPool.length) {
    if (analysis.explicitAudience) {
      const filtered = categoryPool.filter((it) => it.audience === analysis.explicitAudience);
      if (filtered.length) {
        categoryPool = filtered;
        attrsApplied.audience = true;
      }
    }
    if (analysis.explicitSleeve && (!analysis.category || SLEEVE_KEYS.has(analysis.category.key))) {
      const filtered = categoryPool.filter((it) => it.sleeve === analysis.explicitSleeve);
      if (filtered.length) {
        categoryPool = filtered;
        attrsApplied.sleeve = true;
      }
    }
  }

  const hasCjkQualifier = analysis.qualifiers.some((q) => /[\u4e00-\u9fff]{2,}/.test(compact(q)) && !MODEL_TOKEN_RE.test(compact(q)));
  const keepSeriesPool = !analysis.category && qualifiersApplied && hasCjkQualifier;
  const primary = choosePrimary(categoryPool, analysis, { keepSeriesPool });
  // 限定词没命中时把提示写进口径说明，避免结论看起来像同款比价
  const effectiveDetail = primary.mode !== 'empty' && qualifierNote ? `${qualifierNote}${primary.detail}` : primary.detail;
  const matchedItems = primary.items || [];
  const matchedKeys = new Set(matchedItems.map((it) => it.dedupeKey));

  const perPlatform = {};
  for (const key of ['taobao', 'jd']) {
    const items = matchedItems.filter((it) => it.platform === key).sort((a, b) => a.price - b.price);
    const low = items.length ? round2(items[0].price) : null;
    perPlatform[key] = {
      key,
      label: PLATFORM_LABELS[key].full,
      short: PLATFORM_LABELS[key].short,
      low,
      count: items.length,
      matched: items.length > 0,
      offers: items.slice(0, MATCHED_LIMIT).map((item, index) => serializeOffer(item, { isBest: index === 0, inPrimary: true })),
    };
  }

  let otherAll = baseItems.filter((it) => !matchedKeys.has(it.dedupeKey));
  if (primary.mode === 'model' && matchedItems.length) {
    // 款号精准比价时，未计入的参考报价只保留同品类，避免把整个品牌店铺都堆进来
    const catKeys = new Set(matchedItems.map((it) => it.categoryKey).filter(Boolean));
    if (catKeys.size) otherAll = otherAll.filter((it) => catKeys.has(it.categoryKey));
  }
  const qualifierParts = analysis.qualifiers.map((q) => compact(q));
  const otherReason = (item) => {
    if (qualifiersApplied && qualifierParts.length && !qualifierParts.every((part) => matchesQualifierPart(item, part))) {
      const strictModel = qualifierParts.some((part) => MODEL_TOKEN_RE.test(part));
      return strictModel ? `型号与「${analysis.qualifiers.join(' ')}」不完全一致` : `未含「${analysis.qualifiers.join(' ')}」`;
    }
    const label = attrLabel(item);
    return label !== primary.label ? label : '不同属性';
  };
  for (const key of ['taobao', 'jd']) {
    const list = otherAll.filter((it) => it.platform === key).sort((a, b) => a.price - b.price);
    perPlatform[key].otherCount = list.length;
    perPlatform[key].otherOffers = list.slice(0, OTHER_LIMIT).map((item) => serializeOffer(item, {
      inPrimary: false,
      excludedReason: otherReason(item),
    }));
    const lower = list.find((it) => perPlatform[key].low === null || it.price < perPlatform[key].low - 0.005);
    perPlatform[key].referenceLow = lower
      ? { price: round2(lower.price), title: lower.title, attrSummary: attrLabel(lower), mall: lower.mall }
      : null;
  }

  const taobao = perPlatform.taobao;
  const jd = perPlatform.jd;
  let verdict;

  if (taobao.matched && jd.matched) {
    const diffRaw = Math.abs(taobao.low - jd.low);
    const diff = round2(diffRaw);
    if (diffRaw < 0.005) {
      verdict = {
        kind: 'tie',
        cheaper: null,
        cheaperLabel: null,
        expensiveLabel: null,
        lowPrice: taobao.low,
        highPrice: jd.low,
        diff: 0,
        savePct: 0,
        mode: primary.mode,
        basisLabel: primary.basisLabel,
        basisShort: primary.label,
        basisDetail: effectiveDetail,
        fairness: primary.fairness,
        headline: '两边同价',
        subline: '两边最低价一样',
      };
    } else {
      const cheaper = taobao.low < jd.low ? 'taobao' : 'jd';
      const expensive = cheaper === 'taobao' ? 'jd' : 'taobao';
      const low = perPlatform[cheaper].low;
      const high = perPlatform[expensive].low;
      verdict = {
        kind: 'winner',
        cheaper,
        cheaperLabel: PLATFORM_LABELS[cheaper].full,
        expensiveLabel: PLATFORM_LABELS[expensive].full,
        lowPrice: low,
        highPrice: high,
        diff,
        savePct: high > 0 ? round1((diffRaw / high) * 100) : 0,
        mode: primary.mode,
        basisLabel: primary.basisLabel,
        basisShort: primary.label,
        basisDetail: effectiveDetail,
        fairness: primary.fairness,
        headline: `${PLATFORM_LABELS[cheaper].short}更低`,
        subline: `比${PLATFORM_LABELS[expensive].short}低 ¥${diff.toFixed(2)}`,
      };
    }
  } else if (taobao.matched || jd.matched) {
    const available = taobao.matched ? 'taobao' : 'jd';
    const missing = available === 'taobao' ? 'jd' : 'taobao';
    verdict = {
      kind: 'single',
      cheaper: null,
      cheaperLabel: null,
      expensiveLabel: null,
      available,
      missing,
      lowPrice: perPlatform[available].low,
      highPrice: null,
      diff: null,
      savePct: null,
      mode: primary.mode,
      basisLabel: primary.basisLabel,
      basisShort: primary.label,
      basisDetail: effectiveDetail,
      fairness: primary.fairness,
      headline: `${PLATFORM_LABELS[available].short}有货`,
      subline: `只找到${PLATFORM_LABELS[available].full}的报价，${PLATFORM_LABELS[missing].short}暂无可比商品`,
    };
  } else {
    const noneHref = { taobao: meta.links?.taobao, jd: meta.links?.jd };
    verdict = {
      kind: 'none',
      cheaper: null,
      cheaperLabel: null,
      expensiveLabel: null,
      lowPrice: null,
      highPrice: null,
      diff: null,
      savePct: null,
      mode: primary.mode,
      basisLabel: primary.basisLabel,
      basisShort: primary.label,
      basisDetail: effectiveDetail,
      fairness: 'none',
      headline: primary.modelMissing ? '没找到这个款号' : '暂无可比报价',
      subline: primary.modelMissing
        ? `公开优惠里暂时没有款号 ${(analysis.modelCodes || []).join(' / ')}，试试去掉款号按品类搜`
        : '两边都没有翻到在售的相关优惠，换个更短的关键词试试',
      noneHref,
    };
  }

  const outsideLows = [];
  if (verdict.kind === 'winner' || verdict.kind === 'tie') {
    for (const key of ['taobao', 'jd']) {
      const low = perPlatform[key].low;
      if (low === null) continue;
      const cheaperOthers = otherAll
        .filter((it) => it.platform === key && it.price < low - 0.005)
        .sort((a, b) => a.price - b.price);
      if (!cheaperOthers.length) continue;
      // 每个平台最多提示两条：最低的其他口径报价 + 最低的同品类不同属性报价
      const picked = [];
      const seen = new Set();
      const add = (item) => {
        if (!item) return;
        const tag = `${item.categoryKey}|${attrLabel(item)}`;
        if (seen.has(tag)) return;
        seen.add(tag);
        picked.push(item);
      };
      add(cheaperOthers[0]);
      // 最低价若来自别的品类，再补一条同品类但属性不同的低价，避免把同价同类的重复堆上来
      if (primary.categoryKey && picked[0] && picked[0].categoryKey !== primary.categoryKey) {
        add(cheaperOthers.find((it) => it.categoryKey === primary.categoryKey));
      }
      for (const item of picked.slice(0, 2)) {
        outsideLows.push({
          platform: key,
          platformLabel: PLATFORM_LABELS[key].full,
          price: round2(item.price),
          title: item.title,
          attrSummary: attrLabel(item),
          mall: item.mall,
        });
      }
    }
  }

  const notes = [];
  const nonNewExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && isNonNewItem(raw)).length;
  if (nonNewExcluded > 0) notes.push(`已排除 ${nonNewExcluded} 条二手/拆封/翻新/展示机等非全新报价，只比较全新在售商品。`);
  const lowRatedExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && !isNonNewItem(raw) && isLowRatedShop(raw)).length;
  if (lowRatedExcluded > 0) notes.push(`已排除 ${lowRatedExcluded} 条店铺评分低于 4.5 的报价。`);
  const lowReviewExcluded = (rawItems || []).filter((raw) => raw && !raw.ended && !isNonNewItem(raw) && !isLowRatedShop(raw) && isLowReviewShop(raw)).length;
  if (lowReviewExcluded > 0) notes.push(`已排除 ${lowReviewExcluded} 条评价数少于 ${MIN_SHOP_REVIEWS} 的店铺报价。`);
  if (qualifierNote && primary.mode === 'empty') notes.push(qualifierNote);
  if (primary.mode === 'model' && verdict.kind === 'single') {
    notes.push(`${PLATFORM_LABELS[verdict.missing].full}暂未见到该款号，建议直接跳转平台确认。`);
  }
  if (primary.mode === 'model-missing') {
    const filtered = baseItems.slice(0, 3).map((it) => it.title);
    if (filtered.length) notes.push(`可参考去掉款号后的搜索词：${[analysis.brand?.name, analysis.category?.keyword].filter(Boolean).join(' ') || analysis.raw}`);
  }
  if (attrsApplied.audience || attrsApplied.sleeve) {
    notes.push(`已按你指定的「${[analysis.explicitAudience === 'men' ? '男款' : analysis.explicitAudience === 'women' ? '女款' : analysis.explicitAudience === 'kids' ? '童装' : '', analysis.explicitSleeve === 'long' ? '长袖' : analysis.explicitSleeve === 'short' ? '短袖' : ''].filter(Boolean).join(' ')}」筛选。`);
  }
  if (primary.mode === 'subgroup' && primary.fairness !== 'high') {
    notes.push('部分报价未标注性别或袖长，已按可确认的属性归组。');
  }

  // 没有任何品牌 / 品类可识别时，残余词只是原查询本身，不适合当建议
  const hasAnchor = Boolean(analysis.brand || analysis.category);
  const suggestions = unique([
    analysis.brand?.name,
    analysis.category?.keyword,
    analysis.brand && analysis.category ? `${analysis.brand.name} ${analysis.category.keyword}` : null,
    ...(hasAnchor ? analysis.qualifiers : []),
    ...(analysis.qualifiers.length && analysis.brand ? [`${analysis.brand.name} ${analysis.category?.keyword || ''}`.trim()] : []),
  ]).filter((s) => compact(s) !== compact(analysis.raw)).slice(0, 4);

  return {
    ok: true,
    query: analysis.raw,
    fetchedAt: new Date().toISOString(),
    source: {
      name: SOURCE.name,
      short: SOURCE.short,
      url: SOURCE.url,
      note: '聚合公开优惠报价，价格与库存以淘宝 / 天猫、京东结算页为准。',
      ...meta,
    },
    analysis: {
      brand: analysis.brand ? analysis.brand.name : null,
      category: analysis.category,
      qualifiers: analysis.qualifiers,
      qualifiersApplied,
      modelCodes: analysis.modelCodes,
      explicitAudience: analysis.explicitAudience,
      explicitSleeve: analysis.explicitSleeve,
    },
    verdict,
    platforms: perPlatform,
    outsideLows,
    notes: unique(notes),
    links: meta.links,
    suggestions,
    activeScanned: baseItems.length,
    poolCount: matchedItems.length,
  };
}

export async function compareProducts(rawQuery, { refresh = false } = {}) {
  const startedAt = Date.now();
  const analysis = analyzeQuery(rawQuery);
  if (!analysis.raw) throw new DealsSourceError('请输入商品名称', 400);
  if (analysis.raw.length > 60) throw new DealsSourceError('商品名称请控制在 60 个字以内', 400);

  const queriesUsed = [];
  const rawAll = [];
  let pagesScanned = 0;
  let totalParsed = 0;
  let partial = false;
  let initialError = null;

  try {
    const initial = await fetchDeals(analysis.raw, { refresh });
    rawAll.push(...initial.items);
    queriesUsed.push(analysis.raw);
    pagesScanned += initial.pagesScanned;
    totalParsed += initial.items.length;
    partial ||= initial.partial;
  } catch (error) {
    initialError = error;
  }

  let prepared = prepareItems(rawAll, analysis.brand);
  if (!queriesUsed.length || needFallback(prepared, analysis)) {
    const fallbacks = unique([
      analysis.brand?.name,
      analysis.category?.keyword,
    ]).filter((q) => norm(q) !== analysis.normalized && compact(q) !== compact(analysis.raw));
    for (const fallback of fallbacks.slice(0, 2)) {
      if (pagesScanned >= MAX_PAGES_TOTAL * 2) break;
      try {
        const deals = await fetchDeals(fallback, { refresh });
        rawAll.push(...deals.items);
        queriesUsed.push(fallback);
        pagesScanned += deals.pagesScanned;
        totalParsed += deals.items.length;
        partial ||= deals.partial;
        prepared = prepareItems(rawAll, analysis.brand);
        if (!needFallback(prepared, analysis)) break;
      } catch {
        // 单个备用查询失败不阻断整体
      }
    }
  }

  if (!queriesUsed.length) {
    throw initialError || new DealsSourceError('数据源暂时不可用，请稍后再试');
  }

  const links = {
    taobao: `https://s.taobao.com/search?q=${encodeURIComponent(analysis.raw)}`,
    jd: `https://search.jd.com/Search?keyword=${encodeURIComponent(analysis.raw)}&enc=utf-8`,
  };

  const result = buildComparison(analysis, rawAll, {
    queriesUsed,
    pagesScanned,
    totalParsed,
    partial,
    fallbackUsed: queriesUsed.length > 1,
    links,
  });
  result.elapsedMs = Date.now() - startedAt;
  if (initialError && queriesUsed.length) {
    result.notes.unshift('完整关键词没有取到数据，已自动用更短的关键词取数。');
  }
  return result;
}

const FILTER_SHOP_DEFS = {
  flagship: { label: '旗舰店/官方店', test: (item) => /旗舰店|官方店|官方旗舰/.test(String(item.mall || '')) },
  self: { label: '自营/超市', test: (item) => /自营|京东超市|天猫超市/.test(String(item.mall || '')) },
  subsidy: { label: '百亿补贴/补贴', test: (item) => /百亿补贴|国家补贴|政府补贴/.test(`${item.mall || ''} ${item.title || ''}`) },
};

function priceLimitOf(value) {
  if (value === '' || value === null || value === undefined) return '';
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) return '';
  return Math.round(n * 100) / 100;
}

export function normalizeFilters(raw) {
  const shops = Array.isArray(raw?.shops)
    ? [...new Set(raw.shops.filter((key) => Object.prototype.hasOwnProperty.call(FILTER_SHOP_DEFS, key)))]
    : [];
  return {
    shops,
    minPrice: priceLimitOf(raw?.minPrice),
    maxPrice: priceLimitOf(raw?.maxPrice),
  };
}

export function describeFilters(raw) {
  const filters = normalizeFilters(raw);
  const parts = [];
  if (filters.shops.length) parts.push(filters.shops.map((key) => FILTER_SHOP_DEFS[key].label).join('、'));
  if (filters.minPrice !== '') parts.push(`¥${filters.minPrice} 以上`);
  if (filters.maxPrice !== '') parts.push(`¥${filters.maxPrice} 以下`);
  return parts.join(' · ');
}

export function filterRawItems(rawItems, rawFilters) {
  const filters = normalizeFilters(rawFilters);
  const active = filters.shops.length > 0 || filters.minPrice !== '' || filters.maxPrice !== '';
  const total = Array.isArray(rawItems) ? rawItems.length : 0;
  if (!active) {
    return { items: rawItems || [], total, kept: total, excluded: 0, active: false, desc: '', filters };
  }
  const items = (rawItems || []).filter((item) => {
    if (!item) return false;
    if (filters.shops.length) {
      const hitShop = filters.shops.some((key) => FILTER_SHOP_DEFS[key]?.test(item));
      if (!hitShop) return false;
    }
    const price = Number(item.price);
    if (!Number.isFinite(price)) return false;
    if (filters.minPrice !== '' && price < filters.minPrice) return false;
    if (filters.maxPrice !== '' && price > filters.maxPrice) return false;
    return true;
  });
  return {
    items,
    total,
    kept: items.length,
    excluded: total - items.length,
    active: true,
    desc: describeFilters(filters),
    filters,
  };
}

export const __test__ = { choosePrimary, countPlatforms, PLATFORM_LABELS };
export { detectItemCategory };
