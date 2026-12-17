import { WordItem } from '../types';
import { parseCsv, setCachedKobunWords, setLatestRawCsvText } from './csv';
import {
  parseMeaningEntries,
  serializeMeaningEntries,
  formatMeaningsPlain,
  mergeLocalBoldFlags,
  parseRelatedForms,
  serializeRelatedForms,
  stripMeaningMarkers,
} from './meaning';

export const DEFAULT_UNIFIED_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS3E2W2YbY7-fOGUYl3MXeSBlIJ3KW6gPHebXjHYYhYyb1a-f-JNboY6FAztlBqUTHv5hnV36-fZmUC/pubhtml';

export const DEFAULT_GOOGLE_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS3E2W2YbY7-fOGUYl3MXeSBlIJ3KW6gPHebXjHYYhYyb1a-f-JNboY6FAztlBqUTHv5hnV36-fZmUC/pub?gid=0&single=true&output=csv';

const UNIFIED_SHEET_URL_STORAGE_KEY = 'kobuntimer_unified_sheet_url_v1';
const SHEET_URL_STORAGE_KEY = 'kobuntimer_custom_sheet_url_v2';
const EDIT_SHEET_URL_STORAGE_KEY = 'kobuntimer_edit_sheet_url_v1';
const SHEET_CACHE_KEY = 'kobuntimer_google_sheet_words_cache_v2';
const LAST_SYNC_KEY = 'kobuntimer_google_sheet_last_sync_v2';
const RAW_CSV_STORAGE_KEY = 'kobuntimer_google_sheet_raw_csv_v2';

const LEGACY_KEYS = [
  'kobuntimer_custom_sheet_url_v1',
  'kobuntimer_google_sheet_words_cache_v1',
  'kobuntimer_google_sheet_last_sync_v1',
  'kobuntimer_google_sheet_raw_csv_v1',
];

let inMemoryWords: WordItem[] | null = null;
let inMemoryLastSync: number | null = null;

export function purgeLegacySheetCaches(): void {
  try {
    for (const key of LEGACY_KEYS) {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage access errors
  }
}

/**
 * 通常のGoogleスプレッドシートURL（.../d/<ID>/edit）またはIDから
 * Google Sheets API 用の Spreadsheet ID を抽出する。
 * ※ ウェブ公開専用URL（2PACX-...）は閲覧専用のため null を返す。
 */
export function extractSpreadsheetId(urlOrId: string): string | null {
  const trimmed = (urlOrId || '').trim();
  if (!trimmed) return null;

  // Published web CSV ID (cannot be written via Sheets API)
  if (trimmed.includes('/d/e/2PACX-') || trimmed.startsWith('2PACX-')) {
    return null;
  }

  const urlMatch = trimmed.match(/\/spreadsheets(?:\/u\/\d+)?\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch && urlMatch[1] && urlMatch[1] !== 'e') {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed) && !trimmed.startsWith('2PACX-')) {
    return trimmed;
  }

  return null;
}

export function extractSheetGid(url: string): number | null {
  const match = (url || '').match(/[?&#]gid=(\d+)/);
  return match ? Number(match[1]) : null;
}

export function isPublishedWebOnlyUrl(url: string): boolean {
  return (url || '').includes('/d/e/2PACX-') || (url || '').trim().startsWith('2PACX-');
}

export function getEditSpreadsheetUrl(): string {
  try {
    return localStorage.getItem(EDIT_SHEET_URL_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function saveEditSpreadsheetUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.removeItem(EDIT_SHEET_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(EDIT_SHEET_URL_STORAGE_KEY, trimmed);
    }
  } catch (e) {
    console.warn('Failed to save edit spreadsheet URL:', e);
  }
}

/**
 * Googleスプレッドシートの公開URL（/u/1/, /pubhtml, /edit 等）を
 * CSV取得用URLへ正規化する
 */
export function normalizeGoogleSheetCsvUrl(inputUrl: string, defaultGid = '0'): string {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) return DEFAULT_GOOGLE_SHEET_URL;

  try {
    const u = new URL(trimmed);
    if (!u.hostname.includes('docs.google.com')) {
      return trimmed;
    }

    u.pathname = u.pathname.replace(/\/spreadsheets\/u\/\d+\//, '/spreadsheets/');

    if (u.pathname.endsWith('/pubhtml')) {
      u.pathname = u.pathname.replace(/\/pubhtml$/, '/pub');
      if (!u.searchParams.get('gid') && defaultGid !== '') {
        u.searchParams.set('gid', defaultGid);
      }
      u.searchParams.set('single', 'true');
      u.searchParams.set('output', 'csv');
      return u.toString();
    }

    if (u.pathname.endsWith('/pub')) {
      u.searchParams.set('output', 'csv');
      return u.toString();
    }

    if (u.pathname.includes('/edit')) {
      u.pathname = u.pathname.replace(/\/edit.*$/, '/export');
      u.searchParams.set('format', 'csv');
      return u.toString();
    }

    return u.toString();
  } catch {
    return trimmed;
  }
}

/**
 * Normalize a user-supplied URL into a clean unified pubhtml index URL when applicable.
 */
export function normalizeUnifiedPubhtmlUrl(inputUrl: string): string {
  const trimmed = (inputUrl || '').trim();
  if (!trimmed) return DEFAULT_UNIFIED_SHEET_URL;

  try {
    const u = new URL(trimmed);
    if (!u.hostname.includes('docs.google.com')) return trimmed;
    u.pathname = u.pathname.replace(/\/spreadsheets\/u\/\d+\//, '/spreadsheets/');
    if (u.pathname.endsWith('/pub')) {
      u.pathname = u.pathname.replace(/\/pub$/, '/pubhtml');
    }
    if (u.pathname.endsWith('/pubhtml')) {
      u.searchParams.delete('output');
      u.searchParams.delete('single');
      u.searchParams.delete('gid');
      u.searchParams.delete('format');
      return u.toString();
    }
    return trimmed;
  } catch {
    return trimmed;
  }
}

export function buildPublishedTabCsvUrl(baseUrl: string, gid: string): string {
  try {
    const u = new URL(baseUrl.trim() || DEFAULT_UNIFIED_SHEET_URL);
    u.pathname = u.pathname.replace(/\/spreadsheets\/u\/\d+\//, '/spreadsheets/');
    if (u.pathname.endsWith('/pubhtml')) {
      u.pathname = u.pathname.replace(/\/pubhtml$/, '/pub');
    }
    u.search = '';
    u.searchParams.set('gid', gid);
    u.searchParams.set('single', 'true');
    u.searchParams.set('output', 'csv');
    return u.toString();
  } catch {
    return DEFAULT_GOOGLE_SHEET_URL;
  }
}

export interface DiscoveredSheetTabs {
  baseUrl: string;
  tabs: Array<{ name: string; gid: string; csvUrl: string }>;
  wordsUrl: string;
  jodoshiUrl: string;
  examplesUrl: string | null;
  kanbunUrl: string | null;
  okijiUrl: string | null;
  hyakuninUrl: string | null;
}

function decodeJsStringLiteral(raw: string): string {
  return raw
    .replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\x([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\"/g, '"')
    .replace(/\\\\/g, '\\');
}

/**
 * Fetches a unified /pubhtml link and discovers all published tab names & GIDs
 * (e.g. 古文単語帳 gid=0, 助動詞 gid=1759288610, 例文, 漢文, 置き字, 百人一首).
 */
export async function discoverPublishedSheetTabs(
  inputUrl?: string
): Promise<DiscoveredSheetTabs> {
  const normalizedBase = normalizeUnifiedPubhtmlUrl(inputUrl || getUnifiedSheetUrl());
  const defaultWords = buildPublishedTabCsvUrl(normalizedBase, '0');
  const defaultJodoshi = buildPublishedTabCsvUrl(normalizedBase, '1759288610');

  if (!normalizedBase.includes('/pubhtml')) {
    return {
      baseUrl: normalizedBase,
      tabs: [],
      wordsUrl: normalizeGoogleSheetCsvUrl(normalizedBase, '0'),
      jodoshiUrl: defaultJodoshi,
      examplesUrl: null,
      kanbunUrl: null,
      okijiUrl: null,
      hyakuninUrl: null,
    };
  }

  let htmlText = '';
  const sep = normalizedBase.includes('?') ? '&' : '?';
  const fetchUrl = `${normalizedBase}${sep}_ts=${Date.now()}`;

  try {
    const proxyRes = await fetch(`/api/sheet?url=${encodeURIComponent(fetchUrl)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (proxyRes.ok) {
      htmlText = await proxyRes.text();
    }
  } catch {
    // ignore proxy fallback
  }

  if (!htmlText) {
    try {
      const res = await fetch(fetchUrl, { method: 'GET', cache: 'no-store' });
      if (res.ok) {
        htmlText = await res.text();
      }
    } catch {
      // ignore direct fallback
    }
  }

  const tabs: Array<{ name: string; gid: string; csvUrl: string }> = [];
  const seenGid = new Set<string>();

  if (htmlText) {
    // Pattern 1: items.push({name: "...", pageUrl: "...", gid: "...", ...})
    const pushRegex = /items\.push\(\{name:\s*"([^"]*)"[\s\S]*?gid:\s*"(\d+)"/g;
    let match: RegExpExecArray | null;
    while ((match = pushRegex.exec(htmlText)) !== null) {
      const name = decodeJsStringLiteral(match[1]).trim();
      const gid = match[2];
      if (!seenGid.has(gid)) {
        seenGid.add(gid);
        tabs.push({ name, gid, csvUrl: buildPublishedTabCsvUrl(normalizedBase, gid) });
      }
    }

    // Pattern 2 fallback: <li id="sheet-button-123"><a href="#">TabName</a></li>
    if (tabs.length === 0) {
      const btnRegex = /id="sheet-button-(\d+)"[^>]*>\s*<a[^>]*>([^<]+)<\/a>/g;
      while ((match = btnRegex.exec(htmlText)) !== null) {
        const gid = match[1];
        const name = match[2].trim();
        if (!seenGid.has(gid)) {
          seenGid.add(gid);
          tabs.push({ name, gid, csvUrl: buildPublishedTabCsvUrl(normalizedBase, gid) });
        }
      }
    }
  }

  const wordsTab =
    tabs.find(t => /単語|古文単語|kobun|words/i.test(t.name)) ||
    tabs.find(t => t.gid === '0') ||
    tabs[0];
  const jodoshiTab =
    tabs.find(t => /助動詞|jodoshi/i.test(t.name)) ||
    tabs.find(t => t.gid === '1759288610');
  const examplesTab = tabs.find(t => /例文|example/i.test(t.name));
  const kanbunTab = tabs.find(t => /漢文|句法|kanbun/i.test(t.name));
  const okijiTab = tabs.find(t => /置き字|置字|okiji/i.test(t.name));
  const hyakuninTab = tabs.find(t => /百人一首|和歌|hyakunin|isshu/i.test(t.name));

  return {
    baseUrl: normalizedBase,
    tabs,
    wordsUrl: wordsTab?.csvUrl || defaultWords,
    jodoshiUrl: jodoshiTab?.csvUrl || defaultJodoshi,
    examplesUrl: examplesTab?.csvUrl || null,
    kanbunUrl: kanbunTab?.csvUrl || null,
    okijiUrl: okijiTab?.csvUrl || null,
    hyakuninUrl: hyakuninTab?.csvUrl || null,
  };
}

export function getUnifiedSheetUrl(): string {
  try {
    const saved = localStorage.getItem(UNIFIED_SHEET_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      return normalizeUnifiedPubhtmlUrl(saved);
    }
  } catch {
    // ignore
  }
  return DEFAULT_UNIFIED_SHEET_URL;
}

export function saveUnifiedSheetUrl(url: string): string {
  const normalized = normalizeUnifiedPubhtmlUrl(url);
  try {
    localStorage.setItem(UNIFIED_SHEET_URL_STORAGE_KEY, normalized);
    localStorage.setItem(SHEET_URL_STORAGE_KEY, buildPublishedTabCsvUrl(normalized, '0'));
  } catch (e) {
    console.warn('Failed to save unified sheet URL:', e);
  }
  return normalized;
}

export function getConfiguredSheetUrl(): string {
  try {
    purgeLegacySheetCaches();
    const unified = localStorage.getItem(UNIFIED_SHEET_URL_STORAGE_KEY);
    if (unified && unified.trim() && unified.includes('/pubhtml')) {
      return normalizeGoogleSheetCsvUrl(unified, '0');
    }
    const saved = localStorage.getItem(SHEET_URL_STORAGE_KEY);
    if (saved && saved.trim()) {
      return normalizeGoogleSheetCsvUrl(saved, '0');
    }
  } catch {
    // ignore
  }
  return DEFAULT_GOOGLE_SHEET_URL;
}

export function saveConfiguredSheetUrl(url: string): void {
  try {
    const trimmed = url.trim();
    if (!trimmed) {
      localStorage.setItem(UNIFIED_SHEET_URL_STORAGE_KEY, DEFAULT_UNIFIED_SHEET_URL);
      localStorage.setItem(SHEET_URL_STORAGE_KEY, DEFAULT_GOOGLE_SHEET_URL);
    } else {
      if (trimmed.includes('/pubhtml')) {
        saveUnifiedSheetUrl(trimmed);
      } else {
        localStorage.setItem(SHEET_URL_STORAGE_KEY, normalizeGoogleSheetCsvUrl(trimmed, '0'));
      }
      // Also auto-save if user pasted an editable /d/<id>/edit URL
      if (extractSpreadsheetId(trimmed) && !getEditSpreadsheetUrl()) {
        saveEditSpreadsheetUrl(trimmed);
      }
    }
  } catch (e) {
    console.warn('Failed to save sheet URL:', e);
  }
}

export function clearSheetCache(): void {
  inMemoryWords = null;
  inMemoryLastSync = null;
  try {
    localStorage.removeItem(SHEET_CACHE_KEY);
    localStorage.removeItem(LAST_SYNC_KEY);
    localStorage.removeItem(RAW_CSV_STORAGE_KEY);
  } catch {
    // ignore
  }
}

export function getInitialSheetWords(): WordItem[] {
  purgeLegacySheetCaches();
  if (inMemoryWords && inMemoryWords.length > 0) {
    return inMemoryWords;
  }

  try {
    const raw = localStorage.getItem(SHEET_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        inMemoryWords = parsed;
        const lastSyncRaw = localStorage.getItem(LAST_SYNC_KEY);
        if (lastSyncRaw) inMemoryLastSync = Number(lastSyncRaw);
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Failed to read cached sheet words:', e);
  }

  return [];
}

export function getLastSyncTimestamp(): number | null {
  if (inMemoryLastSync) return inMemoryLastSync;
  try {
    const raw = localStorage.getItem(LAST_SYNC_KEY);
    if (raw) return Number(raw);
  } catch {
    // ignore
  }
  return null;
}

export async function fetchRealtimeGoogleSheetWords(customUrl?: string): Promise<{
  words: WordItem[];
  csvText: string;
  timestamp: number;
}> {
  const targetUrl = normalizeGoogleSheetCsvUrl(customUrl ?? getConfiguredSheetUrl());
  const separator = targetUrl.includes('?') ? '&' : '?';
  const cacheBustUrl = `${targetUrl}${separator}_ts=${Date.now()}`;

  let csvText = '';

  try {
    const proxyRes = await fetch(`/api/sheet?url=${encodeURIComponent(cacheBustUrl)}`, {
      method: 'GET',
      cache: 'no-store',
    });
    if (proxyRes.ok) {
      csvText = await proxyRes.text();
    }
  } catch {
    // fall through
  }

  if (!csvText || csvText.trim().length < 3) {
    const response = await fetch(cacheBustUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        Accept: 'text/csv, text/plain, */*',
      },
    });
    if (!response.ok) {
      throw new Error(`スプレッドシート取得エラー: HTTP ${response.status} (${response.statusText})`);
    }
    csvText = await response.text();
  }

  if (!csvText || csvText.trim().length < 3) {
    throw new Error('取得したCSVデータが空または無効です。');
  }

  const parsed = parseCsv(csvText);
  const now = Date.now();

  inMemoryWords = parsed;
  inMemoryLastSync = now;
  setCachedKobunWords(parsed);
  setLatestRawCsvText(csvText);

  try {
    localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify(parsed));
    localStorage.setItem(LAST_SYNC_KEY, String(now));
    localStorage.setItem(RAW_CSV_STORAGE_KEY, csvText);
  } catch (e) {
    console.warn('Failed to store sheet words in localStorage:', e);
  }

  return { words: parsed, csvText, timestamp: now };
}

export function getStoredRawCsvText(): string {
  try {
    const raw = localStorage.getItem(RAW_CSV_STORAGE_KEY);
    if (raw && raw.length > 0) return raw;
  } catch {
    // ignore
  }
  return '';
}

interface SheetMetadataResponse {
  properties?: { title?: string };
  sheets?: Array<{
    properties?: {
      sheetId?: number;
      title?: string;
    };
  }>;
}

async function resolveSheetTabTitle(
  spreadsheetId: string,
  accessToken: string,
  preferredGid?: number | null
): Promise<{ spreadsheetTitle: string; sheetTitle: string }> {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!metaRes.ok) {
    const errBody = await metaRes.text().catch(() => '');
    throw new Error(`スプレッドシート情報取得エラー (${metaRes.status}): ${errBody || metaRes.statusText}`);
  }

  const meta = (await metaRes.json()) as SheetMetadataResponse;
  const sheets = meta.sheets || [];
  if (sheets.length === 0) {
    throw new Error('スプレッドシート内にシートタブが見つかりませんでした。');
  }

  const matched =
    preferredGid !== null && preferredGid !== undefined
      ? sheets.find(s => s.properties?.sheetId === preferredGid)
      : undefined;

  const targetSheet = matched || sheets[0];
  const sheetTitle = targetSheet.properties?.title;
  if (!sheetTitle) {
    throw new Error('シートタブ名を取得できませんでした。');
  }

  return {
    spreadsheetTitle: meta.properties?.title || 'スプレッドシート',
    sheetTitle,
  };
}

/**
 * Google Sheets API v4 で直接最新の単語一覧を取得（認証済み・リアルタイム即時反映用）
 */
export async function fetchAuthorizedGoogleSheetWords(params: {
  spreadsheetId: string;
  accessToken: string;
  gid?: number | null;
}): Promise<{ words: WordItem[]; sheetTitle: string; timestamp: number }> {
  const { spreadsheetId, accessToken, gid } = params;
  const { sheetTitle } = await resolveSheetTabTitle(spreadsheetId, accessToken, gid);

  const range = `${sheetTitle}!A1:H500`;
  const valuesRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!valuesRes.ok) {
    const errBody = await valuesRes.text().catch(() => '');
    throw new Error(`シート読込エラー (${valuesRes.status}): ${errBody || valuesRes.statusText}`);
  }

  const data = (await valuesRes.json()) as { values?: string[][] };
  const rows = data.values || [];
  const words: WordItem[] = [];
  let idCounter = 1;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i] || [];
    const c0 = (row[0] || '').trim();
    const c1 = (row[1] || '').trim();

    if (i === 0 && (c0 === 'No.' || c0.toLowerCase() === 'no' || c1 === '単語')) {
      continue;
    }
    if (!c1 || c1 === '単語') continue;

    const parsedId = Number(c0);
    const id = c0 && Number.isFinite(parsedId) && parsedId > 0 ? parsedId : idCounter;
    const kanji = (row[2] || '').trim();
    const partOfSpeech = (row[3] || '').trim();
    const conjugation = (row[4] || '').trim();
    const meaning = (row[5] || '').trim();
    const notes = (row[6] || '').trim();
    const relatedRaw = (row[7] || '').trim();

    const parsedMeanings = mergeLocalBoldFlags(id, parseMeaningEntries(meaning));
    const cleanMeaning =
      formatMeaningsPlain(parsedMeanings) || stripMeaningMarkers(meaning);

    words.push({
      id,
      word: c1,
      kanji,
      partOfSpeech,
      conjugation,
      meaning: cleanMeaning || '（意味未入力）',
      meanings: parsedMeanings,
      notes,
      relatedForms: parseRelatedForms(relatedRaw),
    });
    idCounter = id + 1;
  }

  const now = Date.now();
  inMemoryWords = words;
  inMemoryLastSync = now;
  setCachedKobunWords(words);

  try {
    localStorage.setItem(SHEET_CACHE_KEY, JSON.stringify(words));
    localStorage.setItem(LAST_SYNC_KEY, String(now));
  } catch {
    // ignore
  }

  return { words, sheetTitle, timestamp: now };
}

/**
 * サイトで追加・修正した単語を Google スプレッドシートの該当No.行へ書き込み（未登録なら末尾追記）
 */
export async function writeWordToGoogleSheet(params: {
  spreadsheetId: string;
  accessToken: string;
  word: WordItem;
  gid?: number | null;
}): Promise<{ action: 'updated' | 'appended'; rowNumber?: number; sheetTitle: string }> {
  const { spreadsheetId, accessToken, word, gid } = params;
  const { sheetTitle } = await resolveSheetTabTitle(spreadsheetId, accessToken, gid);

  // Check column A & header row
  const colRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetTitle}!A1:H500`)}`,
    {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    }
  );

  if (!colRes.ok) {
    const errBody = await colRes.text().catch(() => '');
    throw new Error(`書き込み前確認エラー (${colRes.status}): ${errBody || colRes.statusText}`);
  }

  const colData = (await colRes.json()) as { values?: string[][] };
  const existingRows = colData.values || [];

  // Ensure header row has column H label if row 1 exists and H1 is empty
  if (existingRows.length === 0) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetTitle}!A1:H1`)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [['No.', '単語', '漢字等', '品詞', '活用の種類', '意味', '備考・補足', '派生語・同音異義語']],
        }),
      }
    );
  } else if (!(existingRows[0]?.[7] || '').trim()) {
    await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${sheetTitle}!H1`)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          values: [['派生語・同音異義語']],
        }),
      }
    );
  }

  const entriesForWrite =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning);
  const meaningCell =
    entriesForWrite.length > 0
      ? serializeMeaningEntries(entriesForWrite)
      : stripMeaningMarkers(word.meaning || '');
  const relatedCell = serializeRelatedForms(word.relatedForms || []);

  const rowValues = [
    String(word.id),
    word.word.trim(),
    (word.kanji || '').trim(),
    (word.partOfSpeech || '').trim(),
    (word.conjugation || '').trim(),
    meaningCell,
    (word.notes || '').trim(),
    relatedCell,
  ];

  // Look for matching No. in column A (starting at row 2 / index 1)
  let matchingRowNumber: number | null = null;
  for (let i = 1; i < existingRows.length; i++) {
    const cellId = Number((existingRows[i]?.[0] || '').trim());
    if (Number.isFinite(cellId) && cellId === word.id) {
      matchingRowNumber = i + 1; // 1-indexed sheet row
      break;
    }
  }

  if (matchingRowNumber !== null) {
    const updateRange = `${sheetTitle}!A${matchingRowNumber}:H${matchingRowNumber}`;
    const putRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`,
      {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ values: [rowValues] }),
      }
    );

    if (!putRes.ok) {
      const errBody = await putRes.text().catch(() => '');
      throw new Error(`スプレッドシート更新エラー (${putRes.status}): ${errBody || putRes.statusText}`);
    }

    return { action: 'updated', rowNumber: matchingRowNumber, sheetTitle };
  }

  // Otherwise append to the end
  const appendRange = `${sheetTitle}!A:H`;
  const appendRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ values: [rowValues] }),
    }
  );

  if (!appendRes.ok) {
    const errBody = await appendRes.text().catch(() => '');
    throw new Error(`スプレッドシート追記エラー (${appendRes.status}): ${errBody || appendRes.statusText}`);
  }

  return { action: 'appended', sheetTitle };
}
