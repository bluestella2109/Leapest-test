export type JodoshiConnectionGroup =
  | '未然形'
  | '連用形'
  | '終止形'
  | '体言・連体形'
  | '体言'
  | 'その他';

export type JodoshiConjugationFormName =
  | '未然形'
  | '連用形'
  | '終止形'
  | '連体形'
  | '已然形'
  | '命令形';

export interface JodoshiMeaningItem {
  number: string;
  label: string;
  gloss: string;
  isBold?: boolean;
  tip?: string;
  mnemonic?: string;
}

export interface JodoshiConjugations {
  mizen: string;
  renyo: string;
  shushi: string;
  rentai: string;
  izen: string;
  meirei: string;
}

export interface JodoshiExample {
  id: string;
  sentence: string;
  underlineText: string;
  underlineIndex?: number;
  baseForm: string;
  baseFormAliases?: string[];
  contextMeaning: string;
  meaningAliases?: string[];
  conjugationForm: JodoshiConjugationFormName;
  translation: string;
  source?: string;
  grammarNote: string;
}

export interface JodoshiEntry {
  id: number;
  word: string;
  connectionGroup: JodoshiConnectionGroup;
  kindGroupId: string;
  kindGroupLabel: string;
  meaningsRaw: string;
  meanings: JodoshiMeaningItem[];
  conjugations: JodoshiConjugations;
  conjugationType: string;
  connectionDetail: string;
  mnemonic: string;
  identificationTip: string;
  examples: JodoshiExample[];
  isCustomAdded?: boolean;
  isCustomEdited?: boolean;
}

const JODOSHI_CIRCLED = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩'];
const JODOSHI_BOLD_STORAGE_KEY = 'kobuntimer_jodoshi_bold_v1';
const JODOSHI_MEANING_MNEMONIC_STORAGE_KEY = 'kobuntimer_jodoshi_meaning_mnemonics_v1';

export const DEFAULT_MEANING_TIPS_BY_ID: Record<number, string[]> = {
  1: [
    '「人に〜る」「〜により〜る」など動作主＋被害・受け手を表すとき',
    '主語が帝・大臣など高貴な人物で、その動作に敬意を表すとき',
    '「思ふ・泣く・偲ぶ・寝ぬ・待たる」など心情や自然現象の語につくとき',
    '下に打消「ず・じ・まじ」や反語を伴うとき（※平安以降は肯定でも）',
  ],
  2: [
    '「人に〜らる」など受け手・被害を表すとき（四・ナ・ラ変以外の動詞＋らる）',
    '主語が高貴な人物であるとき（「〜せらる」「〜させらる」は最高敬語）',
    '心情語（「思ひ出づ」など）につき、「自然と〜される」となるとき',
    '下に打消（「〜られず」等）や反語を伴い「〜できる」となるとき',
  ],
  3: [
    '「人に〜さす／せ」の形など、人に動作をさせるとき（敬語補助動詞なし）',
    '直後に「たまふ」「おはします」など尊敬の補助動詞が続くとき（二重敬語）',
  ],
  4: [
    '四・ナ・ラ変以外の動詞につき、動作を他者にさせるとき',
    '直後に「たまふ」「おはします」など尊敬の補助動詞が続くとき',
  ],
  5: [
    '漢文訓読調・硬い文体で「〜させる」を表すとき',
    '直後に尊敬語を伴い、高い敬意を表すとき',
  ],
  7: [
    '文末・連体形以外の推量文脈で、主語が三人称のとき（「〜だろう」）',
    '主語が一人称（私）で、文末にあるとき（「〜しよう・つもりだ」）',
    '主語が二人称（あなた）や聞き手への働きかけ・提案のとき（「〜するのがよい」）',
    '「〜む＋体言（名詞）」「〜む＋には・に」など連体形で続くとき（婉曲・仮定）',
  ],
  8: [
    '主語が三人称で、これからそうなりそうな推量を表すとき',
    '主語が一人称で強い決意を表すとき',
    '二人称に対して勧誘・適当を表すとき',
    '名詞に続くなどして仮定・婉曲を表すとき',
  ],
  9: [
    '「〜ましかば（せば）…まし」と事実に反する仮定で結ぶとき',
    '疑問語（「いかで・なにか」など）を伴い、ためらいや叶わぬ願いを表すとき',
  ],
  10: [
    '主語が三人称で「〜ないだろう」と打消の推量を表すとき',
    '主語が一人称で「〜まい・〜ないつもりだ」と打消の決意を表すとき',
  ],
  13: [
    '物語の語り出しや過去の事実を客観的に述べるとき（「〜た、〜たそうだ」）',
    '会話文・和歌の中で「〜たなあ！・〜ことよ！」と感動・気づきを詠嘆するとき',
  ],
  14: [
    '「〜つ」で動作が今まさに完了したことを表すとき',
    '下に推量「む・べし・らむ」等を伴い「きっと〜だろう」と強めるとき',
    '「〜つ〜つ」と対句で交互の動作を並べるとき',
  ],
  15: [
    '「〜ぬ」で自然推移や無意識的な動作の完了を表すとき',
    '下に推量「む・べし・らむ」等を伴い「きっと〜」と強めるとき',
    '「〜ぬ〜ぬ」と対句で繰り返すとき',
  ],
  16: [
    '過去の動作が終わり「〜た・〜てしまった」と結果を述べるとき',
    '動作や状態がそのまま続いて「〜ている・〜てある」を表すとき',
  ],
  17: [
    '過去の伝聞でない一般的な推量で「〜ただろう」を表すとき',
    '疑問語（「など・いかで・誰」）と結び「どうして〜たのだろう」と原因を推量するとき',
    '文中（連体形＋体言・に）や伝聞文脈で「〜たとかいう・〜たような」となるとき',
  ],
  19: [
    '今目の前にない事柄を「今ごろ〜ているだろう」と推量するとき',
    '疑問語（「など・いかに・何ゆゑ」）とともに「どうして〜ているのだろう」と理由を推量するとき',
    '文中・連体形で「〜という・〜ような」と伝聞・婉曲を表すとき',
  ],
  21: [
    '視覚的根拠をもとに「見たところ〜ようだ」と推定するとき',
    '断定を避けて「〜ように思われる」とやわらげるとき',
  ],
  22: [
    '文脈で客観的に「〜だろう・〜そうだ」と推量するとき（基本・最も広い）',
    '主語が一人称の決意で「〜つもりだ・〜う」となるとき',
    '道理・社会規範から「当然〜はずだ・〜なければならない」となるとき',
    '「〜するのがよい・〜しなさい」と相手へ勧める（適当・勧誘）とき',
    '打消・反語や文脈から「〜できる」となるとき（可能）',
    '相手への強い要求で「〜せよ・〜しろ」となるとき（命令）',
  ],
  23: [
    '主語が三人称で「〜ないだろう」と打消の推量を表すとき',
    '主語が一人称で「〜まい・〜ないつもりだ」と打消の意志を表すとき',
    '「〜はずがない・〜ないに違いない」と打消当然を表すとき',
    '「〜しない方がよい・〜てはならない」と不適当・禁止を表すとき',
    '「〜できそうもない」と不可能を表すとき',
  ],
  24: [
    '「〜という話だ・〜そうだ」と人づてに聞いた内容を伝えているとき',
    '「音・声・聞こゆ」など聴覚の語を伴い「〜（する音・声）のようだ」と推定するとき',
  ],
  25: [
    '体言や連体形について「〜だ・〜である」と本質を断定するとき',
    '上に場所を表す名詞があり「（〜に）いる・ある」と所在・存在を表すとき',
  ],
  27: [
    '動作が完了し「〜た・〜てしまった」と結果を述べるとき',
    '状態が今も続いて「〜ている・〜てある」を表すとき（四段已然・サ変未然＋り）',
  ],
  28: [
    '「〜のようだ」と例えて比況するとき',
    '「〜のような・〜など」と具体的な例を挙げるとき',
  ],
};

export function getLocalJodoshiBoldMap(): Record<number, boolean[]> {
  try {
    const raw = localStorage.getItem(JODOSHI_BOLD_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveLocalJodoshiBoldFlags(id: number, meanings: JodoshiMeaningItem[]): void {
  if (!Number.isFinite(id) || id <= 0) return;
  try {
    const map = getLocalJodoshiBoldMap();
    const flags = meanings.map(m => Boolean(m.isBold));
    if (flags.some(Boolean)) {
      map[id] = flags;
    } else {
      delete map[id];
    }
    localStorage.setItem(JODOSHI_BOLD_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

export function getLocalJodoshiMeaningMnemonicMap(): Record<number, string[]> {
  try {
    const raw = localStorage.getItem(JODOSHI_MEANING_MNEMONIC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function saveLocalJodoshiMeaningMnemonics(id: number, meanings: JodoshiMeaningItem[]): void {
  if (!Number.isFinite(id) || id <= 0) return;
  try {
    const map = getLocalJodoshiMeaningMnemonicMap();
    const list = meanings.map(m => (m.mnemonic || '').trim());
    if (list.some(Boolean)) {
      map[id] = list;
    } else {
      delete map[id];
    }
    localStorage.setItem(JODOSHI_MEANING_MNEMONIC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function parseJodoshiMeaningTipsWithIndices(rawTips?: string): {
  positional: string[];
  byNumber: Record<string, string>;
} {
  const trimmed = (rawTips || '').trim();
  if (!trimmed) return { positional: [], byNumber: {} };

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return {
          positional: parsed.map(x => String(x || '').trim()),
          byNumber: {},
        };
      }
    } catch {
      // fall through
    }
  }

  const lines = trimmed
    .replace(/\r\n/g, '\n')
    .split(/\n+|\s*\/\s*/)
    .map(s => s.trim())
    .filter(Boolean);

  const byNumber: Record<string, string> = {};
  const positional: string[] = [];

  for (const line of lines) {
    const numMatch = line.match(/^([①②③④⑤⑥⑦⑧⑨⑩]|\d+\.)\s*(.*)$/);
    if (numMatch) {
      const cleaned = numMatch[2].trim();
      byNumber[numMatch[1]] = cleaned;
      positional.push(cleaned);
    } else {
      positional.push(line);
    }
  }

  return { positional, byNumber };
}

export function parseJodoshiMeaningTips(rawTips?: string): string[] {
  return parseJodoshiMeaningTipsWithIndices(rawTips).positional;
}

export function serializeJodoshiMeaningTips(meanings: JodoshiMeaningItem[]): string {
  const hasAny = meanings.some(m => (m.tip || '').trim().length > 0);
  if (!hasAny) return '';
  return meanings
    .map((m, idx) => {
      const num = m.number || JODOSHI_CIRCLED[idx] || `${idx + 1}.`;
      const tipText = (m.tip || '').replace(/\r?\n/g, ' ').replace(/\//g, '・').trim();
      return tipText ? `${num}${tipText}` : '';
    })
    .filter(Boolean)
    .join('/');
}

export function serializeJodoshiMeaningMnemonics(meanings: JodoshiMeaningItem[]): string {
  const hasAny = meanings.some(m => (m.mnemonic || '').trim().length > 0);
  if (!hasAny) return '';
  return meanings
    .map((m, idx) => {
      const num = m.number || JODOSHI_CIRCLED[idx] || `${idx + 1}.`;
      const text = (m.mnemonic || '').replace(/\r?\n/g, ' ').replace(/\//g, '・').trim();
      return text ? `${num}${text}` : '';
    })
    .filter(Boolean)
    .join('/');
}

export function serializeJodoshiMeanings(meanings: JodoshiMeaningItem[]): string {
  const valid = meanings.filter(m => m.label.trim().length > 0);
  if (valid.length === 0) return '';
  return valid
    .map((m, idx) => {
      const num = JODOSHI_CIRCLED[idx] || `${idx + 1}.`;
      const label = m.label.replace(/[*＊]+/g, '').replace(/\//g, '・').trim();
      const gloss = (m.gloss || '').replace(/[*＊]+/g, '').replace(/\//g, '・').trim();
      const body = gloss ? `${label}(${gloss})` : label;
      return m.isBold ? `${num}**${body}**` : `${num}${body}`;
    })
    .join('/');
}

export function parseJodoshiMeanings(
  raw: string,
  tipsRaw?: string,
  entryId?: number,
  meaningMnemonicsRaw?: string
): JodoshiMeaningItem[] {
  const parts = (raw || '')
    .replace(/\r\n/g, '\n')
    .split(/\n+|\s*\/\s*/)
    .map(p => p.trim())
    .filter(Boolean);

  const parsedTips = parseJodoshiMeaningTipsWithIndices(tipsRaw);
  const hasExplicitTipNumbers = Object.keys(parsedTips.byNumber).length > 0;
  const parsedMnemonics = parseJodoshiMeaningTipsWithIndices(meaningMnemonicsRaw);
  const hasExplicitMnemonicNumbers = Object.keys(parsedMnemonics.byNumber).length > 0;
  const localMnemonics = entryId ? getLocalJodoshiMeaningMnemonicMap()[entryId] : undefined;
  const localBoldFlags = entryId ? getLocalJodoshiBoldMap()[entryId] : undefined;
  const sheetHasBold = /\*\*|＊＊/.test(raw || '');

  const items = parts.map((part, idx) => {
    const isBoldFromMarkers = /\*\*|＊＊/.test(part);
    const cleaned = part.replace(/[*＊]+/g, '').trim();

    const normalized = /^[①②③④⑤⑥⑦⑧⑨⑩]/.test(cleaned)
      ? cleaned
      : `${JODOSHI_CIRCLED[idx] || `${idx + 1}.`}${cleaned}`;

    const m = normalized.match(/^([①②③④⑤⑥⑦⑧⑨⑩]|\d+\.)\s*([^()（）]+)(?:[(（]([^)）]*)[)）])?/);
    const number = m ? m[1] : JODOSHI_CIRCLED[idx] || `${idx + 1}.`;
    const label = m ? m[2].trim() : normalized;
    const gloss = m ? (m[3] || '').trim() : '';

    const defaultTip =
      entryId && DEFAULT_MEANING_TIPS_BY_ID[entryId]?.[idx]
        ? DEFAULT_MEANING_TIPS_BY_ID[entryId][idx]
        : '';

    const explicitTip = hasExplicitTipNumbers
      ? parsedTips.byNumber[number]
      : parsedTips.positional[idx];

    const tip =
      explicitTip !== undefined && explicitTip !== ''
        ? explicitTip
        : defaultTip;

    const explicitMnemonic = hasExplicitMnemonicNumbers
      ? parsedMnemonics.byNumber[number]
      : parsedMnemonics.positional[idx];

    const mnemonic =
      explicitMnemonic !== undefined && explicitMnemonic !== ''
        ? explicitMnemonic
        : (localMnemonics?.[idx] || '');

    const isBold = sheetHasBold
      ? isBoldFromMarkers
      : Boolean(isBoldFromMarkers || localBoldFlags?.[idx]);

    return {
      number,
      label,
      gloss,
      isBold,
      ...(tip ? { tip } : {}),
      ...(mnemonic ? { mnemonic } : {}),
    };
  });

  return items;
}

export function hasBoldJodoshiMeaning(entry: JodoshiEntry): boolean {
  return entry.meanings.some(m => Boolean(m.isBold));
}

/**
 * Parses a sentence containing `[underlined]` or `［underlined］` markers.
 * Example: `昨日まで咲け[り]し花も` -> { sentence: '昨日まで咲けりし花も', underlineText: 'り', underlineIndex: 6 }
 */
export function parseBracketedExampleSentence(raw: string): {
  sentence: string;
  underlineText: string;
  underlineIndex?: number;
} {
  const input = (raw || '').trim();
  if (!input) {
    return { sentence: '', underlineText: '' };
  }
  const match = input.match(/[\[［]([^\]］]+)[\]］]/);
  if (!match || match.index === undefined) {
    return { sentence: input, underlineText: '' };
  }
  const before = input.slice(0, match.index).replace(/[\[［\]］]/g, '');
  const inner = match[1].trim();
  const after = input.slice(match.index + match[0].length).replace(/[\[［\]］]/g, '');
  const sentence = `${before}${inner}${after}`;
  return {
    sentence,
    underlineText: inner,
    underlineIndex: before.length,
  };
}

/**
 * Formats an example sentence with `[...]` around the underlined span.
 */
export function formatBracketedExampleSentence(
  sentence: string,
  underlineText: string,
  underlineIndex?: number
): string {
  const clean = (sentence || '').trim();
  const target = (underlineText || '').trim();
  if (!clean || !target) return clean;
  if (/[\[［][^\]］]+[\]］]/.test(clean)) return clean;

  const idx =
    typeof underlineIndex === 'number' &&
    underlineIndex >= 0 &&
    clean.slice(underlineIndex, underlineIndex + target.length) === target
      ? underlineIndex
      : clean.indexOf(target);

  if (idx < 0) return clean;
  return `${clean.slice(0, idx)}[${target}]${clean.slice(idx + target.length)}`;
}

function createEntry(
  data: Omit<JodoshiEntry, 'meanings'>
): JodoshiEntry {
  return {
    ...data,
    meanings: parseJodoshiMeanings(data.meaningsRaw, undefined, data.id),
  };
}

export const JODOSHI_CONNECTION_GROUPS: JodoshiConnectionGroup[] = [
  '未然形',
  '連用形',
  '終止形',
  '体言・連体形',
  '体言',
  'その他',
];

export const JODOSHI_ENTRIES: JodoshiEntry[] = [
  createEntry({
    id: 1,
    word: 'る',
    connectionGroup: '未然形',
    kindGroupId: 'passive_respect_spontaneous_potential',
    kindGroupLabel: '受身・尊敬\n自発・可能',
    meaningsRaw:
      '①受身(〜れる、〜られる)/②尊敬(〜れる、〜られる、〜なさる、〜になる)/③自発(〈自然と〉〜なる、〜せずにはいられない)/④可能(〜できる)',
    conjugations: {
      mizen: 'れ',
      renyo: 'れ',
      shushi: 'る',
      rentai: 'るる',
      izen: 'るれ',
      meirei: 'れよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '四段・ナ変・ラ変動詞の未然形',
    mnemonic:
      '「る・らる」は四つの意味「ウ・ソ・ジ・カ（受身・尊敬・自発・可能）」！四段（しだん）・ナ変・ラ変には短い「る」がつく（「シ・ナ・ラに『る』」）',
    identificationTip:
      '下に打消・反語が来たら「可能」、心情語（思ふ・泣く・偲ぶ）なら「自発」、動作主が高貴なら「尊敬」、被害「〜に／〜より」があれば「受身」と判別！',
    examples: [
      {
        id: 'ru-1',
        sentence: '秋の夕べは、ふるさとぞ恋しく思ひやられける。',
        underlineText: 'れ',
        baseForm: 'る',
        contextMeaning: '自発',
        meaningAliases: ['自発'],
        conjugationForm: '連用形',
        translation: '秋の夕暮れには、故郷が自然と恋しく思いやられることだったよ。',
        source: '古文例',
        grammarNote: '「思ひやら（四段・未然形）＋れ（る・連用形）＋ける（過去・連体形）」。心情語「思ひやる」につくので「自発」。',
      },
      {
        id: 'ru-2',
        sentence: '悪しきことを言ひて、人に笑はるるは口惜し。',
        underlineText: 'るる',
        baseForm: 'る',
        contextMeaning: '受身',
        meaningAliases: ['受身', '受け身'],
        conjugationForm: '連体形',
        translation: 'よくないことを言って、他人に笑われるのは残念だ。',
        source: '古文例',
        grammarNote: '「笑は（四段・未然形）＋るる（る・連体形）」。「人に〜るる」の形なので「受身」。',
      },
      {
        id: 'ru-3',
        sentence: '雪深くて、馬も前へ進まれざりけり。',
        underlineText: 'れ',
        baseForm: 'る',
        contextMeaning: '可能',
        meaningAliases: ['可能'],
        conjugationForm: '未然形',
        translation: '雪が深くて、馬も前へ進むことができなかった。',
        source: '古文例',
        grammarNote: '「進ま（四段・未然形）＋れ（る・未然形）＋ざり（打消・連用形）」。下に打消「ざり」を伴うので「可能」。',
      },
      {
        id: 'ru-4',
        sentence: '大臣の書かるる文は、まことに見事なり。',
        underlineText: 'るる',
        baseForm: 'る',
        contextMeaning: '尊敬',
        meaningAliases: ['尊敬'],
        conjugationForm: '連体形',
        translation: '大臣がお書きになる手紙は、ほんとうに見事である。',
        source: '古文例',
        grammarNote: '主語「大臣」が高い身分の人物なので「尊敬」。「書か（四段・未然形）＋るる（連体形）」。',
      },
    ],
  }),
  createEntry({
    id: 2,
    word: 'らる',
    connectionGroup: '未然形',
    kindGroupId: 'passive_respect_spontaneous_potential',
    kindGroupLabel: '受身・尊敬\n自発・可能',
    meaningsRaw:
      '①受身(〜れる、〜られる)/②尊敬(〜れる、〜られる、〜なさる、〜になる)/③自発(〈自然と〉〜なる、〜せずにはいられない)/④可能(〜できる)',
    conjugations: {
      mizen: 'られ',
      renyo: 'られ',
      shushi: 'らる',
      rentai: 'らるる',
      izen: 'らるれ',
      meirei: 'られよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '四段・ナ変・ラ変以外の動詞の未然形',
    mnemonic:
      '「四・ナ・ラ」以外の動詞（上一段・上二段・下一段・下二段・カ変・サ変）の未然形につくのが「らる」！活用は下二段型（られ・られ・らる・らるる・らるれ・られよ）',
    identificationTip:
      '下二段動詞の「見らる」「せらる」など、直前が「四・ナ・ラ」以外の未然形なら「らる」。自発・可能に命令形はない点も頻出！',
    examples: [
      {
        id: 'raru-1',
        sentence: '静かなる夜には、過ぎにしことども思ひ出でらる。',
        underlineText: 'らる',
        baseForm: 'らる',
        contextMeaning: '自発',
        meaningAliases: ['自発'],
        conjugationForm: '終止形',
        translation: '静かな夜には、過去のいろいろなことが自然と想い出される。',
        source: '古文例',
        grammarNote: '「思ひ出で（下二段・未然形）＋らる（終止形）」。心情に関する動詞につき、文末なので「自発・終止形」。',
      },
      {
        id: 'raru-2',
        sentence: '人に姿を見られて、いと恥ずかし。',
        underlineText: 'られ',
        baseForm: 'らる',
        contextMeaning: '受身',
        meaningAliases: ['受身', '受け身'],
        conjugationForm: '連用形',
        translation: '他人に姿を見られて、とても恥ずかしい。',
        source: '古文例',
        grammarNote: '「見（上一段・未然形）＋られ（連用形）＋て」。「人に」を受けて被害・受け手を表す「受身」。',
      },
      {
        id: 'raru-3',
        sentence: '恐ろしくて、その方へは目も向けられず。',
        underlineText: 'られ',
        baseForm: 'らる',
        contextMeaning: '可能',
        meaningAliases: ['可能'],
        conjugationForm: '未然形',
        translation: '恐ろしくて、そちらの方へは目を向けることもできない。',
        source: '古文例',
        grammarNote: '「向け（下二段・未然形）＋られ（未然形）＋ず（打消）」。打消を伴うので「可能」。',
      },
    ],
  }),
  createEntry({
    id: 3,
    word: 'す',
    connectionGroup: '未然形',
    kindGroupId: 'causative_respect',
    kindGroupLabel: '使役・尊敬',
    meaningsRaw: '①使役(〜せる、〜させる)/②尊敬(お〜になる、〜なさる)',
    conjugations: {
      mizen: 'せ',
      renyo: 'せ',
      shushi: 'す',
      rentai: 'する',
      izen: 'すれ',
      meirei: 'せよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '四段・ナ変・ラ変動詞の未然形',
    mnemonic:
      '「す・さす・しむ」は「使役・尊敬」！直前が四段・ナ変・ラ変の未然形なら短い「す」。下に「たまふ」「おはします」等が伴えば最高敬語（尊敬）の目印！',
    identificationTip:
      '単独の「す」はほぼ「使役（〜に〜させる）」。「せ＋たまふ」「せ＋おはします」と敬語補助動詞を伴うときは「尊敬」！',
    examples: [
      {
        id: 'su-1',
        sentence: '主、従者に馬を引かす。',
        underlineText: 'す',
        baseForm: 'す',
        contextMeaning: '使役',
        meaningAliases: ['使役'],
        conjugationForm: '終止形',
        translation: '主人は、従者に馬を引かせる。',
        source: '古文例',
        grammarNote: '「引か（四段・未然形）＋す（終止形）」。敬語補助動詞を伴わず「従者に」があるので「使役」。',
      },
      {
        id: 'su-2',
        sentence: '帝、御殿にて和歌を詠ませたまふ。',
        underlineText: 'せ',
        baseForm: 'す',
        contextMeaning: '尊敬',
        meaningAliases: ['尊敬'],
        conjugationForm: '連用形',
        translation: '帝は、御殿で和歌をお詠みになる。',
        source: '古文例',
        grammarNote: '「詠ま（四段・未然形）＋せ（連用形）＋たまふ」。「せ＋たまふ」は二重敬語（最高敬語）で「尊敬」。',
      },
      {
        id: 'su-3',
        sentence: '急ぎこの書を写させよ。',
        underlineText: 'せよ',
        baseForm: 'す',
        contextMeaning: '使役',
        meaningAliases: ['使役'],
        conjugationForm: '命令形',
        translation: '急いでこの本を（誰かに）書き写させよ。',
        source: '古文例',
        grammarNote: '「写さ（四段・未然形）＋せよ（す・命令形）」。',
      },
    ],
  }),
  createEntry({
    id: 4,
    word: 'さす',
    connectionGroup: '未然形',
    kindGroupId: 'causative_respect',
    kindGroupLabel: '使役・尊敬',
    meaningsRaw: '①使役(〜せる、〜させる)/②尊敬(お〜になる、〜なさる)',
    conjugations: {
      mizen: 'させ',
      renyo: 'させ',
      shushi: 'さす',
      rentai: 'さする',
      izen: 'さすれ',
      meirei: 'させよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '四段・ナ変・ラ変以外の動詞の未然形',
    mnemonic:
      '「四・ナ・ラ」以外の動詞につく使役・尊敬が「さす」！活用は「させ・させ・さす・さする・さすれ・させよ」の下二段型',
    identificationTip:
      '直後に「たまふ」「おはします」が来たら「尊敬（お〜になる）」、使役の相手「〜に」があれば「使役（〜させる）」。',
    examples: [
      {
        id: 'sasu-1',
        sentence: '乳母に幼き姫君を育てさせて、都に上る。',
        underlineText: 'させ',
        baseForm: 'さす',
        contextMeaning: '使役',
        meaningAliases: ['使役'],
        conjugationForm: '連用形',
        translation: '乳母に幼い姫君を育てさせて、都へ上る。',
        source: '古文例',
        grammarNote: '「育て（下二段・未然形）＋させ（連用形）＋て」。動作の相手「乳母に」を伴う「使役」。',
      },
      {
        id: 'sasu-2',
        sentence: '中宮、御簾を上げさせたまひて、月を見たまふ。',
        underlineText: 'させ',
        baseForm: 'さす',
        contextMeaning: '尊敬',
        meaningAliases: ['尊敬'],
        conjugationForm: '連用形',
        translation: '中宮は、御簾をお上げになって、月をご覧になる。',
        source: '古文例',
        grammarNote: '「上げ（下二段・未然形）＋させ（連用形）＋たまひ」。「させ＋たまふ」で「尊敬」。',
      },
    ],
  }),
  createEntry({
    id: 5,
    word: 'しむ',
    connectionGroup: '未然形',
    kindGroupId: 'causative_respect',
    kindGroupLabel: '使役・尊敬',
    meaningsRaw: '①使役(〜せる、〜させる)/②尊敬(お〜になる、〜なさる)',
    conjugations: {
      mizen: 'しめ',
      renyo: 'しめ',
      shushi: 'しむ',
      rentai: 'しぬる',
      izen: 'しむれ',
      meirei: 'しめよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '漢文訓読・軍記物でよく出る「しむ」！どんな活用語の未然形にもつき、「しめ＋たまふ」なら尊敬、単独なら使役！',
    identificationTip:
      '「す・さす」と違って動詞以外（形容詞・形容動詞・助動詞）の未然形にも接続できるのがポイント。',
    examples: [
      {
        id: 'shimu-1',
        sentence: '大将、兵どもに城を守らしむ。',
        underlineText: 'しむ',
        baseForm: 'しむ',
        contextMeaning: '使役',
        meaningAliases: ['使役'],
        conjugationForm: '終止形',
        translation: '大将は、兵士たちに城を守らせる。',
        source: '軍記物語風例',
        grammarNote: '「守ら（四段・未然形）＋しむ（終止形）」。漢文訓読調で単独使用の「使役」。',
      },
      {
        id: 'shimu-2',
        sentence: '上皇、御堂に参りて祈らしめたまふ。',
        underlineText: 'しめ',
        baseForm: 'しむ',
        contextMeaning: '尊敬',
        meaningAliases: ['尊敬'],
        conjugationForm: '連用形',
        translation: '上皇は、御堂にお参りになってお祈りになる。',
        source: '古文例',
        grammarNote: '「祈ら（四段・未然形）＋しめ（連用形）＋たまふ」。「しめ＋たまふ」で最高敬語「尊敬」。',
      },
    ],
  }),
  createEntry({
    id: 6,
    word: 'ず',
    connectionGroup: '未然形',
    kindGroupId: 'negation',
    kindGroupLabel: '打消',
    meaningsRaw: '①打消(〜ない)',
    conjugations: {
      mizen: '(ず)/ざら',
      renyo: 'ず/ざり',
      shushi: 'ず/',
      rentai: 'ぬ/ざる',
      izen: 'ね/ざれ',
      meirei: '/ざれ',
    },
    conjugationType: '特殊型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '打消「ず」の本活用「（ず）・ず・ず・ぬ・ね・〇」と補助活用「ざら・ざり・〇・ざる・ざれ・ざれ」！下に助動詞が続くときは左列のラ変系「ざら・ざり・ざる・ざれ」を使う',
    identificationTip:
      '連体形「ぬ」は完了「ぬ（終止形・連用形接続）」と見分ける！直前が未然形なら打消「ず」、直前が連用形なら完了「ぬ」！',
    examples: [
      {
        id: 'zu-1',
        sentence: '人の心も知らぬ世の中こそはかなけれ。',
        underlineText: 'ぬ',
        baseForm: 'ず',
        contextMeaning: '打消',
        meaningAliases: ['打消', '打ち消し', '打消し'],
        conjugationForm: '連体形',
        translation: '人の気持ちも知らない（わからない）世の中ははかないものだ。',
        source: '古文例',
        grammarNote: '「知ら（四段・未然形）＋ぬ（打消「ず」の連体形）＋世の中（体言）」。未然形につく「ぬ」は打消「ず」の連体形！',
      },
      {
        id: 'zu-2',
        sentence: '待つ人いまだ来ず。',
        underlineText: 'ず',
        baseForm: 'ず',
        contextMeaning: '打消',
        meaningAliases: ['打消', '打ち消し', '打消し'],
        conjugationForm: '終止形',
        translation: '待っている人がまだ来ない。',
        source: '古文例',
        grammarNote: '「来（こ：カ変・未然形）＋ず（打消・終止形）」。',
      },
      {
        id: 'zu-3',
        sentence: '思ひしほどには寒からざりけり。',
        underlineText: 'ざり',
        baseForm: 'ず',
        contextMeaning: '打消',
        meaningAliases: ['打消', '打ち消し', '打消し'],
        conjugationForm: '連用形',
        translation: '思っていたほどには寒くなかったなあ。',
        source: '古文例',
        grammarNote: '「寒から（形容詞・未然形）＋ざり（ずの補助活用・連用形）＋けり（連用形接続）」。',
      },
      {
        id: 'zu-4',
        sentence: '声すれども、姿は見えねば心もとなし。',
        underlineText: 'ね',
        baseForm: 'ず',
        contextMeaning: '打消',
        meaningAliases: ['打消', '打ち消し', '打消し'],
        conjugationForm: '已然形',
        translation: '声はするけれど、姿は見えないので不安だ。',
        source: '古文例',
        grammarNote: '「見え（下二段・未然形）＋ね（打消「ず」の已然形）＋ば（接続助詞）」。',
      },
    ],
  }),
  createEntry({
    id: 7,
    word: 'む〈ん〉',
    connectionGroup: '未然形',
    kindGroupId: 'conjecture',
    kindGroupLabel: '推量',
    meaningsRaw:
      '①推量(〜だろう)/②意志(〜う、〜よう、〜つもりだ)/③適当・勧誘(〜がよい、〜てください)/④仮定、婉曲(〜としたら、〜ような)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'む〈ん〉',
      rentai: 'む〈ん〉',
      izen: 'め',
      meirei: '◯',
    },
    conjugationType: '四段型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '「む（ん）」の5意味「スイ・イ・テ・カ・エ（推量・意志・適当勧誘・仮定・婉曲）」！主語が1人称なら「意志」、2人称なら「適当・勧誘」、3人称なら「推量」、文中の連体形（む＋名詞）なら「仮定・婉曲」',
    identificationTip:
      '文末「む」＝推量・意志・勧誘、文中「む＋名詞／助詞（に・を・ば）」＝仮定・婉曲と位置で見分ける！',
    examples: [
      {
        id: 'mu-1',
        sentence: '今宵は空晴れて、月もいと明からむ。',
        underlineText: 'む',
        baseForm: 'む',
        baseFormAliases: ['む', 'ん', 'む〈ん〉'],
        contextMeaning: '推量',
        meaningAliases: ['推量'],
        conjugationForm: '終止形',
        translation: '今夜は空が晴れて、月もたいそう明るいだろう。',
        source: '古文例',
        grammarNote: '主語が3人称「月」＋文末なので「推量」の終止形。',
      },
      {
        id: 'mu-2',
        sentence: '我は都に帰りて、父母に仕へむ。',
        underlineText: 'む',
        baseForm: 'む',
        baseFormAliases: ['む', 'ん', 'む〈ん〉'],
        contextMeaning: '意志',
        meaningAliases: ['意志'],
        conjugationForm: '終止形',
        translation: '私は都に帰って、父母にお仕えしよう。',
        source: '古文例',
        grammarNote: '主語が1人称「我」＋文末なので「意志」の終止形。',
      },
      {
        id: 'mu-3',
        sentence: 'かくのごとき誠の心あらむ人は、いと頼もし。',
        underlineText: 'む',
        baseForm: 'む',
        baseFormAliases: ['む', 'ん', 'む〈ん〉'],
        contextMeaning: '婉曲',
        meaningAliases: ['婉曲', '仮定', '仮定・婉曲', '仮定、婉曲'],
        conjugationForm: '連体形',
        translation: 'このような誠実な心があるような人は、とても頼もしい。',
        source: '古文例',
        grammarNote: '「あら（ラ変・未然形）＋む（連体形）＋人（体言）」。連体修飾なので「婉曲（または仮定）」。',
      },
      {
        id: 'mu-4',
        sentence: 'さほど急がずとも、明日の朝こそ出でめ。',
        underlineText: 'め',
        baseForm: 'む',
        baseFormAliases: ['む', 'ん', 'む〈ん〉'],
        contextMeaning: '適当・勧誘',
        meaningAliases: ['適当', '勧誘', '適当・勧誘', '意志'],
        conjugationForm: '已然形',
        translation: 'そんなに急がなくても、明日の朝に出発するのがよい（しよう）。',
        source: '古文例',
        grammarNote: '係助詞「こそ」の結びで已然形「め」になる定番パターン！',
      },
    ],
  }),
  createEntry({
    id: 8,
    word: 'むず〈んず〉',
    connectionGroup: '未然形',
    kindGroupId: 'conjecture',
    kindGroupLabel: '推量',
    meaningsRaw:
      '①推量(〜だろう)/②意志(〜う、〜よう、〜つもりだ)/③適当・勧誘(〜がよい、〜てください)/④仮定、婉曲(〜としたら、〜ような)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'むず〈んず〉',
      rentai: 'むずる〈んずる〉',
      izen: 'むずれ〈んずれ〉',
      meirei: '◯',
    },
    conjugationType: 'サ変型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '「む＋と＋す」が縮まって「むず（んず）」！「〜とする＝〜だろう／〜するつもりだ」とサ変型（〇・〇・むず・むずる・むずれ・〇）に活用する',
    identificationTip:
      '活用はサ変型。「む」より話し言葉・会話文でよく使われ、推量・意志の意味が中心。',
    examples: [
      {
        id: 'muzu-1',
        sentence: 'この雨、やがて晴れむず。',
        underlineText: 'むず',
        baseForm: 'むず',
        baseFormAliases: ['むず', 'んず', 'むず〈んず〉'],
        contextMeaning: '推量',
        meaningAliases: ['推量'],
        conjugationForm: '終止形',
        translation: 'この雨は、まもなく晴れるだろう。',
        source: '古文例',
        grammarNote: '「晴れ（下二段・未然形）＋むず（終止形）」。文末で自然現象を推量する「推量」。',
      },
      {
        id: 'muzu-2',
        sentence: '敵の陣へ攻め入らんずる勢ひなり。',
        underlineText: 'んずる',
        baseForm: 'むず',
        baseFormAliases: ['むず', 'んず', 'むず〈んず〉'],
        contextMeaning: '意志',
        meaningAliases: ['意志', '推量', '婉曲'],
        conjugationForm: '連体形',
        translation: '敵の陣営へ攻め入ろうとする勢いである。',
        source: '平家物語風例',
        grammarNote: '「入ら（四段・未然形）＋んずる（むずの連体形）＋勢ひ（体言）」。サ変型の連体形「〜んずる」。',
      },
    ],
  }),
  createEntry({
    id: 9,
    word: 'まし',
    connectionGroup: '未然形',
    kindGroupId: 'conjecture',
    kindGroupLabel: '推量',
    meaningsRaw:
      '①反実仮想(もしも〜としたら〜だろうに)/②ためらいの意志・実現不可能な希望(〜しようかしら・できれば、〜ならよかったのに)',
    conjugations: {
      mizen: 'ましか/(ませ)',
      renyo: '◯',
      shushi: 'まし',
      rentai: 'まし',
      izen: 'ましか',
      meirei: '◯',
    },
    conjugationType: '特殊型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '「〜せば（ましかば）…まし」＝もし〜だったなら、〜だろうに（反実仮想）！疑問語「なにを〜まし」と来たら「ためらいの意志（〜しようかしら）」！',
    identificationTip:
      '活用が特殊「ましか（ませ）・〇・まし・まし・ましか・〇」。形容詞の「〜まし（うらやまし等）」と混同注意！',
    examples: [
      {
        id: 'mashi-1',
        sentence: '世の中にたえて桜のなかりせば春の心はのどけからまし',
        underlineText: 'まし',
        baseForm: 'まし',
        contextMeaning: '反実仮想',
        meaningAliases: ['反実仮想'],
        conjugationForm: '終止形',
        translation: 'もしこの世の中にまったく桜がなかったならば、春の人の心はのどかであるだろうに。',
        source: '古今和歌集',
        grammarNote: '「〜せば…まし」の呼応で事実と反対のことを仮定する「反実仮想」。「のどけから（形容動詞未然形）＋まし（終止形）」。',
      },
      {
        id: 'mashi-2',
        sentence: 'その折に君が来ましかば、共に月を見ましを。',
        underlineText: 'ましか',
        baseForm: 'まし',
        contextMeaning: '反実仮想',
        meaningAliases: ['反実仮想'],
        conjugationForm: '未然形',
        translation: 'あのときあなたが来ていたならば、いっしょに月を見たであろうに。',
        source: '古文例',
        grammarNote: '「来（こ・カ変未然形）＋ましか（まし・未然形）＋ば」。「ましかば…まし」は「未然形＋ば」による反実仮想。',
      },
      {
        id: 'mashi-3',
        sentence: 'いづれの道にか行かましと思ひわづらふ。',
        underlineText: 'まし',
        baseForm: 'まし',
        contextMeaning: 'ためらいの意志',
        meaningAliases: ['ためらいの意志', '意志', '実現不可能な希望'],
        conjugationForm: '連体形',
        translation: 'どの道を行こうかしらと思い悩む。',
        source: '古文例',
        grammarNote: '疑問語「いづれの」＋係助詞「か」の結びとなる「まし（連体形）」は「ためらいの意志（〜しようかしら）」。',
      },
    ],
  }),
  createEntry({
    id: 10,
    word: 'じ',
    connectionGroup: '未然形',
    kindGroupId: 'negative_conjecture',
    kindGroupLabel: '打消推量',
    meaningsRaw: '①打消推量(〜ないだろう、〜まい)/②打消意志(〜ないつもりだ、〜まい)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'じ',
      rentai: 'じ',
      izen: 'じ',
      meirei: '◯',
    },
    conjugationType: '無変化型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '「む」の打消バージョンが「じ」！活用は形が変わらない無変化型（〇・〇・じ・じ・じ・〇）。1人称なら「打消意志」、その他は「打消推量」',
    identificationTip:
      '「まじ」と違い婉曲や不可能はなく、「打消推量」「打消意志」の2つに絞って訳せばOK！',
    examples: [
      {
        id: 'ji-1',
        sentence: 'かかる山深き里には、人も訪れじ。',
        underlineText: 'じ',
        baseForm: 'じ',
        contextMeaning: '打消推量',
        meaningAliases: ['打消推量', '打ち消し推量'],
        conjugationForm: '終止形',
        translation: 'このような山深い里には、誰も訪れないだろう。',
        source: '古文例',
        grammarNote: '主語が3人称「人」なので「打消推量」の終止形。無変化型。',
      },
      {
        id: 'ji-2',
        sentence: '二度とかかる過ちは繰り返さじと誓ふ。',
        underlineText: 'じ',
        baseForm: 'じ',
        contextMeaning: '打消意志',
        meaningAliases: ['打消意志', '打ち消し意志'],
        conjugationForm: '終止形',
        translation: '二度とこのような過ちは繰り返すまい（繰り返さないつもりだ）と誓う。',
        source: '古文例',
        grammarNote: '話し手自身の決意を表すので「打消意志」。「繰り返さ（四段・未然形）＋じ（終止形）」。',
      },
    ],
  }),
  createEntry({
    id: 11,
    word: 'まほし',
    connectionGroup: '未然形',
    kindGroupId: 'desire',
    kindGroupLabel: '希望',
    meaningsRaw: '①希望(〜たい)',
    conjugations: {
      mizen: '(まほしく)/まほしから',
      renyo: 'まほしく/まほしから',
      shushi: 'まほし/',
      rentai: 'まほしき/まほしかる',
      izen: 'まほしかれ/',
      meirei: '◯',
    },
    conjugationType: '形容詞型',
    connectionDetail: '活用語の未然形',
    mnemonic:
      '「ま（むの未然）＋ほし（欲しい）」＝「〜たい（希望）」！平安時代の希望の代表で、ク活用の形容詞型（く・かり型）',
    identificationTip:
      '未然形接続＝「まほし」、連用形接続＝「たし」（鎌倉以降に多い）と接続の違いも押さえよう！',
    examples: [
      {
        id: 'mahoshi-1',
        sentence: '今一度、かの君の御声を聞かまほし。',
        underlineText: 'まほし',
        baseForm: 'まほし',
        contextMeaning: '希望',
        meaningAliases: ['希望'],
        conjugationForm: '終止形',
        translation: 'もう一度、あの方のお声を聞きたい。',
        source: '古文例',
        grammarNote: '「聞か（四段・未然形）＋まほし（終止形）」。未然形につく希望の助動詞。',
      },
      {
        id: 'mahoshi-2',
        sentence: '都にて見まほしきもの、いと多かり。',
        underlineText: 'まほしき',
        baseForm: 'まほし',
        contextMeaning: '希望',
        meaningAliases: ['希望'],
        conjugationForm: '連体形',
        translation: '都で見たいものが、たいそう多い。',
        source: '古文例',
        grammarNote: '「見（上一段・未然形）＋まほしき（連体形）＋もの（体言）」。形容詞型連体形。',
      },
    ],
  }),
  createEntry({
    id: 12,
    word: 'き',
    connectionGroup: '連用形',
    kindGroupId: 'past',
    kindGroupLabel: '過去',
    meaningsRaw: '①過去(〜た)',
    conjugations: {
      mizen: '(せ)',
      renyo: '◯',
      shushi: 'き',
      rentai: 'し',
      izen: 'しか',
      meirei: '◯',
    },
    conjugationType: '特殊型',
    connectionDetail: '活用語の連用形(カ変・サ変には特殊)',
    mnemonic:
      '直接体験の過去「き」は「（せ）・〇・き・し・しか・〇」！「カ変未然こ＋し・しか」「サ変未然せ＋き・連用し＋し・しか」の「コシ・キシカ」が最重要！',
    identificationTip:
      'サ変の「し」＋過去の「し」で「せし（した）」、カ変は「来（こ）し（来た）」「来（き）しか（来たところ）」と接続が特殊。',
    examples: [
      {
        id: 'ki-1',
        sentence: '去年、吉野の山にて見し花を忘れず。',
        underlineText: 'し',
        baseForm: 'き',
        contextMeaning: '過去',
        meaningAliases: ['過去'],
        conjugationForm: '連体形',
        translation: '去年、吉野の山で見た桜の花を忘れない。',
        source: '古文例',
        grammarNote: '「見（上一段・連用形）＋し（き・連体形）＋花（体言）」。直接体験の過去。',
      },
      {
        id: 'ki-2',
        sentence: '昨日、都なる友のもとへ参りき。',
        underlineText: 'き',
        baseForm: 'き',
        contextMeaning: '過去',
        meaningAliases: ['過去'],
        conjugationForm: '終止形',
        translation: '昨日、親しい友人のところへ行った。',
        source: '古文例',
        grammarNote: '「行き（四段・連用形）＋き（終止形）」。',
      },
      {
        id: 'ki-3',
        sentence: '都へ帰りしかば、人々みな喜びあへり。',
        underlineText: 'しか',
        baseForm: 'き',
        contextMeaning: '過去',
        meaningAliases: ['過去'],
        conjugationForm: '已然形',
        translation: '都へ帰ったので、人々はみな喜びあった。',
        source: '古文例',
        grammarNote: '「帰り（四段・連用形）＋しか（き・已然形）＋ば（確定条件）」。',
      },
    ],
  }),
  createEntry({
    id: 13,
    word: 'けり',
    connectionGroup: '連用形',
    kindGroupId: 'past_exclamation',
    kindGroupLabel: '過去・詠嘆',
    meaningsRaw: '①過去(〜た、〜たそうだ)/②詠嘆(〜たなあ、〜ことよ)',
    conjugations: {
      mizen: '(けら)',
      renyo: '◯',
      shushi: 'けり',
      rentai: 'ける',
      izen: 'けれ',
      meirei: '◯',
    },
    conjugationType: 'ラ変型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '語りや伝聞の過去「けり」＝「（けら）・〇・けり・ける・けれ・〇」（ラ変型）！和歌・会話文の「〜けり／〜けるかな」は「詠嘆（〜だなあ）」！',
    identificationTip:
      '物語の地の文は「過去（〜た）」、和歌や感動した会話文なら「詠嘆（〜だなあ・〜ことよ）」で訳し分ける。',
    examples: [
      {
        id: 'keri-1',
        sentence: '昔、男ありけり。',
        underlineText: 'けり',
        baseForm: 'けり',
        contextMeaning: '過去',
        meaningAliases: ['過去'],
        conjugationForm: '終止形',
        translation: '昔、ある男がいた（ということだ）。',
        source: '伊勢物語',
        grammarNote: '物語冒頭の定番。「あり（ラ変・連用形）＋けり（過去・終止形）」。',
      },
      {
        id: 'keri-2',
        sentence: '久方の光のうちに、早くも秋になりにけるかな。',
        underlineText: 'ける',
        baseForm: 'けり',
        contextMeaning: '詠嘆',
        meaningAliases: ['詠嘆', '過去'],
        conjugationForm: '連体形',
        translation: '柔らかな光のうちに、もう秋になってしまったことだなあ。',
        source: '和歌風例',
        grammarNote: '終助詞「かな」に続く連体形「ける」は「詠嘆（〜だなあ・〜ことよ）」！',
      },
    ],
  }),
  createEntry({
    id: 14,
    word: 'つ',
    connectionGroup: '連用形',
    kindGroupId: 'completion',
    kindGroupLabel: '完了・強意',
    meaningsRaw:
      '①完了(〜た、〜てしまう、〜てしまった)/②強意(きっと〜、たしかに〜、〜てしまう)/③並列(〜たり〜たり)',
    conjugations: {
      mizen: 'て',
      renyo: 'て',
      shushi: 'つ',
      rentai: 'つる',
      izen: 'つれ',
      meirei: 'てよ',
    },
    conjugationType: '下二段型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '完了「つ」は「て・て・つ・つる・つれ・てよ」の下二段型！「てむ・てまし・てべし」のように下に推量「む・べし」が来たら「強意（きっと〜）」！',
    identificationTip:
      '「〜つ〜つ」と対句で並べば「並列（〜たり〜たり）」、直後に推量・意志の助動詞があれば「強意（きっと〜）」。',
    examples: [
      {
        id: 'tsu-1',
        sentence: '今日の日記を書き終へつ。',
        underlineText: 'つ',
        baseForm: 'つ',
        contextMeaning: '完了',
        meaningAliases: ['完了'],
        conjugationForm: '終止形',
        translation: '今日の日記を書き終えてしまった。',
        source: '古文例',
        grammarNote: '「書き終へ（下二段・連用形）＋つ（完了・終止形）」。意志的動作の完了を表す。',
      },
      {
        id: 'tsu-2',
        sentence: 'かく待たば、ほどなく帰りてむ。',
        underlineText: 'て',
        baseForm: 'つ',
        contextMeaning: '強意',
        meaningAliases: ['強意', '完了'],
        conjugationForm: '未然形',
        translation: 'このように待っていたら、きっとそのうち帰ってくるだろう。',
        source: '古文例',
        grammarNote: '「て（つ・未然形）＋む（推量）」。下に推量「む・べし」などが続くと「強意（きっと〜）」。',
      },
      {
        id: 'tsu-3',
        sentence: '先ほど見つけつる文を取り出す。',
        underlineText: 'つる',
        baseForm: 'つ',
        contextMeaning: '完了',
        meaningAliases: ['完了'],
        conjugationForm: '連体形',
        translation: 'さきほど見つけた手紙を取り出す。',
        source: '古文例',
        grammarNote: '「見つけ（下二段・連用形）＋つる（つ・連体形）＋文（体言）」。',
      },
    ],
  }),
  createEntry({
    id: 15,
    word: 'ぬ',
    connectionGroup: '連用形',
    kindGroupId: 'completion',
    kindGroupLabel: '完了・強意',
    meaningsRaw:
      '①完了(〜た、〜てしまう、〜てしまった)/②強意(きっと〜、たしかに〜、〜てしまう)/③並列(〜たり〜たり)',
    conjugations: {
      mizen: 'な',
      renyo: 'に',
      shushi: 'ぬ',
      rentai: 'ぬる',
      izen: 'ぬれ',
      meirei: 'ね',
    },
    conjugationType: 'ナ変型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '完了「ぬ」は「な・に・ぬ・ぬる・ぬれ・ね」のナ変型！「なむ・ぬべし」のように推量系が続けば「強意（きっと〜）」！',
    identificationTip:
      '直前が「連用形」なら完了「ぬ」（未然形なら打消「ず」の連体形）。「なむ」は未然形接続なら願望終助詞、連用形接続なら強意「な」＋推量「む」！',
    examples: [
      {
        id: 'nu-1',
        sentence: '花の色はうつりにけりないたづらに',
        underlineText: 'に',
        underlineIndex: 7,
        baseForm: 'ぬ',
        contextMeaning: '完了',
        meaningAliases: ['完了'],
        conjugationForm: '連用形',
        translation: '桜の花の色はむなしくあせてしまったことだなあ。',
        source: '古今和歌集（小野小町）',
        grammarNote: '「うつり（四段・連用形）＋に（完了「ぬ」の連用形）＋けり（過去・詠嘆）」。直前が連用形なら完了「ぬ」！',
      },
      {
        id: 'nu-2',
        sentence: 'この道を行かば、やがて都に着きなむ。',
        underlineText: 'な',
        baseForm: 'ぬ',
        contextMeaning: '強意',
        meaningAliases: ['強意', '完了'],
        conjugationForm: '未然形',
        translation: 'この道を行けば、まもなくきっと都に着くだろう。',
        source: '古文例',
        grammarNote: '「着き（四段・連用形）＋な（ぬ・未然形）＋む（推量）」。「連用形＋な＋む」は強意＋推量（きっと〜だろう）！',
      },
      {
        id: 'nu-3',
        sentence: '日も暮れぬ。急ぎ宿を求めむ。',
        underlineText: 'ぬ',
        baseForm: 'ぬ',
        contextMeaning: '完了',
        meaningAliases: ['完了'],
        conjugationForm: '終止形',
        translation: '日も暮れてしまった。急いで宿を探そう。',
        source: '古文例',
        grammarNote: '「暮れ（下二段・連用形）＋ぬ（完了・終止形）」。直前が連用形なので打消「ず」ではなく完了「ぬ」。',
      },
    ],
  }),
  createEntry({
    id: 16,
    word: 'たり',
    connectionGroup: '連用形',
    kindGroupId: 'completion_continuation',
    kindGroupLabel: '完了・存続',
    meaningsRaw: '①完了(〜た、〜てしまった)/②存続(〜ている、〜てある)',
    conjugations: {
      mizen: 'たら',
      renyo: 'たり',
      shushi: 'たり',
      rentai: 'たる',
      izen: 'たれ',
      meirei: '(たれ)',
    },
    conjugationType: 'ラ変型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '「て＋あり」＝「たり」！連用形接続は「完了・存続（〜た／〜ている）」（体言接続の「たり」＝断定と混同しないよう接続で一発判別！）',
    identificationTip:
      '直前が連用形（動詞・助動詞）なら「完了・存続」、直前が名詞（体言）なら「断定」の「たり」。',
    examples: [
      {
        id: 'tari-kanryo-1',
        sentence: '庭に咲きたる桜、まことに美し。',
        underlineText: 'たる',
        baseForm: 'たり',
        contextMeaning: '存続',
        meaningAliases: ['存続', '完了', '完了・存続'],
        conjugationForm: '連体形',
        translation: '庭に咲いている桜は、ほんとうに美しい。',
        source: '古文例',
        grammarNote: '「咲き（四段・連用形）＋たる（たり・連体形）＋桜」。連体形で状態を続けるときは「存続（〜ている）」になりやすい。',
      },
      {
        id: 'tari-kanryo-2',
        sentence: '使ひの者、ただいま都より帰りたり。',
        underlineText: 'たり',
        baseForm: 'たり',
        contextMeaning: '完了',
        meaningAliases: ['完了', '存続', '完了・存続'],
        conjugationForm: '終止形',
        translation: '使いの者が、たったいま都から帰ってきた。',
        source: '古文例',
        grammarNote: '「帰り（四段・連用形）＋たり（終止形）」。直前が動詞の連用形なので完了・存続の「たり」。',
      },
    ],
  }),
  createEntry({
    id: 17,
    word: 'けむ〈けん〉',
    connectionGroup: '連用形',
    kindGroupId: 'past_conjecture',
    kindGroupLabel: '過去推量',
    meaningsRaw:
      '①過去推量(〜ただろう)/②過去の原因推量(〈どうして〉〜たのだろう、〜からだったのだろう)/③過去の伝聞・婉曲(〜たとかいう、〜たような)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'けむ〈けん〉',
      rentai: 'けむ〈けん〉',
      izen: 'けめ',
      meirei: '◯',
    },
    conjugationType: '四段型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '過去「き（け）」＋推量「む」＝「けむ（過去推量）」！連用形に接続し、「む」と同じく疑問語と組めば「過去の原因推量」、名詞の前なら「過去の伝聞・婉曲」！',
    identificationTip:
      '現在推量「らむ」（終止形接続）と対にして、「連用形＋けむ＝過去」「終止形＋らむ＝現在」と覚えよう。',
    examples: [
      {
        id: 'kemu-1',
        sentence: '昔の人も、同じ月を眺めけむ。',
        underlineText: 'けむ',
        baseForm: 'けむ',
        baseFormAliases: ['けむ', 'けん', 'けむ〈けん〉'],
        contextMeaning: '過去推量',
        meaningAliases: ['過去推量'],
        conjugationForm: '終止形',
        translation: '昔の人も、同じ月を眺めたのだろう。',
        source: '古文例',
        grammarNote: '「眺め（下二段・連用形）＋けむ（終止形）」。過去の出来事を想像する「過去推量」。',
      },
      {
        id: 'kemu-2',
        sentence: 'いかなるゆゑに、かかる山里に住みけむ。',
        underlineText: 'けむ',
        baseForm: 'けむ',
        baseFormAliases: ['けむ', 'けん', 'けむ〈けん〉'],
        contextMeaning: '過去の原因推量',
        meaningAliases: ['過去の原因推量', '原因推量', '過去推量'],
        conjugationForm: '連体形',
        translation: 'どのような理由で、このような山里に住んでいたのだろうか。',
        source: '古文例',
        grammarNote: '疑問語「いかなる」を受けているので、結びは連体形＋「過去の原因推量」。',
      },
    ],
  }),
  createEntry({
    id: 18,
    word: 'たし',
    connectionGroup: '連用形',
    kindGroupId: 'desire_renyo',
    kindGroupLabel: '希望',
    meaningsRaw: '①希望(〜たい)',
    conjugations: {
      mizen: '(たく)/たから',
      renyo: 'たく/たかり',
      shushi: 'たし/',
      rentai: 'たき/たかる',
      izen: 'たけれ/',
      meirei: '◯',
    },
    conjugationType: '形容詞型',
    connectionDetail: '活用語の連用形',
    mnemonic:
      '現代の「〜たい」のもと「たし」！活用語の連用形につき、形容詞型（く・かり型）。同じ希望でも「まほし」は未然形、「たし」は連用形接続！',
    identificationTip:
      '「〜たう（連用形ウ音便）」の形で出てくることも多い。中世以降（徒然草・平家物語など）の定番助動詞。',
    examples: [
      {
        id: 'tashi-1',
        sentence: '今宵は静かに月を見たし。',
        underlineText: 'たし',
        baseForm: 'たし',
        contextMeaning: '希望',
        meaningAliases: ['希望'],
        conjugationForm: '終止形',
        translation: '今夜は静かに月を見たい。',
        source: '古文例',
        grammarNote: '「見（上一段・連用形）＋たし（希望・終止形）」。連用形接続の希望。',
      },
      {
        id: 'tashi-2',
        sentence: '都へ帰りたき心のみ深し。',
        underlineText: 'たき',
        baseForm: 'たし',
        contextMeaning: '希望',
        meaningAliases: ['希望'],
        conjugationForm: '連体形',
        translation: '都へ帰りたい気持ちばかりが深い。',
        source: '古文例',
        grammarNote: '「帰り（四段・連用形）＋たき（連体形）＋心（体言）」。',
      },
    ],
  }),
  createEntry({
    id: 19,
    word: 'らむ〈らん〉',
    connectionGroup: '終止形',
    kindGroupId: 'present_conjecture',
    kindGroupLabel: '現在推量',
    meaningsRaw:
      '①現在推量(今ごろは〜ているだろう)/②現在の原因推量(〈どうして〉〜ているのだろう、〜からなのだろう)/③伝聞・婉曲(〜という、〜そうだ、〜ような)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'らむ〈らん〉',
      rentai: 'らむ〈らん〉',
      izen: 'らめ',
      meirei: '◯',
    },
    conjugationType: '四段型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '「らむ」は【今・目の前にないこと】を推量する「現在推量（今ごろ〜ているだろう）」！疑問語（など・いかで等）と結べば「現在の原因推量」',
    identificationTip:
      '接続が「終止形（ラ変は連体形）」！同じ韻の「けむ（過去）」と「らむ（現在）」を比較して確実に区別しよう。',
    examples: [
      {
        id: 'ramu-1',
        sentence: '今ごろは、ふるさとにも桜咲くらむ。',
        underlineText: 'らむ',
        baseForm: 'らむ',
        baseFormAliases: ['らむ', 'らん', 'らむ〈らん〉'],
        contextMeaning: '現在推量',
        meaningAliases: ['現在推量'],
        conjugationForm: '終止形',
        translation: '今ごろは、遠くの故郷でも桜が咲いているだろう。',
        source: '古文例',
        grammarNote: '「咲く（四段・終止形）＋らむ（現在推量・終止形）」。離れた場所の今の様子を推量。',
      },
      {
        id: 'ramu-2',
        sentence: '久方の光のどけき春の日にしづ心なく花の散るらむ',
        underlineText: 'らむ',
        baseForm: 'らむ',
        baseFormAliases: ['らむ', 'らん', 'らむ〈らん〉'],
        contextMeaning: '現在の原因推量',
        meaningAliases: ['現在の原因推量', '原因推量', '現在推量'],
        conjugationForm: '連体形',
        translation: '日がのどかに射す春の日に、どうして落ち着いた心もなく桜の花が散っているのだろうか。',
        source: '古今和歌集（紀友則）',
        grammarNote: '「どうして〜散っているのだろう」と眼前の事実の原因を推量する「現在の原因推量」（疑問語省略の連体形止め）。',
      },
    ],
  }),
  createEntry({
    id: 20,
    word: 'らし',
    connectionGroup: '終止形',
    kindGroupId: 'presumption',
    kindGroupLabel: '推定',
    meaningsRaw: '①推定(〜らしい、〜にちがいない)',
    conjugations: {
      mizen: '◯',
      renyo: '◯',
      shushi: 'らし',
      rentai: 'らし',
      izen: 'らし',
      meirei: '◯',
    },
    conjugationType: '無変化型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '根拠のある「推定」の「らし」＝形が変わらない無変化型（〇・〇・らし・らし・らし・〇）！「〜けらし（ける＋らし）」の短縮形で和歌に頻出',
    identificationTip:
      '同じ推定でも根拠がはっきりしているときに使う「〜らしい・〜にちがいない」。',
    examples: [
      {
        id: 'rashi-1',
        sentence: '山の端もかすみわたれば、春は来ぬらし。',
        underlineText: 'らし',
        baseForm: 'らし',
        contextMeaning: '推定',
        meaningAliases: ['推定'],
        conjugationForm: '終止形',
        translation: '山の稜線も一面に霞んでいるので、春が来たらしい（来たにちがいない）。',
        source: '古文例',
        grammarNote: '「来ぬ（終止形）＋らし（推定・終止形）」。「かすみわたれば」を根拠にした推定。',
      },
      {
        id: 'rashi-2',
        sentence: '空の曇れるを見れば、雨ぞ降るらし。',
        underlineText: 'らし',
        baseForm: 'らし',
        contextMeaning: '推定',
        meaningAliases: ['推定'],
        conjugationForm: '連体形',
        translation: '空が曇っているのを見ると、雨が降るらしい。',
        source: '古文例',
        grammarNote: '係助詞「ぞ」の結びで連体形「らし」。無変化型なので終止形・連体形・已然形が同形。',
      },
    ],
  }),
  createEntry({
    id: 21,
    word: 'めり',
    connectionGroup: '終止形',
    kindGroupId: 'presumption_euphemism',
    kindGroupLabel: '推定・婉曲',
    meaningsRaw:
      '①推定(〈見たところ〉〜ようだ、〜と見える)/②婉曲(〜ようだ、〜ように思われる)',
    conjugations: {
      mizen: '◯',
      renyo: '(めり)',
      shushi: 'めり',
      rentai: 'ぬる',
      izen: 'めれ',
      meirei: '◯',
    },
    conjugationType: 'ラ変型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '「目（め）＋あり」＝目に見える！「視覚的な推定・婉曲（見たところ〜ようだ）」の「めり」！（聞く「なり」と「目＝めり／耳＝なり」でペア暗記）',
    identificationTip:
      '直前が撥音便・省略（「あんめり」＝あるめり等）になることもある。視覚の根拠なら「めり」！',
    examples: [
      {
        id: 'meri-1',
        sentence: '人々の急ぎ集まるを見れば、事始まりぬめり。',
        underlineText: 'めり',
        baseForm: 'めり',
        contextMeaning: '推定',
        meaningAliases: ['推定', '婉曲'],
        conjugationForm: '終止形',
        translation: '人々が急いで集まるのを見ると、儀式が始まったようだ（と見える）。',
        source: '古文例',
        grammarNote: '「始まりぬ（終止形）＋めり（推定・終止形）」。「見れば」＝視覚的根拠が「めり」の合図。',
      },
      {
        id: 'meri-2',
        sentence: 'かく言へばこそ、心も通ふめれ。',
        underlineText: 'めれ',
        baseForm: 'めり',
        contextMeaning: '婉曲',
        meaningAliases: ['婉曲', '推定'],
        conjugationForm: '已然形',
        translation: 'このように言うからこそ、心も通い合うように思われるのだ。',
        source: '古文例',
        grammarNote: '「通ふ（四段・終止形）＋めれ（めり・已然形）」。係助詞「こそ」の結び。',
      },
    ],
  }),
  createEntry({
    id: 22,
    word: 'べし',
    connectionGroup: '終止形',
    kindGroupId: 'beshi_maji',
    kindGroupLabel: '推量・意志・当然\n適当・可能・命令',
    meaningsRaw:
      '①推量(〜だろう、〜そうだ、〜ようだ)/②意志(〜う、〜よう、〜つもりだ)/③当然・義務(〜はずだ、〜ければならない)/④適当・勧誘(〜がよい)/⑤可能(〜ことができる)/⑥命令(〜せよ)',
    conjugations: {
      mizen: '(べく)/べから',
      renyo: 'べく/(べかり)',
      shushi: 'べし/',
      rentai: 'べき/べかる',
      izen: 'べけれ/',
      meirei: '◯',
    },
    conjugationType: '形容詞型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '超重要「べし」の6意味「スイ・イ・ト・テ・カ・メ（推量・意志・当然・適当・可能・命令）」！形容詞ク活用型「べく（べから）・べく（べかり）・べし・べき（べかる）・べけれ・〇」',
    identificationTip:
      '1人称なら「意志」、2人称なら「適当・命令」、打消を伴えば「可能（〜できそうもない）」になりやすい！',
    examples: [
      {
        id: 'beshi-1',
        sentence: '人はみな、老いを迎ふべきものなり。',
        underlineText: 'べき',
        baseForm: 'べし',
        contextMeaning: '当然',
        meaningAliases: ['当然', '義務', '当然・義務'],
        conjugationForm: '連体形',
        translation: '人はみな、老いを迎えるはずのもの（避けられないもの）である。',
        source: '古文例',
        grammarNote: '「迎ふ（下二段・終止形）＋べき（べし・連体形）＋もの」。道理・必然を述べる「当然」。',
      },
      {
        id: 'beshi-2',
        sentence: '空の色暗ければ、今にも雪降るべし。',
        underlineText: 'べし',
        baseForm: 'べし',
        contextMeaning: '推量',
        meaningAliases: ['推量'],
        conjugationForm: '終止形',
        translation: '空の様子が暗いので、今にも雪が降るだろう。',
        source: '古文例',
        grammarNote: '「降る（四段・終止形）＋べし（推量・終止形）」。確実性の高い推量。',
      },
      {
        id: 'beshi-3',
        sentence: 'この山道は険しくて、たやすく越ゆべからず。',
        underlineText: 'べから',
        baseForm: 'べし',
        contextMeaning: '可能',
        meaningAliases: ['可能', '不可能'],
        conjugationForm: '未然形',
        translation: 'この山道は険しくて、たやすく越えることができない。',
        source: '古文例',
        grammarNote: '「越ゆ（下二段・終止形）＋べから（べしの補助活用・未然形）＋ず（打消）」。打消を伴うと「可能」。',
      },
      {
        id: 'beshi-4',
        sentence: '若き折に、よく学びおくべし。',
        underlineText: 'べし',
        baseForm: 'べし',
        contextMeaning: '適当',
        meaningAliases: ['適当', '勧誘', '適当・勧誘', '当然'],
        conjugationForm: '終止形',
        translation: '若いうちに、よく学んでおくのがよい。',
        source: '古文例',
        grammarNote: '「おく（四段・終止形）＋べし（適当・終止形）」。相手へのアドバイス・推奨を表す「適当」。',
      },
    ],
  }),
  createEntry({
    id: 23,
    word: 'まじ',
    connectionGroup: '終止形',
    kindGroupId: 'beshi_maji',
    kindGroupLabel: '打消推量・意志・当然\n不適当・禁止・不可能',
    meaningsRaw:
      '①打消推量(〜ないだろう、〜まい)/②打消意志(〜ないつもりだ)/③打消当然(〜はずがない、〜ないに違いない)/④不適当・禁止(〜ないがよい、てはならない)/⑤不可能(〜できそうもない)',
    conjugations: {
      mizen: '(まじく)/まじから',
      renyo: 'まじく/まじかり',
      shushi: 'まじ/',
      rentai: 'まじき/まじかる',
      izen: 'まじけれ/',
      meirei: '◯',
    },
    conjugationType: '形容詞型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '「べし」を丸ごと反対（打消）にしたのが「まじ」！シク活用の形容詞型（まじく・まじかり〜）。意味は「スイ・イ・ト・キ（禁止）・カ」の5打消',
    identificationTip:
      '同じ打消推量・意志の「じ」より意味が広く、禁止「〜てはならない」・不可能「〜できない」が出題されやすい！',
    examples: [
      {
        id: 'maji-1',
        sentence: 'さる心なきことは、言ふまじきものなり。',
        underlineText: 'まじき',
        baseForm: 'まじ',
        contextMeaning: '不適当・禁止',
        meaningAliases: ['不適当', '禁止', '不適当・禁止', '打消当然'],
        conjugationForm: '連体形',
        translation: 'そのような思いやりのないことは、言ってはならない（言わないがよい）ものである。',
        source: '古文例',
        grammarNote: '「言ふ（四段・終止形）＋まじき（まじ・連体形）＋もの」。社会規範や心得を述べる「不適当・禁止」。',
      },
      {
        id: 'maji-2',
        sentence: 'この大雨にては、今日は人も訪ね来まじ。',
        underlineText: 'まじ',
        baseForm: 'まじ',
        contextMeaning: '打消推量',
        meaningAliases: ['打消推量', '不可能'],
        conjugationForm: '終止形',
        translation: 'この大雨では、今日は人も訪ねて来ないだろう。',
        source: '古文例',
        grammarNote: '「来（く・カ変終止形）＋まじ（終止形）」。',
      },
    ],
  }),
  createEntry({
    id: 24,
    word: 'なり',
    connectionGroup: '終止形',
    kindGroupId: 'hearsay_presumption',
    kindGroupLabel: '伝聞・推定',
    meaningsRaw:
      '①伝聞(〜そうだ、〜という)/②推定(〈聞いたところ〉〜ようだ)',
    conjugations: {
      mizen: '◯',
      renyo: '(なり)',
      shushi: 'なり',
      rentai: 'なる',
      izen: 'なれ',
      meirei: '◯',
    },
    conjugationType: 'ラ変型',
    connectionDetail: '活用語の終止形(ラ変には連体形)',
    mnemonic:
      '「音（ね）＋あり」＝耳から聞こえる！終止形接続の「なり」は「伝聞・推定（〜そうだ／聞いたところ〜ようだ）」！（断定「なり」と絶対区別！）',
    identificationTip:
      '直前が「終止形（またはラ変連体形「なる」＋なり＝あんなり／あなり）」なら伝聞・推定！音や声の語とよく共起する。',
    examples: [
      {
        id: 'nari-denbun-1',
        sentence: '秋の野に虫の声しげく聞こゆなり。',
        underlineText: 'なり',
        baseForm: 'なり',
        contextMeaning: '推定',
        meaningAliases: ['推定', '伝聞', '伝聞・推定'],
        conjugationForm: '終止形',
        translation: '秋の野原に虫の鳴き声がしきりに聞こえるようだ。',
        source: '古文例',
        grammarNote: '「聞こゆ（下二段・終止形）＋なり（終止形）」。直前が終止形＋聴覚を表す語なので伝聞・推定の「なり」！',
      },
      {
        id: 'nari-denbun-2',
        sentence: '唐土には、かかる珍しき鳥ぞ住むなる。',
        underlineText: 'なる',
        baseForm: 'なり',
        contextMeaning: '伝聞',
        meaningAliases: ['伝聞', '推定', '伝聞・推定'],
        conjugationForm: '連体形',
        translation: '中国には、このような珍しい鳥が住んでいるそうだ。',
        source: '古文例',
        grammarNote: '「住む（四段・終止形）＋なる（伝聞「なり」・連体形）」。係助詞「ぞ」の結び。',
      },
    ],
  }),
  createEntry({
    id: 25,
    word: 'なり',
    connectionGroup: '体言・連体形',
    kindGroupId: 'assertion_nari',
    kindGroupLabel: '断定・存在',
    meaningsRaw:
      '①断定(〜だ、〜である)/②所在・存在(〜にいる、〜にある)',
    conjugations: {
      mizen: 'なら/',
      renyo: 'なり/に',
      shushi: 'なり/',
      rentai: 'なる/',
      izen: 'なれ/',
      meirei: '(なれ)/',
    },
    conjugationType: '形容動詞型',
    connectionDetail: '体言や活用語の連体形',
    mnemonic:
      '「に＋あり」＝断定「なり」（〜だ・〜である）！連用形に「に」があるのが目印（形容動詞型：なら・なり（に）・なり・なる・なれ・（なれ））。場所の名詞につくと「存在（〜にいる・ある）」',
    identificationTip:
      '「体言・連体形＋なり」＝断定、「終止形（ラ変連体）＋なり」＝伝聞・推定。撥音便はどちらも「あなり」になり得るので文脈（聴覚か断定か）も見よう！',
    examples: [
      {
        id: 'nari-dantei-1',
        sentence: 'これこそ都の人のすみかなりけれ。',
        underlineText: 'なり',
        baseForm: 'なり',
        contextMeaning: '断定',
        meaningAliases: ['断定'],
        conjugationForm: '連用形',
        translation: 'これこそ都の人の住まいだったのだなあ。',
        source: '古文例',
        grammarNote: '「すみか（体言＝名詞）＋なり（断定・連用形）＋けれ（過去「けり」の已然形）」。',
      },
      {
        id: 'nari-dantei-2',
        sentence: '誠の友なる人は、いと少なし。',
        underlineText: 'なる',
        baseForm: 'なり',
        contextMeaning: '断定',
        meaningAliases: ['断定'],
        conjugationForm: '連体形',
        translation: '本当の友人である人は、たいそう少ない。',
        source: '古文例',
        grammarNote: '「友（体言）＋なる（断定「なり」の連体形）＋人」。直前が体言なので断定「なり」。',
      },
      {
        id: 'nari-dantei-3',
        sentence: '妹の局は、この奥の御殿なり。',
        underlineText: 'なり',
        baseForm: 'なり',
        contextMeaning: '存在',
        meaningAliases: ['存在', '所在', '所在・存在', '断定'],
        conjugationForm: '終止形',
        translation: '妹の部屋は、この奥の御殿にある。',
        source: '古文例',
        grammarNote: '「御殿（場所を表す体言）＋なり（存在・終止形）」。場所名詞に続くときは「所在・存在（〜にある・いる）」。',
      },
    ],
  }),
  createEntry({
    id: 26,
    word: 'たり',
    connectionGroup: '体言',
    kindGroupId: 'assertion_tari',
    kindGroupLabel: '断定',
    meaningsRaw: '①断定(〜だ、〜である)',
    conjugations: {
      mizen: 'たら/',
      renyo: 'たり/と',
      shushi: 'たり/',
      rentai: 'たる/',
      izen: 'たれ/',
      meirei: 'たれ/',
    },
    conjugationType: '形容動詞型',
    connectionDetail: '体言',
    mnemonic:
      '「と＋あり」＝漢文由来の断定「たり」！名詞（体言）だけにつき、連用形に「と」がある（形容動詞タリ活用型：たら・たり（と）・たり・たる・たれ・たれ）',
    identificationTip:
      '連用形接続の完了・存続「たり」とは接続（体言 vs 連用形）と活用（と vs なし）で100%見分けられる！',
    examples: [
      {
        id: 'tari-dantei-1',
        sentence: '堂々たる姿にて、御前に進み出づ。',
        underlineText: 'たる',
        baseForm: 'たり',
        contextMeaning: '断定',
        meaningAliases: ['断定'],
        conjugationForm: '連体形',
        translation: '堂々とした（堂々である）姿で、ご前に進み出る。',
        source: '古文例',
        grammarNote: '「堂々（体言）＋たる（断定「たり」・連体形）＋姿」。直前が体言なので完了ではなく断定「たり」！',
      },
      {
        id: 'tari-dantei-2',
        sentence: '兄は武将たり、弟は学者たり。',
        underlineText: 'たり',
        underlineIndex: 11,
        baseForm: 'たり',
        contextMeaning: '断定',
        meaningAliases: ['断定'],
        conjugationForm: '終止形',
        translation: '兄は武将であり、弟は学者である。',
        source: '漢文訓読例',
        grammarNote: '「学者（体言）＋たり（断定・終止形）」。',
      },
    ],
  }),
  createEntry({
    id: 27,
    word: 'り',
    connectionGroup: 'その他',
    kindGroupId: 'completion_ri',
    kindGroupLabel: '完了・存続',
    meaningsRaw: '①完了(〜た、〜てしまった)/②存続(〜ている、〜てある)',
    conjugations: {
      mizen: 'ら',
      renyo: 'り',
      shushi: 'り',
      rentai: 'る',
      izen: 'れ',
      meirei: '(れ)',
    },
    conjugationType: 'ラ変型',
    connectionDetail: '四段已然・サ変未然',
    mnemonic:
      '接続が「サミシイ（サ変未然＋四段已然）」＝エ段音（「せ」や四段の「け・せ・て・へ・め・れ」）につく「り」！「咲け＋り」「せ＋り」で完了・存続！',
    identificationTip:
      '「エ段音＋り」が合言葉（「寂しいリカちゃん：サ未・四已」）。四段動詞の活用語尾と区別するなら「咲け（已然）＋り（存続）」！',
    examples: [
      {
        id: 'ri-1',
        sentence: '昨日まで咲けりし花も、夜半の風に散りぬ。',
        underlineText: 'り',
        underlineIndex: 6,
        baseForm: 'り',
        contextMeaning: '存続',
        meaningAliases: ['存続', '完了', '完了・存続'],
        conjugationForm: '連用形',
        translation: '昨日まで咲いていた花も、夜中の風に散ってしまった。',
        source: '古文例',
        grammarNote: '「咲け（四段・已然形）＋り（存続・連用形）＋し（過去・連体形）」。四段已然形（エ段）につくのが「り」！',
      },
      {
        id: 'ri-2',
        sentence: '帝、夜更けて御殿に出御せり。',
        underlineText: 'り',
        baseForm: 'り',
        contextMeaning: '完了',
        meaningAliases: ['完了', '存続', '完了・存続'],
        conjugationForm: '終止形',
        translation: '帝は、夜が更けてから御殿にお出ましになった。',
        source: '古文例',
        grammarNote: '「出御せ（サ変・未然形）＋り（完了・終止形）」。サ変未然形「せ」につく「り」！',
      },
    ],
  }),
  createEntry({
    id: 28,
    word: 'ごとし',
    connectionGroup: 'その他',
    kindGroupId: 'comparison',
    kindGroupLabel: '比況・例示',
    meaningsRaw: '①比況(〜ようだ)/②例示(〜ような、〜など)',
    conjugations: {
      mizen: '(ごとく)',
      renyo: 'ごとく',
      shushi: 'ごとし',
      rentai: 'ごとき',
      izen: '◯',
      meirei: '◯',
    },
    conjugationType: '形容詞型',
    connectionDetail: '体言や活用語の連体形・助詞「が」「の」',
    mnemonic:
      '比況の「ごとし」＝「（ごとく）・ごとく・ごとし・ごとき・〇・〇」（形容詞ク活用型、語幹「ごと」＋「し」）！「〜のようだ（比況）」「〜のような（例示）」',
    identificationTip:
      '直前に「が・の」が来ることが多い（例：「夢のごとし」）。「ごとくなり」のように使われることもある。',
    examples: [
      {
        id: 'gotoshi-1',
        sentence: '過ぎゆく月日は、流るる水のごとし。',
        underlineText: 'ごとし',
        baseForm: 'ごとし',
        contextMeaning: '比況',
        meaningAliases: ['比況', '比喩'],
        conjugationForm: '終止形',
        translation: '過ぎ去っていく月日は、流れる水のようだ。',
        source: '古文例',
        grammarNote: '「水の（体言＋助詞の）＋ごとし（比況・終止形）」。たとえを表す「比況」。',
      },
      {
        id: 'gotoshi-2',
        sentence: '花や紅葉のごとき美しきものを愛づ。',
        underlineText: 'ごとき',
        baseForm: 'ごとし',
        contextMeaning: '例示',
        meaningAliases: ['例示', '比況'],
        conjugationForm: '連体形',
        translation: '桜や紅葉のような美しいものを愛でる。',
        source: '古文例',
        grammarNote: '「紅葉の＋ごとき（例示・連体形）＋美しきもの」。具体例を挙げる「例示」。',
      },
    ],
  }),
];

// ==================== SHARED PROGRESS STORAGE ====================

export const JODOSHI_PROGRESS_KEY = 'kobuntimer_jodoshi_progress_v1';
export const JODOSHI_PROGRESS_UPDATED_EVENT = 'kobuntimer:jodoshi-progress-updated';

export interface JodoshiProgress {
  masteredIds: number[];
  reviewIds: number[];
}

export function loadJodoshiProgress(): JodoshiProgress {
  try {
    const raw = localStorage.getItem(JODOSHI_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        masteredIds: Array.isArray(parsed.masteredIds) ? parsed.masteredIds : [],
        reviewIds: Array.isArray(parsed.reviewIds) ? parsed.reviewIds : [],
      };
    }
  } catch {
    // ignore
  }
  return { masteredIds: [], reviewIds: [] };
}

export function saveJodoshiProgress(progress: JodoshiProgress): void {
  try {
    localStorage.setItem(JODOSHI_PROGRESS_KEY, JSON.stringify(progress));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(JODOSHI_PROGRESS_UPDATED_EVENT));
    }
  } catch {
    // ignore
  }
}

export function toggleJodoshiMastered(id: number): JodoshiProgress {
  const prev = loadJodoshiProgress();
  const exists = prev.masteredIds.includes(id);
  const next: JodoshiProgress = {
    masteredIds: exists ? prev.masteredIds.filter(x => x !== id) : [...prev.masteredIds, id],
    reviewIds: prev.reviewIds.filter(x => x !== id),
  };
  saveJodoshiProgress(next);
  return next;
}

export function toggleJodoshiReview(id: number): JodoshiProgress {
  const prev = loadJodoshiProgress();
  const exists = prev.reviewIds.includes(id);
  const next: JodoshiProgress = {
    reviewIds: exists ? prev.reviewIds.filter(x => x !== id) : [...prev.reviewIds, id],
    masteredIds: prev.masteredIds.filter(x => x !== id),
  };
  saveJodoshiProgress(next);
  return next;
}

// ==================== WRITTEN ANSWER GRADING HELPERS ====================

export function normalizeJodoshiText(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/〈[^〉]*〉/g, '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[\s　・、。,.．]/g, '')
    .replace(/打ち消し|打消し/g, '打消');
}

export function gradeJodoshiWrittenAnswer(
  example: JodoshiExample,
  meaningInput: string,
  baseFormInput: string,
  conjugationFormInput: string
): {
  meaningOk: boolean;
  baseFormOk: boolean;
  conjugationFormOk: boolean;
  allOk: boolean;
} {
  const normMeaning = normalizeJodoshiText(meaningInput);
  const meaningTargets = [
    example.contextMeaning,
    ...(example.meaningAliases || []),
  ]
    .map(normalizeJodoshiText)
    .filter(Boolean);

  const meaningOk =
    normMeaning.length > 0 &&
    meaningTargets.some(
      target =>
        normMeaning === target ||
        (target.length >= 2 && normMeaning.includes(target) && normMeaning.length <= target.length + 4)
    );

  const normBase = normalizeJodoshiText(baseFormInput);
  const baseTargets = [
    example.baseForm,
    ...(example.baseFormAliases || []),
  ]
    .map(normalizeJodoshiText)
    .filter(Boolean);
  const baseFormOk = normBase.length > 0 && baseTargets.includes(normBase);

  const normConj = normalizeJodoshiText(conjugationFormInput).replace(/形$/, '');
  const conjTarget = normalizeJodoshiText(example.conjugationForm).replace(/形$/, '');
  const conjugationFormOk = normConj.length > 0 && normConj === conjTarget;

  return {
    meaningOk,
    baseFormOk,
    conjugationFormOk,
    allOk: meaningOk && baseFormOk && conjugationFormOk,
  };
}
