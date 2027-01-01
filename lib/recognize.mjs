import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { pipeline, env, RawImage } from '@huggingface/transformers';
import { createWorker } from 'tesseract.js';
import {
  norm,
  compact,
  CATEGORY_MAP,
  matchBrandInText,
  detectCategoryFromQuery,
  detectItemCategory,
} from './catalog.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLIP_CACHE = path.join(ROOT, 'models', 'clip');
const TESSDATA = path.join(ROOT, 'models', 'tessdata');

env.allowLocalModels = false;
env.allowRemoteModels = true;
env.remoteHost = 'https://hf-mirror.com/';
env.cacheDir = CLIP_CACHE;

export class RecognizeError extends Error {
  constructor(message, statusCode = 422) {
    super(message);
    this.name = 'RecognizeError';
    this.statusCode = statusCode;
  }
}

const CLIP_LABELS = [
  { key: 'shirt', query: '衬衫', cat: 'shirt', prompt: 'a product photo of a button-up shirt or blouse' },
  { key: 'tshirt', query: 'T恤', cat: 'tshirt', prompt: 'a product photo of a T-shirt or tee' },
  { key: 'hoodie', query: '卫衣', cat: 'hoodie', prompt: 'a product photo of a hoodie or sweatshirt' },
  { key: 'knit', query: '毛衣', cat: 'knit', prompt: 'a product photo of a knitted sweater or cardigan' },
  { key: 'outerwear', query: '外套', cat: 'outerwear', prompt: 'a product photo of a jacket, coat or windbreaker' },
  { key: 'down', query: '羽绒服', cat: 'down', prompt: 'a product photo of a puffer jacket or down coat' },
  { key: 'pants', query: '裤子', cat: 'pants', prompt: 'a product photo of trousers, jeans or pants' },
  { key: 'dress', query: '连衣裙', cat: 'dress', prompt: 'a product photo of a dress' },
  { key: 'skirt', query: '半身裙', cat: 'dress', prompt: 'a product photo of a skirt' },
  { key: 'sneakers', query: '运动鞋', cat: 'shoes', prompt: 'a product photo of sneakers or sports shoes' },
  { key: 'boots', query: '靴子', cat: 'shoes', prompt: 'a product photo of boots' },
  { key: 'slippers', query: '拖鞋', cat: 'shoes', prompt: 'a product photo of sandals or slippers' },
  { key: 'leathershoes', query: '皮鞋', cat: 'shoes', prompt: 'a product photo of leather dress shoes' },
  { key: 'backpack', query: '双肩包', cat: 'bag', prompt: 'a product photo of a backpack' },
  { key: 'handbag', query: '单肩包', cat: 'bag', prompt: 'a product photo of a handbag, purse or shoulder bag' },
  { key: 'suitcase', query: '行李箱', cat: 'bag', prompt: 'a product photo of a suitcase or luggage' },
  { key: 'hat', query: '帽子', cat: 'hat', prompt: 'a product photo of a hat or cap' },
  { key: 'scarf', query: '围巾', cat: 'scarf', prompt: 'a product photo of a scarf' },
  { key: 'socks', query: '袜子', cat: 'socks', prompt: 'a product photo of socks' },
  { key: 'underwear', query: '内衣', cat: 'underwear', prompt: 'a product photo of underwear or lingerie' },
  { key: 'sleepwear', query: '睡衣', cat: 'sleepwear', prompt: 'a product photo of pajamas or sleepwear' },
  { key: 'glasses', query: '墨镜', cat: 'glasses', prompt: 'a product photo of sunglasses or eyeglasses' },
  { key: 'phone', query: '手机', cat: 'phone', prompt: 'a product photo of a smartphone' },
  { key: 'tablet', query: '平板', cat: 'tablet', prompt: 'a product photo of a tablet computer' },
  { key: 'laptop', query: '笔记本电脑', cat: 'laptop', prompt: 'a product photo of a laptop computer' },
  { key: 'headset', query: '耳机', cat: 'headset', prompt: 'a product photo of headphones or earbuds' },
  { key: 'powerbank', query: '充电宝', cat: 'powerbank', prompt: 'a product photo of a portable power bank' },
  { key: 'charger', query: '充电器', cat: 'charger', prompt: 'a product photo of a phone charger or charging cable' },
  { key: 'smartwatch', query: '智能手表', cat: 'smartwatch', prompt: 'a product photo of a smartwatch or fitness band' },
  { key: 'watch', query: '手表', cat: 'watch', prompt: 'a product photo of a wristwatch' },
  { key: 'speaker', query: '音箱', cat: 'speaker', prompt: 'a product photo of a bluetooth speaker' },
  { key: 'keyboard', query: '键盘', cat: 'keyboard', prompt: 'a product photo of a keyboard' },
  { key: 'mouse', query: '鼠标', cat: 'mouse', prompt: 'a product photo of a computer mouse' },
  { key: 'camera', query: '相机', cat: 'camera', prompt: 'a product photo of a camera' },
  { key: 'monitor', query: '显示器', cat: 'monitor', prompt: 'a product photo of a computer monitor' },
  { key: 'tv', query: '电视', cat: 'tv', prompt: 'a product photo of a television' },
  { key: 'aircon', query: '空调', cat: 'aircon', prompt: 'a product photo of an air conditioner' },
  { key: 'fridge', query: '冰箱', cat: 'fridge', prompt: 'a product photo of a refrigerator' },
  { key: 'washer', query: '洗衣机', cat: 'washer', prompt: 'a product photo of a washing machine' },
  { key: 'ricecooker', query: '电饭煲', cat: 'ricecooker', prompt: 'a product photo of a rice cooker' },
  { key: 'airfryer', query: '空气炸锅', cat: 'airfryer', prompt: 'a product photo of an air fryer' },
  { key: 'kettle', query: '电水壶', cat: 'kettle', prompt: 'a product photo of an electric kettle' },
  { key: 'hairdryer', query: '吹风机', cat: 'hairdryer', prompt: 'a product photo of a hair dryer' },
  { key: 'shaver', query: '剃须刀', cat: 'shaver', prompt: 'a product photo of an electric shaver' },
  { key: 'vacuum', query: '吸尘器', cat: 'vacuum', prompt: 'a product photo of a vacuum cleaner' },
  { key: 'humidifier', query: '加湿器', cat: 'humidifier', prompt: 'a product photo of a humidifier' },
  { key: 'heater', query: '取暖器', cat: 'heater', prompt: 'a product photo of a space heater' },
  { key: 'fan', query: '风扇', cat: 'fan', prompt: 'a product photo of an electric fan' },
  { key: 'lipstick', query: '口红', cat: 'lipstick', prompt: 'a product photo of lipstick' },
  { key: 'perfume', query: '香水', cat: 'perfume', prompt: 'a product photo of a perfume bottle' },
  { key: 'skincare', query: '面霜', cat: 'skincare', prompt: 'a product photo of a skincare cream jar or serum bottle' },
  { key: 'facialmask', query: '面膜', cat: 'facialmask', prompt: 'a product photo of a facial sheet mask packet' },
  { key: 'sunscreen', query: '防晒霜', cat: 'sunscreen', prompt: 'a product photo of sunscreen lotion' },
  { key: 'shampoo', query: '洗发水', cat: 'shampoo', prompt: 'a product photo of a shampoo bottle' },
  { key: 'bodywash', query: '沐浴露', cat: 'bodywash', prompt: 'a product photo of a body wash bottle' },
  { key: 'toothpaste', query: '牙膏', cat: 'toothpaste', prompt: 'a product photo of toothpaste' },
  { key: 'laundry', query: '洗衣液', cat: 'laundry', prompt: 'a product photo of laundry detergent' },
  { key: 'tissue', query: '抽纸', cat: 'tissue', prompt: 'a product photo of tissues or toilet paper' },
  { key: 'milk', query: '牛奶', cat: 'milk', prompt: 'a product photo of a milk carton or milk bottle' },
  { key: 'coffee', query: '咖啡', cat: 'coffee', prompt: 'a product photo of coffee beans, coffee powder or a coffee drink' },
  { key: 'snack', query: '零食', cat: 'snack', prompt: 'a product photo of packaged snacks or chips' },
  { key: 'nuts', query: '坚果', cat: 'nuts', prompt: 'a product photo of nuts or dried fruit' },
  { key: 'chocolate', query: '巧克力', cat: 'chocolate', prompt: 'a product photo of chocolate' },
  { key: 'drink', query: '饮料', cat: 'drink', prompt: 'a product photo of a bottled or canned drink' },
  { key: 'water', query: '矿泉水', cat: 'water', prompt: 'a product photo of bottled mineral water' },
  { key: 'baijiu', query: '白酒', cat: 'baijiu', prompt: 'a product photo of a Chinese baijiu liquor bottle' },
  { key: 'beer', query: '啤酒', cat: 'beer', prompt: 'a product photo of beer bottles or cans' },
  { key: 'tea', query: '茶叶', cat: 'tea', prompt: 'a product photo of tea leaves or a tea box' },
  { key: 'rice', query: '大米', cat: 'rice', prompt: 'a product photo of a bag of rice' },
  { key: 'oil', query: '食用油', cat: 'oil', prompt: 'a product photo of a bottle of cooking oil' },
  { key: 'milkpowder', query: '奶粉', cat: 'milkpowder', prompt: 'a product photo of a can of milk powder' },
  { key: 'diaper', query: '纸尿裤', cat: 'diaper', prompt: 'a product photo of a diaper package' },
  { key: 'toy', query: '玩具', cat: 'toy', prompt: 'a product photo of a toy or building blocks' },
  { key: 'plushduck', query: '小黄鸭 毛绒玩具', cat: 'plush', prompt: 'a photo of a yellow plush duck toy or duck doll' },
  { key: 'plush', query: '毛绒玩具', cat: 'plush', prompt: 'a product photo of a plush toy, stuffed animal or plush doll' },
  { key: 'plushcharm', query: '毛绒挂件', cat: 'plush', prompt: 'a photo of a plush keychain pendant or bag charm' },
  { key: 'figure', query: '手办', cat: 'toy', prompt: 'a photo of a plastic figurine, anime figure or blind box toy' },
  { key: 'blocks', query: '积木', cat: 'toy', prompt: 'a photo of building blocks or lego bricks' },
  { key: 'catfood', query: '猫粮', cat: 'catfood', prompt: 'a product photo of cat food' },
  { key: 'dogfood', query: '狗粮', cat: 'dogfood', prompt: 'a product photo of dog food' },
  { key: 'pillow', query: '枕头', cat: 'pillow', prompt: 'a product photo of a pillow' },
  { key: 'bedding', query: '四件套', cat: 'bedding', prompt: 'a product photo of bedding or bed sheets' },
  { key: 'mattress', query: '床垫', cat: 'mattress', prompt: 'a product photo of a mattress' },
  { key: 'towel', query: '毛巾', cat: 'towel', prompt: 'a product photo of a towel' },
  { key: 'storage', query: '收纳箱', cat: 'storage', prompt: 'a product photo of a storage box or organizer' },
  { key: 'cup', query: '保温杯', cat: 'cup', prompt: 'a product photo of a thermos, tumbler or water bottle' },
  { key: 'umbrella', query: '雨伞', cat: 'umbrella', prompt: 'a product photo of an umbrella' },
  { key: 'lamp', query: '台灯', cat: 'lamp', prompt: 'a product photo of a desk lamp' },
  { key: 'mop', query: '拖把', cat: 'mop', prompt: 'a product photo of a mop or spin mop' },
  { key: 'trashbag', query: '垃圾袋', cat: 'trashbag', prompt: 'a product photo of a roll of garbage bags' },
  { key: 'yoga', query: '瑜伽垫', cat: 'yoga', prompt: 'a product photo of a yoga mat' },
  { key: 'dumbbell', query: '哑铃', cat: 'dumbbell', prompt: 'a product photo of dumbbells' },
  { key: 'tent', query: '帐篷', cat: 'tent', prompt: 'a product photo of a camping tent' },
  { key: 'bike', query: '自行车', cat: 'bike', prompt: 'a product photo of a bicycle' },
  { key: 'helmet', query: '头盔', cat: 'helmet', prompt: 'a product photo of a helmet' },
  { key: 'swim', query: '泳镜', cat: 'swim', prompt: 'a product photo of swimming goggles' },
];
const CLIP_PROMPTS = CLIP_LABELS.map((l) => l.prompt);
const CLIP_BY_PROMPT = new Map(CLIP_LABELS.map((l) => [l.prompt, l]));

const state = {
  clip: 'idle',
  ocr: 'idle',
  clipError: null,
  ocrError: null,
  warmedAt: null,
};

let clipPromise = null;
let ocrWorkerPromise = null;
let ocrQueue = Promise.resolve();
const recognizeCache = new Map();

function getClipPipeline() {
  if (!clipPromise) {
    state.clip = 'loading';
    clipPromise = pipeline('zero-shot-image-classification', 'Xenova/clip-vit-base-patch32', { dtype: 'q8' })
      .then((pipe) => { state.clip = 'ready'; state.clipError = null; return pipe; })
      .catch((error) => { state.clip = 'error'; state.clipError = error.message; clipPromise = null; throw error; });
  }
  return clipPromise;
}

function getOcrWorker() {
  if (!ocrWorkerPromise) {
    state.ocr = 'loading';
    ocrWorkerPromise = createWorker(['chi_sim', 'eng'], 1, {
      langPath: TESSDATA,
      gzip: true,
      cacheMethod: 'none',
    }).then((worker) => { state.ocr = 'ready'; state.ocrError = null; return worker; })
      .catch((error) => { state.ocr = 'error'; state.ocrError = error.message; ocrWorkerPromise = null; throw error; });
  }
  return ocrWorkerPromise;
}

export function getRecognizeStatus() {
  return { clip: state.clip, ocr: state.ocr, clipError: state.clipError, ocrError: state.ocrError };
}

export async function warmupRecognize() {
  const tasks = [];
  tasks.push(getClipPipeline().catch(() => null));
  tasks.push(getOcrWorker().catch(() => null));
  await Promise.all(tasks);
  state.warmedAt = new Date().toISOString();
  return getRecognizeStatus();
}

function normalizeOcrText(text) {
  return String(text || '')
    .replace(/\r/g, '')
    .split('\n')
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n')
    .slice(0, 3000);
}

function extractModelCode(text) {
  // 先清掉 UUID / 长哈希，避免把系统文件名里的数字串当成商品款号
  const cleaned = String(text || '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ' ')
    .replace(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi, ' ');
  const matches = cleaned.match(/(?<![0-9a-z])\d{6,14}(?![0-9a-z])/gi) || [];
  const filtered = matches.filter((code) => !/^(19|20)\d{2}(0[1-9]|1[0-2])\d{2}$/.test(code));
  return filtered[0] || null;
}

function filenameHint(filename) {
  let base = String(filename || '').replace(/\.[a-z0-9]{2,5}$/i, '');
  try { base = decodeURIComponent(base); } catch { /* ignore */ }
  base = base
    .replace(/^(IMG|DSC|DCIM|mmexport|wx_camera|Screenshot|screenshot|截屏|屏幕截图|图片|image|photo)[_\-\s]*[\dA-Za-z\-_.]*$/i, '')
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ' ')
    .replace(/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi, ' ')
    .replace(/\(?\d{3,4}\s*[x×]\s*\d{3,4}\)?/gi, ' ')
    .replace(/\b(edit|copy|final|download|照片|图片|截图)\b/gi, ' ')
    .replace(/[_-]+/g, ' ');
  // 过滤纯数字、短哈希片段等无意义 token（微信/浏览器下载文件名常带 UUID）
  const tokens = base.split(/\s+/).filter((t) => t
    && !/^\d+$/.test(t)
    && !(/^[0-9a-f]+$/i.test(t) && t.length >= 4 && /[a-f]/i.test(t) && /\d/.test(t)));
  base = tokens.join(' ').trim().slice(0, 24);
  if (base.length < 2) return '';
  const meaningful = /[\u4e00-\u9fff]{2,}|[a-zA-Z]{3,}/.test(base);
  return meaningful ? base : '';
}

function buildNote({ brand, brandSource, category, categorySource, modelCode, clipLow, hintUsed }) {
  const bits = [];
  if (brand) {
    bits.push(brandSource === 'hint' ? '采用你补充的品牌' : brandSource === 'filename' ? '从文件名读到品牌' : '从图中文字读到品牌');
  }
  if (category) {
    bits.push(categorySource === 'ocr' ? '读到品类关键词' : categorySource === 'hint' ? '识别出品类' : '视觉模型判断品类');
  }
  if (modelCode) bits.push(`读到款号 ${modelCode}`);
  let note = bits.length ? `${bits.join('，')}。` : '';
  if (hintUsed) note += '已结合你补充的关键词。';
  if (clipLow) note += '图片识别置信度不高，补充品牌或款号会更准。';
  if (!brand) note += '没有读到品牌，补充品牌或款号可让比价更准确。';
  return note.trim();
}

async function runOcr(buffer) {
  const worker = await getOcrWorker();
  const task = ocrQueue.then(async () => {
    const result = await worker.recognize(buffer);
    return result?.data?.text || '';
  });
  ocrQueue = task.catch(() => {});
  return task;
}

function cleanBase64(dataUrl) {
  const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|jpg|png|webp|bmp));base64,([\s\S]+)$/i);
  if (!match) throw new RecognizeError('请上传 JPG、PNG、WebP 或 BMP 图片', 400);
  const mime = match[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : match[1].toLowerCase();
  const base64 = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length) throw new RecognizeError('图片内容为空', 400);
  if (buffer.length > 8 * 1024 * 1024) throw new RecognizeError('图片请控制在 8MB 以内', 413);
  return { mime, buffer, base64, dataUrl: `data:${mime};base64,${base64}` };
}

export async function recognizeImage({ image, hint = '', filename = '' }) {
  const { mime, buffer } = cleanBase64(image);
  const hintText = String(hint || '').replace(/\s+/g, ' ').trim().slice(0, 40);
  const cacheKey = crypto.createHash('sha256').update(buffer).update('|').update(hintText).update('|').update(String(filename || '')).digest('hex');
  if (recognizeCache.has(cacheKey)) return { ...recognizeCache.get(cacheKey), cached: true };

  const errors = [];
  let ocrText = '';
  let ocrOk = false;
  if (state.ocr !== 'error') {
    try {
      ocrText = normalizeOcrText(await runOcr(buffer));
      ocrOk = ocrText.replace(/\s/g, '').length >= 2;
    } catch (error) {
      errors.push(`OCR: ${error.message}`);
      if (ocrWorkerPromise) {
        getOcrWorker().then((w) => w.terminate().catch(() => {})).catch(() => {});
        ocrWorkerPromise = null;
        state.ocr = 'idle';
      }
    }
  } else {
    errors.push(`OCR: ${state.ocrError}`);
  }

  let clipCandidates = [];
  let clipOk = false;
  if (state.clip !== 'error') {
    try {
      const classifier = await getClipPipeline();
      const rawImage = await RawImage.fromBlob(new Blob([buffer], { type: mime }));
      const raw = await classifier(rawImage, CLIP_PROMPTS, { topk: 5 });
      clipCandidates = (Array.isArray(raw) ? raw : [raw]).map((item) => {
        const meta = CLIP_BY_PROMPT.get(item.label) || CLIP_LABELS[0];
        return { key: meta.key, query: meta.query, cat: meta.cat, score: Number(item.score) || 0 };
      }).sort((a, b) => b.score - a.score);
      clipOk = clipCandidates.length > 0;
    } catch (error) {
      errors.push(`CLIP: ${String(error.message || error).replace(/data:image\/[^\s"]+/g, '[image]').slice(0, 160)}`);
    }
  } else {
    errors.push(`CLIP: ${state.clipError}`);
  }

  if (!clipOk && !ocrOk && !hintText) {
    throw new RecognizeError('图片识别暂时不可用，请补充商品名或稍后再试', 503);
  }

  const ocrBrand = ocrOk ? matchBrandInText(ocrText) : null;
  const ocrCategory = ocrOk ? detectCategoryFromQuery(ocrText) : null;
  const hintBrand = hintText ? matchBrandInText(hintText) : null;
  const hintCategory = hintText ? detectCategoryFromQuery(hintText) : null;
  const fileGuess = filenameHint(filename);
  const fileBrand = fileGuess ? matchBrandInText(fileGuess) : null;
  const fileCategory = fileGuess ? detectCategoryFromQuery(fileGuess) : null;

  const hintCode = extractModelCode(hintText);
  const rawOcrCode = extractModelCode(ocrText);
  const rawFileCode = extractModelCode(fileGuess);
  // 用户补充的品牌若和图内/文件名原品牌冲突，原品牌读到的款号不再沿用
  const codeBrandCompatible = (codeBrand) => !hintBrand || !codeBrand || codeBrand.name === hintBrand.name;
  const ocrCode = hintCode
    || (rawOcrCode && codeBrandCompatible(ocrBrand) ? rawOcrCode : null)
    || (rawFileCode && codeBrandCompatible(ocrBrand || fileBrand) ? rawFileCode : null);
  const clipTop = clipCandidates[0] || null;
  const clipLow = Boolean(clipTop && clipTop.score < 0.12);

  const brand = hintBrand || ocrBrand || fileBrand;
  const brandSource = hintBrand ? 'hint' : ocrBrand ? 'ocr' : fileBrand ? 'filename' : null;

  let category = hintCategory || ocrCategory || fileCategory || null;
  let categorySource = hintCategory ? 'hint' : ocrCategory ? 'ocr' : fileCategory ? 'filename' : null;
  let categoryObject = category
    ? { key: category.key, label: CATEGORY_MAP.get(category.key)?.label || category.keyword, query: category.keyword, source: categorySource }
    : null;

  if (!categoryObject && clipTop) {
    const clipCatKey = clipTop.cat;
    // 视觉模型给的品类与目录不一致时，以目录标签为准
    const detected = detectItemCategory(clipTop.query) || clipCatKey;
    categoryObject = {
      key: detected,
      label: CATEGORY_MAP.get(detected)?.label || clipTop.query,
      query: clipTop.query,
      source: 'clip',
      confidence: clipTop.score,
    };
    categorySource = 'clip';
  }

  const clipSummary = clipOk ? {
    top: clipCandidates[0],
    candidates: clipCandidates.slice(0, 3).map((c) => ({ query: c.query, label: CATEGORY_MAP.get(c.cat)?.label || c.query, score: Math.round(c.score * 1000) / 1000 })),
  } : null;

  const looksLikeFullQuery = (text) => {
    const compactText = compact(text);
    const hasBrand = Boolean(matchBrandInText(text));
    const hasCat = Boolean(detectCategoryFromQuery(text));
    return compactText.length >= 4 && (hasBrand || hasCat);
  };

  let query = '';
  const used = [];
  if (hintText) {
    used.push('hint');
    if (looksLikeFullQuery(hintText)) {
      query = hintText;
      if (!hintCategory && categoryObject) query += ` ${categoryObject.query}`;
    } else {
      const parts = [hintText];
      if (!hintBrand && brand) parts.unshift(brand.name);
      if (!hintCategory && categoryObject) parts.push(categoryObject.query);
      query = parts.join(' ');
    }
  } else if (fileGuess && (fileBrand || fileCategory || (!ocrBrand && !ocrCategory && /[\u4e00-\u9fff]{2,}/.test(fileGuess)))) {
    used.push('filename');
    query = fileGuess;
    if (!fileCategory && !detectCategoryFromQuery(fileGuess) && categoryObject && categorySource === 'clip' && !fileBrand) {
      query += ` ${categoryObject.query}`;
    }
  } else {
    const parts = [];
    if (brand) { parts.push(brand.name); used.push(brandSource === 'ocr' ? 'ocr' : 'filename'); }
    if (ocrCategory && ocrOk) {
      categoryObject = { key: ocrCategory.key, label: CATEGORY_MAP.get(ocrCategory.key)?.label || ocrCategory.keyword, query: ocrCategory.keyword, source: 'ocr' };
      parts.push(ocrCategory.keyword);
      used.push('ocr');
    } else if (categoryObject) {
      parts.push(categoryObject.query);
      used.push('clip');
    }
    // 款号只作为可选精确筛选，不直接拼进首轮关键词，避免把比价范围收得过窄
    if (!parts.length && ocrCode) {
      parts.push(ocrCode);
      if (!used.includes('ocr')) used.push('ocr');
    }
    query = parts.filter(Boolean).join(' ');
  }

  query = query.replace(/\s+/g, ' ').trim();
  if (!query && clipTop) query = clipTop.query;
  if (!query) query = fileGuess || hintText || '';

  const result = {
    ok: true,
    query,
    brand: brand ? brand.name : null,
    brandSource,
    category: categoryObject,
    modelCode: ocrCode || null,
    clip: clipSummary,
    method: [...new Set(used)].join('+') || (clipOk ? 'clip' : 'fallback'),
    ocrUsed: ocrOk,
    ocrText: ocrText.slice(0, 800),
    filenameUsed: Boolean(fileGuess),
    hintUsed: Boolean(hintText),
    note: buildNote({
      brand,
      brandSource,
      category: categoryObject,
      categorySource,
      modelCode: ocrCode,
      clipLow: clipLow && categorySource === 'clip',
      hintUsed: Boolean(hintText),
    }),
    warnings: errors.length ? errors : undefined,
    recognizedAt: new Date().toISOString(),
  };
  result.clipUsed = clipOk;

  if (recognizeCache.size >= 60) recognizeCache.delete(recognizeCache.keys().next().value);
  recognizeCache.set(cacheKey, result);
  return { ...result, cached: false };
}
