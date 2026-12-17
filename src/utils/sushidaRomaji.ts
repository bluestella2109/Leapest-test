import { WordItem } from '../types';
import { normalizeJapaneseText } from './wordKnowledge';

const ROMAJI_TABLE: Record<string, string> = {
  // 4-char sequences
  xtsu: 'っ',
  ltsu: 'っ',

  // 3-char yoon / special sequences
  kya: 'きゃ',
  kyi: 'きぃ',
  kyu: 'きゅ',
  kye: 'きぇ',
  kyo: 'きょ',
  gya: 'ぎゃ',
  gyi: 'ぎぃ',
  gyu: 'ぎゅ',
  gye: 'ぎぇ',
  gyo: 'ぎょ',
  sha: 'しゃ',
  shi: 'し',
  shu: 'しゅ',
  she: 'しぇ',
  sho: 'しょ',
  sya: 'しゃ',
  syi: 'しぃ',
  syu: 'しゅ',
  sye: 'しぇ',
  syo: 'しょ',
  jya: 'じゃ',
  jyi: 'じぃ',
  jyu: 'じゅ',
  jye: 'じぇ',
  jyo: 'じょ',
  zya: 'じゃ',
  zyi: 'じぃ',
  zyu: 'じゅ',
  zye: 'じぇ',
  zyo: 'じょ',
  cha: 'ちゃ',
  chi: 'ち',
  chu: 'ちゅ',
  che: 'ちぇ',
  cho: 'ちょ',
  tya: 'ちゃ',
  tyi: 'ちぃ',
  tyu: 'ちゅ',
  tye: 'ちぇ',
  tyo: 'ちょ',
  cya: 'ちゃ',
  cyi: 'ちぃ',
  cyu: 'ちゅ',
  cye: 'ちぇ',
  cyo: 'ちょ',
  tsu: 'つ',
  dya: 'ぢゃ',
  dyi: 'ぢぃ',
  dyu: 'ぢゅ',
  dye: 'ぢぇ',
  dyo: 'ぢょ',
  dzu: 'づ',
  nya: 'にゃ',
  nyi: 'にぃ',
  nyu: 'にゅ',
  nye: 'にぇ',
  nyo: 'にょ',
  hya: 'ひゃ',
  hyi: 'ひぃ',
  hyu: 'ひゅ',
  hye: 'ひぇ',
  hyo: 'ひょ',
  bya: 'びゃ',
  byi: 'びぃ',
  byu: 'びゅ',
  bye: 'びぇ',
  byo: 'びょ',
  pya: 'ぴゃ',
  pyi: 'ぴぃ',
  pyu: 'ぴゅ',
  pye: 'ぴぇ',
  pyo: 'ぴょ',
  mya: 'みゃ',
  myi: 'みぃ',
  myu: 'みゅ',
  mye: 'みぇ',
  myo: 'みょ',
  rya: 'りゃ',
  ryi: 'りぃ',
  ryu: 'りゅ',
  rye: 'りぇ',
  ryo: 'りょ',
  fya: 'ふゃ',
  fyu: 'ふゅ',
  fyo: 'ふょ',
  wyi: 'ゐ',
  wye: 'ゑ',
  xya: 'ゃ',
  xyu: 'ゅ',
  xyo: 'ょ',
  lya: 'ゃ',
  lyu: 'ゅ',
  lyo: 'ょ',
  xtu: 'っ',
  ltu: 'っ',
  xwa: 'ゎ',
  lwa: 'ゎ',
  tha: 'てゃ',
  thi: 'てぃ',
  thu: 'てゅ',
  the: 'てぇ',
  tho: 'てょ',
  dha: 'でゃ',
  dhi: 'でぃ',
  dhu: 'でゅ',
  dhe: 'でぇ',
  dho: 'でょ',

  // 2-char sequences
  ka: 'か',
  ki: 'き',
  ku: 'く',
  ke: 'け',
  ko: 'こ',
  ga: 'が',
  gi: 'ぎ',
  gu: 'ぐ',
  ge: 'げ',
  go: 'ご',
  sa: 'さ',
  si: 'し',
  su: 'す',
  se: 'せ',
  so: 'そ',
  za: 'ざ',
  zi: 'じ',
  zu: 'ず',
  ze: 'ぜ',
  zo: 'ぞ',
  ja: 'じゃ',
  ji: 'じ',
  ju: 'じゅ',
  je: 'じぇ',
  jo: 'じょ',
  ta: 'た',
  ti: 'ち',
  tu: 'つ',
  te: 'て',
  to: 'と',
  da: 'だ',
  di: 'ぢ',
  du: 'づ',
  de: 'で',
  do: 'ど',
  na: 'な',
  ni: 'に',
  nu: 'ぬ',
  ne: 'ね',
  no: 'の',
  ha: 'は',
  hi: 'ひ',
  hu: 'ふ',
  fu: 'ふ',
  he: 'へ',
  ho: 'ほ',
  fa: 'ふぁ',
  fi: 'ふぃ',
  fe: 'ふぇ',
  fo: 'ふぉ',
  ba: 'ば',
  bi: 'び',
  bu: 'ぶ',
  be: 'べ',
  bo: 'ぼ',
  pa: 'ぱ',
  pi: 'ぴ',
  pu: 'ぷ',
  pe: 'ぺ',
  po: 'ぽ',
  ma: 'ま',
  mi: 'み',
  mu: 'む',
  me: 'め',
  mo: 'も',
  ya: 'や',
  yu: 'ゆ',
  yo: 'よ',
  ra: 'ら',
  ri: 'り',
  ru: 'る',
  re: 'れ',
  ro: 'ろ',
  wa: 'わ',
  wi: 'うぃ',
  we: 'うぇ',
  wo: 'を',
  va: 'ゔぁ',
  vi: 'ゔぃ',
  vu: 'ゔ',
  ve: 'ゔぇ',
  vo: 'ゔぉ',
  qa: 'くぁ',
  qi: 'くぃ',
  qu: 'く',
  qe: 'くぇ',
  qo: 'くぉ',
  xa: 'ぁ',
  xi: 'ぃ',
  xu: 'ぅ',
  xe: 'ぇ',
  xo: 'ぉ',
  la: 'ぁ',
  li: 'ぃ',
  lu: 'ぅ',
  le: 'ぇ',
  lo: 'ぉ',
  nn: 'ん',
  xn: 'ん',

  // 1-char vowels & punctuation
  a: 'あ',
  i: 'い',
  u: 'う',
  e: 'え',
  o: 'お',
  '-': 'ー',
};

const ROMAJI_KEYS = Object.keys(ROMAJI_TABLE);
const SOKUON_CONSONANTS = new Set([
  'b', 'c', 'd', 'f', 'g', 'h', 'j', 'k', 'm', 'p', 'q', 'r', 's', 't', 'v', 'w', 'x', 'z',
]);
const VOWELS = new Set(['a', 'i', 'u', 'e', 'o', 'y', 'n']);

/**
 * ローマ字入力文字列をリアルタイムでひらがなへ変換する
 * （末尾の未確定ローマ字は pendingRomaji として返す）
 */
export function convertRomajiLive(raw: string, finalizeTrailingN = false): {
  kana: string;
  pendingRomaji: string;
  combined: string;
} {
  const lower = (raw || '')
    .replace(/[Ａ-Ｚａ-ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/ー/g, '-')
    .toLowerCase();

  let out = '';
  let i = 0;

  while (i < lower.length) {
    const ch = lower[i];

    // Non-ASCII / already Japanese kana/kanji -> pass through
    if (!/[a-z'\-]/.test(ch)) {
      out += ch;
      i += 1;
      continue;
    }

    // Check explicit apostrophe for n'
    if (ch === "'") {
      i += 1;
      continue;
    }

    // Check longest table match first (4 down to 1)
    let matched = false;
    for (let len = 4; len >= 1; len--) {
      if (i + len <= lower.length) {
        const sub = lower.slice(i, i + len);
        if (ROMAJI_TABLE[sub]) {
          out += ROMAJI_TABLE[sub];
          i += len;
          matched = true;
          break;
        }
      }
    }
    if (matched) continue;

    // Handle sokuon (double consonant like kk, tt, ss, pp, cc)
    if (
      i + 1 < lower.length &&
      ch === lower[i + 1] &&
      SOKUON_CONSONANTS.has(ch)
    ) {
      out += 'っ';
      i += 1;
      continue;
    }

    // Handle 'n' followed by consonant (not vowel, not 'y', not 'n') or n'
    if (ch === 'n') {
      if (i + 1 < lower.length) {
        const next = lower[i + 1];
        if (next === "'") {
          out += 'ん';
          i += 2;
          continue;
        }
        if (!VOWELS.has(next) && /[a-z]/.test(next)) {
          out += 'ん';
          i += 1;
          continue;
        }
        if (next === 'n') {
          out += 'ん';
          i += 2;
          continue;
        }
      } else if (finalizeTrailingN) {
        out += 'ん';
        i += 1;
        continue;
      }
    }

    // Could this prefix become a valid romaji syllable later?
    const rest = lower.slice(i);
    const hasPotential =
      ROMAJI_KEYS.some(k => k.startsWith(rest)) ||
      (rest.length === 1 && (SOKUON_CONSONANTS.has(rest) || rest === 'n'));

    if (hasPotential && i + rest.length === lower.length) {
      return {
        kana: out,
        pendingRomaji: rest,
        combined: out + rest,
      };
    }

    // Unrecognized stray consonant -> preserve and move forward
    out += ch;
    i += 1;
  }

  return {
    kana: out,
    pendingRomaji: '',
    combined: out,
  };
}

/**
 * ローマ字入力の1文字追加ステップ：
 * 確定済みひらがな(confirmedKana)と未確定ローマ字(pendingRomaji)を分離保持し、
 * 完成した音節だけを confirmedKana に積み上げる。
 */
export function stepRomajiBuffer(
  confirmedKana: string,
  pendingRomaji: string,
  rawChar: string
): {
  confirmedKana: string;
  pendingRomaji: string;
} {
  const normalized = (rawChar || '')
    .replace(/[Ａ-Ｚａ-ｚ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/ー/g, '-')
    .toLowerCase();

  if (!normalized) {
    return { confirmedKana, pendingRomaji };
  }

  // 直接ひらがな等が入力された場合も確定済みかなとして扱う
  if (!/^[a-z'\-]$/.test(normalized)) {
    const kanaOnly = normalized.replace(/[^\u3041-\u3096ー]/g, '');
    return {
      confirmedKana: confirmedKana + kanaOnly,
      pendingRomaji,
    };
  }

  const nextBuffer = pendingRomaji + normalized;
  const converted = convertRomajiLive(nextBuffer, false);

  // 未確定ローマ字のみを取り出し、不正な英字が確定文字列へ混入しないよう保護する
  const cleanKana = converted.kana.replace(/[a-z']/g, '');
  let nextPending = converted.pendingRomaji;

  // 直前の未確定文字＋新キーが無効な組み合わせだった場合、新キー単独で再開できるか試す
  if (!cleanKana && !nextPending && pendingRomaji.length > 0) {
    const retry = convertRomajiLive(normalized, false);
    return {
      confirmedKana: confirmedKana + retry.kana.replace(/[a-z']/g, ''),
      pendingRomaji: retry.pendingRomaji,
    };
  }

  return {
    confirmedKana: confirmedKana + cleanKana,
    pendingRomaji: nextPending,
  };
}

/**
 * 消去処理：
 * 未確定ローマ字があればそれを1文字消し、
 * 未確定ローマ字がなければ確定済みひらがなをローマ字に戻さず直接1文字だけ消去する。
 */
export function backspaceRomajiBuffer(
  confirmedKana: string,
  pendingRomaji: string
): {
  confirmedKana: string;
  pendingRomaji: string;
} {
  if (pendingRomaji.length > 0) {
    return {
      confirmedKana,
      pendingRomaji: pendingRomaji.slice(0, -1),
    };
  }
  if (confirmedKana.length > 0) {
    return {
      confirmedKana: confirmedKana.slice(0, -1),
      pendingRomaji: '',
    };
  }
  return { confirmedKana: '', pendingRomaji: '' };
}

/**
 * クラシック仮名表記ゆれ吸収（ゐ→い, ゑ→え などモバイル入力向け補助）
 */
function normalizeHistoricalVariants(norm: string): string {
  return norm.replace(/ゐ/g, 'い').replace(/ゑ/g, 'え');
}

/**
 * 古文単語の正解候補一覧を生成する（見出し語・分割形・カッコ除去・漢字表記）
 */
export function getSushidaTargetCandidates(word: WordItem): {
  primaryDisplay: string;
  acceptedNormalized: string[];
} {
  const rawMain = (word.word || '').trim();
  const cleanMain = rawMain
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .trim();

  const rawSegments = [
    rawMain,
    cleanMain,
    ...rawMain.split(/[・／/、,\s]+/),
    ...cleanMain.split(/[・／/、,\s]+/),
    ...(word.kanji ? [word.kanji, ...word.kanji.split(/[・／/、,\s]+/)] : []),
  ];

  const uniqueNorm: string[] = [];
  for (const seg of rawSegments) {
    const cleaned = seg
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    if (!cleaned) continue;
    const norm = normalizeJapaneseText(cleaned);
    if (norm && !uniqueNorm.includes(norm)) {
      uniqueNorm.push(norm);
    }
  }

  const primaryClean = cleanMain.split(/[・／/、,\s]+/).find(Boolean) || rawMain;
  return {
    primaryDisplay: primaryClean,
    acceptedNormalized: uniqueNorm,
  };
}

/**
 * 寿司打のリアルタイム入力判定（かな／漢字／ローマ字すべて対応）
 */
export function judgeSushidaInput(
  rawInput: string,
  targetWord: WordItem,
  allowTrailingN = true
): {
  isMatch: boolean;
  matchedCandidate: string;
  convertedPreview: string;
  matchedPrefixChars: number;
  targetLengthChars: number;
} {
  const { acceptedNormalized, primaryDisplay } = getSushidaTargetCandidates(targetWord);
  const converted = convertRomajiLive(rawInput, allowTrailingN);
  const normConverted = normalizeJapaneseText(converted.kana);
  const normRaw = normalizeJapaneseText(rawInput);

  const primaryNorm = normalizeJapaneseText(primaryDisplay) || acceptedNormalized[0] || '';

  const checkMatch = (candidateNorm: string, inputNorm: string) => {
    if (!inputNorm || !candidateNorm) return false;
    if (inputNorm === candidateNorm) return true;
    if (
      normalizeHistoricalVariants(inputNorm) === normalizeHistoricalVariants(candidateNorm)
    ) {
      return true;
    }
    return false;
  };

  for (const cand of acceptedNormalized) {
    if (checkMatch(cand, normConverted) || checkMatch(cand, normRaw)) {
      return {
        isMatch: true,
        matchedCandidate: cand,
        convertedPreview: converted.combined,
        matchedPrefixChars: cand.length,
        targetLengthChars: cand.length,
      };
    }
  }

  // Compute longest matching prefix for visual progress gauge
  let bestPrefix = 0;
  const checkStr = normConverted || normRaw;
  if (checkStr && primaryNorm) {
    let i = 0;
    while (
      i < checkStr.length &&
      i < primaryNorm.length &&
      normalizeHistoricalVariants(checkStr[i]) === normalizeHistoricalVariants(primaryNorm[i])
    ) {
      i += 1;
    }
    bestPrefix = i;
  }

  return {
    isMatch: false,
    matchedCandidate: primaryDisplay,
    convertedPreview: converted.combined,
    matchedPrefixChars: bestPrefix,
    targetLengthChars: Math.max(1, primaryNorm.length),
  };
}
