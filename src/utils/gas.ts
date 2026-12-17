import { WordItem } from '../types';
import {
  parseMeaningEntries,
  serializeMeaningEntries,
  formatMeaningsPlain,
  mergeLocalBoldFlags,
  saveLocalBoldFlags,
  parseRelatedForms,
  serializeRelatedForms,
  stripMeaningMarkers,
} from './meaning';
import { setCachedKobunWords, generateCsvString, setLatestRawCsvText } from './csv';

const GAS_URL_STORAGE_KEY = 'kobuntimer_gas_webapp_url_v1';
const LEGACY_DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycbyp5wIpqC5YEfiXlfVGI4jECYfAGf1HtLa5cA-ExXu4jYs_l2bQvkeucOwFyGfqJj1A/exec';
export const DEFAULT_GAS_WEBAPP_URL =
  'https://script.google.com/macros/s/AKfycby-J9R3252Ia2G8LkiXhIy20gmQqsSWt2RVazNRM8eHUSrlrPaEjBsLqYDQLJmVj6ZkIw/exec';

export function isValidGasWebAppUrl(url: string): boolean {
  const trimmed = (url || '').trim();
  return (
    trimmed.startsWith('https://script.google.com/macros/') ||
    trimmed.startsWith('https://script.googleusercontent.com/')
  );
}

export function getGasWebAppUrl(): string {
  try {
    const saved = localStorage.getItem(GAS_URL_STORAGE_KEY);
    if (saved !== null) {
      const trimmed = saved.trim();
      if (trimmed === '' || trimmed === LEGACY_DEFAULT_GAS_WEBAPP_URL) {
        if (trimmed === LEGACY_DEFAULT_GAS_WEBAPP_URL) {
          localStorage.setItem(GAS_URL_STORAGE_KEY, DEFAULT_GAS_WEBAPP_URL);
        }
        return DEFAULT_GAS_WEBAPP_URL;
      }
      if (isValidGasWebAppUrl(trimmed)) {
        return trimmed;
      }
    }
  } catch {
    // ignore
  }
  return DEFAULT_GAS_WEBAPP_URL;
}

export function saveGasWebAppUrl(url: string): void {
  try {
    const trimmed = (url || '').trim();
    if (!trimmed) {
      localStorage.removeItem(GAS_URL_STORAGE_KEY);
    } else {
      localStorage.setItem(GAS_URL_STORAGE_KEY, trimmed);
    }
  } catch (e) {
    console.warn('Failed to save GAS URL:', e);
  }
}

export async function fetchServerGasUrl(): Promise<string> {
  try {
    const res = await fetch('/api/gas/config', { cache: 'no-store' });
    if (!res.ok) return DEFAULT_GAS_WEBAPP_URL;
    const data = (await res.json()) as { gasUrl?: string };
    const url = (data.gasUrl || '').trim();
    if (url && url !== LEGACY_DEFAULT_GAS_WEBAPP_URL && isValidGasWebAppUrl(url)) {
      saveGasWebAppUrl(url);
      return url;
    }
  } catch {
    // ignore when offline
  }
  return DEFAULT_GAS_WEBAPP_URL;
}

export async function saveServerGasUrl(gasUrl: string, adminPass: string): Promise<boolean> {
  try {
    const res = await fetch('/api/gas/config', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ gasUrl: gasUrl.trim(), adminPass }),
    });
    if (res.ok) {
      saveGasWebAppUrl(gasUrl.trim());
      return true;
    }
  } catch (e) {
    console.warn('Failed to save GAS URL to server:', e);
  }
  return false;
}

interface GasWordRow {
  id?: number | string;
  no?: number | string;
  word?: string;
  kanji?: string;
  partOfSpeech?: string;
  pos?: string;
  conjugation?: string;
  meaning?: string;
  notes?: string;
  relatedForms?: string;
  related?: string;
}

function normalizeGasRows(rows: GasWordRow[]): WordItem[] {
  const words: WordItem[] = [];
  let counter = 1;

  for (const row of rows) {
    const wordText = String(row.word || '').trim();
    if (!wordText || wordText === '単語') continue;

    const rawId = Number(row.id ?? row.no);
    const id = Number.isFinite(rawId) && rawId > 0 ? rawId : counter;
    const kanji = String(row.kanji || '').trim();
    const partOfSpeech = String(row.partOfSpeech ?? row.pos ?? '').trim();
    const conjugation = String(row.conjugation || '').trim();
    const meaning = String(row.meaning || '').trim();
    const notes = String(row.notes || '').trim();
    const relatedRaw = String(row.relatedForms ?? row.related ?? '').trim();

    const parsedMeanings = mergeLocalBoldFlags(id, parseMeaningEntries(meaning));
    const cleanMeaning =
      formatMeaningsPlain(parsedMeanings) || stripMeaningMarkers(meaning);

    words.push({
      id,
      word: wordText,
      kanji,
      partOfSpeech,
      conjugation,
      meaning: cleanMeaning || '（意味未入力）',
      meanings: parsedMeanings,
      notes,
      relatedForms: parseRelatedForms(relatedRaw),
    });
    counter = id + 1;
  }

  return words.sort((a, b) => a.id - b.id);
}

/**
 * GET helper: Try same-origin /api/gas first, then fall back to direct CORS request to GAS Web App
 * so iPad Safari / PWA standalone / static previews stay resilient.
 */
export async function gasGetJson<T>(gasUrl: string): Promise<T> {
  const cleanUrl = gasUrl.trim();
  let lastError: Error | null = null;

  // Attempt 1: Server-side proxy (/api/gas)
  try {
    const res = await fetch(`/api/gas?url=${encodeURIComponent(cleanUrl)}&_t=${Date.now()}`, {
      method: 'GET',
      cache: 'no-store',
      credentials: 'same-origin',
    });
    const text = await res.text();
    const parsed = JSON.parse(text) as T & { error?: string };
    if (!res.ok) {
      throw new Error(parsed.error || `GAS取得エラー (${res.status})`);
    }
    return parsed;
  } catch (err) {
    lastError = err instanceof Error ? err : new Error('GASプロキシ読込に失敗');
  }

  // Attempt 2: Direct CORS fetch to Google Apps Script (GAS sets Access-Control-Allow-Origin: *)
  try {
    const sep = cleanUrl.includes('?') ? '&' : '?';
    const directRes = await fetch(`${cleanUrl}${sep}_ts=${Date.now()}`, {
      method: 'GET',
      redirect: 'follow',
      cache: 'no-store',
    });
    const text = await directRes.text();
    const parsed = JSON.parse(text) as T & { error?: string };
    if (!directRes.ok || parsed.error) {
      throw new Error(parsed.error || `GAS直接読込エラー (${directRes.status})`);
    }
    return parsed;
  } catch (directErr) {
    throw lastError || (directErr instanceof Error ? directErr : new Error('GAS接続エラー'));
  }
}

/**
 * POST helper: Try same-origin /api/gas first, with direct CORS fallback for iPad/PWA edge cases
 */
export async function gasPostJson<T extends { ok?: boolean; error?: string }>(
  gasUrl: string,
  payload: unknown
): Promise<T> {
  const cleanUrl = gasUrl.trim();
  const bodyJson = JSON.stringify(payload ?? {});
  let proxyError: Error | null = null;

  // Attempt 1: Server-side proxy (/api/gas)
  try {
    const res = await fetch('/api/gas', {
      method: 'POST',
      cache: 'no-store',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url: cleanUrl,
        payload,
      }),
    });

    const rawText = await res.text();
    let data: T | null = null;
    try {
      data = JSON.parse(rawText) as T;
    } catch {
      data = null;
    }

    if (res.ok && data && data.ok !== false && !data.error) {
      return data;
    }
    proxyError = new Error(
      (data && data.error) || `GASプロキシ書込エラー (${res.status})`
    );
  } catch (err) {
    proxyError = err instanceof Error ? err : new Error('通信に失敗しました');
  }

  // Attempt 2: Direct browser CORS POST to GAS (text/plain avoids CORS preflight on iOS/iPadOS Safari)
  try {
    const directRes = await fetch(cleanUrl, {
      method: 'POST',
      redirect: 'follow',
      cache: 'no-store',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: bodyJson,
    });

    const directText = await directRes.text();
    const directData = JSON.parse(directText) as T;
    if (!directRes.ok || directData.ok === false || directData.error) {
      throw new Error(directData.error || `GAS直接書込エラー (${directRes.status})`);
    }
    return directData;
  } catch (directErr) {
    // Attempt 3: Fire-and-forget no-cors POST if Safari blocked reading the 302 redirect body
    // followed by a GET verification when possible
    if (
      directErr instanceof TypeError ||
      (directErr instanceof Error && /load failed|failed to fetch|network/i.test(directErr.message))
    ) {
      try {
        await fetch(cleanUrl, {
          method: 'POST',
          mode: 'no-cors',
          cache: 'no-store',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8',
          },
          body: bodyJson,
        });
        return { ok: true } as T;
      } catch {
        // ignore and throw original error below
      }
    }

    throw directErr instanceof Error
      ? directErr
      : proxyError || new Error('GAS書き込みに失敗しました。');
  }
}

/**
 * GAS Web App (doGet) からリアルタイムで最新単語一覧を取得（公開CSVの遅延なし）
 */
export async function fetchWordsFromGas(gasUrl: string): Promise<{
  words: WordItem[];
  csvText: string;
  timestamp: number;
}> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URL (https://script.google.com/macros/...) を入力してください。');
  }

  const data = await gasGetJson<{
    ok?: boolean;
    words?: GasWordRow[];
    rows?: GasWordRow[];
    error?: string;
  }>(gasUrl);

  if (data.error) {
    throw new Error(data.error);
  }

  const rawList = Array.isArray(data.words)
    ? data.words
    : Array.isArray(data.rows)
    ? data.rows
    : [];

  const words = normalizeGasRows(rawList);
  const csvText = generateCsvString(words);
  const timestamp = Date.now();

  setCachedKobunWords(words);
  setLatestRawCsvText(csvText);

  return { words, csvText, timestamp };
}

function serializeWordPayload(word: WordItem) {
  const entries =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning);
  saveLocalBoldFlags(word.id, entries);

  const meaningCell =
    entries.length > 0
      ? serializeMeaningEntries(entries)
      : stripMeaningMarkers(word.meaning || '');
  const relatedCell = serializeRelatedForms(word.relatedForms || []);

  return {
    id: word.id,
    word: word.word.trim(),
    kanji: (word.kanji || '').trim(),
    partOfSpeech: (word.partOfSpeech || '').trim(),
    conjugation: (word.conjugation || '').trim(),
    meaning: meaningCell,
    notes: (word.notes || '').trim(),
    relatedForms: relatedCell,
  };
}

/**
 * 1単語をGAS経由でGoogleスプレッドシートへ即時保存（該当No.を更新、無ければ追記）
 */
export async function upsertWordViaGas(
  gasUrl: string,
  word: WordItem
): Promise<{ ok: boolean; action: 'updated' | 'appended'; rowNumber?: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }

  const data = await gasPostJson<{
    ok?: boolean;
    action?: 'updated' | 'appended';
    rowNumber?: number;
    error?: string;
  }>(gasUrl, {
    action: 'upsert',
    word: serializeWordPayload(word),
  });

  return {
    ok: true,
    action: data.action === 'updated' ? 'updated' : 'appended',
    rowNumber: data.rowNumber,
  };
}

/**
 * 単語番号(No.)を指定してGAS経由でスプレッドシートの行を削除
 */
export async function deleteWordViaGas(
  gasUrl: string,
  id: number
): Promise<{ ok: boolean; deletedRow?: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }

  const data = await gasPostJson<{
    ok?: boolean;
    deletedRow?: number;
    error?: string;
  }>(gasUrl, {
    action: 'delete',
    id,
  });

  return { ok: true, deletedRow: data.deletedRow };
}

/**
 * サイト上の全単語（または変更分）をGAS経由でスプレッドシートへ一括反映
 */
export async function syncAllWordsViaGas(
  gasUrl: string,
  words: WordItem[]
): Promise<{ ok: boolean; updatedCount: number; appendedCount: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }

  const data = await gasPostJson<{
    ok?: boolean;
    updatedCount?: number;
    appendedCount?: number;
    error?: string;
  }>(gasUrl, {
    action: 'syncAll',
    words: words.map(serializeWordPayload),
  });

  return {
    ok: true,
    updatedCount: data.updatedCount ?? 0,
    appendedCount: data.appendedCount ?? 0,
  };
}

/**
 * Google Apps Script (コード.gs) テンプレート
 * スプレッドシートの「拡張機能 > Apps Script」に貼り付けて「ウェブアプリ」としてデプロイしてください。
 */
export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// 古文単語・助動詞・例文・百人一首「ことのは時計」リアルタイム双方向連携 Google Apps Script (コード.gs)
// 1. 古文単語タブ (gid=0):
//    A: No. | B: 単語 | C: 漢字等 | D: 品詞 | E: 活用の種類 | F: 意味 | G: 備考・補足 | H: 派生語・同音異義語
// 2. 助動詞タブ (gid=1759288610):
//    A: No. | B: 助動詞 | C: 接続 | D: 意味 | E: 未然形 | F: 連用形 | G: 終止形 | H: 連体形 | I: 已然形 | J: 命令形 | K: 活用の型 | L: 接続詳細 | M: 備考・覚え方 | N: 見分け方 | O: 意味ごとの覚え方
// 3. 例文タブ (タブ名「例文」※未作成なら自動作成):
//    A: 例文ID | B: 助動詞No. | C: 基本形 | D: 例文([]付き) | E: 文中の意味 | F: 活用形 | G: 現代語訳 | H: 出典 | I: 文法解説 | J: 別解
// 4. 百人一首タブ (タブ名「百人一首」※未作成なら自動作成):
//    A: No. | B: 上の句 | C: 下の句 | D: よみ | E: 作者 | F: 決まり字 | G: 主題 | H: 現代語訳 | I: 解説 | J: 修辞 | K: 品詞分解

const SHEET_GID_WORDS = 0;
const SHEET_GID_JODOSHI = 1759288610;
const WORD_HEADERS = ['No.', '単語', '漢字等', '品詞', '活用の種類', '意味', '備考・補足', '派生語・同音異義語'];
const JODOSHI_HEADERS = ['No.', '助動詞', '接続', '意味', '未然形', '連用形', '終止形', '連体形', '已然形', '命令形', '活用の型', '接続詳細', '備考・覚え方', '見分け方', '意味ごとの覚え方'];
const EXAMPLES_HEADERS = ['例文ID', '助動詞No.', '基本形', '例文([]付き)', '文中の意味', '活用形', '現代語訳', '出典', '文法解説', '別解'];
const HYAKUNIN_HEADERS = ['No.', '上の句', '下の句', 'よみ', '作者', '決まり字', '主題', '現代語訳', '解説', '修辞', '品詞分解'];

function getSheetByGid_(gid, fallbackIndex) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  const matched = sheets.find(function (s) {
    return s.getSheetId() === gid;
  });
  return matched || sheets[fallbackIndex] || sheets[0];
}

function getOrCreateExamplesSheet_(createIfMissing) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  var found = sheets.find(function (s) {
    var n = s.getName();
    return n === '例文' || n === '助動詞例文' || n.indexOf('例文') !== -1;
  });
  if (!found && createIfMissing) {
    found = ss.insertSheet('例文');
    found.appendRow(EXAMPLES_HEADERS);
  }
  return found || null;
}

function getOrCreateHyakuninSheet_(createIfMissing) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheets = ss.getSheets();
  var found = sheets.find(function (s) {
    var n = s.getName();
    return n === '百人一首' || n.indexOf('百人一首') !== -1 || n.indexOf('和歌') !== -1;
  });
  if (!found && createIfMissing) {
    found = ss.insertSheet('百人一首');
    found.appendRow(HYAKUNIN_HEADERS);
  }
  return found || null;
}

function ensureHeader_(sheet, headers) {
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
    return;
  }
  const lastHead = sheet.getRange(1, headers.length).getValue();
  if (!lastHead) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

// リアルタイム読込 (?type=jodoshi 助動詞 / ?type=examples 例文 / ?type=hyakunin 百人一首 / 未指定 古文単語)
function doGet(e) {
  try {
    const reqType = (e && e.parameter && e.parameter.type) ? String(e.parameter.type) : 'words';
    if (reqType === 'hyakunin') {
      const sheet = getOrCreateHyakuninSheet_(false);
      if (!sheet || sheet.getLastRow() === 0) {
        return jsonOut_({ ok: true, hyakunin: [], updatedAt: Date.now() });
      }
      const cols = Math.max(11, sheet.getLastColumn());
      const values = sheet.getRange(1, 1, sheet.getLastRow(), cols).getValues();
      const hyakunin = [];
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var c0 = String(r[0] || '').trim();
        var c1 = String(r[1] || '').trim();
        var c2 = String(r[2] || '').trim();
        if (i === 0 && (c0 === 'No.' || c0.toLowerCase() === 'no' || c1 === '上の句')) continue;
        if (!c1 || !c2) continue;
        var parsedId = Number(c0);
        hyakunin.push({
          id: isFinite(parsedId) && parsedId > 0 ? parsedId : hyakunin.length + 1,
          kamiNoKu: c1,
          shimoNoKu: c2,
          reading: String(r[3] || '').trim(),
          author: String(r[4] || '').trim(),
          kimariji: String(r[5] || '').trim(),
          seasonTag: String(r[6] || '').trim(),
          modernTranslation: String(r[7] || '').trim(),
          commentary: String(r[8] || '').trim(),
          rhetoricalDevices: String(r[9] || '').trim(),
          tokens: String(r[10] || '').trim()
        });
      }
      return jsonOut_({ ok: true, hyakunin: hyakunin, updatedAt: Date.now() });
    }

    if (reqType === 'examples') {
      const sheet = getOrCreateExamplesSheet_(false);
      if (!sheet || sheet.getLastRow() === 0) {
        return jsonOut_({ ok: true, examples: [], updatedAt: Date.now() });
      }
      const cols = Math.max(10, sheet.getLastColumn());
      const values = sheet.getRange(1, 1, sheet.getLastRow(), cols).getValues();
      const examples = [];
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var c0 = String(r[0] || '').trim();
        var c3 = String(r[3] || '').trim();
        if (i === 0 && (c0 === '例文ID' || c3.indexOf('例文') !== -1)) continue;
        if (!c0 || !c3) continue;
        examples.push({
          id: c0,
          jodoshiId: Number(r[1]) || 0,
          baseForm: String(r[2] || '').trim(),
          bracketedSentence: c3,
          contextMeaning: String(r[4] || '').trim(),
          conjugationForm: String(r[5] || '').trim(),
          translation: String(r[6] || '').trim(),
          source: String(r[7] || '').trim(),
          grammarNote: String(r[8] || '').trim(),
          aliases: String(r[9] || '').trim()
        });
      }
      return jsonOut_({ ok: true, examples: examples, updatedAt: Date.now() });
    }

    if (reqType === 'jodoshi') {
      const sheet = getSheetByGid_(SHEET_GID_JODOSHI, 1);
      const lastRow = sheet.getLastRow();
      if (lastRow === 0) {
        return jsonOut_({ ok: true, jodoshi: [] });
      }
      const cols = Math.max(15, sheet.getLastColumn());
      const values = sheet.getRange(1, 1, lastRow, cols).getValues();
      const jodoshi = [];
      for (var i = 0; i < values.length; i++) {
        var r = values[i];
        var c0 = String(r[0] || '').trim();
        var c1 = String(r[1] || '').trim();
        if (i === 0 && (c0 === 'No.' || c0.toLowerCase() === 'no' || c1 === '助動詞')) continue;
        if (!c1 || c1 === '助動詞') continue;
        var parsedId = Number(c0);
        jodoshi.push({
          id: isFinite(parsedId) && parsedId > 0 ? parsedId : jodoshi.length + 1,
          word: c1,
          connectionGroup: String(r[2] || '').trim(),
          meaningsRaw: String(r[3] || '').trim(),
          mizen: String(r[4] || '').trim(),
          renyo: String(r[5] || '').trim(),
          shushi: String(r[6] || '').trim(),
          rentai: String(r[7] || '').trim(),
          izen: String(r[8] || '').trim(),
          meirei: String(r[9] || '').trim(),
          conjugationType: String(r[10] || '').trim(),
          connectionDetail: String(r[11] || '').trim(),
          mnemonic: String(r[12] || '').trim(),
          meaningTips: String(r[13] || '').trim(),
          meaningMnemonics: String(r[14] || '').trim()
        });
      }
      return jsonOut_({ ok: true, jodoshi: jodoshi, updatedAt: Date.now() });
    }

    const sheet = getSheetByGid_(SHEET_GID_WORDS, 0);
    const lastRow = sheet.getLastRow();
    if (lastRow === 0) {
      return jsonOut_({ ok: true, words: [] });
    }
    const values = sheet.getRange(1, 1, lastRow, 8).getValues();
    const words = [];
    for (var i = 0; i < values.length; i++) {
      var r = values[i];
      var c0 = String(r[0] || '').trim();
      var c1 = String(r[1] || '').trim();
      if (i === 0 && (c0 === 'No.' || c0.toLowerCase() === 'no' || c1 === '単語')) continue;
      if (!c1 || c1 === '単語') continue;
      var parsedId = Number(c0);
      words.push({
        id: isFinite(parsedId) && parsedId > 0 ? parsedId : words.length + 1,
        word: c1,
        kanji: String(r[2] || '').trim(),
        partOfSpeech: String(r[3] || '').trim(),
        conjugation: String(r[4] || '').trim(),
        meaning: String(r[5] || '').trim(),
        notes: String(r[6] || '').trim(),
        relatedForms: String(r[7] || '').trim()
      });
    }
    return jsonOut_({ ok: true, words: words, updatedAt: Date.now() });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

// サイトで編集・追加・削除した単語・助動詞・例文・百人一首をリアルタイムでシートに反映
function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const target = body.target || 'words';
    const action = body.action || 'upsert';

    if (target === 'hyakunin') {
      const sheet = getOrCreateHyakuninSheet_(true);
      ensureHeader_(sheet, HYAKUNIN_HEADERS);
      if (action === 'delete') {
        return deleteById_(sheet, Number(body.id));
      }
      if (action === 'syncAll' && Array.isArray(body.poems)) {
        const res = batchUpsertHyakunin_(sheet, body.poems);
        return jsonOut_({ ok: true, updatedCount: res.updated, appendedCount: res.appended });
      }
      const p = body.poem || body;
      if (!p || !String(p.kamiNoKu || '').trim() || !isFinite(Number(p.id))) {
        return jsonOut_({ ok: false, error: '有効な百人一首データ(id, kamiNoKu)が必要です。' });
      }
      const res = upsertOneGeneric_(sheet, p, toHyakuninRow_, 11);
      return jsonOut_({ ok: true, action: res.action, rowNumber: res.rowNumber });
    }

    if (target === 'examples') {
      const sheet = getOrCreateExamplesSheet_(true);
      ensureHeader_(sheet, EXAMPLES_HEADERS);

      if (action === 'delete') {
        return deleteByStringId_(sheet, String(body.exampleId || body.id || '').trim());
      }
      if (action === 'syncAll' && Array.isArray(body.examples)) {
        const res = batchUpsertByStringId_(sheet, body.examples, toExampleRow_, 10);
        return jsonOut_({ ok: true, updatedCount: res.updated, appendedCount: res.appended });
      }
      const ex = body.example || body;
      if (!ex || !String(ex.id || '').trim() || !String(ex.bracketedSentence || '').trim()) {
        return jsonOut_({ ok: false, error: '有効な例文データ(id, bracketedSentence)が必要です。' });
      }
      const res = upsertOneByStringId_(sheet, ex, toExampleRow_, 10);
      return jsonOut_({ ok: true, action: res.action, rowNumber: res.rowNumber });
    }

    if (target === 'jodoshi') {
      const sheet = getSheetByGid_(SHEET_GID_JODOSHI, 1);
      ensureHeader_(sheet, JODOSHI_HEADERS);

      if (action === 'delete') {
        return deleteById_(sheet, Number(body.id));
      }
      if (action === 'syncAll' && Array.isArray(body.entries)) {
        const res = batchUpsertGeneric_(sheet, body.entries, toJodoshiRow_, 15);
        return jsonOut_({ ok: true, updatedCount: res.updated, appendedCount: res.appended });
      }
      const entry = body.entry || body;
      if (!entry || !String(entry.word || '').trim() || !isFinite(Number(entry.id))) {
        return jsonOut_({ ok: false, error: '有効な助動詞データ(id, word)が必要です。' });
      }
      const res = upsertOneGeneric_(sheet, entry, toJodoshiRow_, 15);
      return jsonOut_({ ok: true, action: res.action, rowNumber: res.rowNumber });
    }

    const sheet = getSheetByGid_(SHEET_GID_WORDS, 0);
    ensureHeader_(sheet, WORD_HEADERS);

    if (action === 'delete') {
      return deleteById_(sheet, Number(body.id));
    }

    if (action === 'syncAll' && Array.isArray(body.words)) {
      const result = batchUpsertGeneric_(sheet, body.words, toWordRow_, 8);
      return jsonOut_({ ok: true, updatedCount: result.updated, appendedCount: result.appended });
    }

    const w = body.word || body;
    if (!w || !String(w.word || '').trim() || !isFinite(Number(w.id))) {
      return jsonOut_({ ok: false, error: '有効な単語データ(id, word)が必要です。' });
    }
    const res = upsertOneGeneric_(sheet, w, toWordRow_, 8);
    return jsonOut_({ ok: true, action: res.action, rowNumber: res.rowNumber });
  } catch (err) {
    return jsonOut_({ ok: false, error: String(err) });
  }
}

function deleteById_(sheet, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2 && isFinite(targetId)) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (Number(String(ids[i][0]).trim()) === targetId) {
        sheet.deleteRow(i + 2);
        return jsonOut_({ ok: true, action: 'deleted', deletedRow: i + 2 });
      }
    }
  }
  return jsonOut_({ ok: true, action: 'deleted' });
}

function deleteByStringId_(sheet, targetId) {
  const lastRow = sheet.getLastRow();
  if (lastRow >= 2 && targetId) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]).trim() === targetId) {
        sheet.deleteRow(i + 2);
        return jsonOut_({ ok: true, action: 'deleted', deletedRow: i + 2 });
      }
    }
  }
  return jsonOut_({ ok: true, action: 'deleted' });
}

function toWordRow_(w) {
  return [
    Number(w.id),
    String(w.word || ''),
    String(w.kanji || ''),
    String(w.partOfSpeech || ''),
    String(w.conjugation || ''),
    String(w.meaning || ''),
    String(w.notes || ''),
    String(w.relatedForms || '')
  ];
}

function toJodoshiRow_(j) {
  return [
    Number(j.id),
    String(j.word || ''),
    String(j.connectionGroup || ''),
    String(j.meaningsRaw || ''),
    String(j.mizen || ''),
    String(j.renyo || ''),
    String(j.shushi || ''),
    String(j.rentai || ''),
    String(j.izen || ''),
    String(j.meirei || ''),
    String(j.conjugationType || ''),
    String(j.connectionDetail || ''),
    String(j.mnemonic || ''),
    String(j.meaningTips || ''),
    String(j.meaningMnemonics || '')
  ];
}

function toExampleRow_(ex) {
  return [
    String(ex.id || ''),
    Number(ex.jodoshiId) || 0,
    String(ex.baseForm || ''),
    String(ex.bracketedSentence || ''),
    String(ex.contextMeaning || ''),
    String(ex.conjugationForm || ''),
    String(ex.translation || ''),
    String(ex.source || ''),
    String(ex.grammarNote || ''),
    String(ex.aliases || '')
  ];
}

function toHyakuninRow_(p) {
  var rhet = Array.isArray(p.rhetoricalDevices)
    ? p.rhetoricalDevices.join(' | ')
    : String(p.rhetoricalDevices || '');
  var tokensStr = '';
  if (Array.isArray(p.tokens)) {
    tokensStr = p.tokens.map(function(t) {
      return [
        t.surface || '',
        t.pos || '名',
        t.conjType || '',
        t.conjForm || '',
        t.meaning || ''
      ].join('|');
    }).join('; ');
  } else {
    tokensStr = String(p.tokens || '');
  }
  return [
    Number(p.id),
    String(p.kamiNoKu || ''),
    String(p.shimoNoKu || ''),
    String(p.reading || ''),
    String(p.author || ''),
    String(p.kimariji || ''),
    String(p.seasonTag || ''),
    String(p.modernTranslation || ''),
    String(p.commentary || ''),
    rhet,
    tokensStr
  ];
}

function upsertOneGeneric_(sheet, item, rowFn, colCount) {
  const targetId = Number(item.id);
  const lastRow = sheet.getLastRow();
  const rowValues = rowFn(item);
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (Number(String(ids[i][0]).trim()) === targetId) {
        var rowNum = i + 2;
        sheet.getRange(rowNum, 1, 1, colCount).setValues([rowValues]);
        return { action: 'updated', rowNumber: rowNum };
      }
    }
  }
  sheet.appendRow(rowValues);
  return { action: 'appended', rowNumber: sheet.getLastRow() };
}

function upsertOneByStringId_(sheet, item, rowFn, colCount) {
  const targetId = String(item.id || '').trim();
  const lastRow = sheet.getLastRow();
  const rowValues = rowFn(item);
  if (lastRow >= 2 && targetId) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() === targetId) {
        var rowNum = i + 2;
        sheet.getRange(rowNum, 1, 1, colCount).setValues([rowValues]);
        return { action: 'updated', rowNumber: rowNum };
      }
    }
  }
  sheet.appendRow(rowValues);
  return { action: 'appended', rowNumber: sheet.getLastRow() };
}

function batchUpsertGeneric_(sheet, items, rowFn, colCount) {
  const lastRow = sheet.getLastRow();
  const idToRow = {};
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      var num = Number(String(ids[i][0]).trim());
      if (isFinite(num) && num > 0) idToRow[num] = i + 2;
    }
  }
  var updated = 0;
  var appended = 0;
  var toAppend = [];
  for (var j = 0; j < items.length; j++) {
    var item = items[j];
    var id = Number(item.id);
    if (!String(item.word || '').trim() || !isFinite(id)) continue;
    var rv = rowFn(item);
    if (idToRow[id]) {
      sheet.getRange(idToRow[id], 1, 1, colCount).setValues([rv]);
      updated++;
    } else {
      toAppend.push(rv);
      appended++;
    }
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, colCount).setValues(toAppend);
  }
  return { updated: updated, appended: appended };
}

function batchUpsertHyakunin_(sheet, items) {
  const lastRow = sheet.getLastRow();
  const idToRow = {};
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      var num = Number(String(ids[i][0]).trim());
      if (isFinite(num) && num > 0) idToRow[num] = i + 2;
    }
  }
  var updated = 0;
  var appended = 0;
  var toAppend = [];
  for (var j = 0; j < items.length; j++) {
    var item = items[j];
    var id = Number(item.id);
    if (!String(item.kamiNoKu || '').trim() || !isFinite(id)) continue;
    var rv = toHyakuninRow_(item);
    if (idToRow[id]) {
      sheet.getRange(idToRow[id], 1, 1, 11).setValues([rv]);
      updated++;
    } else {
      toAppend.push(rv);
      appended++;
    }
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, 11).setValues(toAppend);
  }
  return { updated: updated, appended: appended };
}

function batchUpsertByStringId_(sheet, items, rowFn, colCount) {
  const lastRow = sheet.getLastRow();
  const idToRow = {};
  if (lastRow >= 2) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (var i = 0; i < ids.length; i++) {
      var sid = String(ids[i][0]).trim();
      if (sid) idToRow[sid] = i + 2;
    }
  }
  var updated = 0;
  var appended = 0;
  var toAppend = [];
  for (var j = 0; j < items.length; j++) {
    var item = items[j];
    var sid = String(item.id || '').trim();
    if (!sid || !String(item.bracketedSentence || '').trim()) continue;
    var rv = rowFn(item);
    if (idToRow[sid]) {
      sheet.getRange(idToRow[sid], 1, 1, colCount).setValues([rv]);
      updated++;
    } else {
      toAppend.push(rv);
      appended++;
    }
  }
  if (toAppend.length > 0) {
    sheet.getRange(sheet.getLastRow() + 1, 1, toAppend.length, colCount).setValues(toAppend);
  }
  return { updated: updated, appended: appended };
}`;
