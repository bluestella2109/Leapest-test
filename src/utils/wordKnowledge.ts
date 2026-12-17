import { WordItem } from '../types';
import {
  CURATED_KOBUN_KNOWLEDGE,
  CuratedExcerpt,
  CuratedRelation,
} from '../data/kobunKnowledge';
import { formatMeaningsPlain, parseMeaningEntries, stripMeaningMarkers } from './meaning';

const USER_MNEMONIC_KEY = 'kobuntimer_user_mnemonics_v1';
const USER_EXAMPLE_KEY = 'kobuntimer_user_examples_v1';

export interface ResolvedRelationLink {
  word: string;
  kind: string;
  note?: string;
  linkedWordItem?: WordItem;
}

export interface WordKnowledgeBundle {
  mnemonic: string;
  isUserMnemonic: boolean;
  coreImage?: string;
  relations: ResolvedRelationLink[];
  examples: CuratedExcerpt[];
}

export interface ContextQuizQuestion {
  target: WordItem;
  excerpt: string;
  targetForm: string;
  source: string;
  fullTranslation?: string;
  choices: Array<{
    text: string;
    isCorrect: boolean;
  }>;
}

/**
 * 見出し語・検索キーを正規化（カッコ・記号・余白を除去し「/」の最初の語を取り出す）
 */
export function normalizeKobunKey(raw: string): string {
  return (raw || '')
    .replace(/（[^）]*）/g, '')
    .replace(/\([^)]*\)/g, '')
    .split(/[・／/、,\s]/)[0]
    .trim();
}

function getAllUserMnemonics(): Record<number, string> {
  try {
    const raw = localStorage.getItem(USER_MNEMONIC_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

export function getUserMnemonic(wordId: number): string {
  const map = getAllUserMnemonics();
  return typeof map[wordId] === 'string' ? map[wordId] : '';
}

export function saveUserMnemonic(wordId: number, text: string): void {
  try {
    const map = getAllUserMnemonics();
    const cleaned = text.trim();
    if (!cleaned) {
      delete map[wordId];
    } else {
      map[wordId] = cleaned;
    }
    localStorage.setItem(USER_MNEMONIC_KEY, JSON.stringify(map));
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('kobuntimer:knowledge-updated'));
    }
  } catch {
    // ignore
  }
}

export function getUserCustomExample(wordId: number): CuratedExcerpt | null {
  try {
    const raw = localStorage.getItem(USER_EXAMPLE_KEY);
    if (raw) {
      const map = JSON.parse(raw);
      if (map && map[wordId] && typeof map[wordId].excerpt === 'string') {
        return map[wordId] as CuratedExcerpt;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

export function saveUserCustomExample(wordId: number, excerpt: CuratedExcerpt | null): void {
  try {
    const raw = localStorage.getItem(USER_EXAMPLE_KEY);
    const map = raw ? JSON.parse(raw) : {};
    if (!excerpt || !excerpt.excerpt.trim()) {
      delete map[wordId];
    } else {
      map[wordId] = excerpt;
    }
    localStorage.setItem(USER_EXAMPLE_KEY, JSON.stringify(map));
  } catch {
    // ignore
  }
}

function extractCandidateKeys(wordText: string, kanjiText?: string): string[] {
  const candidates: string[] = [];
  const pushFrom = (raw?: string) => {
    if (!raw) return;
    const noParen = raw
      .replace(/（[^）]*）/g, '')
      .replace(/\([^)]*\)/g, '')
      .trim();
    if (noParen) candidates.push(noParen);
    noParen.split(/[・／/、,\s]+/).forEach(part => {
      const cleaned = part.trim();
      if (cleaned && !candidates.includes(cleaned)) {
        candidates.push(cleaned);
      }
    });
  };
  pushFrom(wordText);
  pushFrom(kanjiText);
  return candidates;
}

function findCuratedKnowledgeEntry(wordText: string, kanjiText?: string) {
  const candidates = extractCandidateKeys(wordText, kanjiText);
  if (candidates.length === 0) return null;

  // 1. Exact match across all candidate segments (main word & kanji reading)
  for (const cand of candidates) {
    if (CURATED_KOBUN_KNOWLEDGE[cand]) {
      return CURATED_KOBUN_KNOWLEDGE[cand];
    }
  }

  // 2. Longest stem/prefix match (>= 2 chars) so longer entries like なかなかなり win over なかなか
  let bestMatch: (typeof CURATED_KOBUN_KNOWLEDGE)[string] | null = null;
  let bestScore = 0;
  for (const cand of candidates) {
    for (const [dictKey, val] of Object.entries(CURATED_KOBUN_KNOWLEDGE)) {
      if (cand.startsWith(dictKey) || dictKey.startsWith(cand)) {
        const minLen = Math.min(cand.length, dictKey.length);
        if (minLen >= 2 && minLen > bestScore) {
          bestScore = minLen;
          bestMatch = val;
        }
      }
    }
  }
  return bestMatch;
}

function synthesizeFallbackMnemonic(item: WordItem): string {
  const meanings =
    item.meanings && item.meanings.length > 0
      ? item.meanings
      : parseMeaningEntries(item.meaning || '');
  const primary = meanings
    .slice(0, 2)
    .map(m => stripMeaningMarkers(m.text))
    .filter(Boolean)
    .join('・');
  const posNote = [item.partOfSpeech, item.conjugation].filter(Boolean).join('・');
  const kanjiHint = item.kanji ? `漢字【${item.kanji}】のイメージと結びつけて、` : '';
  const relHint =
    item.relatedForms && item.relatedForms.length > 0
      ? `関連語「${item.relatedForms.map(r => r.word).join('・')}」とセットで、`
      : '';
  const meaningCore = primary ? `「${primary}」` : '中心の意味';
  const posLabel = posNote ? `（${posNote}）` : '';
  return `${kanjiHint}${relHint}${item.word}${posLabel}は${meaningCore}のイメージで連想して覚えよう！`;
}

function findMatchingWordItem(wordQuery: string, allWords: WordItem[], excludeId?: number): WordItem | undefined {
  const targetKey = normalizeKobunKey(wordQuery);
  if (!targetKey) return undefined;

  return (
    allWords.find(w => w.id !== excludeId && normalizeKobunKey(w.word) === targetKey) ||
    allWords.find(
      w =>
        w.id !== excludeId &&
        (normalizeKobunKey(w.word).startsWith(targetKey) ||
          targetKey.startsWith(normalizeKobunKey(w.word))) &&
        Math.min(normalizeKobunKey(w.word).length, targetKey.length) >= 2
    )
  );
}

/**
 * 単語の語呂合わせ・コアイメージ・類義語/対義語リンク・古典例文を統合取得
 */
export function getWordKnowledge(item: WordItem, allWords: WordItem[]): WordKnowledgeBundle {
  const userMnemonic = getUserMnemonic(item.id);
  const curated = findCuratedKnowledgeEntry(item.word, item.kanji);
  const userExample = getUserCustomExample(item.id);

  const relationMap = new Map<string, ResolvedRelationLink>();

  const pushRelation = (rel: CuratedRelation) => {
    const norm = normalizeKobunKey(rel.word);
    if (!norm || norm === normalizeKobunKey(item.word)) return;
    if (!relationMap.has(norm)) {
      relationMap.set(norm, {
        word: rel.word,
        kind: rel.kind,
        note: rel.note,
        linkedWordItem: findMatchingWordItem(rel.word, allWords, item.id),
      });
    }
  };

  // 1. WordItem の relatedForms から類義語・対義語・関連語を収集
  if (item.relatedForms && item.relatedForms.length > 0) {
    for (const rf of item.relatedForms) {
      if (!rf.word) continue;
      const firstMeaning = rf.meanings?.[0]?.text ? stripMeaningMarkers(rf.meanings[0].text) : undefined;
      pushRelation({
        word: rf.word,
        kind:
          rf.relationType === '類義語' || rf.relationType === '対義語'
            ? rf.relationType
            : '関連語',
        note: firstMeaning || rf.notes || undefined,
      });
    }
  }

  // 2. 収録辞書の関係リンク
  if (curated) {
    curated.relations.forEach(pushRelation);
  }

  // 3. 逆引きリンク（他単語の関連・類対義リストにこの単語が載っていれば相互リンク）
  const selfKey = normalizeKobunKey(item.word);
  if (selfKey.length >= 2) {
    for (const [otherKey, otherData] of Object.entries(CURATED_KOBUN_KNOWLEDGE)) {
      if (otherKey === selfKey) continue;
      const hit = otherData.relations.find(r => normalizeKobunKey(r.word) === selfKey);
      if (hit) {
        pushRelation({
          word: otherKey,
          kind: hit.kind,
          note: hit.note,
        });
      }
    }
  }

  // 4. 例文リスト
  const examples: CuratedExcerpt[] = [];
  if (userExample) examples.push(userExample);
  if (curated?.examples) examples.push(...curated.examples);

  return {
    mnemonic: userMnemonic || curated?.mnemonic || synthesizeFallbackMnemonic(item),
    isUserMnemonic: Boolean(userMnemonic),
    coreImage: curated?.coreImage,
    relations: Array.from(relationMap.values()),
    examples,
  };
}

function getWordCleanMeanings(word: WordItem): string[] {
  const entries =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning || '');
  return entries
    .map(e => stripMeaningMarkers(e.text || '').trim())
    .filter(t => t.length > 0);
}

/**
 * 古文一節・文脈クイズのデッキ構築
 */
export function buildContextQuizDeck(
  pool: WordItem[],
  allWords: WordItem[],
  count = 10
): ContextQuizQuestion[] {
  const validPool = pool.filter(w => w.word && getWordCleanMeanings(w).length > 0);
  if (validPool.length === 0) return [];

  const allMeaningsPool = allWords
    .flatMap(w => getWordCleanMeanings(w).map(m => ({ wordId: w.id, text: m })))
    .filter(x => x.text.length > 0);

  // Separate words with rich curated/user classical excerpts vs others
  const withExamples: Array<{ word: WordItem; example: CuratedExcerpt }> = [];
  const fallbackWords: WordItem[] = [];

  for (const w of validPool) {
    const knowledge = getWordKnowledge(w, allWords);
    if (knowledge.examples.length > 0) {
      const picked =
        knowledge.examples[Math.floor(Math.random() * knowledge.examples.length)];
      withExamples.push({ word: w, example: picked });
    } else {
      fallbackWords.push(w);
    }
  }

  // Prioritize rich excerpts, then supplement from pool if needed
  const shuffledRich = [...withExamples].sort(() => Math.random() - 0.5);
  const shuffledFallback = [...fallbackWords].sort(() => Math.random() - 0.5);

  const questions: ContextQuizQuestion[] = [];

  const pushQuestion = (
    target: WordItem,
    excerpt: string,
    targetForm: string,
    source: string,
    correctMeaning: string,
    fullTranslation?: string
  ) => {
    const targetMeanings = getWordCleanMeanings(target);
    const distractors: string[] = [];
    const seen = new Set<string>([correctMeaning]);

    // If word is polysemous, include 1 different meaning of another word or contrasting meaning
    const otherCandidates = allMeaningsPool
      .filter(x => x.wordId !== target.id && !seen.has(x.text))
      .sort(() => Math.random() - 0.5);

    // If polysemous and has 2+ distinct meanings in curated vs plain, include 1 alternate sense of the SAME word for sharp context discernment!
    if (targetMeanings.length >= 2) {
      const altSense = targetMeanings.find(
        m => !seen.has(m) && !correctMeaning.includes(m) && !m.includes(correctMeaning)
      );
      if (altSense) {
        distractors.push(altSense);
        seen.add(altSense);
      }
    }

    for (const cand of otherCandidates) {
      if (distractors.length >= 3) break;
      if (!seen.has(cand.text)) {
        seen.add(cand.text);
        distractors.push(cand.text);
      }
    }

    if (distractors.length < 2) return;

    const choices = [
      { text: correctMeaning, isCorrect: true },
      ...distractors.slice(0, 3).map(t => ({ text: t, isCorrect: false })),
    ].sort(() => Math.random() - 0.5);

    questions.push({
      target,
      excerpt,
      targetForm,
      source,
      fullTranslation,
      choices,
    });
  };

  for (const item of shuffledRich) {
    if (questions.length >= count) break;
    pushQuestion(
      item.word,
      item.example.excerpt,
      item.example.targetForm,
      item.example.source,
      item.example.contextMeaning,
      item.example.fullTranslation
    );
  }

  for (const w of shuffledFallback) {
    if (questions.length >= count) break;
    const meanings = getWordCleanMeanings(w);
    const firstMeaning = meanings[0] || formatMeaningsPlain(w.meanings || []) || '';
    if (!firstMeaning) continue;

    const posHint = w.partOfSpeech ? `（${w.partOfSpeech}）` : '';
    const kanjiHint = w.kanji ? `【${w.kanji}】` : '';
    const contextFrame = w.notes
      ? `古文の文脈において「${w.word}」${kanjiHint}${posHint}を用いるとき（補足：${w.notes}）、最も適切な現代語訳はどれか。`
      : `古典の文章中で「${w.word}」${kanjiHint}${posHint}が詠まれたとき、その核となる意味として最も適切なものはどれか。`;

    pushQuestion(
      w,
      contextFrame,
      w.word,
      `古文単語 No.${w.id}`,
      firstMeaning
    );
  }

  return questions.slice(0, count);
}

/**
 * 日本語入力正規化（全半角・記号・カタカナ→ひらがな）
 */
export function normalizeJapaneseText(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/[ァ-ヶ]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0x60))
    .replace(/[Ａ-Ｚａ-ｚ０-９]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[①②③④⑤⑥⑦⑧⑨⑩*＊/／・、。，．.!！?？「」『』（）()\s　〜～\-ー_]/g, '');
}

/**
 * 記述・タイピング道場用の柔軟かつ正確な正誤判定
 */
export function judgeTypingAnswer(
  userInput: string,
  targetWord: WordItem,
  targetKind: 'meaning' | 'reading'
): {
  isCorrect: boolean;
  matchedExample: string;
} {
  const normInput = normalizeJapaneseText(userInput);
  if (!normInput) {
    return { isCorrect: false, matchedExample: '' };
  }

  if (targetKind === 'reading') {
    const candidates = [
      targetWord.word,
      ...(targetWord.word.split(/[・／/、]/) || []),
      targetWord.kanji || '',
    ]
      .map(s => normalizeKobunKey(s))
      .filter(Boolean);

    for (const c of candidates) {
      const nc = normalizeJapaneseText(c);
      if (nc && (normInput === nc || (nc.length >= 2 && normInput.includes(nc)))) {
        return { isCorrect: true, matchedExample: c };
      }
    }
    return { isCorrect: false, matchedExample: targetWord.word };
  }

  // Meaning judgement
  const cleanMeanings = getWordCleanMeanings(targetWord);
  const fullPlain = cleanMeanings.join('・') || stripMeaningMarkers(targetWord.meaning || '');

  // Extract individual atomic phrases from all meanings
  const atomicPhrases: string[] = [];
  for (const m of cleanMeanings) {
    atomicPhrases.push(m);
    m.split(/[。、・/／\s　]/)
      .map(p => p.trim())
      .filter(p => p.length >= 2)
      .forEach(p => atomicPhrases.push(p));
  }

  const stripCopula = (s: string) =>
    s.replace(/(である|だ|です|こと|もの|ようす|さま|する|なる|いる)$/, '');

  const userStem = stripCopula(normInput);

  for (const phrase of atomicPhrases) {
    const normPhrase = normalizeJapaneseText(phrase);
    if (!normPhrase) continue;
    const phraseStem = stripCopula(normPhrase);

    // 1. Exact or stem match
    if (normInput === normPhrase || (userStem.length >= 2 && userStem === phraseStem)) {
      return { isCorrect: true, matchedExample: phrase };
    }

    // 2. Meaningful substring match (user typed a full phrase containing the core keyword or core phrase)
    if (
      normInput.length >= 2 &&
      phraseStem.length >= 2 &&
      (normPhrase.includes(userStem) || userStem.includes(phraseStem)) &&
      Math.min(userStem.length, phraseStem.length) / Math.max(userStem.length, phraseStem.length) >= 0.45
    ) {
      return { isCorrect: true, matchedExample: phrase };
    }
  }

  return { isCorrect: false, matchedExample: cleanMeanings[0] || fullPlain };
}
