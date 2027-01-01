import { compareProducts } from '../lib/compare.mjs';
import { warmupRecognize } from '../lib/recognize.mjs';

const refresh = process.argv.includes('--refresh');

try {
  const r = await compareProducts('森马 衬衫', { refresh });
  console.log(`示例比价已预热：${r.query} → ${r.verdict.headline}（淘宝 ¥${r.platforms.taobao.low ?? '—'} / 京东 ¥${r.platforms.jd.low ?? '—'}）`);
} catch (error) {
  console.warn(`示例比价预热失败（不影响启动）：${error?.message || error}`);
}

try {
  const s = await warmupRecognize();
  console.log(`识别模型已预热：CLIP ${s.clip} · OCR ${s.ocr}`);
} catch (error) {
  console.warn(`识别模型预热失败（不影响启动）：${error?.message || error}`);
}

process.exit(0);
