import { HYAKUNIN_ISSHU_POEMS } from '../data/hyakuninIsshuData';
import {
  HyakuninMorpheme,
  HyakuninPoem,
  HyakuninSeasonTag,
} from '../data/hyakuninIsshuTypes';
import { gasGetJson, gasPostJson, isValidGasWebAppUrl } from './gas';
import { normalizeGoogleSheetCsvUrl } from './googleSheets';

const HYAKUNIN_SHEET_URL_KEY = 'kobuntimer_hyakunin_sheet_url_v1';
const HYAKUNIN_GAS_URL_KEY = 'kobuntimer_hyakunin_gas_url_v1';
const HYAKUNIN_CACHE_KEY = 'kobuntimer_hyakunin_poems_cache_v1';
const HYAKUNIN_LAST_SYNC_KEY = 'kobuntimer_hyakunin_last_sync_v1';
const HYAKUNIN_OVERRIDES_KEY = 'kobuntimer_hyakunin_overrides_v1';
const HYAKUNIN_ADDED_KEY = 'kobuntimer_hyakunin_added_v1';
const HYAKUNIN_DELETED_KEY = 'kobuntimer_hyakunin_deleted_v1';

export type HyakuninOverrideMap = Record<number, HyakuninPoem>;

const VALID_SEASONS: HyakuninSeasonTag[] = ['春', '夏', '秋', '冬', '恋', '雑'];

const BUNDLED_BY_ID = new Map<number, HyakuninPoem>(
  HYAKUNIN_ISSHU_POEMS.map(p => [p.id, p])
);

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

function escapeCsvCell(val: string): string {
  const s = val ?? '';
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

function findHeaderCol(headers: string[], candidates: RegExp[], fallbackIdx: number): number {
  for (const re of candidates) {
    const idx = headers.findIndex(h => re.test(h));
    if (idx !== -1) return idx;
  }
  return fallbackIdx;
}

function normalizeSeasonTag(raw: string, fallback?: HyakuninSeasonTag): HyakuninSeasonTag {
  const trimmed = (raw || '').trim();
  const hit = VALID_SEASONS.find(s => trimmed.includes(s));
  return hit || fallback || '雑';
}

export function parseHyakuninTokensCell(
  raw: string,
  fallbackTokens: HyakuninMorpheme[] = []
): HyakuninMorpheme[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallbackTokens;

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .filter(item => item && typeof item.surface === 'string' && item.surface.trim())
          .map(item => ({
            surface: String(item.surface).trim(),
            pos: String(item.pos || '名').trim(),
            ...(item.conjType ? { conjType: String(item.conjType).trim() } : {}),
            ...(item.conjForm ? { conjForm: String(item.conjForm).trim() } : {}),
            meaning: String(item.meaning || '').trim(),
          }));
        if (cleaned.length > 0) return cleaned;
      }
    } catch {
      // fall through to delimited syntax
    }
  }

  // Semicolon or newline separated: surface|pos|conjType|conjForm|meaning
  const entries = trimmed
    .split(/\n|;/)
    .map(part => part.trim())
    .filter(Boolean)
    .map(part => {
      const cols = part.split('|').map(c => c.trim());
      return {
        surface: cols[0] || '',
        pos: cols[1] || '名',
        ...(cols[2] ? { conjType: cols[2] } : {}),
        ...(cols[3] ? { conjForm: cols[3] } : {}),
        meaning: cols[4] || '',
      };
    })
    .filter(t => t.surface.length > 0);

  return entries.length > 0 ? entries : fallbackTokens;
}

export function serializeHyakuninTokensCell(tokens: HyakuninMorpheme[]): string {
  return tokens
    .map(t =>
      [t.surface, t.pos, t.conjType || '', t.conjForm || '', t.meaning || ''].join('|')
    )
    .join('; ');
}

function parseRhetoricalDevicesCell(raw: string, fallback: string[] = []): string[] {
  const trimmed = (raw || '').trim();
  if (!trimmed) return fallback;
  const list = trimmed
    .split(/\n|\||\s*\/\s*/)
    .map(s => s.trim())
    .filter(Boolean);
  return list.length > 0 ? list : fallback;
}

export function parseHyakuninCsv(csvText: string): HyakuninPoem[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const first = rows[0].map(c => (c || '').trim());
  const looksLikeHeader =
    first[0] === 'No.' ||
    first[0].toLowerCase() === 'no' ||
    first.some(c => /上の句|下の句|作者|決まり字/.test(c));

  const startIdx = looksLikeHeader ? 1 : 0;
  const colNo = looksLikeHeader ? findHeaderCol(first, [/^no\.?$/i, /番号/], 0) : 0;
  const colKami = looksLikeHeader ? findHeaderCol(first, [/上の句/], 1) : 1;
  const colShimo = looksLikeHeader ? findHeaderCol(first, [/下の句/], 2) : 2;
  const colReading = looksLikeHeader ? findHeaderCol(first, [/よみ|読み|かな/], 3) : 3;
  const colAuthor = looksLikeHeader ? findHeaderCol(first, [/作者|歌人/], 4) : 4;
  const colKimariji = looksLikeHeader ? findHeaderCol(first, [/決まり字/], 5) : 5;
  const colSeason = looksLikeHeader ? findHeaderCol(first, [/主題|季節|部立/], 6) : 6;
  const colTrans = looksLikeHeader ? findHeaderCol(first, [/現代語訳|訳/], 7) : 7;
  const colComm = looksLikeHeader ? findHeaderCol(first, [/解説|鑑賞|背景/], 8) : 8;
  const colRhet = looksLikeHeader ? findHeaderCol(first, [/修辞|技法/], 9) : 9;
  const colTokens = looksLikeHeader ? findHeaderCol(first, [/品詞分解|単語分解|品詞/], 10) : 10;

  const parsedMap = new Map<number, HyakuninPoem>();
  let counter = 1;

  for (let i = startIdx; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 3) continue;
    const cNo = (r[colNo] || '').trim();
    const kamiNoKu = (r[colKami] || '').trim();
    const shimoNoKu = (r[colShimo] || '').trim();
    if (!kamiNoKu || !shimoNoKu) continue;

    const parsedId = Number(cNo);
    const id = Number.isFinite(parsedId) && parsedId > 0 ? parsedId : counter;
    const fallback = BUNDLED_BY_ID.get(id);

    const reading = (r[colReading] || '').trim() || fallback?.reading || `${kamiNoKu} ${shimoNoKu}`;
    const author = (r[colAuthor] || '').trim() || fallback?.author || '詠み人知らず';
    const kimariji = (r[colKimariji] || '').trim() || fallback?.kimariji || kamiNoKu.slice(0, 2);
    const seasonTag = normalizeSeasonTag(r[colSeason] || '', fallback?.seasonTag);
    const modernTranslation = (r[colTrans] || '').trim() || fallback?.modernTranslation || '';
    const commentary = (r[colComm] || '').trim() || fallback?.commentary || '';
    const rhetoricalDevices = parseRhetoricalDevicesCell(
      r[colRhet] || '',
      fallback?.rhetoricalDevices || []
    );
    const tokens = parseHyakuninTokensCell(r[colTokens] || '', fallback?.tokens || []);

    parsedMap.set(id, {
      id,
      kamiNoKu,
      shimoNoKu,
      reading,
      author,
      kimariji,
      seasonTag,
      modernTranslation,
      commentary,
      rhetoricalDevices,
      tokens,
    });
    counter = id + 1;
  }

  return Array.from(parsedMap.values()).sort((a, b) => a.id - b.id);
}

export function serializeHyakuninToCsv(poems: HyakuninPoem[]): string {
  const header = [
    'No.',
    '上の句',
    '下の句',
    'よみ',
    '作者',
    '決まり字',
    '主題',
    '現代語訳',
    '解説',
    '修辞',
    '品詞分解',
  ];
  const lines = [header.map(escapeCsvCell).join(',')];
  const sorted = [...poems].sort((a, b) => a.id - b.id);
  for (const p of sorted) {
    lines.push(
      [
        String(p.id),
        p.kamiNoKu,
        p.shimoNoKu,
        p.reading,
        p.author,
        p.kimariji,
        p.seasonTag,
        p.modernTranslation,
        p.commentary,
        (p.rhetoricalDevices || []).join(' | '),
        serializeHyakuninTokensCell(p.tokens || []),
      ]
        .map(escapeCsvCell)
        .join(',')
    );
  }
  return lines.join('\r\n');
}

export function getSavedHyakuninSheetUrl(): string {
  try {
    return localStorage.getItem(HYAKUNIN_SHEET_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveHyakuninSheetUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) localStorage.removeItem(HYAKUNIN_SHEET_URL_KEY);
    else localStorage.setItem(HYAKUNIN_SHEET_URL_KEY, trimmed);
  } catch {
    // ignore
  }
}

export function getHyakuninGasUrl(): string {
  try {
    return localStorage.getItem(HYAKUNIN_GAS_URL_KEY) || '';
  } catch {
    return '';
  }
}

export function saveHyakuninGasUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) localStorage.removeItem(HYAKUNIN_GAS_URL_KEY);
    else localStorage.setItem(HYAKUNIN_GAS_URL_KEY, trimmed);
  } catch {
    // ignore
  }
}

export function getHyakuninOverrides(): HyakuninOverrideMap {
  try {
    const raw = localStorage.getItem(HYAKUNIN_OVERRIDES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveHyakuninOverride(id: number, poem: HyakuninPoem): HyakuninOverrideMap {
  const next = { ...getHyakuninOverrides(), [id]: { ...poem, id } };
  try {
    localStorage.setItem(HYAKUNIN_OVERRIDES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function removeHyakuninOverride(id: number): HyakuninOverrideMap {
  const next = { ...getHyakuninOverrides() };
  delete next[id];
  try {
    localStorage.setItem(HYAKUNIN_OVERRIDES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getAddedHyakunin(): HyakuninPoem[] {
  try {
    const raw = localStorage.getItem(HYAKUNIN_ADDED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveAddedHyakunin(poem: HyakuninPoem): HyakuninPoem[] {
  const prev = getAddedHyakunin();
  const exists = prev.some(p => p.id === poem.id);
  const next = exists ? prev.map(p => (p.id === poem.id ? poem : p)) : [...prev, poem];
  try {
    localStorage.setItem(HYAKUNIN_ADDED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function removeAddedHyakunin(id: number): HyakuninPoem[] {
  const next = getAddedHyakunin().filter(p => p.id !== id);
  try {
    localStorage.setItem(HYAKUNIN_ADDED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getDeletedHyakuninIds(): number[] {
  try {
    const raw = localStorage.getItem(HYAKUNIN_DELETED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(Number).filter(Number.isFinite) : [];
  } catch {
    return [];
  }
}

export function markHyakuninDeleted(id: number): number[] {
  const next = Array.from(new Set([...getDeletedHyakuninIds(), id]));
  try {
    localStorage.setItem(HYAKUNIN_DELETED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function unmarkHyakuninDeleted(id: number): number[] {
  const next = getDeletedHyakuninIds().filter(x => x !== id);
  try {
    localStorage.setItem(HYAKUNIN_DELETED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function applyHyakuninOverrides(
  basePoems: HyakuninPoem[],
  overrides: HyakuninOverrideMap,
  addedPoems: HyakuninPoem[],
  deletedIds: number[] = []
): HyakuninPoem[] {
  const deletedSet = new Set(deletedIds);
  const map = new Map<number, HyakuninPoem>();
  for (const p of basePoems) {
    if (!deletedSet.has(p.id)) {
      map.set(p.id, overrides[p.id] ? { ...p, ...overrides[p.id] } : p);
    }
  }
  for (const a of addedPoems) {
    if (!deletedSet.has(a.id)) {
      map.set(a.id, overrides[a.id] ? { ...a, ...overrides[a.id] } : a);
    }
  }
  return Array.from(map.values()).sort((a, b) => a.id - b.id);
}

export function getInitialHyakuninPoems(): HyakuninPoem[] {
  try {
    const raw = localStorage.getItem(HYAKUNIN_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return HYAKUNIN_ISSHU_POEMS;
}

export function cacheHyakuninPoems(poems: HyakuninPoem[]): void {
  try {
    localStorage.setItem(HYAKUNIN_CACHE_KEY, JSON.stringify(poems));
    localStorage.setItem(HYAKUNIN_LAST_SYNC_KEY, String(Date.now()));
  } catch {
    // ignore
  }
}

export function getHyakuninLastSyncTimestamp(): number | null {
  try {
    const v = localStorage.getItem(HYAKUNIN_LAST_SYNC_KEY);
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

export async function fetchHyakuninPoemsFromSheet(
  url: string
): Promise<{ poems: HyakuninPoem[]; timestamp: number }> {
  const csv = await fetchCsvWithProxy(url);
  const parsed = parseHyakuninCsv(csv);
  if (parsed.length === 0) {
    throw new Error('有効な百人一首データが見つかりませんでした。');
  }
  cacheHyakuninPoems(parsed);
  return { poems: parsed, timestamp: Date.now() };
}

interface GasHyakuninRow {
  id?: number | string;
  no?: number | string;
  kamiNoKu?: string;
  shimoNoKu?: string;
  reading?: string;
  author?: string;
  kimariji?: string;
  seasonTag?: string;
  modernTranslation?: string;
  commentary?: string;
  rhetoricalDevices?: string | string[];
  tokens?: string | HyakuninMorpheme[];
}

export async function fetchHyakuninFromGas(gasUrl: string): Promise<{
  poems: HyakuninPoem[];
  timestamp: number;
  supported: boolean;
}> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    return { poems: [], timestamp: Date.now(), supported: false };
  }

  const sep = gasUrl.includes('?') ? '&' : '?';
  const targetUrl = `${gasUrl.trim()}${sep}type=hyakunin`;
  const data = await gasGetJson<{
    ok?: boolean;
    hyakunin?: GasHyakuninRow[];
    error?: string;
  }>(targetUrl);

  if (!Array.isArray(data.hyakunin)) {
    return { poems: [], timestamp: Date.now(), supported: false };
  }

  const list: HyakuninPoem[] = [];
  for (const r of data.hyakunin) {
    const id = Number(r.id ?? r.no);
    const kamiNoKu = String(r.kamiNoKu || '').trim();
    const shimoNoKu = String(r.shimoNoKu || '').trim();
    if (!Number.isFinite(id) || id <= 0 || !kamiNoKu || !shimoNoKu) continue;
    const fallback = BUNDLED_BY_ID.get(id);
    const rhet = Array.isArray(r.rhetoricalDevices)
      ? r.rhetoricalDevices
      : parseRhetoricalDevicesCell(String(r.rhetoricalDevices || ''), fallback?.rhetoricalDevices || []);
    const tokens = Array.isArray(r.tokens)
      ? r.tokens
      : parseHyakuninTokensCell(String(r.tokens || ''), fallback?.tokens || []);
    list.push({
      id,
      kamiNoKu,
      shimoNoKu,
      reading: String(r.reading || '').trim() || fallback?.reading || `${kamiNoKu} ${shimoNoKu}`,
      author: String(r.author || '').trim() || fallback?.author || '詠み人知らず',
      kimariji: String(r.kimariji || '').trim() || fallback?.kimariji || kamiNoKu.slice(0, 2),
      seasonTag: normalizeSeasonTag(String(r.seasonTag || ''), fallback?.seasonTag),
      modernTranslation:
        String(r.modernTranslation || '').trim() || fallback?.modernTranslation || '',
      commentary: String(r.commentary || '').trim() || fallback?.commentary || '',
      rhetoricalDevices: rhet,
      tokens,
    });
  }

  const sorted = list.sort((a, b) => a.id - b.id);
  if (sorted.length > 0) {
    cacheHyakuninPoems(sorted);
  }
  return { poems: sorted, timestamp: Date.now(), supported: true };
}

export async function syncAllHyakuninViaGas(
  gasUrl: string,
  poems: HyakuninPoem[]
): Promise<{ ok: boolean; updatedCount: number; appendedCount: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }
  const payloadPoems = poems.map(p => ({
    id: p.id,
    kamiNoKu: p.kamiNoKu,
    shimoNoKu: p.shimoNoKu,
    reading: p.reading,
    author: p.author,
    kimariji: p.kimariji,
    seasonTag: p.seasonTag,
    modernTranslation: p.modernTranslation,
    commentary: p.commentary,
    rhetoricalDevices: (p.rhetoricalDevices || []).join(' | '),
    tokens: serializeHyakuninTokensCell(p.tokens || []),
  }));
  const res = await gasPostJson<{
    ok?: boolean;
    updatedCount?: number;
    appendedCount?: number;
    error?: string;
  }>(gasUrl, {
    target: 'hyakunin',
    action: 'syncAll',
    poems: payloadPoems,
  });
  return {
    ok: true,
    updatedCount: res.updatedCount ?? 0,
    appendedCount: res.appendedCount ?? 0,
  };
}

export async function upsertHyakuninViaGas(
  gasUrl: string,
  poem: HyakuninPoem
): Promise<{ ok: boolean; action?: string; rowNumber?: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }
  const res = await gasPostJson<{ ok?: boolean; action?: string; rowNumber?: number }>(gasUrl, {
    target: 'hyakunin',
    action: 'upsert',
    poem: {
      id: poem.id,
      kamiNoKu: poem.kamiNoKu,
      shimoNoKu: poem.shimoNoKu,
      reading: poem.reading,
      author: poem.author,
      kimariji: poem.kimariji,
      seasonTag: poem.seasonTag,
      modernTranslation: poem.modernTranslation,
      commentary: poem.commentary,
      rhetoricalDevices: (poem.rhetoricalDevices || []).join(' | '),
      tokens: serializeHyakuninTokensCell(poem.tokens || []),
    },
  });
  return { ok: true, action: res.action, rowNumber: res.rowNumber };
}

export async function deleteHyakuninViaGas(gasUrl: string, id: number): Promise<void> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }
  await gasPostJson(gasUrl, {
    target: 'hyakunin',
    action: 'delete',
    id,
  });
}
