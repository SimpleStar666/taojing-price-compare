export function norm(value = '') {
  return String(value).normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function compact(value = '') {
  return norm(value).replace(/[\s\-_/|·,，.。:：;；'"“”‘’()（）【】\[\]{}<>《》+&]/g, '');
}

export const BRANDS = [
  { name: '森马', aliases: ['森马', 'semir'], excludes: ['梅森马吉拉', '马吉拉', 'maison margiela'] },
  { name: '优衣库', aliases: ['优衣库', 'uniqlo'] },
  { name: '小米', aliases: ['小米', 'xiaomi', '红米', 'redmi'], excludes: ['小米珠', '小米辣'] },
  { name: '华为', aliases: ['华为', 'huawei'] },
  { name: '苹果', aliases: ['苹果', 'apple', 'iphone', 'ipad', 'macbook', 'airpods'] },
  { name: '耐克', aliases: ['耐克', 'nike'] },
  { name: '阿迪达斯', aliases: ['阿迪达斯', 'adidas'] },
  { name: '李宁', aliases: ['李宁', 'lining'] },
  { name: '安踏', aliases: ['安踏', 'anta'] },
  { name: '特步', aliases: ['特步', 'xtep'] },
  { name: '361度', aliases: ['361°', '361度'] },
  { name: '波司登', aliases: ['波司登', 'bosideng'] },
  { name: '太平鸟', aliases: ['太平鸟', 'peacebird'] },
  { name: '海澜之家', aliases: ['海澜之家', 'hla'] },
  { name: '南极人', aliases: ['南极人', 'nanjiren'] },
  { name: '花花公子', aliases: ['花花公子', 'playboy'] },
  { name: '回力', aliases: ['回力', 'warrior'] },
  { name: '匡威', aliases: ['匡威', 'converse'] },
  { name: '范斯', aliases: ['范斯', 'vans'] },
  { name: '新百伦', aliases: ['新百伦', 'new balance'] },
  { name: '斯凯奇', aliases: ['斯凯奇', 'skechers'] },
  { name: '亚瑟士', aliases: ['亚瑟士', 'asics'] },
  { name: '骆驼', aliases: ['骆驼', 'camel'] },
  { name: '蕉内', aliases: ['蕉内', 'bananain'] },
  { name: '蕉下', aliases: ['蕉下', 'beneunder'] },
  { name: '美的', aliases: ['美的', 'midea'] },
  { name: '格力', aliases: ['格力', 'gree'] },
  { name: '海尔', aliases: ['海尔', 'haier'] },
  { name: '西门子', aliases: ['西门子', 'siemens'] },
  { name: '九阳', aliases: ['九阳', 'joyoung'] },
  { name: '苏泊尔', aliases: ['苏泊尔', 'supor'] },
  { name: '戴森', aliases: ['戴森', 'dyson'] },
  { name: '飞利浦', aliases: ['飞利浦', 'philips'] },
  { name: '松下', aliases: ['松下', 'panasonic'] },
  { name: '索尼', aliases: ['索尼', 'sony'] },
  { name: '三星', aliases: ['三星', 'samsung'] },
  { name: '联想', aliases: ['联想', 'lenovo'] },
  { name: '戴尔', aliases: ['戴尔', 'dell'] },
  { name: '罗技', aliases: ['罗技', 'logitech'] },
  { name: '安克', aliases: ['安克', 'anker'] },
  { name: '绿联', aliases: ['绿联', 'ugreen'] },
  { name: '倍思', aliases: ['倍思', 'baseus'] },
  { name: '欧莱雅', aliases: ['欧莱雅', 'loreal', "l'oréal"] },
  { name: '兰蔻', aliases: ['兰蔻', 'lancome'] },
  { name: '雅诗兰黛', aliases: ['雅诗兰黛', 'estee lauder'] },
  { name: '珀莱雅', aliases: ['珀莱雅', 'proya'] },
  { name: '薇诺娜', aliases: ['薇诺娜', 'winona'] },
  { name: '三只松鼠', aliases: ['三只松鼠', 'three squirrels'] },
  { name: '良品铺子', aliases: ['良品铺子', 'bestore'] },
  { name: '百草味', aliases: ['百草味', 'baicaowei'] },
  { name: '农夫山泉', aliases: ['农夫山泉', 'nongfu'] },
  { name: '伊利', aliases: ['伊利', 'yili'] },
  { name: '蒙牛', aliases: ['蒙牛', 'mengniu'] },
  { name: '雀巢', aliases: ['雀巢', 'nestle'] },
  { name: '星巴克', aliases: ['星巴克', 'starbucks'] },
  { name: '五粮液', aliases: ['五粮液'] },
  { name: '茅台', aliases: ['茅台', 'moutai'] },
];

export const CATEGORIES = [
  { key: 'down', label: '羽绒服', query: ['羽绒服', '羽绒衣', '羽绒外套', '羽绒马甲', '羽绒'] },
  { key: 'outerwear', label: '外套/夹克', query: ['夹克', '茄克', '外套', '风衣', '大衣', '棉服', '冲锋衣', '棒球服', '西装', '西服', '皮衣'] },
  { key: 'dress', label: '裙装', query: ['连衣裙', '半身裙', '半裙', '吊带裙', '百褶裙', '包臀裙', '短裙', '长裙', '裙子'] },
  { key: 'pants', label: '裤装', query: ['牛仔裤', '休闲裤', '运动裤', '工装裤', '阔腿裤', '束脚裤', '直筒裤', '西裤', '卫裤', '短裤', '裤子'] },
  { key: 'underwear', label: '内衣', query: ['保暖内衣', '内衣', '内裤', '文胸', '胸罩', '秋衣', '秋裤'] },
  { key: 'socks', label: '袜子', query: ['袜子', '船袜', '中筒袜', '长袜', '短袜'] },
  { key: 'sleepwear', label: '睡衣/家居服', query: ['睡衣', '家居服', '睡裙', '睡袍'] },
  { key: 'tshirt', label: 'T恤', query: ['t恤', '短袖t恤', '长袖t恤', '体恤'] },
  { key: 'hoodie', label: '卫衣', query: ['卫衣', '连帽卫衣', '圆领卫衣'] },
  { key: 'knit', label: '针织衫/毛衣', query: ['针织开衫', '针织衫', '羊毛衫', '羊绒衫', '毛衣', '毛衫', '开衫'] },
  { key: 'vest', label: '马甲', query: ['马甲', '背心'] },
  { key: 'shirt', label: '衬衫', query: ['衬衫', '衬衣'] },
  { key: 'shoes', label: '鞋靴', query: ['运动鞋', '跑步鞋', '帆布鞋', '老爹鞋', '高跟鞋', '板鞋', '球鞋', '休闲鞋', '皮鞋', '靴子', '凉鞋', '拖鞋', '鞋子'] },
  { key: 'bag', label: '箱包', query: ['双肩包', '背包', '书包', '手提包', '单肩包', '斜挎包', '托特包', '钱包', '手拿包', '旅行包', '行李箱', '拉杆箱', '电脑包', '女包', '男包', '包袋', '包包'] },
  { key: 'hat', label: '帽子', query: ['棒球帽', '鸭舌帽', '渔夫帽', '毛线帽', '针织帽', '遮阳帽', '帽子'] },
  { key: 'scarf', label: '围巾', query: ['围巾', '披肩'] },
  { key: 'belt', label: '腰带', query: ['腰带', '皮带'] },
  { key: 'glasses', label: '眼镜/墨镜', query: ['墨镜', '太阳镜', '眼镜'] },
  { key: 'phonecase', label: '手机壳/膜', query: ['手机壳', '手机套', '手机膜', '钢化膜'] },
  { key: 'phone', label: '手机', query: ['智能手机', '手机'] },
  { key: 'tablet', label: '平板', query: ['平板电脑', '平板', 'ipad'] },
  { key: 'laptop', label: '电脑', query: ['笔记本电脑', '游戏本', '轻薄本', '台式机', 'macbook'] },
  { key: 'headset', label: '耳机', query: ['蓝牙耳机', '头戴式耳机', '降噪耳机', '耳机', '耳麦'] },
  { key: 'powerbank', label: '充电宝', query: ['充电宝', '移动电源'] },
  { key: 'charger', label: '充电器/线', query: ['充电器', '充电头', '氮化镓', '数据线', '充电线'] },
  { key: 'smartwatch', label: '智能穿戴', query: ['智能手表', '电话手表', '智能手环', '手环'] },
  { key: 'watch', label: '手表', query: ['机械表', '石英表', '手表', '腕表'] },
  { key: 'speaker', label: '音箱', query: ['蓝牙音箱', '智能音箱', '音箱', '音响'] },
  { key: 'keyboard', label: '键盘', query: ['机械键盘', '键盘'] },
  { key: 'mouse', label: '鼠标', query: ['鼠标'] },
  { key: 'mouseacc', label: '鼠标配件', query: ['鼠标垫', '鼠标贴', '鼠标脚贴', '鼠标防滑贴'] },
  { key: 'camera', label: '相机', query: ['微单', '单反', '拍立得', '相机'] },
  { key: 'monitor', label: '显示器', query: ['显示器'] },
  { key: 'tv', label: '电视', query: ['电视机', '电视', '投影仪'] },
  { key: 'aircon', label: '空调', query: ['空调'] },
  { key: 'fridge', label: '冰箱', query: ['冰箱'] },
  { key: 'washer', label: '洗衣机', query: ['洗烘一体机', '干衣机', '洗衣机'] },
  { key: 'ricecooker', label: '电饭煲', query: ['电饭煲', '电饭锅'] },
  { key: 'airfryer', label: '空气炸锅', query: ['空气炸锅'] },
  { key: 'kettle', label: '电水壶', query: ['电水壶', '烧水壶', '恒温壶', '养生壶'] },
  { key: 'hairdryer', label: '吹风机', query: ['吹风机'] },
  { key: 'shaver', label: '剃须刀', query: ['剃须刀'] },
  { key: 'vacuum', label: '清洁电器', query: ['扫地机器人', '扫地机', '洗地机', '吸尘器'] },
  { key: 'humidifier', label: '加湿器', query: ['加湿器'] },
  { key: 'heater', label: '取暖器', query: ['取暖器', '暖风机', '电暖器'] },
  { key: 'fan', label: '风扇', query: ['循环扇', '电风扇', '风扇'] },
  { key: 'purifier', label: '净化/净水', query: ['空气净化器', '净水器'] },
  { key: 'microwave', label: '微波炉/烤箱', query: ['微波炉', '电烤箱', '烤箱'] },
  { key: 'induction', label: '电磁炉', query: ['电磁炉'] },
  { key: 'blender', label: '料理机', query: ['破壁机', '榨汁机', '豆浆机', '料理机'] },
  { key: 'lipstick', label: '口红', query: ['口红', '唇釉', '唇膏'] },
  { key: 'perfume', label: '香水', query: ['香水', '香氛'] },
  { key: 'skincare', label: '护肤', query: ['面霜', '精华', '水乳', '乳液', '爽肤水', '护肤'] },
  { key: 'facialmask', label: '面膜', query: ['面膜'] },
  { key: 'sunscreen', label: '防晒', query: ['防晒霜', '防晒'] },
  { key: 'shampoo', label: '洗发护发', query: ['洗发水', '洗发露', '护发素'] },
  { key: 'bodywash', label: '沐浴露', query: ['沐浴露', '沐浴乳'] },
  { key: 'toothpaste', label: '牙膏', query: ['牙膏'] },
  { key: 'laundry', label: '洗衣液', query: ['洗衣液', '洗衣凝珠', '洗衣粉'] },
  { key: 'tissue', label: '纸品', query: ['纸巾', '抽纸', '卷纸', '湿巾'] },
  { key: 'sanitary', label: '卫生巾', query: ['卫生巾'] },
  { key: 'milk', label: '牛奶乳品', query: ['纯牛奶', '牛奶', '酸奶'] },
  { key: 'coffee', label: '咖啡', query: ['速溶咖啡', '咖啡豆', '咖啡液', '咖啡'] },
  { key: 'snack', label: '零食', query: ['零食', '薯片', '饼干', '糖果'] },
  { key: 'nuts', label: '坚果', query: ['坚果', '核桃', '腰果', '巴旦木'] },
  { key: 'chocolate', label: '巧克力', query: ['巧克力'] },
  { key: 'drink', label: '饮料', query: ['饮料', '果汁', '汽水', '可乐', '气泡水'] },
  { key: 'water', label: '饮用水', query: ['矿泉水', '饮用水'] },
  { key: 'baijiu', label: '白酒', query: ['白酒', '酱香酒'] },
  { key: 'beer', label: '啤酒', query: ['啤酒'] },
  { key: 'tea', label: '茶叶', query: ['茶叶', '绿茶', '红茶', '乌龙茶'] },
  { key: 'rice', label: '大米', query: ['东北大米', '大米'] },
  { key: 'oil', label: '食用油', query: ['食用油', '花生油', '菜籽油', '橄榄油'] },
  { key: 'milkpowder', label: '奶粉', query: ['婴幼儿奶粉', '奶粉'] },
  { key: 'diaper', label: '纸尿裤', query: ['纸尿裤', '尿不湿'] },
  { key: 'toy', label: '玩具', query: ['积木', '乐高', '玩具'] },
  { key: 'plush', label: '毛绒玩具', query: ['毛绒玩具', '毛绒公仔', '毛绒玩偶', '毛绒挂件', '公仔', '玩偶', '娃娃'] },
  { key: 'catfood', label: '猫粮', query: ['猫粮', '猫砂'] },
  { key: 'dogfood', label: '狗粮', query: ['狗粮', '狗零食'] },
  { key: 'pillow', label: '枕头', query: ['枕头', '枕芯'] },
  { key: 'bedding', label: '床品', query: ['四件套', '床上用品', '被子', '被芯', '床单', '被套'] },
  { key: 'mattress', label: '床垫', query: ['床垫'] },
  { key: 'towel', label: '毛巾', query: ['毛巾', '浴巾'] },
  { key: 'storage', label: '收纳', query: ['收纳箱', '收纳盒', '收纳袋', '整理箱'] },
  { key: 'cup', label: '杯子', query: ['保温杯', '随行杯', '吸管杯', '马克杯', '水杯', '杯子'] },
  { key: 'umbrella', label: '雨伞', query: ['晴雨伞', '遮阳伞', '雨伞'] },
  { key: 'lamp', label: '灯具', query: ['台灯', '落地灯', '吸顶灯'] },
  { key: 'mop', label: '清洁工具', query: ['平板拖把', '拖把', '扫把'] },
  { key: 'trashbag', label: '垃圾袋', query: ['垃圾袋'] },
  { key: 'yoga', label: '瑜伽', query: ['瑜伽垫', '瑜伽'] },
  { key: 'dumbbell', label: '哑铃', query: ['哑铃', '壶铃'] },
  { key: 'tent', label: '露营', query: ['帐篷', '天幕', '露营'] },
  { key: 'bike', label: '骑行', query: ['自行车', '骑行'] },
  { key: 'helmet', label: '头盔', query: ['头盔'] },
  { key: 'swim', label: '泳具', query: ['泳镜', '泳衣', '泳帽'] },
];

export const CATEGORY_MAP = new Map(CATEGORIES.map((c) => [c.key, c]));
export const APPAREL_KEYS = new Set(['down', 'outerwear', 'dress', 'pants', 'underwear', 'socks', 'sleepwear', 'tshirt', 'hoodie', 'knit', 'vest', 'shirt', 'shoes']);
export const SLEEVE_KEYS = new Set(['down', 'outerwear', 'tshirt', 'hoodie', 'knit', 'shirt', 'dress']);

const QUERY_INDEX = CATEGORIES.flatMap((c) => c.query.map((kw) => ({ key: c.key, keyword: kw })))
  .sort((a, b) => b.keyword.length - a.keyword.length);

export function detectCategoryFromQuery(text) {
  const q = compact(text);
  if (!q) return null;
  for (const entry of QUERY_INDEX) {
    if (q.includes(compact(entry.keyword))) return entry;
  }
  return null;
}

function aliasInText(alias, text) {
  const a = norm(alias);
  if (!a) return false;
  if (/^[a-z0-9°]+$/.test(a)) {
    const escaped = a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^a-z0-9])${escaped}([^a-z0-9]|$)`, 'i').test(text);
  }
  return compact(text).includes(compact(a));
}

export function matchBrandInText(text) {
  const t = norm(text);
  let best = null;
  for (const brand of BRANDS) {
    if (brand.excludes?.some((ex) => compact(t).includes(compact(ex)))) continue;
    for (const alias of brand.aliases) {
      if (aliasInText(alias, t) && (!best || alias.length > best.alias.length)) {
        best = { name: brand.name, alias, brand };
      }
    }
  }
  return best;
}

export function itemMatchesBrand(title, brand) {
  if (!brand) return true;
  const t = norm(title);
  if (brand.excludes?.some((ex) => compact(t).includes(compact(ex)))) return false;
  const fitIndex = t.indexOf('适用');
  return brand.aliases.some((alias) => {
    if (!aliasInText(alias, t)) return false;
    if (fitIndex < 0) return true;
    // “适用苹果华为小米手机”这类兼容描述不算该品牌商品
    const a = norm(alias);
    const firstIndex = /^[a-z0-9°]+$/.test(a)
      ? t.search(new RegExp(`(^|[^a-z0-9])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i'))
      : t.indexOf(a);
    return firstIndex >= 0 && firstIndex < fitIndex;
  });
}

export function detectItemCategory(title) {
  const t = norm(title);
  const has = (re) => re.test(t);

  if (has(/手机壳|手机套|手机膜|钢化膜/)) return 'phonecase';
  if (has(/电脑包/)) return 'bag';
  if (has(/毛绒玩具|毛绒公仔|毛绒玩偶|毛绒挂件|毛绒娃娃|公仔|玩偶|布偶/) && !has(/娃衣|娃用|配件|保护套|保护壳|收纳|展示盒|防尘罩|公仔面|拖鞋|凉鞋|鞋|帽|围巾|手套|袜|外套|卫衣|衬衫|t恤|裤|裙|睡衣|家居服|逗猫|猫薄荷|猫玩具|宠物|磨牙|响纸/)) return 'plush';
  if (has(/羽绒/)) return 'down';
  if (has(/夹克|茄克|风衣|大衣|棉服|冲锋衣|棒球服|西装|西服|皮衣/)) return 'outerwear';
  if (has(/内裤|文胸|胸罩|保暖内衣|秋衣|秋裤|内衣/)) return 'underwear';
  if (has(/裤/)) return 'pants';
  if (has(/连衣裙|半身裙|半裙|百褶裙|吊带裙|包臀裙|短裙|长裙|裙子|裙/)) return 'dress';
  if (has(/睡衣|家居服|睡裙|睡袍/)) return 'sleepwear';
  if (has(/t恤|tee/)) return 'tshirt';
  if (has(/卫衣/)) return 'hoodie';
  if (has(/针织衫|毛衣|毛衫|开衫|羊毛衫|羊绒衫|套头衫|针织/) && !has(/帽|围巾|手套|袜/)) return 'knit';
  if (has(/马甲|背心/)) return 'vest';
  if (has(/衬衫|衬衣/)) return 'shirt';
  if (has(/外套/)) return 'outerwear';
  if (has(/长袖|短袖|打底衫|打底上衣|打底t恤|内搭/)) return 'tshirt';
  if (has(/袜/)) return 'socks';
  if (has(/帽/)) return 'hat';
  if (has(/围巾|披肩/)) return 'scarf';
  if (has(/腰带|皮带/)) return 'belt';
  if (has(/墨镜|太阳镜|眼镜/)) return 'glasses';
  if (has(/双肩包|背包|书包|手提包|单肩包|斜挎包|胸包|腰包|托特包|钱包|手拿包|旅行包|行李箱|拉杆箱|女包|男包|包包|包袋/)) return 'bag';
  if (has(/运动鞋|跑步鞋|板鞋|球鞋|休闲鞋|皮鞋|帆布鞋|老爹鞋|高跟鞋|凉鞋|拖鞋|靴|鞋/)) return 'shoes';
  if (has(/充电宝|移动电源|便携电源/) && !has(/数据线|充电线|充电宝线|保护套|硅胶套|保护壳|收纳包|挂绳|贴膜|小夜灯|夜灯|台灯|键盘灯|手电筒|露营灯|快充头|充电头|充电器|插头|适配器|支架|三脚架|直播|声卡|手机夹|夹子|固定夹/)) return 'powerbank';
  if (has(/充电器|充电头|氮化镓|数据线|充电线/)) return 'charger';
  if (has(/耳机|耳麦/)) return 'headset';
  // 鼠标 / 键盘 / 手表标题常写“适用笔记本电脑、手机、平板”等兼容词，
  // 必须在电脑、平板、手机之前判断，否则会被误归到别的品类而在比价时漏掉。
  // 「送鼠标垫」「送键盘膜」是赠品描述，先剔除配件词再看是否仍有主商品词。
  const mouseMain = t.replace(/鼠标(?:垫|贴|脚贴|脚垫|防滑贴|腕垫|护腕)/g, '');
  if (/鼠标/.test(mouseMain)) return 'mouse';
  if (has(/鼠标(垫|贴|脚贴|脚垫|防滑贴|腕垫|护腕)/)) return 'mouseacc';
  const keyboardMain = t.replace(/键盘(?:膜|贴|保护膜|清洁|刷|托|腕托|支架)/g, '');
  if (/键盘/.test(keyboardMain)) return 'keyboard';
  if (has(/键盘(膜|贴|保护膜|清洁|刷|托|腕托|支架)/)) return null;
  if (has(/智能手表|电话手表|智能手环|手环/)) return 'smartwatch';
  if (has(/手表|机械表|石英表|腕表/)) return 'watch';
  if (has(/笔记本电脑|游戏本|轻薄本|台式机|macbook|thinkpad/)) return 'laptop';
  if (has(/ipad/) || (has(/平板/) && !has(/拖把|支架|保护套|钢化膜/))) return 'tablet';
  if (has(/手机/)) return 'phone';
  if (has(/音箱|音响/)) return 'speaker';
  if (has(/相机|微单|单反|拍立得/)) return 'camera';
  if (has(/显示器/)) return 'monitor';
  if (has(/电视机|电视|投影仪/)) return 'tv';
  if (has(/空调/)) return 'aircon';
  if (has(/冰箱/)) return 'fridge';
  if (has(/洗烘一体机|干衣机|洗衣机/)) return 'washer';
  if (has(/电饭煲|电饭锅/)) return 'ricecooker';
  if (has(/空气炸锅/)) return 'airfryer';
  if (has(/电水壶|烧水壶|恒温壶|养生壶/)) return 'kettle';
  if (has(/吹风机/)) return 'hairdryer';
  if (has(/剃须刀/)) return 'shaver';
  if (has(/扫地机器人|扫地机|洗地机|吸尘器/)) return 'vacuum';
  if (has(/加湿器/)) return 'humidifier';
  if (has(/取暖器|暖风机|电暖器/)) return 'heater';
  if (has(/循环扇|电风扇|风扇/)) return 'fan';
  if (has(/空气净化器|净水器/)) return 'purifier';
  if (has(/微波炉|电烤箱|烤箱/)) return 'microwave';
  if (has(/电磁炉/)) return 'induction';
  if (has(/破壁机|榨汁机|豆浆机|料理机/)) return 'blender';
  if (has(/口红|唇釉|唇膏/)) return 'lipstick';
  if (has(/香水|香氛/)) return 'perfume';
  if (has(/面膜/)) return 'facialmask';
  if (has(/防晒霜|防晒/)) return 'sunscreen';
  if (has(/面霜|精华|水乳|乳液|爽肤水|护肤/)) return 'skincare';
  if (has(/洗发水|洗发露|护发素/)) return 'shampoo';
  if (has(/沐浴露|沐浴乳/)) return 'bodywash';
  if (has(/牙膏/)) return 'toothpaste';
  if (has(/洗衣液|洗衣凝珠|洗衣粉/)) return 'laundry';
  if (has(/纸巾|抽纸|卷纸|湿巾/)) return 'tissue';
  if (has(/卫生巾/)) return 'sanitary';
  if (has(/纯牛奶|牛奶|酸奶/)) return 'milk';
  // 「咖啡棕/咖啡色」是衣服颜色，不是咖啡商品
  if (/咖啡/.test(t.replace(/咖啡(?:色|棕|灰|黑|白|粉|绿|蓝|黄|红|米|驼|咖)/g, ''))) return 'coffee';
  if (has(/零食|薯片|饼干|糖果/)) return 'snack';
  if (has(/坚果|核桃|腰果|巴旦木/)) return 'nuts';
  if (has(/巧克力/)) return 'chocolate';
  if (has(/饮料|果汁|汽水|可乐|气泡水/)) return 'drink';
  if (has(/矿泉水|饮用水/)) return 'water';
  if (has(/白酒|酱香酒/)) return 'baijiu';
  if (has(/啤酒/)) return 'beer';
  if (has(/茶叶|绿茶|红茶|乌龙茶/)) return 'tea';
  if (has(/东北大米|大米/)) return 'rice';
  if (has(/食用油|花生油|菜籽油|橄榄油/)) return 'oil';
  if (has(/奶粉/)) return 'milkpowder';
  if (has(/纸尿裤|尿不湿/)) return 'diaper';
  if (has(/积木|乐高|玩具/)) return 'toy';
  if (has(/猫粮|猫砂/)) return 'catfood';
  if (has(/狗粮|狗零食/)) return 'dogfood';
  if (has(/枕头|枕芯/)) return 'pillow';
  if (has(/四件套|床上用品|被子|被芯|床单|被套/)) return 'bedding';
  if (has(/床垫/)) return 'mattress';
  if (has(/毛巾|浴巾/)) return 'towel';
  if (has(/收纳箱|收纳盒|收纳袋|整理箱/)) return 'storage';
  if (has(/保温杯|随行杯|吸管杯|马克杯|水杯|杯子/)) return 'cup';
  if (has(/晴雨伞|遮阳伞|雨伞/)) return 'umbrella';
  if (has(/台灯|落地灯|吸顶灯/)) return 'lamp';
  if (has(/平板拖把|拖把|扫把/)) return 'mop';
  if (has(/垃圾袋/)) return 'trashbag';
  if (has(/瑜伽垫|瑜伽/)) return 'yoga';
  if (has(/哑铃|壶铃/)) return 'dumbbell';
  if (has(/帐篷|天幕|露营/)) return 'tent';
  if (has(/自行车|骑行/)) return 'bike';
  if (has(/头盔/)) return 'helmet';
  if (has(/泳镜|泳衣|泳帽/)) return 'swim';
  return null;
}

export function extractAttrs(title) {
  const t = norm(title);
  let audience = 'any';
  if (/童装|男童|女童|儿童|婴幼|宝宝|小童|大童|baby|toddler|kids/.test(t)) audience = 'kids';
  else {
    const male = /男/.test(t);
    const female = /女/.test(t);
    if (male && !female) audience = 'men';
    else if (female && !male) audience = 'women';
  }
  let sleeve = 'unknown';
  const long = /长袖/.test(t);
  const short = /短袖/.test(t);
  if (long && !short) sleeve = 'long';
  else if (short && !long) sleeve = 'short';
  return { audience, sleeve };
}
