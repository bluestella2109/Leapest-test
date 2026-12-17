export interface KanbunToken {
  base: string;
  okurigana?: string;
  kaeriten?: string;
  furigana?: string;
  isPlaceholder?: boolean;
  isPunctuation?: boolean;
  /** 前の語との間に空白区切りがあるか（長文・複数語句法で単語間の間隔を広げるために使用） */
  gapBefore?: boolean;
}

const PLACEHOLDER_CHARS = new Set([
  'A',
  'B',
  'C',
  'X',
  'Y',
  'Ａ',
  'Ｂ',
  'Ｃ',
  'Ｘ',
  'Ｙ',
  '〜',
  '～',
]);
const PUNCTUATION_CHARS = new Set(['、', '。', '，', '．', '「', '」', '『', '』']);

/**
 * 漢文訓点マークアップ記法をトークン配列にパースする。
 *
 * 記法ルール:
 *   - `{...}` : 送り仮名（対象文字の右下に配置）
 *   - `[...]` : 返点（対象文字の左下に配置。例: レ, 一, 二, 三, 上, 中, 下, 甲, 乙, 一レ, 上レ）
 *   - `<...>` : 読み仮名・ルビ（対象文字の右上に小さく配置）
 *   - 半角・全角スペース区切りを単語境界（gapBefore）として保持
 */
export function parseKanbunMarkup(input: string): KanbunToken[] {
  const raw = (input || '').trim();
  if (!raw) return [];

  const tokens: KanbunToken[] = [];
  let i = 0;
  let pendingSpace = false;

  while (i < raw.length) {
    const ch = raw[i];
    if (ch === ' ' || ch === '\u3000' || ch === '|' || ch === '\t') {
      if (tokens.length > 0) {
        pendingSpace = true;
      }
      i++;
      continue;
    }

    let base = ch;
    i++;

    let okurigana = '';
    let kaeriten = '';
    let furigana = '';

    // Attach modifiers {okurigana}, [kaeriten], <furigana> in any order right after the base character
    while (i < raw.length) {
      const next = raw[i];
      if (next === '{') {
        const closeIdx = raw.indexOf('}', i + 1);
        if (closeIdx !== -1) {
          okurigana += raw.slice(i + 1, closeIdx).trim();
          i = closeIdx + 1;
          continue;
        }
      } else if (next === '[') {
        const closeIdx = raw.indexOf(']', i + 1);
        if (closeIdx !== -1) {
          kaeriten += raw.slice(i + 1, closeIdx).trim();
          i = closeIdx + 1;
          continue;
        }
      } else if (next === '<') {
        const closeIdx = raw.indexOf('>', i + 1);
        if (closeIdx !== -1) {
          furigana += raw.slice(i + 1, closeIdx).trim();
          i = closeIdx + 1;
          continue;
        }
      }
      break;
    }

    if (base === '~') base = '〜';
    const isPunctuation = PUNCTUATION_CHARS.has(base);
    const prevToken = tokens[tokens.length - 1];
    // Add word gap if whitespace separated tokens, or immediately after sentence-ending punctuation
    const shouldGap =
      tokens.length > 0 &&
      !isPunctuation &&
      (pendingSpace || Boolean(prevToken && (prevToken.base === '。' || prevToken.base === '、')));

    tokens.push({
      base,
      okurigana: okurigana || undefined,
      kaeriten: kaeriten || undefined,
      furigana: furigana || undefined,
      isPlaceholder: PLACEHOLDER_CHARS.has(base),
      isPunctuation,
      gapBefore: shouldGap,
    });

    pendingSpace = false;
  }

  return tokens;
}
