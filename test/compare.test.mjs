import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeQuery, prepareItems, buildComparison, filterRawItems, normalizeFilters, describeFilters } from '../lib/compare.mjs';
import { detectItemCategory, extractAttrs, matchBrandInText, CATEGORY_MAP } from '../lib/catalog.mjs';
import { parseListing, platformOfMall } from '../lib/mmb.mjs';

function makeItem(platform, title, price, extra = {}) {
  return {
    id: `${platform}-${title}-${price}`,
    title,
    price,
    mall: platform === 'jd' ? '京东自营' : '天猫旗舰店',
    platform,
    ended: false,
    link: 'https://example.com/item',
    img: '',
    time: '01-01 10:00',
    tags: [],
    priceText: `¥${price}`,
    priceNote: '',
    ...extra,
  };
}

test('analyzeQuery 识别品牌、品类、款号与限定词', () => {
  const a = analyzeQuery('森马 男士长袖衬衫 摇粒绒 101325105101');
  assert.equal(a.brand.name, '森马');
  assert.equal(a.category.key, 'shirt');
  assert.deepEqual(a.modelCodes, ['101325105101']);
  assert.equal(a.explicitAudience, 'men');
  assert.equal(a.explicitSleeve, 'long');
  assert.ok(a.qualifiers.includes('摇粒绒'));

  const b = analyzeQuery('梅森马吉拉 衬衫');
  assert.notEqual(b.brand?.name, '森马');
});

test('品类与属性判断覆盖易混商品', () => {
  assert.equal(detectItemCategory('森马格纹灯芯绒外套冬长袖衬衫男黑灰色调00392'), 'shirt');
  assert.equal(detectItemCategory('森马 连帽卫衣 男 宽松'), 'hoodie');
  assert.equal(detectItemCategory('优衣库 针织摇粒绒套头衫'), 'knit');
  assert.equal(detectItemCategory('绿联笔记本充电宝 20000mAh'), 'powerbank');
  assert.notEqual(detectItemCategory('CUKTECH酷态科随身LED灯迷你便携USB小夜灯移动电源充电宝键盘灯护眼台灯学生宿舍节能'), 'powerbank');
  assert.notEqual(detectItemCategory('快充头适用苹果华为手机充电宝18W快充头【3C认证】'), 'powerbank');
  assert.notEqual(detectItemCategory('拓思曼手机直播支架三脚架配件 拓展单机位 手机丨移动电源丨声卡通用夹'), 'powerbank');
  assert.equal(detectItemCategory('圣诞节礼物圣诞树小黄鸭毛绒玩具公仔玩偶挂件'), 'plush');
  assert.equal(detectItemCategory('网红毛绒玩具公仔emo可爱小猫熊玩偶娃娃'), 'plush');
  assert.notEqual(detectItemCategory('毛毛绒拖鞋 冬季保暖'), 'plush');
  assert.notEqual(detectItemCategory('惠寻 摩托车配件装饰品摆件小黄鸭玩偶公仔'), 'plush');
  assert.notEqual(detectItemCategory('小黄鸭猫咪玩具自嗨解闷神器磨牙响纸发声小猫毛绒薄荷玩偶逗猫棒'), 'plush');
  const plushQuery = analyzeQuery('小黄鸭 毛绒玩具');
  assert.equal(plushQuery.category.key, 'plush');
  assert.ok(plushQuery.qualifiers.includes('小黄鸭'));
  assert.notEqual(detectItemCategory('充电宝线 三合一快充线'), 'powerbank');
  assert.notEqual(detectItemCategory('充电宝保护套 硅胶'), 'powerbank');

  const menLong = extractAttrs('森马 男士长袖衬衫');
  assert.equal(menLong.audience, 'men');
  assert.equal(menLong.sleeve, 'long');
  const kids = extractAttrs('巴拉巴拉 童装 外套');
  assert.equal(kids.audience, 'kids');

  assert.equal(matchBrandInText('森马官方旗舰店').name, '森马');
  assert.equal(matchBrandInText('梅森马吉拉 衬衫'), null);
});

test('prepareItems 过滤已结束/非目标平台/不匹配品牌，并去重保留最低价', () => {
  const brand = matchBrandInText('森马');
  const items = prepareItems([
    makeItem('taobao', '森马 男士长袖衬衫 纯棉', 89),
    makeItem('taobao', '森马 男士长袖衬衫 纯棉', 79),
    makeItem('jd', '森马 男士长袖衬衫 纯棉', 49, { ended: true }),
    makeItem('pdd', '森马 男士长袖衬衫 纯棉', 9.9, { mall: '拼多多' }),
    makeItem('jd', '优衣库 男士长袖衬衫 纯棉', 59),
    makeItem('jd', '毕亚兹 充电宝 适用小米手机', 37.9),
  ], brand);
  assert.equal(items.length, 1);
  assert.equal(items[0].price, 79);
  const xiaomi = matchBrandInText('小米');
  const filtered = prepareItems([makeItem('jd', '毕亚兹 充电宝 适用小米手机', 37.9)], xiaomi);
  assert.equal(filtered.length, 0);
});

test('同品类同属性对比：选最具体的共享子组，并把不同属性的低价放进 outsideLows', () => {
  const query = '森马 衬衫';
  const analysis = analyzeQuery(query);
  const raw = [
    makeItem('taobao', '森马 男士长袖衬衫 纯棉 商务', 89),
    makeItem('taobao', '森马 男士长袖衬衫 纯棉 商务', 79),
    makeItem('taobao', '森马 男士长袖衬衫 牛津纺 宽松', 83.62),
    makeItem('jd', '森马 男士长袖衬衫 工装大口袋', 89),
    makeItem('jd', '森马 男士夹克 春秋休闲', 56),
    makeItem('jd', '森马 男士衬衫 纯棉 商务', 85),
    makeItem('jd', '森马 男士长袖衬衫 纯棉 商务', 49, { ended: true }),
    makeItem('pdd', '森马 男士长袖衬衫 纯棉 商务', 9.9, { mall: '拼多多' }),
    makeItem('tb', '优衣库 男士长袖衬衫 纯棉', 59, { platform: 'taobao' }),
  ];
  const result = buildComparison(analysis, raw, { links: { taobao: 'https://s.taobao.com/search?q=x', jd: 'https://search.jd.com/Search?keyword=x' } });
  assert.equal(result.verdict.kind, 'winner');
  assert.equal(result.verdict.cheaper, 'taobao');
  assert.equal(result.verdict.mode, 'subgroup');
  assert.equal(result.verdict.basisLabel, '同类同属性 · 男款长袖衬衫');
  assert.equal(result.verdict.fairness, 'high');
  assert.equal(result.platforms.taobao.low, 79);
  assert.equal(result.platforms.jd.low, 89);
  assert.equal(result.verdict.diff, 10);
  assert.equal(result.verdict.savePct, 11.2);
  assert.equal(result.platforms.taobao.count, 2);
  assert.equal(result.platforms.jd.count, 1);
  assert.equal(result.platforms.jd.otherCount, 2);
  assert.equal(result.outsideLows.length, 2);
  assert.equal(result.outsideLows[0].platform, 'jd');
  assert.equal(result.outsideLows[0].price, 56);
  assert.equal(result.outsideLows[0].attrSummary, '男款外套/夹克');
  assert.equal(result.outsideLows[1].price, 85);
  assert.equal(result.outsideLows[1].attrSummary, '男款衬衫');
  assert.equal(result.activeScanned, 5);
});

test('限定词未命中时降级到毛绒玩具同类，并在口径里写明放宽', () => {
  const analysis = analyzeQuery('小黄鸭 毛绒玩具');
  const raw = [
    makeItem('taobao', '圣诞礼物毛绒玩具小熊公仔', 29.9),
    makeItem('jd', '网红毛绒玩具公仔玩偶娃娃', 19.8),
    makeItem('taobao', '解压捏捏乐减压玩具', 5.5),
    makeItem('jd', '儿童积木玩具', 9.9),
  ];
  const result = buildComparison(analysis, raw, {});
  assert.equal(result.verdict.mode, 'category');
  assert.equal(result.verdict.basisLabel, '同类最低价 · 毛绒玩具');
  assert.equal(result.verdict.kind, 'winner');
  assert.equal(result.verdict.cheaper, 'jd');
  assert.ok(result.verdict.basisDetail.includes('小黄鸭'));
  assert.ok(result.verdict.basisDetail.includes('已放宽'));
  assert.equal(result.platforms.taobao.count, 1);
  assert.equal(result.platforms.jd.count, 1);
});

test('限定词只命中一方时收紧口径，未命中的同类报价明确标注原因', () => {
  const analysis = analyzeQuery('小黄鸭 毛绒玩具');
  const raw = [
    makeItem('jd', '爱你鸭卡通小黄鸭毛绒玩具公仔', 75),
    makeItem('jd', '网红毛绒玩具小熊公仔', 30),
    makeItem('taobao', '网红毛绒玩具小熊公仔', 29),
  ];
  const result = buildComparison(analysis, raw, {});
  assert.equal(result.verdict.mode, 'category');
  assert.equal(result.verdict.kind, 'single');
  assert.equal(result.verdict.available, 'jd');
  assert.equal(result.platforms.jd.low, 75);
  assert.equal(result.platforms.taobao.otherCount, 1);
  assert.equal(result.platforms.taobao.otherOffers[0].excludedReason, '未含「小黄鸭」');
  assert.equal(result.platforms.jd.otherOffers[0].excludedReason, '未含「小黄鸭」');
  assert.ok(result.verdict.basisDetail.includes('只在一方命中'));
});

test('款号精准比价：单边有货，未计入报价只保留同品类', () => {
  const analysis = analyzeQuery('森马 101325105101');
  const raw = [
    makeItem('jd', '森马 男士长袖衬衫 翻领 101325105101', 99),
    makeItem('taobao', '森马 男士长袖衬衫 纯棉 商务', 83),
    makeItem('taobao', '森马 男士休闲裤 直筒', 79),
    makeItem('jd', '森马 男士休闲裤 直筒', 75),
    makeItem('jd', '森马 男士短袖衬衫 夏季', 59),
  ];
  const result = buildComparison(analysis, raw, {});
  assert.equal(result.verdict.mode, 'model');
  assert.equal(result.verdict.kind, 'single');
  assert.equal(result.verdict.available, 'jd');
  assert.equal(result.verdict.headline, '京东有货');
  assert.equal(result.platforms.taobao.matched, false);
  assert.equal(result.platforms.jd.low, 99);
  assert.equal(result.platforms.taobao.otherCount, 1);
  assert.equal(result.platforms.jd.otherCount, 1);
});

test('完全无结果时不把原查询当成建议', () => {
  const rawQuery = 'zzzxxyy不存在的商品名12345';
  const analysis = analyzeQuery(rawQuery);
  const result = buildComparison(analysis, [], {});
  assert.equal(result.verdict.kind, 'none');
  assert.equal(result.verdict.mode, 'empty');
  assert.equal(result.verdict.headline, '暂无可比报价');
  assert.equal(result.verdict.fairness, 'none');
  assert.deepEqual(result.suggestions, []);
  assert.ok(result.notes.some((n) => n.includes('没有命中')));
});

test('鼠标标题带兼容词不会被误归到电脑/手机，M650 最低价能看到 139', () => {
  assert.equal(detectItemCategory('2025新款罗技M650无线鼠标 蓝牙静音办公 适用笔记本电脑手机平板'), 'mouse');
  assert.equal(detectItemCategory('罗技M650无线蓝牙鼠标 适用苹果华为手机'), 'mouse');
  assert.equal(detectItemCategory('罗技M650鼠标 送鼠标垫'), 'mouse');
  assert.equal(detectItemCategory('罗技M650鼠标垫 加厚办公'), 'mouseacc');
  assert.equal(detectItemCategory('罗技K380 蓝牙键盘 适用手机平板'), 'keyboard');
  assert.equal(detectItemCategory('机械键盘 送键盘膜'), 'keyboard');

  const raw = [
    makeItem('taobao', '2025新款罗技M650无线鼠标 蓝牙静音办公 适用笔记本电脑手机平板', 139),
    makeItem('taobao', '罗技M650无线蓝牙鼠标 适用苹果华为手机', 153),
    makeItem('taobao', '罗技M650无线鼠标 人体工学静音办公', 159),
    makeItem('taobao', '罗技M650鼠标垫 加厚办公', 19),
    makeItem('taobao', '罗技G304无线游戏鼠标', 199),
    makeItem('jd', '罗技（Logitech）M650 无线蓝牙鼠标 静音办公 适用笔记本电脑手机', 169),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 送鼠标垫', 165),
    makeItem('jd', '罗技（Logitech）M185 无线鼠标', 59),
  ];
  const result = buildComparison(analyzeQuery('罗技M650'), raw, {});
  assert.equal(result.verdict.basisLabel, '同类最低价 · 鼠标');
  assert.equal(result.platforms.taobao.low, 139);
  assert.equal(result.platforms.taobao.count, 3);
  assert.equal(result.platforms.jd.low, 165);
  assert.equal(result.verdict.cheaper, 'taobao');
  const other = result.platforms.taobao.otherOffers;
  assert.ok(other.some((o) => o.price === 19 && o.title.includes('鼠标垫')));
});

test('好价推荐卡片带品类提示时，139 计入鼠标同类最低', () => {
  const raw = [
    { ...makeItem('taobao', '罗技M650 同款好评（百亿补贴）', 139), categoryHint: 'mouse', mall: '百亿补贴' },
    makeItem('taobao', '2025新款罗技M650无线鼠标 蓝牙静音办公 适用笔记本电脑', 153),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 送鼠标垫', 165),
  ];
  const result = buildComparison(analyzeQuery('罗技M650'), raw, {});
  assert.equal(result.verdict.basisLabel, '同类最低价 · 鼠标');
  assert.equal(result.platforms.taobao.low, 139);
  assert.equal(result.platforms.taobao.count, 2);
  assert.equal(result.platforms.jd.low, 165);
});

test('严格比价：排除二手/拆封/翻新，型号不匹配 M650L 或混卖型号的报价', () => {
  const raw = [
    makeItem('taobao', '拆封/罗技M650无线蓝牙鼠标 双模静音办公', 105, { shop: '极客数码折扣店' }),
    makeItem('taobao', '拆包 罗技M650无线蓝牙鼠标 双模静音', 108, { shop: '极客数码折扣店' }),
    makeItem('taobao', '补贴罗技M750无线蓝牙鼠标M650M商务办公', 105, { shop: '极客数码折扣店' }),
    makeItem('taobao', '罗技M650/650L无线蓝牙鼠标 静音', 135),
    makeItem('taobao', '罗技M650 同款好评（百亿补贴）', 139, { mall: '百亿补贴', shop: '百亿补贴', categoryHint: 'mouse' }),
    makeItem('taobao', '罗技M650无线鼠标 全新未拆封', 145),
    makeItem('jd', '罗技（Logitech）M750/M650/M550无线蓝牙鼠标 二手 99新', 85, { shop: '罗技二手官方旗舰店' }),
    makeItem('jd', '罗技M650L 无线蓝牙鼠标 大手型', 149, { shop: '罗技京东自营旗舰店' }),
    makeItem('jd', '罗技（Logitech）M650 M 鼠标 无线蓝牙鼠标 黑色', 158, { shop: '罗技京东自营旗舰店' }),
    makeItem('jd', '罗技（Logitech）M650 无线蓝牙鼠标 静音办公', 169, { shop: '罗技京东自营旗舰店' }),
  ];
  const result = buildComparison(analyzeQuery('罗技M650'), raw, {});
  assert.equal(result.platforms.taobao.low, 139);
  assert.equal(result.platforms.taobao.count, 2);
  assert.equal(result.platforms.jd.low, 169);
  assert.equal(result.platforms.jd.count, 1);
  assert.equal(result.verdict.basisLabel, '同类最低价 · 鼠标');
  assert.ok(result.notes.some((n) => n.includes('已排除 3 条') && n.includes('非全新')));
  const outside = [...result.platforms.taobao.otherOffers, ...result.platforms.jd.otherOffers];
  assert.ok(outside.some((it) => it.title.includes('M650/650L') && it.excludedReason.includes('型号')));
  assert.ok(outside.some((it) => it.title.includes('M650L') && it.excludedReason.includes('型号')));
  assert.ok(!outside.some((it) => /二手|拆封|拆包/.test(it.title + it.mall)));
});

test('店铺评分低于 4.5 的报价被剔除，4.5 及以上和未知评分保留', () => {
  const raw = [
    makeItem('taobao', '罗技M650 同款好评（百亿补贴）', 139, { mall: '百亿补贴', shop: '百亿补贴', categoryHint: 'mouse' }),
    makeItem('taobao', '罗技M650无线蓝牙鼠标 静音办公', 145, { shop: '低分企业店', shopRating: 4.4 }),
    makeItem('jd', '罗技（Logitech）M650 无线蓝牙鼠标 静音办公', 169, { mall: '罗技京东自营旗舰店', shop: '罗技京东自营旗舰店', shopRating: 4.9 }),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 石墨黑', 168, { mall: '临界评分店', shop: '临界评分店', shopRating: 4.5 }),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 白色', 166, { mall: '月辰数码小店', shop: '月辰数码小店', shopRating: 4.45 }),
  ];
  const result = buildComparison(analyzeQuery('罗技M650'), raw, {});
  assert.equal(result.platforms.taobao.low, 139);
  assert.equal(result.platforms.taobao.count, 1);
  assert.equal(result.platforms.jd.low, 168);
  assert.equal(result.platforms.jd.count, 2);
  assert.ok(result.notes.some((n) => n.includes('已排除 2 条店铺评分低于 4.5')));
  assert.ok(!result.platforms.jd.offers.some((o) => o.mall === '月辰数码小店'));
  // 未提供评分的报价不误删
  const noRating = buildComparison(analyzeQuery('罗技M650'), [
    makeItem('taobao', '罗技M650 无线鼠标', 159),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标', 169),
  ], {});
  assert.equal(noRating.platforms.taobao.low, 159);
  assert.equal(noRating.platforms.jd.low, 169);
});

test('评价数少于 200 的店铺报价被剔除，200 及以上或未知评价数保留', () => {
  const raw = [
    makeItem('taobao', '罗技M650 同款好评（百亿补贴）', 139, { mall: '百亿补贴', shop: '百亿补贴', categoryHint: 'mouse' }),
    makeItem('jd', '罗技（Logitech）M650 无线蓝牙鼠标 静音办公', 169, { mall: '罗技京东自营旗舰店', shop: '罗技京东自营旗舰店', shopRating: 4.9, shopReviews: 500000 }),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 黑色', 160, { mall: '评价很少的店', shop: '评价很少的店', shopRating: 4.9, shopReviews: 100 }),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 白色', 165, { mall: '刚好200条评价的店', shop: '刚好200条评价的店', shopRating: 4.8, shopReviews: 200 }),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 粉色', 163, { mall: '未返回评价数的店', shop: '未返回评价数的店', shopRating: 4.8 }),
  ];
  const result = buildComparison(analyzeQuery('罗技M650'), raw, {});
  assert.equal(result.platforms.taobao.low, 139);
  assert.equal(result.platforms.jd.low, 163);
  assert.equal(result.platforms.jd.count, 3);
  assert.ok(result.notes.some((n) => n.includes('已排除 1 条评价数少于 200')));
  assert.ok(!result.platforms.jd.offers.some((o) => o.mall === '评价很少的店'));
  assert.equal(result.platforms.jd.offers.find((o) => o.mall === '罗技京东自营旗舰店')?.shopReviews, 500000);
  // 京东只给单商品评价数：官方旗舰店的新品评价少也不应被误杀
  const trusted = buildComparison(analyzeQuery('罗技M650'), [
    makeItem('taobao', '罗技M650 无线鼠标', 159),
    makeItem('jd', '罗技（Logitech）M650 无线鼠标', 169, { mall: '罗技官方旗舰店', shop: '罗技官方旗舰店', shopRating: 4.8, shopReviews: 9 }),
  ], {});
  assert.equal(trusted.platforms.jd.low, 169);
  assert.ok(!trusted.notes.some((n) => n.includes('评价数少于 200')));
});

test('中文限定词中间带修饰词也能命中，未命中的广告款不混入主对比', () => {
  const raw = [
    makeItem('jd', '探刻秋冬哈苏线暖绒抗静电圆领长袖打底衫男女款户外运动保暖休闲卫衣 车菊蓝 L', 69.9, { mall: '探刻服饰旗舰店', shop: '探刻服饰旗舰店', shopRating: 4.7, shopReviews: 100 }),
    makeItem('jd', '探刻秋冬撞色哈苏线圆领打底上衣 户外通勤休闲百搭长袖内搭男女同款 咖啡棕 S', 59.9, { mall: '探刻服饰旗舰店', shop: '探刻服饰旗舰店', shopReviews: 9 }),
    makeItem('jd', '班尼路（Baleno）长袖t恤男春秋季基础款纯棉圆领打底衫', 37.55, { mall: '班尼路京东自营旗舰店', shop: '班尼路京东自营旗舰店', shopReviews: 50000 }),
  ];
  const result = buildComparison(analyzeQuery('探刻哈苏线暖绒长袖'), raw, {});
  // 59.9 撞色款虽不含「暖绒」，但同属探刻官方旗舰店哈苏线系列，应保留
  assert.equal(result.platforms.jd.low, 59.9);
  assert.equal(result.platforms.jd.count, 2);
  assert.ok(!result.verdict.basisDetail.includes('在两边都没有命中'));
  assert.ok(result.platforms.jd.offers.some((o) => o.title.includes('撞色哈苏线')));
  assert.ok(result.platforms.jd.offers.every((o) => o.title.includes('探刻')));
  assert.ok(!result.platforms.jd.offers.some((o) => o.title.includes('班尼路')));
  // 颜色「咖啡棕」不能被当成咖啡品类
  assert.notEqual(detectItemCategory('探刻秋冬撞色哈苏线圆领打底上衣 长袖内搭 咖啡棕 S'), 'coffee');
});

test('结果筛选支持旗舰店/自营/百亿补贴与价格区间', () => {
  const raw = [
    makeItem('jd', '罗技（Logitech）M650 无线鼠标 黑色', 169, { mall: '罗技京东自营旗舰店' }),
    makeItem('taobao', '罗技M650 无线鼠标 天猫旗舰', 159, { mall: '罗技官方旗舰店' }),
    makeItem('taobao', '罗技M650 无线鼠标 百亿补贴', 139, { mall: '百亿补贴' }),
    makeItem('jd', '罗技M650 无线鼠标 小店', 99, { mall: '月辰数码小店' }),
  ];
  assert.deepEqual(filterRawItems(raw, { shops: ['flagship'] }).items.map((i) => i.price).sort((a, b) => a - b), [159, 169]);
  assert.deepEqual(filterRawItems(raw, { shops: ['self'] }).items.map((i) => i.price), [169]);
  assert.deepEqual(filterRawItems(raw, { shops: ['subsidy'] }).items.map((i) => i.price), [139]);
  assert.equal(filterRawItems(raw, { shops: ['flagship', 'subsidy'] }).kept, 3);
  assert.deepEqual(filterRawItems(raw, { minPrice: 140, maxPrice: 165 }).items.map((i) => i.price), [159]);
  assert.deepEqual(filterRawItems(raw, { shops: ['flagship'], maxPrice: 160 }).items.map((i) => i.price), [159]);
  assert.equal(filterRawItems(raw, {}).active, false);
  assert.equal(filterRawItems(raw, {}).kept, 4);
  assert.equal(describeFilters({ shops: ['flagship'], minPrice: 100, maxPrice: 200 }), '旗舰店/官方店 · ¥100 以上 · ¥200 以下');
  assert.deepEqual(normalizeFilters({ shops: ['bogus', 'self', 'self'], minPrice: '-1', maxPrice: '200' }), { shops: ['self'], minPrice: '', maxPrice: 200 });
});

test('同系列搜索不按自动品类缩窄，官方 ¥59.9 应计入京东最低价', () => {
  const raw = [
    makeItem('taobao', '探刻TANKE秋冬哈苏线暖绒抗静电圆领长袖打底衫卫衣 车菊蓝 L', 69.9, { mall: '探刻女装旗舰店', shop: '探刻女装旗舰店', shopReviews: 500 }),
    makeItem('taobao', '探刻秋冬撞色哈苏线圆领打底上衣 长袖内搭 咖啡棕 S', 45.7, { mall: '探刻女装旗舰店', shop: '探刻女装旗舰店', shopReviews: 500 }),
    makeItem('jd', '探刻秋冬哈苏线暖绒抗静电圆领长袖打底衫男女款卫衣 车菊蓝 L', 69.9, { mall: '探刻服饰旗舰店', shop: '探刻服饰旗舰店', shopRating: 4.7, shopReviews: 100 }),
    makeItem('jd', '探刻秋冬撞色哈苏线圆领打底上衣 户外通勤休闲百搭长袖内搭 咖啡棕 S', 59.9, { mall: '探刻服饰旗舰店', shop: '探刻服饰旗舰店', shopReviews: 9 }),
  ];
  const result = buildComparison(analyzeQuery('探刻哈苏线暖绒长袖'), raw, {});
  assert.equal(result.platforms.jd.low, 59.9);
  assert.equal(result.platforms.taobao.low, 45.7);
  assert.equal(result.verdict.headline, '淘宝更低');
  assert.ok(!result.verdict.basisDetail.includes('优惠最多的「卫衣」'));
  assert.ok(result.platforms.jd.offers.some((o) => o.price === 59.9));
});

test('平台判断与优惠列表解析', () => {
  assert.equal(platformOfMall('京东自营'), 'jd');
  assert.equal(platformOfMall('天猫旗舰店'), 'taobao');
  assert.equal(platformOfMall('淘宝'), 'taobao');
  assert.equal(platformOfMall('拼多多'), null);

  const html = `<html><body>
    <div class="DiscountItemPC_box">
      <div class="DiscountItemPC_itemTitle"><a href="https://item.example/1">券后：森马男士长袖衬衫</a></div>
      <a class="DiscountItemPC_itemGoBuy" href="//s.click.example/x?discuxiao_12345">去购买</a>
      <div class="DiscountItemPC_itemSubTitle"><a>¥83.62 券后 · 可用券</a></div>
      <img src="//img.example/1.jpg">
      <span class="DiscountItemPC_itemMall">天猫旗舰店</span>
      <span class="DiscountItemPC_itemTime">01-01 10:54</span>
      <div class="DiscountItemPC_itemTag__low">低于618</div>
    </div>
    <div class="DiscountItemPC_box">
      <div class="DiscountItemPC_itemTitle"><a title="森马 男士长袖衬衫 京东">森马 男士长袖衬衫 京东</a></div>
      <a class="DiscountItemPC_itemGoBuy" href="//s.click.example/x?discuxiao_22222">去购买</a>
      <div class="DiscountItemPC_itemSubTitle"><a>¥89.00 券后</a></div>
      <span class="DiscountItemPC_itemMall">京东自营</span>
      <span class="DiscountItemPC_itemTime">01-01 10:20</span>
      <div class="DiscountItemPC_itemOver">已结束</div>
    </div>
    <div class="DiscountItemPC_box">
      <div class="DiscountItemPC_itemTitle"><a>森马 男士长袖衬衫 拼多多款</a></div>
      <div class="DiscountItemPC_itemSubTitle"><a>¥9.9</a></div>
      <span class="DiscountItemPC_itemMall">拼多多</span>
    </div>
    <div class="PaginationPC">共 3 页</div>
  </body></html>`;
  const parsed = parseListing(html);
  assert.equal(parsed.noMatch, false);
  assert.equal(parsed.totalPages, 3);
  assert.equal(parsed.items.length, 3);
  const [tb, jd, pdd] = parsed.items;
  assert.equal(tb.title, '森马男士长袖衬衫');
  assert.equal(tb.price, 83.62);
  assert.equal(tb.priceNote, '券后 · 可用券');
  assert.equal(tb.platform, 'taobao');
  assert.equal(tb.ended, false);
  assert.equal(tb.link, 'https://s.click.example/x?discuxiao_12345');
  assert.equal(tb.img, 'https://img.example/1.jpg');
  assert.equal(tb.id, '12345');
  assert.deepEqual(tb.tags, ['低于618']);
  assert.equal(jd.platform, 'jd');
  assert.equal(jd.ended, true);
  assert.equal(pdd.platform, null);

  const noMatch = parseListing('<html><body><p>没有符合条件的爆料，推荐相关爆料</p><div class="DiscountItemPC_box"><div class="DiscountItemPC_itemTitle"><a>无关推荐</a></div><div class="DiscountItemPC_itemSubTitle"><a>¥1</a></div><span class="DiscountItemPC_itemMall">京东自营</span></div></body></html>');
  assert.equal(noMatch.noMatch, true);
  assert.equal(noMatch.items.length, 0);
  assert.ok(CATEGORY_MAP.get('shirt'));
});
