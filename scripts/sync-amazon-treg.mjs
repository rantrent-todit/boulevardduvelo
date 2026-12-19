import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const PRODUCTS_DIR = path.join(ROOT_DIR, 'src', 'content', 'produits');

const args = process.argv.slice(2);
const sampleIdx = args.indexOf('--sample');
const sampleLimit = sampleIdx !== -1 ? parseInt(args[sampleIdx + 1], 10) : null;
const dryRun = args.includes('--dry-run');
const debugRaw = args.includes('--debug');
const cacheIdx = args.indexOf('--cache');
const cachePath = cacheIdx !== -1 ? args[cacheIdx + 1] : null;
const MAX_TOTAL_USD = 0.50;
const CONCURRENCY = 8;

function loadCache() {
  if (!cachePath || !fs.existsSync(cachePath)) return {};
  try {
    return JSON.parse(fs.readFileSync(cachePath, 'utf8'));
  } catch {
    return {};
  }
}

function saveCache(cache) {
  if (!cachePath) return;
  fs.mkdirSync(path.dirname(cachePath), { recursive: true });
  fs.writeFileSync(cachePath, JSON.stringify(cache, null, 2), 'utf8');
}

function extractAsin(content) {
  const match = content.match(/^lien_affiliation:\s*["']?(.+?)["']?\s*$/m);
  if (!match) return null;
  const asinMatch = match[1].match(/\/dp\/([A-Z0-9]{10})/i) || match[1].match(/\b(B0[A-Z0-9]{8})\b/i);
  return asinMatch ? asinMatch[1].toUpperCase() : null;
}

function callBrightDataAmazonFR(asin) {
  return new Promise((resolve) => {
    const payload = JSON.stringify([
      {
        url: `https://www.amazon.fr/dp/${asin}`,
        zipcode: '75001',
      },
    ]);
    const child = spawn(
      'treg',
      [
        '--json',
        'call',
        'brightdata.amazon-products',
        '--method',
        'POST',
        '--query',
        'dataset_id=gd_l7q7dkf244hwjntr0',
        '--query',
        'format=json',
        '--data',
        '@-',
      ],
      { stdio: ['pipe', 'pipe', 'pipe'] }
    );

    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => { stdout += d.toString(); });
    child.stderr.on('data', (d) => { stderr += d.toString(); });
    child.on('error', (err) => {
      resolve({ ok: false, error: err.message, chargedMicro: 0 });
    });
    child.on('close', (code) => {
      const trimmed = stdout.trim();
      if (!trimmed) {
        resolve({ ok: false, error: stderr.trim() || `exit ${code}`, chargedMicro: 0 });
        return;
      }
      try {
        const parsed = JSON.parse(trimmed);
        const chargedMicro = parsed?._treg?.charged_micro ?? 0;
        resolve({ ok: code === 0, data: parsed, stderr: stderr.trim(), chargedMicro });
      } catch (e) {
        resolve({ ok: false, error: `JSON parse error: ${e.message}`, raw: trimmed.slice(0, 500), chargedMicro: 0 });
      }
    });

    child.stdin.write(payload);
    child.stdin.end();
  });
}

function parseNumber(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const str = String(val).replace(/\s+/g, '').replace(',', '.');
  const m = str.match(/(\d+(?:\.\d+)?)/);
  return m ? parseFloat(m[1]) : null;
}

function parseIntCount(val) {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number' && Number.isFinite(val)) return Math.round(val);
  const digits = String(val).replace(/[^\d]/g, '');
  return digits ? parseInt(digits, 10) : null;
}

function parseAvailability(availRaw, priceRaw, buyboxSeller) {
  const s = String(availRaw ?? '').trim();
  const low = s.toLowerCase();

  if (low) {
    if (
      /indisponible|unavailable|out of stock|rupture|épuisé|epuise|non disponible|currently out/i.test(low)
    ) {
      return { inStock: false, raw: s };
    }
    if (
      /in stock|en stock|il ne reste plus que|only \d+ left|expédié|expedie|disponible|usually ships|habituellement|livraison|en précommande/i.test(low)
    ) {
      return { inStock: true, raw: s };
    }
  }

  // Fallback: valid EUR price + seller present indicates purchasable on Amazon.fr
  const priceNum = parseNumber(priceRaw);
  if (priceNum !== null && priceNum > 0 && buyboxSeller) {
    return { inStock: true, raw: s || `buybox:${priceNum}EUR` };
  }
  if (priceNum !== null && priceNum > 0) {
    return { inStock: true, raw: s || `price:${priceNum}EUR` };
  }
  return { inStock: false, raw: s || 'no_price_no_availability' };
}

function extractProductMetrics(response) {
  const result = response?.result;
  const prod = Array.isArray(result) ? result[0] : result;

  if (!prod || typeof prod !== 'object' || prod.error) {
    return { found: false, error: prod?.error || 'empty_result' };
  }

  const rating = parseNumber(prod.rating);
  const reviews = parseIntCount(prod.reviews_count);
  const price = prod.final_price ?? prod.initial_price ?? null;
  const { inStock, raw: availNote } = parseAvailability(
    prod.availability,
    price,
    prod.buybox_seller || prod.seller_name
  );

  return {
    found: true,
    rating: rating !== null && rating > 0 && rating <= 5 ? Math.round(rating * 10) / 10 : null,
    reviews: reviews !== null && reviews >= 0 ? reviews : null,
    inStock,
    availNote,
    price,
    currency: prod.currency ?? null,
    seller: prod.buybox_seller || prod.seller_name || null,
  };
}

function updateFrontmatter(content, { rating, reviews, inStock }) {
  const nl = content.includes('\r\n') ? '\r\n' : '\n';
  const parts = content.split(/^---$/m);
  if (parts.length < 3) return content;

  let fm = parts[1];

  // 1. Update or insert en_stock right after categories
  if (/^en_stock:\s*.+$/m.test(fm)) {
    fm = fm.replace(/^en_stock:\s*.+$/m, `en_stock: ${inStock}`);
  } else if (/^categories:.*$/m.test(fm)) {
    fm = fm.replace(/^(categories:.*)$/m, `$1${nl}en_stock: ${inStock}`);
  } else {
    fm = `${fm.trimEnd()}${nl}en_stock: ${inStock}${nl}`;
  }

  // 2. Update satisfaction_globale.note_moyenne and total_avis (when Amazon returned real values)
  if (rating !== null || reviews !== null) {
    if (/^satisfaction_globale:/m.test(fm)) {
      if (rating !== null) {
        if (/^\s+note_moyenne:\s*.+$/m.test(fm)) {
          fm = fm.replace(/^(\s+note_moyenne:\s*).+$/m, `$1${rating}`);
        } else {
          fm = fm.replace(/^(satisfaction_globale:\s*)$/m, `$1${nl}  note_moyenne: ${rating}`);
        }
      }
      if (reviews !== null) {
        if (/^\s+total_avis:\s*.+$/m.test(fm)) {
          fm = fm.replace(/^(\s+total_avis:\s*).+$/m, `$1${reviews}`);
        } else {
          fm = fm.replace(/^(satisfaction_globale:\s*)$/m, `$1${nl}  total_avis: ${reviews}`);
        }
      }
    } else {
      const lines = ['satisfaction_globale:'];
      if (rating !== null) lines.push(`  note_moyenne: ${rating}`);
      if (reviews !== null) lines.push(`  total_avis: ${reviews}`);
      fm = `${fm.trimEnd()}${nl}${lines.join(nl)}${nl}`;
    }
  }

  parts[1] = fm;
  return parts.join('---');
}

async function runPool(items, worker, concurrency) {
  const results = new Array(items.length);
  let idx = 0;
  let stopAll = false;

  async function next() {
    while (!stopAll) {
      const current = idx++;
      if (current >= items.length) break;
      const res = await worker(items[current], current);
      results[current] = res;
      if (res?.abort) {
        stopAll = true;
      }
    }
  }

  const runners = Array.from({ length: Math.min(concurrency, items.length) }, () => next());
  await Promise.all(runners);
  return results;
}

async function main() {
  const files = fs.readdirSync(PRODUCTS_DIR).filter((f) => f.endsWith('.md')).sort();
  const targets = sampleLimit ? files.slice(0, sampleLimit) : files;
  const cache = loadCache();
  let totalChargedMicro = 0;

  console.log(`Processing ${targets.length} / ${files.length} products via brightdata.amazon-products (FR 75001, dryRun=${dryRun})...`);

  const stats = {
    total: targets.length,
    found: 0,
    notFound: 0,
    inStock: 0,
    outOfStock: 0,
    fromCache: 0,
    updatedFiles: 0,
  };

  await runPool(
    targets,
    async (file) => {
      const filePath = path.join(PRODUCTS_DIR, file);
      const content = fs.readFileSync(filePath, 'utf8');
      const asin = extractAsin(content);
      if (!asin) {
        console.log(`[SKIP] ${file}: no ASIN`);
        return;
      }

      let metrics;
      if (cache[asin] && cache[asin].found) {
        metrics = cache[asin];
        stats.fromCache++;
      } else {
        if (totalChargedMicro / 1_000_000 >= MAX_TOTAL_USD) {
          console.error(`[ABORT] Safety cost ceiling $${MAX_TOTAL_USD} reached!`);
          return { abort: true };
        }
        const res = await callBrightDataAmazonFR(asin);
        totalChargedMicro += res.chargedMicro || 0;

        if (debugRaw) {
          console.log(`\n=== RAW ${asin} (${file}) ===`);
          console.log(JSON.stringify(res.data, null, 2).slice(0, 2000));
        }

        if (!res.ok || !res.data) {
          console.log(`[ERR] ${file} (${asin}): ${res.error || 'unknown'}`);
          stats.notFound++;
          return;
        }

        metrics = extractProductMetrics(res.data);
        if (metrics.found) {
          cache[asin] = metrics;
          saveCache(cache);
        }
      }

      if (!metrics || !metrics.found) {
        console.log(`[NOT FOUND] ${file} (${asin}): ${metrics?.error || 'unknown'}`);
        stats.notFound++;
        return;
      }

      stats.found++;
      if (metrics.inStock) stats.inStock++;
      else stats.outOfStock++;

      console.log(
        `[OK] ${file.replace('.md', '').padEnd(42)} | ${asin} | stock=${String(metrics.inStock).padEnd(5)} (${String(metrics.availNote).slice(0, 32).padEnd(32)}) | note=${String(metrics.rating ?? 'null').padEnd(4)} | avis=${String(metrics.reviews ?? 'null').padEnd(4)} | price=${metrics.price ?? 'null'}`
      );

      if (!dryRun) {
        const updated = updateFrontmatter(content, metrics);
        if (updated !== content) {
          fs.writeFileSync(filePath, updated, 'utf8');
          stats.updatedFiles++;
        }
      }
    },
    CONCURRENCY
  );

  console.log('\n=== SUMMARY ===');
  console.log(JSON.stringify({
    ...stats,
    totalCostUsd: Number((totalChargedMicro / 1_000_000).toFixed(5)),
  }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
