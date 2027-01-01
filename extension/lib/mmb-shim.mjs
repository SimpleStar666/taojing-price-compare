// 浏览器扩展只复用纯比价逻辑；数据由页面读取，不在这里请求任何外部数据源。
export const SOURCE = {
  name: '浏览器页面实时读取',
  short: '页面读取',
  url: '',
};

export class DealsSourceError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'DealsSourceError';
    this.status = status;
  }
}

export function platformOfMall(text) {
  const s = String(text || '');
  if (/京东|jd\.com/i.test(s)) return 'jd';
  if (/天猫|淘宝|tmall|taobao/i.test(s)) return 'taobao';
  return null;
}

export async function fetchDeals() {
  throw new DealsSourceError('浏览器扩展不直接抓取外部数据源', 501);
}
