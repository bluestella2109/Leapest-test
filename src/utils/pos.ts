export type PosCategory =
  | 'verb'
  | 'adj'
  | 'adj_verb'
  | 'noun'
  | 'adv'
  | 'aux'
  | 'other';

export interface PartOfSpeechInfo {
  id: PosCategory;
  shortLabel: string;
  fullLabel: string;
  containerClass: string;
  sealClass: string;
  detailTextClass: string;
}

export const POS_LEGEND_ITEMS: PartOfSpeechInfo[] = [
  {
    id: 'verb',
    shortLabel: '動',
    fullLabel: '動詞',
    containerClass: 'bg-[#EBF2F7] border-[#1E3F5A]/30 text-[#1E3F5A]',
    sealClass: 'bg-[#1E3F5A] text-[#FCF9F2]',
    detailTextClass: 'text-[#1E3F5A]',
  },
  {
    id: 'adj',
    shortLabel: '形',
    fullLabel: '形容詞',
    containerClass: 'bg-[#FDF0ED] border-[#B83B2A]/35 text-[#9E2A1B]',
    sealClass: 'bg-[#B83B2A] text-[#FCF9F2]',
    detailTextClass: 'text-[#9E2A1B]',
  },
  {
    id: 'adj_verb',
    shortLabel: '形動',
    fullLabel: '形容動詞',
    containerClass: 'bg-[#FEF6E6] border-[#B46914]/35 text-[#92400E]',
    sealClass: 'bg-[#92400E] text-[#FCF9F2]',
    detailTextClass: 'text-[#92400E]',
  },
  {
    id: 'noun',
    shortLabel: '名',
    fullLabel: '名詞',
    containerClass: 'bg-[#ECF7F1] border-[#2F5D46]/35 text-[#1F513B]',
    sealClass: 'bg-[#2F5D46] text-[#FCF9F2]',
    detailTextClass: 'text-[#1F513B]',
  },
  {
    id: 'adv',
    shortLabel: '副',
    fullLabel: '副詞',
    containerClass: 'bg-[#F4EEF8] border-[#6B3FA0]/30 text-[#5B2E6F]',
    sealClass: 'bg-[#6B3FA0] text-[#FCF9F2]',
    detailTextClass: 'text-[#5B2E6F]',
  },
  {
    id: 'aux',
    shortLabel: '助動',
    fullLabel: '助動詞・助詞',
    containerClass: 'bg-[#F7F1EB] border-[#8B5A2B]/35 text-[#6B4423]',
    sealClass: 'bg-[#7A4B23] text-[#FCF9F2]',
    detailTextClass: 'text-[#6B4423]',
  },
  {
    id: 'other',
    shortLabel: '他',
    fullLabel: '連体・接続・他',
    containerClass: 'bg-[#EFECE6] border-[#8C8378]/35 text-[#4A433B]',
    sealClass: 'bg-[#5C544B] text-[#FCF9F2]',
    detailTextClass: 'text-[#4A433B]',
  },
];

const POS_MAP: Record<PosCategory, PartOfSpeechInfo> = POS_LEGEND_ITEMS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<PosCategory, PartOfSpeechInfo>
);

export interface PosOptionConfig {
  shortLabel: string;
  fullLabel: string;
  category: PosCategory;
  needsConjugationStep: boolean;
  conjugationChoices: string[];
  allowRowPrefix?: boolean;
  defaultConjugation: string;
}

/**
 * 単語追加・編集ウィザード用の品詞＆活用の種類選択肢
 */
export const POS_WIZARD_OPTIONS: PosOptionConfig[] = [
  {
    shortLabel: '動',
    fullLabel: '動詞',
    category: 'verb',
    needsConjugationStep: true,
    allowRowPrefix: true,
    conjugationChoices: ['四段', '上二段', '下二段', '上一段', '下一段', 'カ変', 'サ変', 'ナ変', 'ラ変'],
    defaultConjugation: '四段',
  },
  {
    shortLabel: '形',
    fullLabel: '形容詞',
    category: 'adj',
    needsConjugationStep: true,
    conjugationChoices: ['ク活用', 'シク活用'],
    defaultConjugation: 'ク活用',
  },
  {
    shortLabel: '形動',
    fullLabel: '形容動詞',
    category: 'adj_verb',
    needsConjugationStep: true,
    conjugationChoices: ['ナリ活用', 'タリ活用'],
    defaultConjugation: 'ナリ活用',
  },
  {
    shortLabel: '名',
    fullLabel: '名詞',
    category: 'noun',
    needsConjugationStep: false,
    conjugationChoices: ['名詞', '名詞・ナリ活用'],
    defaultConjugation: '名詞',
  },
  {
    shortLabel: '副',
    fullLabel: '副詞',
    category: 'adv',
    needsConjugationStep: false,
    conjugationChoices: ['副詞'],
    defaultConjugation: '副詞',
  },
  {
    shortLabel: '連体',
    fullLabel: '連体詞',
    category: 'other',
    needsConjugationStep: false,
    conjugationChoices: ['連体詞'],
    defaultConjugation: '連体詞',
  },
  {
    shortLabel: '接続',
    fullLabel: '接続詞',
    category: 'other',
    needsConjugationStep: false,
    conjugationChoices: ['接続詞'],
    defaultConjugation: '接続詞',
  },
  {
    shortLabel: '感動',
    fullLabel: '感動詞',
    category: 'other',
    needsConjugationStep: false,
    conjugationChoices: ['感動詞'],
    defaultConjugation: '感動詞',
  },
  {
    shortLabel: '助動',
    fullLabel: '助動詞',
    category: 'aux',
    needsConjugationStep: true,
    conjugationChoices: ['四段型', '下二段型', 'ラ変型', 'ナ変型', 'ク活用型', 'シク活用型', 'ナリ活用型', 'タリ活用型', '特殊型', '無変化型'],
    defaultConjugation: '特殊型',
  },
  {
    shortLabel: '助詞',
    fullLabel: '助詞',
    category: 'aux',
    needsConjugationStep: false,
    conjugationChoices: ['格助詞', '接続助詞', '副助詞', '係助詞', '終助詞', '間投助詞'],
    defaultConjugation: '助詞',
  },
  {
    shortLabel: '連語',
    fullLabel: '連語・慣用',
    category: 'other',
    needsConjugationStep: false,
    conjugationChoices: ['連語'],
    defaultConjugation: '連語',
  },
];

export const VERB_ROW_PREFIXES: string[] = [
  'ア行',
  'カ行',
  'ガ行',
  'サ行',
  'ザ行',
  'タ行',
  'ダ行',
  'ナ行',
  'ハ行',
  'バ行',
  'マ行',
  'ヤ行',
  'ラ行',
  'ワ行',
];

/**
 * ③ 品詞 と ④ 活用の種類 から色・ラベル用の品詞カテゴリを判定する
 */
export function getPartOfSpeechInfo(partOfSpeech?: string, conjugation?: string): PartOfSpeechInfo {
  const posRaw = (partOfSpeech || '').trim();
  const conjRaw = (conjugation || '').trim();
  const combined = `${posRaw} ${conjRaw}`.trim();

  if (!combined) return POS_MAP.other;

  // まず「③ 品詞」が明示されている場合はそちらを最優先
  if (posRaw) {
    if (posRaw === '助動' || /助動詞|助詞/.test(posRaw)) return POS_MAP.aux;
    if (posRaw === '形動' || /形容動詞/.test(posRaw)) return POS_MAP.adj_verb;
    if (posRaw === '形' || /形容詞/.test(posRaw)) return POS_MAP.adj;
    if (posRaw === '動' || /動詞/.test(posRaw)) return POS_MAP.verb;
    if (posRaw === '名' || /名詞|代名詞/.test(posRaw)) return POS_MAP.noun;
    if (posRaw === '副' || /副詞/.test(posRaw)) return POS_MAP.adv;
    if (/連体|接続|感動|連語|他/.test(posRaw)) return POS_MAP.other;
  }

  // 活用の種類から推測
  if (/助動詞|助詞|助動/.test(combined)) return POS_MAP.aux;
  if (/^名詞|代名詞/.test(conjRaw)) return POS_MAP.noun;
  if (/形容動詞|形動|ナリ活用|タリ活用/.test(combined)) return POS_MAP.adj_verb;
  if (/形容詞|シク活用|ク活用/.test(combined)) return POS_MAP.adj;
  if (
    /動詞|四段|上二段|下二段|上一段|下一段|カ変|サ変|ナ変|ラ変|ヤ行|カ行|マ行|バ行|ハ行|サ行|タ行|ナ行|ラ行|ガ行|ダ行|ワ行/.test(
      combined
    )
  ) {
    return POS_MAP.verb;
  }
  if (/副詞/.test(combined)) return POS_MAP.adv;
  if (/名詞/.test(combined)) return POS_MAP.noun;

  return POS_MAP.other;
}
