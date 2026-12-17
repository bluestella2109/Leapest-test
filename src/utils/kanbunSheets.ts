import {
  KANBUN_CATEGORIES,
  KANBUN_PATTERNS,
  OKIJI_ENTRIES,
  KanbunCategory,
  KanbunPatternEntry,
  OkijiEntry,
} from '../data/kanbunData';
import { normalizeGoogleSheetCsvUrl } from './googleSheets';

const KANBUN_PATTERNS_SHEET_URL_KEY = 'kobuntimer_kanbun_patterns_sheet_url_v1';
const KANBUN_PATTERNS_CACHE_KEY = 'kobuntimer_kanbun_patterns_cache_v1';
const KANBUN_OKIJI_SHEET_URL_KEY = 'kobuntimer_kanbun_okiji_sheet_url_v1';
const KANBUN_OKIJI_CACHE_KEY = 'kobuntimer_kanbun_okiji_cache_v1';
const KANBUN_LAST_SYNC_KEY = 'kobuntimer_kanbun_last_sync_v1';

function parseRfc4180Csv(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentCell = '';
  let inQuotes = false;
  const cleanText = (text || '').replace(/^\uFEFF/, '');

  for (let i = 0; i < cleanText.length; i++) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentCell += '"';
        i++;
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentCell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        currentRow.push(currentCell.trim());
        currentCell = '';
      } else if (char === '\r' && nextChar === '\n') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
        i++;
      } else if (char === '\n' || char === '\r') {
        currentRow.push(currentCell.trim());
        rows.push(currentRow);
        currentRow = [];
        currentCell = '';
      } else {
        currentCell += char;
      }
    }
  }

  if (currentCell.length > 0 || currentRow.length > 0) {
    currentRow.push(currentCell.trim());
    rows.push(currentRow);
  }

  return rows;
}

function normalizeCategory(raw: string): KanbunCategory {
  const t = (raw || '').trim();
  const matched = KANBUN_CATEGORIES.find(c => t.includes(c));
  return matched || '否定';
}

function stripMarkupToPlain(markup: string): string {
  return (markup || '')
    .replace(/\{[^}]*\}/g, '')
    .replace(/\[[^\]]*\]/g, '')
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, '');
}

function findHeaderCol(headers: string[], candidates: RegExp[], fallbackIdx: number): number {
  for (const re of candidates) {
    const idx = headers.findIndex(h => re.test(h));
    if (idx !== -1) return idx;
  }
  return fallbackIdx;
}

export function parseKanbunPatternsCsv(csvText: string): KanbunPatternEntry[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const first = rows[0].map(c => (c || '').trim());
  const looksLikeHeader =
    first[0] === 'No.' ||
    first[0].toLowerCase() === 'no' ||
    first.some(c => /分類|句法|読み|意味/.test(c));

  const startIdx = looksLikeHeader ? 1 : 0;
  const colNo = looksLikeHeader ? findHeaderCol(first, [/^no\.?$/i, /番号/], 0) : 0;
  const colCat = looksLikeHeader ? findHeaderCol(first, [/分類/], 1) : 1;
  const colPattern = looksLikeHeader ? findHeaderCol(first, [/句法|訓点/], 2) : 2;
  const colAlt = looksLikeHeader ? findHeaderCol(first, [/別字|注記/], 3) : 3;
  const colReading = looksLikeHeader ? findHeaderCol(first, [/読み方|書き下し/], 4) : 4;
  const colMeanings = looksLikeHeader ? findHeaderCol(first, [/意味/], 5) : 5;
  const colExMarkup = looksLikeHeader ? findHeaderCol(first, [/例文\(訓点|例文$/], 6) : 6;
  const colExReading = looksLikeHeader ? findHeaderCol(first, [/例文読み/], 7) : 7;
  const colExTrans = looksLikeHeader ? findHeaderCol(first, [/例文訳|現代語訳/], 8) : 8;
  const colTip = looksLikeHeader ? findHeaderCol(first, [/補足|解説|ポイント/], 9) : 9;

  const list: KanbunPatternEntry[] = [];
  let counter = 1;

  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 2) continue;
    const cNo = (r[colNo] || '').trim();
    const cCat = (r[colCat] || '').trim();
    const cPat = (r[colPattern] || '').trim();
    if (!cPat) continue;

    const parsedId = Number(cNo);
    const id = Number.isFinite(parsedId) && parsedId > 0 ? parsedId : counter;
    const meaningsRaw = (r[colMeanings] || '').trim();
    const meanings = meaningsRaw
      ? meaningsRaw
          .split(/\n|\||\s+\/\s+|(?=[①②③④⑤])/)
          .map(s => s.trim())
          .filter(Boolean)
      : ['（意味未入力）'];

    list.push({
      id,
      category: normalizeCategory(cCat),
      patternMarkup: cPat,
      titlePlain: stripMarkupToPlain(cPat) || cPat,
      altNote: (r[colAlt] || '').trim() || undefined,
      reading: (r[colReading] || '').trim(),
      meanings,
      exampleMarkup: (r[colExMarkup] || '').trim() || undefined,
      exampleReading: (r[colExReading] || '').trim() || undefined,
      exampleTranslation: (r[colExTrans] || '').trim() || undefined,
      tip: (r[colTip] || '').trim() || undefined,
    });
    counter = id + 1;
  }

  return list;
}

export function parseOkijiCsv(csvText: string): OkijiEntry[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const first = rows[0].map(c => (c || '').trim());
  const looksLikeHeader =
    first[0] === 'No.' ||
    first[0].toLowerCase() === 'no' ||
    first.some(c => /漢字|分類|ルール|書き下し/.test(c));

  const startIdx = looksLikeHeader ? 1 : 0;
  const colNo = looksLikeHeader ? findHeaderCol(first, [/^no\.?$/i, /番号/], 0) : 0;
  const colKanji = looksLikeHeader ? findHeaderCol(first, [/漢字|置き字/], 1) : 1;
  const colRole = looksLikeHeader ? findHeaderCol(first, [/分類|働き/], 2) : 2;
  const colRule = looksLikeHeader ? findHeaderCol(first, [/ルール|読み/], 3) : 3;
  const colPos = looksLikeHeader ? findHeaderCol(first, [/位置|接続/], 4) : 4;
  const colExMarkup = looksLikeHeader ? findHeaderCol(first, [/例文/], 5) : 5;
  const colExReading = looksLikeHeader ? findHeaderCol(first, [/書き下し/], 6) : 6;
  const colTrans = looksLikeHeader ? findHeaderCol(first, [/現代語訳|意味/], 7) : 7;
  const colCaution = looksLikeHeader ? findHeaderCol(first, [/注意|識別|補足/], 8) : 8;

  const list: OkijiEntry[] = [];
  let counter = 1;

  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 2) continue;
    const cNo = (r[colNo] || '').trim();
    const cKanji = (r[colKanji] || '').trim();
    if (!cKanji) continue;

    const parsedId = Number(cNo);
    const id = Number.isFinite(parsedId) && parsedId > 0 ? parsedId : counter;

    list.push({
      id,
      kanji: cKanji,
      roleBadge: (r[colRole] || '').trim() || '置き字',
      readingRule: (r[colRule] || '').trim(),
      connectionNote: (r[colPos] || '').trim(),
      exampleMarkup: (r[colExMarkup] || '').trim(),
      exampleReading: (r[colExReading] || '').trim(),
      translation: (r[colTrans] || '').trim(),
      cautionNote: (r[colCaution] || '').trim(),
    });
    counter = id + 1;
  }

  return list;
}

export function getSavedKanbunPatternsUrl(): string {
  try {
    return localStorage.getItem(KANBUN_PATTERNS_SHEET_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveKanbunPatternsUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) localStorage.removeItem(KANBUN_PATTERNS_SHEET_URL_KEY);
    else localStorage.setItem(KANBUN_PATTERNS_SHEET_URL_KEY, trimmed);
  } catch {
    // ignore
  }
}

export function getSavedKanbunOkijiUrl(): string {
  try {
    return localStorage.getItem(KANBUN_OKIJI_SHEET_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveKanbunOkijiUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) localStorage.removeItem(KANBUN_OKIJI_SHEET_URL_KEY);
    else localStorage.setItem(KANBUN_OKIJI_SHEET_URL_KEY, trimmed);
  } catch {
    // ignore
  }
}

export function getInitialKanbunPatterns(): KanbunPatternEntry[] {
  try {
    const raw = localStorage.getItem(KANBUN_PATTERNS_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return KANBUN_PATTERNS;
}

export function getInitialOkijiEntries(): OkijiEntry[] {
  try {
    const raw = localStorage.getItem(KANBUN_OKIJI_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return OKIJI_ENTRIES;
}

export function getKanbunLastSyncTimestamp(): number | null {
  try {
    const v = localStorage.getItem(KANBUN_LAST_SYNC_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

async function fetchCsvWithProxy(rawUrl: string): Promise<string> {
  const normalized = normalizeGoogleSheetCsvUrl(rawUrl, '0');
  const sep = normalized.includes('?') ? '&' : '?';
  const fetchUrl = `${normalized}${sep}_ts=${Date.now()}`;

  try {
    const res = await fetch(`/api/sheet?url=${encodeURIComponent(fetchUrl)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (res.ok) {
      const text = await res.text();
      if (text && !text.trim().startsWith('<!DOCTYPE')) return text;
    }
  } catch {
    // fallback direct
  }

  const direct = await fetch(fetchUrl, { method: 'GET', cache: 'no-store' });
  if (!direct.ok) {
    throw new Error(`HTTP ${direct.status}`);
  }
  return direct.text();
}

export async function fetchKanbunPatternsFromSheet(url: string): Promise<KanbunPatternEntry[]> {
  const csv = await fetchCsvWithProxy(url);
  const parsed = parseKanbunPatternsCsv(csv);
  if (parsed.length === 0) {
    throw new Error('有効な漢文句法データが見つかりませんでした。');
  }
  try {
    localStorage.setItem(KANBUN_PATTERNS_CACHE_KEY, JSON.stringify(parsed));
    localStorage.setItem(KANBUN_LAST_SYNC_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  return parsed;
}

export async function fetchOkijiFromSheet(url: string): Promise<OkijiEntry[]> {
  const csv = await fetchCsvWithProxy(url);
  const parsed = parseOkijiCsv(csv);
  if (parsed.length === 0) {
    throw new Error('有効な置き字データが見つかりませんでした。');
  }
  try {
    localStorage.setItem(KANBUN_OKIJI_CACHE_KEY, JSON.stringify(parsed));
    localStorage.setItem(KANBUN_LAST_SYNC_KEY, String(Date.now()));
  } catch {
    // ignore
  }
  return parsed;
}
