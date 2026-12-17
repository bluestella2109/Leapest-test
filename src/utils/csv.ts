import { WordItem } from '../types';
import { KOBUN_CSV } from '../data/kobunCsv';
import {
  parseMeaningEntries,
  serializeMeaningEntries,
  formatMeaningsPlain,
  mergeLocalBoldFlags,
  parseRelatedForms,
  serializeRelatedForms,
  stripMeaningMarkers,
} from './meaning';

/**
 * RFC 4180 準拠の CSV 行パーサー（クォート内の改行・カンマに対応）
 */
export function parseCsvRows(csvText: string): string[][] {
  const normalized = csvText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];

    if (ch === '"') {
      if (inQuotes && normalized[i + 1] === '"') {
        currentField += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\n' && !inQuotes) {
      currentRow.push(currentField.trim());
      if (currentRow.some(cell => cell.length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField.trim());
  if (currentRow.some(cell => cell.length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

/**
 * 古文単語CSVパーサー
 * 主フォーマット (7〜8列):
 *   No., 単語, 漢字等, 品詞, 活用の種類, 意味, 備考・補足, 派生語・同音異義語
 * ※ 「単語」が空の行（例: "5,,,名,,," や "6,,,,,,"）は自動的にスキップします。
 */
export function parseCsv(csvText: string): WordItem[] {
  if (!csvText || !csvText.trim()) return [];

  const rows = parseCsvRows(csvText);
  const items: WordItem[] = [];
  let idCounter = 1;
  let detectedHeader = false;

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.length === 0) continue;

    if (!detectedHeader && isHeaderRow(row)) {
      detectedHeader = true;
      continue;
    }

    const col0 = (row[0] || '').trim();
    const col0IsNumberOrEmpty = !col0 || (!isNaN(Number(col0)) && Number.isFinite(Number(col0)));

    let id = idCounter;
    let word = '';
    let kanji = '';
    let partOfSpeech = '';
    let conjugation = '';
    let meaning = '';
    let notes = '';
    let relatedRaw = '';

    if (col0IsNumberOrEmpty && row.length >= 6) {
      // [No., 単語, 漢字等, 品詞, 活用の種類, 意味, 備考・補足, 派生語・同音異義語]
      const parsedId = Number(col0);
      id = col0 && !isNaN(parsedId) && parsedId > 0 ? parsedId : idCounter;
      word = (row[1] || '').trim();
      kanji = (row[2] || '').trim();
      partOfSpeech = (row[3] || '').trim();
      conjugation = (row[4] || '').trim();
      meaning = (row[5] || '').trim();
      notes = (row[6] || '').trim();
      relatedRaw = row.slice(7).join(',').trim();
    } else if (!col0IsNumberOrEmpty && row.length >= 5) {
      // IDなし: [単語, 漢字等, 品詞, 活用の種類, 意味, 備考・補足, 派生語・同音異義語]
      word = col0;
      kanji = (row[1] || '').trim();
      partOfSpeech = (row[2] || '').trim();
      conjugation = (row[3] || '').trim();
      meaning = (row[4] || '').trim();
      notes = (row[5] || '').trim();
      relatedRaw = row.slice(6).join(',').trim();
    } else if (col0IsNumberOrEmpty && row.length >= 4) {
      const parsedId = Number(col0);
      id = col0 && !isNaN(parsedId) && parsedId > 0 ? parsedId : idCounter;
      word = (row[1] || '').trim();
      if (row.length === 5) {
        kanji = (row[2] || '').trim();
        conjugation = (row[3] || '').trim();
        meaning = (row[4] || '').trim();
      } else {
        kanji = (row[2] || '').trim();
        meaning = (row[3] || '').trim();
      }
    } else if (col0IsNumberOrEmpty && row.length === 3) {
      const parsedId = Number(col0);
      id = col0 && !isNaN(parsedId) && parsedId > 0 ? parsedId : idCounter;
      word = (row[1] || '').trim();
      meaning = (row[2] || '').trim();
    } else {
      word = col0;
      meaning = row.slice(1).join(',').trim();
    }

    // 単語が空の予約行（例: "5,,,名,,," / "6,,,,,,"）はスキップ
    if (!word || word === 'word' || word === '単語' || word === '古文単語') {
      continue;
    }

    const parsedMeanings = mergeLocalBoldFlags(id, parseMeaningEntries(meaning));
    const cleanMeaning =
      formatMeaningsPlain(parsedMeanings) || stripMeaningMarkers(meaning);
    const relatedForms = parseRelatedForms(relatedRaw);

    items.push({
      id,
      word,
      kanji,
      partOfSpeech,
      conjugation,
      meaning: cleanMeaning || '（意味未入力）',
      meanings: parsedMeanings,
      notes,
      relatedForms,
      rawCsvLine: row.join(','),
    });
    idCounter = id + 1;
  }

  return items;
}

function isHeaderRow(cols: string[]): boolean {
  if (cols.length === 0) return false;
  const normalized = cols.map(c => c.toLowerCase().trim());
  const c0 = normalized[0] || '';
  const c1 = normalized[1] || '';
  const c2 = normalized[2] || '';
  const c3 = normalized[3] || '';
  return (
    c0 === 'no.' ||
    c0 === 'no' ||
    c0 === 'id' ||
    c0 === '#' ||
    c0 === '番号' ||
    c0 === '単語' ||
    c1 === '単語' ||
    c1 === 'word' ||
    c2 === '漢字等' ||
    c3 === '品詞'
  );
}

export function generateCsvString(items: WordItem[]): string {
  const header = 'No.,単語,漢字等,品詞,活用の種類,意味,備考・補足,派生語・同音異義語\n';
  const rows = items.map(item => {
    const esc = (v?: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const meaningCell =
      item.meanings && item.meanings.length > 0
        ? serializeMeaningEntries(item.meanings)
        : item.meaning;
    const relatedCell = serializeRelatedForms(item.relatedForms || []);
    return `${item.id},${esc(item.word)},${esc(item.kanji)},${esc(item.partOfSpeech)},${esc(item.conjugation)},${esc(meaningCell)},${esc(item.notes)},${esc(relatedCell)}`;
  });
  return header + rows.join('\n');
}

let cachedKobunWords: WordItem[] | null = null;
let latestRawCsvText: string = KOBUN_CSV;

export function getLatestRawCsvText(): string {
  return latestRawCsvText;
}

export function setLatestRawCsvText(text: string): void {
  latestRawCsvText = text;
  cachedKobunWords = null;
}

export function getKobunWords(): WordItem[] {
  if (!cachedKobunWords) {
    cachedKobunWords = parseCsv(latestRawCsvText);
  }
  return cachedKobunWords;
}

export function setCachedKobunWords(words: WordItem[]): void {
  cachedKobunWords = words;
}
