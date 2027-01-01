import * as cheerio from 'cheerio';
import crypto from 'node:crypto';
import { norm } from './catalog.mjs';

export const SOURCE = {
  name: '慢慢买公开优惠数据',
  short: '公开优惠聚合',
  url: 'https://www.manmanbuy.com/',
};

const BASE = 'https://s.manmanbuy.com/pc/search/result';
const HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Referer: 'https://www.manmanbuy.com/',
  'Accept-Language': 'zh-CN,zh;q=0.9',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
};
const MAX_PAGES = 12;
const PAGE_CONCURRENCY = 4;
const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CACHE_ENTRIES = 40;

const cache = new Map();
const inflight = new Map();

export class DealsSourceError extends Error {
  constructor(message, statusCode = 502) {
    super(message);
    this.name = 'DealsSourceError';
    this.statusCode = statusCode;
  }
}

export function platformOfMall(mall = '') {
  if (/京东/.test(mall)) return 'jd';
  if (/天猫|淘宝/.test(mall)) return 'taobao';
  return null;
}

function cleanTitle(raw = '') {
  let title = String(raw).replace(/\s+/g, ' ').trim();
  for (let i = 0; i < 3; i++) {
    const next = title.replace(/^(闭眼买|再降价|百亿补贴|历史低价|绝对值|手慢无|预告|新品|点|可用券|券后)[:：]\s*/, '');
    if (next === title) break;
    title = next;
  }
  return title.trim();
}

function extractId(link, title, mall, time) {
  const fromLink = link.match(/discuxiao_(\d+)/);
  if (fromLink) return fromLink[1];
  return crypto.createHash('sha1').update(`${title}|${mall}|${time}|${link}`).digest('hex').slice(0, 12);
}

export function parseListing(html) {
  const $ = cheerio.load(html);
  const items = [];
  $('div[class*="DiscountItemPC_box"]').each((_, el) => {
    const box = $(el);
    const titleBox = box.find('[class*="DiscountItemPC_itemTitle"]').first();
    const titleEl = titleBox.find('a').first().length ? titleBox.find('a').first() : titleBox;
    const title = cleanTitle(titleEl.attr('title') || titleEl.text());
    if (!title) return;

    const goEl = box.find('a[class*="DiscountItemPC_itemGoBuy"]').first();
    const link = goEl.attr('href') || titleEl.attr('href') || '';
    const imgEl = box.find('img').first();
    const img = imgEl.attr('src') || imgEl.attr('data-src') || '';
    const subBox = box.find('[class*="DiscountItemPC_itemSubTitle"]').first();
    const priceText = (subBox.find('a').first().length ? subBox.find('a').first() : subBox).text().replace(/\s+/g, ' ').trim();
    const priceMatch = priceText.match(/(\d+(?:\.\d+)?)/);
    const price = priceMatch ? Number(priceMatch[1]) : NaN;
    const mall = box.find('span[class*="DiscountItemPC_itemMall"]').first().text().trim();
    const time = box.find('span[class*="DiscountItemPC_itemTime"]').first().text().trim();
    const tags = [];
    box.find('div[class*="DiscountItemPC_itemTag__"]').each((__, tagEl) => {
      const tag = $(tagEl).text().trim();
      if (tag && !tags.includes(tag)) tags.push(tag);
    });
    const ended = box.find('[class*="DiscountItemPC_itemOver"]').length > 0;
    if (!Number.isFinite(price) || price <= 0) return;

    items.push({
      id: extractId(link, title, mall, time),
      title,
      price,
      priceText,
      priceNote: priceText.replace(/^[¥￥]?\s*\d+(?:\.\d+)?\s*元?/, '').trim(),
      link: link.startsWith('//') ? `https:${link}` : link,
      img: img.startsWith('//') ? `https:${img}` : img,
      mall,
      time,
      tags,
      ended,
      platform: platformOfMall(mall),
    });
  });

  const text = $('body').text();
  const noMatch = /没有符合条件的爆料|没有找到相关/.test(text);
  if (noMatch) return { items: [], totalPages: 1, noMatch: true };
  const pageMatch = text.match(/共\s*(\d+)\s*页/);
  const totalPages = pageMatch ? Number(pageMatch[1]) : 1;
  return { items, totalPages, noMatch: false };
}

async function fetchPage(keyword, page) {
  const url = `${BASE}?keyword=${encodeURIComponent(keyword)}&c=discount&pageId=${page}`;
  let lastError;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const html = await res.text();
      if (!/DiscountItemPC|PaginationPC|找不到|没有符合/.test(html)) {
        throw new Error('返回内容不是比价列表');
      }
      return html;
    } catch (error) {
      lastError = error;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw new DealsSourceError(`数据源请求失败：${lastError?.message || '未知错误'}`);
}

async function mapPool(list, concurrency, worker) {
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, list.length) }, async () => {
    while (cursor < list.length) {
      const index = cursor++;
      await worker(list[index], index);
    }
  });
  await Promise.all(runners);
}

function pruneCache() {
  const now = Date.now();
  for (const [key, value] of cache) {
    if (now - value.cachedAt > CACHE_TTL_MS) cache.delete(key);
  }
  while (cache.size > MAX_CACHE_ENTRIES) {
    const oldest = cache.keys().next().value;
    cache.delete(oldest);
  }
}

export async function fetchDeals(keyword, { refresh = false } = {}) {
  const cleaned = String(keyword || '').replace(/\s+/g, ' ').trim();
  if (!cleaned) throw new DealsSourceError('请输入商品名称', 400);
  const cacheKey = norm(cleaned);
  const cached = cache.get(cacheKey);
  if (!refresh && cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
    return { ...cached.value, cacheHit: true };
  }
  if (!refresh && inflight.has(cacheKey)) return inflight.get(cacheKey);

  const task = (async () => {
    let first = parseListing(await fetchPage(cleaned, 1));
    // 偶发限流会返回“没有符合条件的爆料”，稍等重试，避免把临时空页当成无结果
    for (let attempt = 0; attempt < 2 && first.items.length === 0; attempt++) {
      await new Promise((r) => setTimeout(r, 600 + attempt * 500));
      first = parseListing(await fetchPage(cleaned, 1));
    }
    const totalPages = Math.min(Math.max(first.totalPages || 1, 1), MAX_PAGES);
    const pages = new Map([[1, first]]);
    const failedPages = [];
    if (totalPages > 1) {
      const rest = Array.from({ length: totalPages - 1 }, (_, i) => i + 2);
      await mapPool(rest, PAGE_CONCURRENCY, async (page) => {
        try {
          pages.set(page, parseListing(await fetchPage(cleaned, page)));
        } catch {
          failedPages.push(page);
        }
      });
    }
    const items = [];
    for (let p = 1; p <= totalPages; p++) {
      const parsed = pages.get(p);
      if (parsed) items.push(...parsed.items);
    }
    const value = {
      keyword: cleaned,
      items,
      pagesScanned: pages.size,
      totalPages,
      failedPages: failedPages.sort((a, b) => a - b),
      partial: failedPages.length > 0,
      noMatch: Boolean(first.noMatch),
      fetchedAt: new Date().toISOString(),
    };
    cache.set(cacheKey, { cachedAt: Date.now(), value });
    pruneCache();
    return value;
  })();

  inflight.set(cacheKey, task);
  try {
    const result = await task;
    return { ...result, cacheHit: false };
  } finally {
    inflight.delete(cacheKey);
  }
}

export function dealsCacheStats() {
  return { entries: cache.size, inflight: inflight.size };
}

export function clearDealsCache() {
  cache.clear();
}
