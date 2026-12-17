import {
  JODOSHI_ENTRIES,
  JodoshiConjugationFormName,
  JodoshiConnectionGroup,
  JodoshiEntry,
  JodoshiExample,
  JodoshiMeaningItem,
  formatBracketedExampleSentence,
  parseBracketedExampleSentence,
  parseJodoshiMeanings,
  saveLocalJodoshiBoldFlags,
  saveLocalJodoshiMeaningMnemonics,
  serializeJodoshiMeanings,
  serializeJodoshiMeaningMnemonics,
  serializeJodoshiMeaningTips,
} from '../data/jodoshiData';
import { gasGetJson, gasPostJson, isValidGasWebAppUrl } from './gas';
import { normalizeGoogleSheetCsvUrl } from './googleSheets';

export const DEFAULT_JODOSHI_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/e/2PACX-1vS3E2W2YbY7-fOGUYl3MXeSBlIJ3KW6gPHebXjHYYhYyb1a-f-JNboY6FAztlBqUTHv5hnV36-fZmUC/pub?gid=1759288610&single=true&output=csv';

const JODOSHI_CACHE_KEY = 'kobuntimer_jodoshi_sheet_cache_v1';
const JODOSHI_LAST_SYNC_KEY = 'kobuntimer_jodoshi_sheet_last_sync_v1';
const JODOSHI_SHEET_URL_KEY = 'kobuntimer_jodoshi_sheet_url_v1';
const JODOSHI_GAS_URL_KEY = 'kobuntimer_jodoshi_gas_url_v1';
const JODOSHI_OVERRIDES_KEY = 'kobuntimer_jodoshi_overrides_v1';
const JODOSHI_ADDED_KEY = 'kobuntimer_jodoshi_added_v1';
const JODOSHI_EXAMPLES_CACHE_KEY = 'kobuntimer_jodoshi_examples_cache_v1';
const JODOSHI_CUSTOM_EXAMPLES_KEY = 'kobuntimer_jodoshi_custom_examples_v1';
const JODOSHI_DELETED_EXAMPLES_KEY = 'kobuntimer_jodoshi_deleted_examples_v1';

const BUILTIN_BY_ID = new Map<number, JodoshiEntry>(
  JODOSHI_ENTRIES.map(e => [e.id, e])
);

const BUILTIN_BY_WORD = new Map<string, JodoshiEntry>(
  JODOSHI_ENTRIES.map(e => [e.word, e])
);

export interface JodoshiExampleRecord extends JodoshiExample {
  jodoshiId: number;
  bracketedSentence?: string;
  isCustomExample?: boolean;
}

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

function normalizeConnectionGroup(raw: string): JodoshiConnectionGroup {
  const t = (raw || '').trim();
  if (t.includes('未然')) return '未然形';
  if (t.includes('連用')) return '連用形';
  if (t.includes('終止')) return '終止形';
  if (t.includes('体言') && t.includes('連体')) return '体言・連体形';
  if (t === '体言') return '体言';
  return 'その他';
}

function normalizeConjugationForm(raw: string): JodoshiConjugationFormName {
  const t = (raw || '').trim();
  if (t.includes('未然')) return '未然形';
  if (t.includes('連用')) return '連用形';
  if (t.includes('終止')) return '終止形';
  if (t.includes('連体')) return '連体形';
  if (t.includes('已然')) return '已然形';
  if (t.includes('命令')) return '命令形';
  return '終止形';
}

function inferKindGroup(
  id: number,
  meanings: JodoshiMeaningItem[],
  builtin?: JodoshiEntry
): { id: string; label: string } {
  if (builtin) {
    return { id: builtin.kindGroupId, label: builtin.kindGroupLabel };
  }
  const firstLabel = meanings[0]?.label || '助動詞';
  return {
    id: `custom_${id}`,
    label: firstLabel,
  };
}

function buildEntryFromFields(params: {
  id: number;
  word: string;
  connectionGroupRaw: string;
  meaningsRaw: string;
  mizen: string;
  renyo: string;
  shushi: string;
  rentai: string;
  izen: string;
  meirei: string;
  conjugationType: string;
  connectionDetail: string;
  mnemonic?: string;
  meaningTips?: string;
  meaningMnemonics?: string;
  kindGroupLabel?: string;
}): JodoshiEntry {
  const builtin = BUILTIN_BY_ID.get(params.id) || BUILTIN_BY_WORD.get(params.word);
  const meanings = parseJodoshiMeanings(
    params.meaningsRaw || builtin?.meaningsRaw || '',
    params.meaningTips,
    params.id,
    params.meaningMnemonics
  );
  const kind = params.kindGroupLabel
    ? { id: builtin?.kindGroupId || `custom_${params.id}`, label: params.kindGroupLabel }
    : inferKindGroup(params.id, meanings, builtin);

  const mnemonic =
    (params.mnemonic || '').trim() ||
    builtin?.mnemonic ||
    `${params.word}（${params.conjugationType || '活用'}）：${params.connectionDetail || params.connectionGroupRaw}`;

  const identificationTip =
    meanings
      .map(m => (m.tip ? `${m.number}${m.label}：${m.tip}` : ''))
      .filter(Boolean)
      .join(' ／ ') ||
    builtin?.identificationTip ||
    `${params.connectionDetail || params.connectionGroupRaw}に接続する。`;

  const examples =
    builtin?.examples && builtin.examples.length > 0
      ? builtin.examples
      : [
          {
            id: `custom-${params.id}-1`,
            sentence: `${params.word}（${params.connectionDetail || params.connectionGroupRaw}に接続）`,
            underlineText: params.word.replace(/〈.*〉/, ''),
            baseForm: params.word,
            contextMeaning: meanings[0]?.label || '助動詞',
            conjugationForm: '終止形' as const,
            translation: meanings[0]?.gloss || meanings[0]?.label || '',
            source: '追加助動詞',
            grammarNote: mnemonic,
          },
        ];

  return {
    id: params.id,
    word: params.word,
    connectionGroup: normalizeConnectionGroup(params.connectionGroupRaw),
    kindGroupId: kind.id,
    kindGroupLabel: kind.label,
    meaningsRaw: serializeJodoshiMeanings(meanings) || params.meaningsRaw,
    meanings,
    conjugations: {
      mizen: params.mizen || '◯',
      renyo: params.renyo || '◯',
      shushi: params.shushi || '◯',
      rentai: params.rentai || '◯',
      izen: params.izen || '◯',
      meirei: params.meirei || '◯',
    },
    conjugationType: params.conjugationType || builtin?.conjugationType || '特殊型',
    connectionDetail: params.connectionDetail || builtin?.connectionDetail || params.connectionGroupRaw,
    mnemonic,
    identificationTip,
    examples,
  };
}

export function parseJodoshiCsv(csvText: string): JodoshiEntry[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const entries: JodoshiEntry[] = [];
  let counter = 1;

  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 2) continue;

    const c0 = (r[0] || '').trim();
    const c1 = (r[1] || '').trim();
    if (
      i === 0 &&
      (c0 === 'No.' || c0.toLowerCase() === 'no' || c1 === '助動詞' || c1 === '単語')
    ) {
      continue;
    }
    if (!c1 || c1 === '助動詞') continue;

    const parsedId = Number(c0);
    const id = Number.isFinite(parsedId) && parsedId > 0 ? parsedId : counter;

    entries.push(
      buildEntryFromFields({
        id,
        word: c1,
        connectionGroupRaw: r[2] || '',
        meaningsRaw: r[3] || '',
        mizen: r[4] || '◯',
        renyo: r[5] || '◯',
        shushi: r[6] || '◯',
        rentai: r[7] || '◯',
        izen: r[8] || '◯',
        meirei: r[9] || '◯',
        conjugationType: r[10] || '',
        connectionDetail: r[11] || '',
        mnemonic: r[12] || '',
        meaningTips: r[13] || '',
        meaningMnemonics: r[14] || '',
      })
    );
    counter = id + 1;
  }

  return entries.sort((a, b) => a.id - b.id);
}

export interface GasJodoshiRow {
  id?: number | string;
  no?: number | string;
  word?: string;
  connectionGroup?: string;
  meaningsRaw?: string;
  meaning?: string;
  mizen?: string;
  renyo?: string;
  shushi?: string;
  rentai?: string;
  izen?: string;
  meirei?: string;
  conjugationType?: string;
  connectionDetail?: string;
  mnemonic?: string;
  notes?: string;
  meaningTips?: string;
  meaningMnemonics?: string;
}

export function normalizeGasJodoshiRows(rows: GasJodoshiRow[]): JodoshiEntry[] {
  const entries: JodoshiEntry[] = [];
  let counter = 1;

  for (const row of rows) {
    const word = String(row.word || '').trim();
    if (!word || word === '助動詞') continue;

    const rawId = Number(row.id ?? row.no);
    const id = Number.isFinite(rawId) && rawId > 0 ? rawId : counter;

    entries.push(
      buildEntryFromFields({
        id,
        word,
        connectionGroupRaw: String(row.connectionGroup || ''),
        meaningsRaw: String(row.meaningsRaw ?? row.meaning ?? ''),
        mizen: String(row.mizen || '◯'),
        renyo: String(row.renyo || '◯'),
        shushi: String(row.shushi || '◯'),
        rentai: String(row.rentai || '◯'),
        izen: String(row.izen || '◯'),
        meirei: String(row.meirei || '◯'),
        conjugationType: String(row.conjugationType || ''),
        connectionDetail: String(row.connectionDetail || ''),
        mnemonic: String(row.mnemonic ?? row.notes ?? ''),
        meaningTips: String(row.meaningTips || ''),
        meaningMnemonics: String(row.meaningMnemonics || ''),
      })
    );
    counter = id + 1;
  }

  return entries.sort((a, b) => a.id - b.id);
}

// ==================== EXAMPLE SHEET TAB PARSING & SYNC ====================

function splitAliasesRaw(raw?: string): string[] | undefined {
  const arr = (raw || '')
    .split(/[、,/／|]+/)
    .map(s => s.trim())
    .filter(Boolean);
  return arr.length > 0 ? arr : undefined;
}

function resolveJodoshiIdForWord(rawId: number | string | undefined, baseForm: string): number {
  const n = Number(rawId);
  if (Number.isFinite(n) && n > 0) return n;
  const clean = (baseForm || '').trim();
  const exact = BUILTIN_BY_WORD.get(clean);
  if (exact) return exact.id;
  const fuzzy = JODOSHI_ENTRIES.find(
    e => e.word.replace(/〈.*〉/, '') === clean.replace(/〈.*〉/, '')
  );
  return fuzzy?.id || 0;
}

function buildExampleRecordFromFields(params: {
  id: string;
  jodoshiId: number | string;
  baseForm: string;
  bracketedSentence: string;
  contextMeaning: string;
  conjugationForm: string;
  translation: string;
  source?: string;
  grammarNote?: string;
  meaningAliases?: string | string[];
}): JodoshiExampleRecord | null {
  const parsed = parseBracketedExampleSentence(params.bracketedSentence);
  if (!parsed.sentence) return null;

  const baseForm = (params.baseForm || '').trim();
  const jodoshiId = resolveJodoshiIdForWord(params.jodoshiId, baseForm);
  const underlineText = parsed.underlineText || baseForm.replace(/〈.*〉/, '') || '';

  const meaningAliases = Array.isArray(params.meaningAliases)
    ? params.meaningAliases
    : splitAliasesRaw(params.meaningAliases);

  return {
    id: (params.id || '').trim() || `ex-${jodoshiId || 'x'}-${Date.now()}`,
    jodoshiId,
    sentence: parsed.sentence,
    underlineText,
    underlineIndex: parsed.underlineIndex,
    bracketedSentence: formatBracketedExampleSentence(
      parsed.sentence,
      underlineText,
      parsed.underlineIndex
    ),
    baseForm: baseForm || BUILTIN_BY_ID.get(jodoshiId)?.word || '',
    contextMeaning: (params.contextMeaning || '').trim(),
    ...(meaningAliases ? { meaningAliases } : {}),
    conjugationForm: normalizeConjugationForm(params.conjugationForm),
    translation: (params.translation || '').trim(),
    ...(params.source?.trim() ? { source: params.source.trim() } : {}),
    grammarNote: (params.grammarNote || '').trim(),
  };
}

export function parseJodoshiExamplesCsv(csvText: string): JodoshiExampleRecord[] {
  const rows = parseRfc4180Csv(csvText);
  if (rows.length === 0) return [];

  const records: JodoshiExampleRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!r || r.length < 4) continue;
    const c0 = (r[0] || '').trim();
    const c3 = (r[3] || '').trim();
    if (
      i === 0 &&
      (c0 === '例文ID' || c0.toLowerCase() === 'id' || c3.includes('例文'))
    ) {
      continue;
    }
    const rec = buildExampleRecordFromFields({
      id: c0 || `sheet-ex-${i}`,
      jodoshiId: r[1] || '',
      baseForm: r[2] || '',
      bracketedSentence: c3,
      contextMeaning: r[4] || '',
      conjugationForm: r[5] || '終止形',
      translation: r[6] || '',
      source: r[7] || '',
      grammarNote: r[8] || '',
      meaningAliases: r[9] || '',
    });
    if (rec) records.push(rec);
  }
  return records;
}

export interface GasJodoshiExampleRow {
  id?: string;
  jodoshiId?: number | string;
  baseForm?: string;
  bracketedSentence?: string;
  sentence?: string;
  contextMeaning?: string;
  conjugationForm?: string;
  translation?: string;
  source?: string;
  grammarNote?: string;
  meaningAliases?: string;
}

export function normalizeGasExampleRows(rows: GasJodoshiExampleRow[]): JodoshiExampleRecord[] {
  const records: JodoshiExampleRecord[] = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const bracketed = String(row.bracketedSentence || row.sentence || '').trim();
    if (!bracketed || bracketed === '例文([]付き)') continue;
    const rec = buildExampleRecordFromFields({
      id: String(row.id || `gas-ex-${i + 1}`),
      jodoshiId: row.jodoshiId ?? '',
      baseForm: String(row.baseForm || ''),
      bracketedSentence: bracketed,
      contextMeaning: String(row.contextMeaning || ''),
      conjugationForm: String(row.conjugationForm || '終止形'),
      translation: String(row.translation || ''),
      source: String(row.source || ''),
      grammarNote: String(row.grammarNote || ''),
      meaningAliases: String(row.meaningAliases || ''),
    });
    if (rec) records.push(rec);
  }
  return records;
}

// ==================== STORAGE & SYNC ====================

export function getConfiguredJodoshiSheetUrl(): string {
  try {
    const saved = localStorage.getItem(JODOSHI_SHEET_URL_KEY);
    if (saved && saved.trim()) {
      return normalizeGoogleSheetCsvUrl(saved, '1759288610');
    }
  } catch {
    // ignore
  }
  return DEFAULT_JODOSHI_SHEET_URL;
}

export function saveConfiguredJodoshiSheetUrl(url: string): void {
  try {
    const trimmed = (url || '').trim();
    if (!trimmed) {
      localStorage.setItem(JODOSHI_SHEET_URL_KEY, DEFAULT_JODOSHI_SHEET_URL);
    } else {
      localStorage.setItem(JODOSHI_SHEET_URL_KEY, normalizeGoogleSheetCsvUrl(trimmed, '1759288610'));
    }
  } catch {
    // ignore
  }
}

export function getJodoshiGasUrl(): string {
  try {
    const saved = localStorage.getItem(JODOSHI_GAS_URL_KEY);
    if (saved) {
      const trimmed = saved.trim();
      if (
        trimmed ===
        'https://script.google.com/macros/s/AKfycbyp5wIpqC5YEfiXlfVGI4jECYfAGf1HtLa5cA-ExXu4jYs_l2bQvkeucOwFyGfqJj1A/exec'
      ) {
        localStorage.removeItem(JODOSHI_GAS_URL_KEY);
        return '';
      }
      if (isValidGasWebAppUrl(trimmed)) {
        return trimmed;
      }
    }
  } catch {
    // ignore
  }
  return '';
}

export function saveJodoshiGasUrl(url: string): void {
  try {
    const trimmed = (url || '').trim();
    if (!trimmed) {
      localStorage.removeItem(JODOSHI_GAS_URL_KEY);
    } else {
      localStorage.setItem(JODOSHI_GAS_URL_KEY, trimmed);
    }
  } catch {
    // ignore
  }
}

export function getInitialJodoshiEntries(): JodoshiEntry[] {
  try {
    const raw = localStorage.getItem(JODOSHI_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed as JodoshiEntry[];
      }
    }
  } catch {
    // ignore
  }
  return JODOSHI_ENTRIES;
}

export function cacheJodoshiEntries(entries: JodoshiEntry[], timestamp = Date.now()): void {
  try {
    localStorage.setItem(JODOSHI_CACHE_KEY, JSON.stringify(entries));
    localStorage.setItem(JODOSHI_LAST_SYNC_KEY, String(timestamp));
  } catch {
    // ignore
  }
}

export function getLastJodoshiSyncTimestamp(): number | null {
  try {
    const raw = localStorage.getItem(JODOSHI_LAST_SYNC_KEY);
    if (raw) return Number(raw);
  } catch {
    // ignore
  }
  return null;
}

async function fetchCsvTextViaProxyOrDirect(targetUrl: string): Promise<string> {
  const sep = targetUrl.includes('?') ? '&' : '?';
  const cacheBustUrl = `${targetUrl}${sep}_ts=${Date.now()}`;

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
    // fallback
  }

  if (!csvText || csvText.trim().length < 5) {
    const res = await fetch(cacheBustUrl, {
      method: 'GET',
      cache: 'no-store',
      headers: { Accept: 'text/csv, text/plain, */*' },
    });
    if (!res.ok) {
      throw new Error(`シート読込エラー (HTTP ${res.status})`);
    }
    csvText = await res.text();
  }

  return csvText;
}

export async function fetchRealtimeJodoshiSheet(customUrl?: string): Promise<{
  entries: JodoshiEntry[];
  timestamp: number;
}> {
  const targetUrl = normalizeGoogleSheetCsvUrl(customUrl ?? getConfiguredJodoshiSheetUrl(), '1759288610');
  const csvText = await fetchCsvTextViaProxyOrDirect(targetUrl);

  const parsed = parseJodoshiCsv(csvText);
  if (parsed.length === 0) {
    throw new Error('助動詞CSVデータが空または無効です。');
  }

  const now = Date.now();
  cacheJodoshiEntries(parsed, now);
  return { entries: parsed, timestamp: now };
}

export async function fetchRealtimeJodoshiExamplesSheet(csvUrl: string): Promise<{
  examples: JodoshiExampleRecord[];
  timestamp: number;
}> {
  const csvText = await fetchCsvTextViaProxyOrDirect(csvUrl);
  const examples = parseJodoshiExamplesCsv(csvText);
  const now = Date.now();
  if (examples.length > 0) {
    cacheJodoshiExamples(examples);
  }
  return { examples, timestamp: now };
}

export async function fetchJodoshiFromGas(gasUrl: string): Promise<{
  entries: JodoshiEntry[];
  timestamp: number;
  supported: boolean;
}> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGAS URLを指定してください。');
  }
  const cleanUrl = gasUrl.trim();
  const sep = cleanUrl.includes('?') ? '&' : '?';
  const data = await gasGetJson<{
    ok?: boolean;
    jodoshi?: GasJodoshiRow[];
    error?: string;
  }>(`${cleanUrl}${sep}type=jodoshi`);

  if (data.error) {
    throw new Error(data.error);
  }

  if (!Array.isArray(data.jodoshi)) {
    return { entries: [], timestamp: Date.now(), supported: false };
  }

  const entries = normalizeGasJodoshiRows(data.jodoshi);
  const now = Date.now();
  if (entries.length > 0) {
    cacheJodoshiEntries(entries, now);
  }
  return { entries, timestamp: now, supported: true };
}

export async function fetchJodoshiExamplesFromGas(gasUrl: string): Promise<{
  examples: JodoshiExampleRecord[];
  timestamp: number;
  supported: boolean;
}> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGAS URLを指定してください。');
  }
  const cleanUrl = gasUrl.trim();
  const sep = cleanUrl.includes('?') ? '&' : '?';
  const data = await gasGetJson<{
    ok?: boolean;
    examples?: GasJodoshiExampleRow[];
    error?: string;
  }>(`${cleanUrl}${sep}type=examples`);

  if (data.error) {
    throw new Error(data.error);
  }

  if (!Array.isArray(data.examples)) {
    return { examples: [], timestamp: Date.now(), supported: false };
  }

  const examples = normalizeGasExampleRows(data.examples);
  const now = Date.now();
  if (examples.length > 0) {
    cacheJodoshiExamples(examples);
  }
  return { examples, timestamp: now, supported: true };
}

export function serializeJodoshiPayload(entry: JodoshiEntry) {
  saveLocalJodoshiBoldFlags(entry.id, entry.meanings);
  saveLocalJodoshiMeaningMnemonics(entry.id, entry.meanings);
  return {
    id: entry.id,
    word: entry.word.trim(),
    connectionGroup: entry.connectionGroup,
    meaningsRaw: serializeJodoshiMeanings(entry.meanings) || entry.meaningsRaw,
    mizen: (entry.conjugations.mizen || '◯').trim(),
    renyo: (entry.conjugations.renyo || '◯').trim(),
    shushi: (entry.conjugations.shushi || '◯').trim(),
    rentai: (entry.conjugations.rentai || '◯').trim(),
    izen: (entry.conjugations.izen || '◯').trim(),
    meirei: (entry.conjugations.meirei || '◯').trim(),
    conjugationType: (entry.conjugationType || '').trim(),
    connectionDetail: (entry.connectionDetail || '').trim(),
    mnemonic: (entry.mnemonic || '').trim(),
    meaningTips: serializeJodoshiMeaningTips(entry.meanings),
    meaningMnemonics: serializeJodoshiMeaningMnemonics(entry.meanings),
  };
}

export function serializeJodoshiExamplePayload(example: JodoshiExampleRecord) {
  const bracketedSentence =
    example.bracketedSentence ||
    formatBracketedExampleSentence(
      example.sentence,
      example.underlineText,
      example.underlineIndex
    );
  return {
    id: example.id.trim(),
    jodoshiId: example.jodoshiId,
    baseForm: example.baseForm.trim(),
    bracketedSentence,
    contextMeaning: example.contextMeaning.trim(),
    conjugationForm: example.conjugationForm,
    translation: example.translation.trim(),
    source: (example.source || '').trim(),
    grammarNote: (example.grammarNote || '').trim(),
    meaningAliases: (example.meaningAliases || []).join('、'),
  };
}

export async function upsertJodoshiViaGas(
  gasUrl: string,
  entry: JodoshiEntry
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
    target: 'jodoshi',
    action: 'upsert',
    entry: serializeJodoshiPayload(entry),
  });

  return {
    ok: true,
    action: data.action === 'updated' ? 'updated' : 'appended',
    rowNumber: data.rowNumber,
  };
}

export async function deleteJodoshiViaGas(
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
    target: 'jodoshi',
    action: 'delete',
    id,
  });

  return { ok: true, deletedRow: data.deletedRow };
}

export async function syncAllJodoshiViaGas(
  gasUrl: string,
  entries: JodoshiEntry[]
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
    target: 'jodoshi',
    action: 'syncAll',
    entries: entries.map(serializeJodoshiPayload),
  });

  return {
    ok: true,
    updatedCount: data.updatedCount ?? 0,
    appendedCount: data.appendedCount ?? 0,
  };
}

export async function upsertJodoshiExampleViaGas(
  gasUrl: string,
  example: JodoshiExampleRecord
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
    target: 'examples',
    action: 'upsert',
    example: serializeJodoshiExamplePayload(example),
  });

  return {
    ok: true,
    action: data.action === 'updated' ? 'updated' : 'appended',
    rowNumber: data.rowNumber,
  };
}

export async function deleteJodoshiExampleViaGas(
  gasUrl: string,
  id: string
): Promise<{ ok: boolean; deletedRow?: number }> {
  if (!isValidGasWebAppUrl(gasUrl)) {
    throw new Error('有効なGoogle Apps Script URLが設定されていません。');
  }
  const data = await gasPostJson<{
    ok?: boolean;
    deletedRow?: number;
    error?: string;
  }>(gasUrl, {
    target: 'examples',
    action: 'delete',
    id,
  });

  return { ok: true, deletedRow: data.deletedRow };
}

export async function syncAllJodoshiExamplesViaGas(
  gasUrl: string,
  examples: JodoshiExampleRecord[]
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
    target: 'examples',
    action: 'syncAll',
    examples: examples.map(serializeJodoshiExamplePayload),
  });

  return {
    ok: true,
    updatedCount: data.updatedCount ?? 0,
    appendedCount: data.appendedCount ?? 0,
  };
}

// ==================== LOCAL OVERRIDES, CUSTOM EXAMPLES & MERGE ====================

export type JodoshiOverrideMap = Record<number, Partial<JodoshiEntry>>;

export function getJodoshiOverrides(): JodoshiOverrideMap {
  try {
    const raw = localStorage.getItem(JODOSHI_OVERRIDES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveJodoshiOverride(id: number, patch: Partial<JodoshiEntry>): JodoshiOverrideMap {
  const current = getJodoshiOverrides();
  current[id] = { ...(current[id] || {}), ...patch, isCustomEdited: true };
  try {
    localStorage.setItem(JODOSHI_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function removeJodoshiOverride(id: number): JodoshiOverrideMap {
  const current = getJodoshiOverrides();
  delete current[id];
  try {
    localStorage.setItem(JODOSHI_OVERRIDES_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function getAddedJodoshi(): JodoshiEntry[] {
  try {
    const raw = localStorage.getItem(JODOSHI_ADDED_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveAddedJodoshi(entry: JodoshiEntry): JodoshiEntry[] {
  const current = getAddedJodoshi().filter(e => e.id !== entry.id);
  current.push({ ...entry, isCustomAdded: true });
  try {
    localStorage.setItem(JODOSHI_ADDED_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
  return current;
}

export function removeAddedJodoshi(id: number): JodoshiEntry[] {
  const next = getAddedJodoshi().filter(e => e.id !== id);
  try {
    localStorage.setItem(JODOSHI_ADDED_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getCachedJodoshiExamples(): JodoshiExampleRecord[] {
  try {
    const raw = localStorage.getItem(JODOSHI_EXAMPLES_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function cacheJodoshiExamples(examples: JodoshiExampleRecord[]): void {
  try {
    localStorage.setItem(JODOSHI_EXAMPLES_CACHE_KEY, JSON.stringify(examples));
  } catch {
    // ignore
  }
}

export function getCustomJodoshiExamples(): JodoshiExampleRecord[] {
  try {
    const raw = localStorage.getItem(JODOSHI_CUSTOM_EXAMPLES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function saveCustomJodoshiExample(example: JodoshiExampleRecord): JodoshiExampleRecord[] {
  const next = getCustomJodoshiExamples().filter(e => e.id !== example.id);
  next.push({ ...example, isCustomExample: true });
  try {
    localStorage.setItem(JODOSHI_CUSTOM_EXAMPLES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  unmarkJodoshiExampleDeleted(example.id);
  return next;
}

export function removeCustomJodoshiExample(id: string): JodoshiExampleRecord[] {
  const next = getCustomJodoshiExamples().filter(e => e.id !== id);
  try {
    localStorage.setItem(JODOSHI_CUSTOM_EXAMPLES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function getDeletedJodoshiExampleIds(): string[] {
  try {
    const raw = localStorage.getItem(JODOSHI_DELETED_EXAMPLES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.map(String);
    }
  } catch {
    // ignore
  }
  return [];
}

export function markJodoshiExampleDeleted(id: string): string[] {
  const next = Array.from(new Set([...getDeletedJodoshiExampleIds(), id]));
  try {
    localStorage.setItem(JODOSHI_DELETED_EXAMPLES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function unmarkJodoshiExampleDeleted(id: string): string[] {
  const next = getDeletedJodoshiExampleIds().filter(x => x !== id);
  try {
    localStorage.setItem(JODOSHI_DELETED_EXAMPLES_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function applyJodoshiOverrides(
  base: JodoshiEntry[],
  overrides: JodoshiOverrideMap,
  added: JodoshiEntry[]
): JodoshiEntry[] {
  const merged = base.map(item => {
    const ov = overrides[item.id];
    if (!ov) return item;
    return {
      ...item,
      ...ov,
      isCustomEdited: true,
    };
  });

  const existingIds = new Set(merged.map(m => m.id));
  for (const a of added) {
    if (!existingIds.has(a.id)) {
      merged.push(a);
    }
  }

  return merged.sort((a, b) => a.id - b.id);
}

export function mergeExamplesIntoJodoshiEntries(
  entries: JodoshiEntry[],
  remoteExamples: JodoshiExampleRecord[] = [],
  customExamples: JodoshiExampleRecord[] = [],
  deletedExampleIds: string[] = []
): JodoshiEntry[] {
  const deletedSet = new Set(deletedExampleIds);

  const remoteByJodoshiId = new Map<number, JodoshiExampleRecord[]>();
  for (const ex of remoteExamples) {
    if (deletedSet.has(ex.id)) continue;
    const jId = resolveJodoshiIdForWord(ex.jodoshiId, ex.baseForm);
    const list = remoteByJodoshiId.get(jId) || [];
    list.push({ ...ex, jodoshiId: jId });
    remoteByJodoshiId.set(jId, list);
  }

  const customByJodoshiId = new Map<number, JodoshiExampleRecord[]>();
  for (const ex of customExamples) {
    if (deletedSet.has(ex.id)) continue;
    const jId = resolveJodoshiIdForWord(ex.jodoshiId, ex.baseForm);
    const list = customByJodoshiId.get(jId) || [];
    list.push({ ...ex, jodoshiId: jId });
    customByJodoshiId.set(jId, list);
  }

  return entries.map(entry => {
    const baseExamples = (entry.examples || []).filter(ex => !deletedSet.has(ex.id));
    const map = new Map<string, JodoshiExample>();

    for (const ex of baseExamples) {
      map.set(ex.id, ex);
    }
    for (const ex of remoteByJodoshiId.get(entry.id) || []) {
      map.set(ex.id, ex);
    }
    for (const ex of customByJodoshiId.get(entry.id) || []) {
      map.set(ex.id, ex);
    }

    const combined = Array.from(map.values());
    return {
      ...entry,
      examples: combined.length > 0 ? combined : entry.examples,
    };
  });
}

export function extractAllExampleRecords(entries: JodoshiEntry[]): JodoshiExampleRecord[] {
  const records: JodoshiExampleRecord[] = [];
  for (const entry of entries) {
    for (const ex of entry.examples || []) {
      records.push({
        ...ex,
        jodoshiId: entry.id,
        bracketedSentence: formatBracketedExampleSentence(
          ex.sentence,
          ex.underlineText,
          ex.underlineIndex
        ),
      });
    }
  }
  return records;
}
