import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  ArrowLeft,
  Star,
  CheckCircle,
  RotateCcw,
  Sparkles,
  Flame,
  Trophy,
  Layers,
  Home,
  BookOpen,
  Zap,
  Grid2x2,
  Timer as TimerIcon,
  Highlighter,
  ArrowRightLeft,
  ListChecks,
  Keyboard,
  Swords,
  ScrollText,
  Utensils,
  CheckCircle2,
  XCircle,
  ChevronRight,
  Flower2,
} from 'lucide-react';
import { WordItem, TimerSettings, getKobunPart } from '../types';
import {
  playAlertSound,
  playQuizPinponSound,
  playQuizBubuuSound,
  playHyoshigiSound,
  playCardFlipSound,
} from '../utils/audio';
import { recordLearningSession } from '../utils/history';
import {
  getWordBookmarks,
  toggleWordBookmark,
  getMasteredWords,
  toggleWordMastered,
} from '../utils/wordbook';
import {
  getGamificationStats,
  recordKarutaResult,
  recordFlashcardReviewed,
  recordTimeAttackScore,
  recordMemoryClear,
  recordWordMiss,
  recordWordHit,
} from '../utils/gamification';
import {
  formatMeaningsPlain,
  parseMeaningEntries,
  stripMeaningMarkers,
  getResolvedMeanings,
  hasBoldMeaning,
  getBoldOnlyPlainMeaning,
} from '../utils/meaning';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { MeaningDisplay } from './MeaningDisplay';
import { WordWithRelatedDisplay } from './WordWithRelatedDisplay';
import { getWordKnowledge } from '../utils/wordKnowledge';
import { SiteLogo } from './SiteLogo';
import { StampCelebrationOverlay, StampCelebrationData } from './StampCelebrationOverlay';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { TypingDojoMode } from './dojo/TypingDojoMode';
import { BossBattleMode } from './dojo/BossBattleMode';
import { ContextQuizMode } from './dojo/ContextQuizMode';
import { SushidaDojoMode } from './dojo/SushidaDojoMode';
import { triggerWaCutin } from '../utils/cutin';
import { RpgCrestDivider, RpgMonSeal } from './RpgDecorations';

export type DojoMode =
  | 'select'
  | 'sushida'
  | 'quiz'
  | 'bold_quiz'
  | 'reverse_quiz'
  | 'polysemy_quiz'
  | 'typing'
  | 'boss_battle'
  | 'context_quiz'
  | 'timeattack'
  | 'memory'
  | 'flashcard';

interface PracticeDojoScreenProps {
  words: WordItem[];
  allWords: WordItem[];
  settings: TimerSettings;
  initialMode: DojoMode;
  isCustomFocus?: boolean;
  onExit: () => void;
}

interface QuizQuestion {
  target: WordItem;
  choices: Array<{
    wordId: number;
    meaningText: string;
    isCorrect: boolean;
  }>;
}

interface ReverseQuizQuestion {
  target: WordItem;
  choices: Array<{
    wordId: number;
    wordText: string;
    kanjiText: string;
    relatedForms?: WordItem['relatedForms'];
    isCorrect: boolean;
  }>;
}

interface PolysemyOption {
  uid: string;
  text: string;
  isTrue: boolean;
}

interface PolysemyQuestion {
  target: WordItem;
  trueCount: number;
  options: PolysemyOption[];
}

interface MemoryCard {
  uid: string;
  wordId: number;
  kind: 'word' | 'meaning';
  text: string;
  subText?: string;
  wordItem: WordItem;
}

function getPlainMeaning(w: WordItem): string {
  const entries =
    w.meanings && w.meanings.length > 0 ? w.meanings : parseMeaningEntries(w.meaning || '');
  const plain = formatMeaningsPlain(entries);
  return plain || stripMeaningMarkers(w.meaning || '') || '（意味未入力）';
}

function buildQuizDeck(pool: WordItem[], allWords: WordItem[], count = 10): QuizQuestion[] {
  const validPool = pool.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  const distractorSource = allWords.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  if (validPool.length === 0 || distractorSource.length < 4) return [];

  const shuffled = [...validPool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(count, validPool.length));

  return shuffled.map(target => buildSingleQuestion(target, distractorSource));
}

function buildSingleQuestion(target: WordItem, distractorSource: WordItem[]): QuizQuestion {
  const targetMeaning = getPlainMeaning(target);
  const others = distractorSource
    .filter(w => w.id !== target.id && getPlainMeaning(w) !== targetMeaning)
    .sort(() => Math.random() - 0.5)
    .slice(0, 3);

  const choices = [
    { wordId: target.id, meaningText: targetMeaning, isCorrect: true },
    ...others.map(o => ({
      wordId: o.id,
      meaningText: getPlainMeaning(o),
      isCorrect: false,
    })),
  ].sort(() => Math.random() - 0.5);

  return { target, choices };
}

function buildBoldQuizDeck(pool: WordItem[], allWords: WordItem[], count = 10): QuizQuestion[] {
  const rangeBold = pool.filter(w => w.word && hasBoldMeaning(w));
  const allBold = allWords.filter(w => w.word && hasBoldMeaning(w));
  const validPool = rangeBold.length > 0 ? rangeBold : allBold;
  const allWithMeaning = allWords.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  if (validPool.length === 0 || allWithMeaning.length < 4) return [];

  const shuffled = [...validPool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(count, validPool.length));

  return shuffled.map(target => {
    const targetBoldMeaning = getBoldOnlyPlainMeaning(target);
    const boldDistractors = allBold
      .filter(w => w.id !== target.id && getBoldOnlyPlainMeaning(w) !== targetBoldMeaning)
      .sort(() => Math.random() - 0.5);

    const extraDistractors = allWithMeaning
      .filter(
        w =>
          w.id !== target.id &&
          !boldDistractors.some(b => b.id === w.id) &&
          getPlainMeaning(w) !== targetBoldMeaning
      )
      .sort(() => Math.random() - 0.5);

    const combinedOthers = [...boldDistractors, ...extraDistractors].slice(0, 3);
    const choices = [
      { wordId: target.id, meaningText: targetBoldMeaning, isCorrect: true },
      ...combinedOthers.map(o => ({
        wordId: o.id,
        meaningText: hasBoldMeaning(o) ? getBoldOnlyPlainMeaning(o) : getPlainMeaning(o),
        isCorrect: false,
      })),
    ].sort(() => Math.random() - 0.5);

    return { target, choices };
  });
}

function buildReverseQuizDeck(
  pool: WordItem[],
  allWords: WordItem[],
  count = 10
): ReverseQuizQuestion[] {
  const validPool = pool.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  const distractorSource = allWords.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  if (validPool.length === 0 || distractorSource.length < 4) return [];

  const shuffled = [...validPool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(count, validPool.length));

  return shuffled.map(target => {
    const others = distractorSource
      .filter(w => w.id !== target.id && w.word !== target.word)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);

    const choices = [
      {
        wordId: target.id,
        wordText: target.word,
        kanjiText: target.kanji || '',
        relatedForms: target.relatedForms,
        isCorrect: true,
      },
      ...others.map(o => ({
        wordId: o.id,
        wordText: o.word,
        kanjiText: o.kanji || '',
        relatedForms: o.relatedForms,
        isCorrect: false,
      })),
    ].sort(() => Math.random() - 0.5);

    return { target, choices };
  });
}

function buildPolysemyQuizDeck(
  pool: WordItem[],
  allWords: WordItem[],
  count = 8
): PolysemyQuestion[] {
  const rangePoly = pool.filter(w => w.word && getResolvedMeanings(w).length >= 2);
  const allPoly = allWords.filter(w => w.word && getResolvedMeanings(w).length >= 2);
  const validPool = rangePoly.length > 0 ? rangePoly : allPoly;
  if (validPool.length === 0) return [];

  const shuffled = [...validPool]
    .sort(() => Math.random() - 0.5)
    .slice(0, Math.min(count, validPool.length));

  return shuffled
    .map(target => {
      const trueEntries = getResolvedMeanings(target).slice(0, 4);
      const trueSet = new Set(trueEntries.map(e => e.text));

      const distractorTexts: string[] = [];
      const shuffledOthers = allWords
        .filter(w => w.id !== target.id)
        .sort(() => Math.random() - 0.5);

      for (const other of shuffledOthers) {
        const otherEntries = getResolvedMeanings(other);
        for (const oe of otherEntries) {
          if (
            oe.text &&
            !trueSet.has(oe.text) &&
            !distractorTexts.includes(oe.text)
          ) {
            distractorTexts.push(oe.text);
          }
          if (distractorTexts.length >= Math.max(2, 6 - trueEntries.length)) break;
        }
        if (distractorTexts.length >= Math.max(2, 6 - trueEntries.length)) break;
      }

      if (distractorTexts.length === 0) return null;

      const options: PolysemyOption[] = [
        ...trueEntries.map((e, i) => ({
          uid: `t_${target.id}_${i}`,
          text: e.text,
          isTrue: true,
        })),
        ...distractorTexts.map((txt, i) => ({
          uid: `d_${target.id}_${i}`,
          text: txt,
          isTrue: false,
        })),
      ].sort(() => Math.random() - 0.5);

      return {
        target,
        trueCount: trueEntries.length,
        options,
      };
    })
    .filter((q): q is PolysemyQuestion => q !== null);
}

function buildMemoryDeck(pool: WordItem[], allWords: WordItem[], pairCount = 6): MemoryCard[] {
  const validPool = pool.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  const fallbackPool = allWords.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）');
  const source = validPool.length >= pairCount ? validPool : fallbackPool;
  if (source.length < 2) return [];

  // Deduplicate by meaning so pairs are unambiguous
  const shuffled = [...source].sort(() => Math.random() - 0.5);
  const picked: WordItem[] = [];
  const seenMeanings = new Set<string>();

  for (const w of shuffled) {
    const m = getPlainMeaning(w);
    if (!seenMeanings.has(m)) {
      seenMeanings.add(m);
      picked.push(w);
    }
    if (picked.length >= pairCount) break;
  }

  if (picked.length < 2) return [];

  const cards: MemoryCard[] = [];
  for (const w of picked) {
    cards.push({
      uid: `w_${w.id}`,
      wordId: w.id,
      kind: 'word',
      text: w.word,
      subText: w.kanji ? `【${w.kanji}】` : `No.${w.id}`,
      wordItem: w,
    });
    cards.push({
      uid: `m_${w.id}`,
      wordId: w.id,
      kind: 'meaning',
      text: getPlainMeaning(w),
      subText: `No.${w.id}`,
      wordItem: w,
    });
  }

  return cards.sort(() => Math.random() - 0.5);
}

export const PracticeDojoScreen: React.FC<PracticeDojoScreenProps> = ({
  words,
  allWords,
  settings,
  initialMode,
  isCustomFocus = false,
  onExit,
}) => {
  const [mode, setMode] = useState<DojoMode>(initialMode);
  const [dojoStamp, setDojoStamp] = useState<StampCelebrationData | null>(null);
  const [bookmarks, setBookmarks] = useState<Set<number>>(() => getWordBookmarks());
  const [mastered, setMastered] = useState<Set<number>>(() => getMasteredWords());
  const [bestTimeAttackRecord, setBestTimeAttackRecord] = useState<number>(
    () => getGamificationStats().bestTimeAttackScore
  );
  const [bestMemoryRecord, setBestMemoryRecord] = useState<number | null>(
    () => getGamificationStats().bestMemorySeconds
  );
  const [bestKarutaComboRecord, setBestKarutaComboRecord] = useState<number>(
    () => getGamificationStats().bestKarutaCombo
  );
  const [bestSushidaPlatesRecord, setBestSushidaPlatesRecord] = useState<number>(
    () => getGamificationStats().bestSushidaPlates
  );

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  const sessionStartRef = useRef<number>(Date.now());
  const savedRef = useRef(false);

  // --- 1. KARUTA QUIZ STATE ---
  const [quizDeck, setQuizDeck] = useState<QuizQuestion[]>(() => buildQuizDeck(words, allWords, 10));
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [missedWords, setMissedWords] = useState<WordItem[]>([]);
  const [quizFinished, setQuizFinished] = useState(false);

  // --- 1B. BOLD-ONLY KARUTA STATE ---
  const [boldQuizDeck, setBoldQuizDeck] = useState<QuizQuestion[]>(() =>
    buildBoldQuizDeck(words, allWords, 10)
  );
  const [boldQuizIndex, setBoldQuizIndex] = useState(0);
  const [boldSelectedIdx, setBoldSelectedIdx] = useState<number | null>(null);
  const [boldCorrectCount, setBoldCorrectCount] = useState(0);
  const [boldCombo, setBoldCombo] = useState(0);
  const [boldBestCombo, setBoldBestCombo] = useState(0);
  const [boldMissedWords, setBoldMissedWords] = useState<WordItem[]>([]);
  const [boldQuizFinished, setBoldQuizFinished] = useState(false);

  // --- 1C. REVERSE QUIZ (現代語→古語) STATE ---
  const [reverseDeck, setReverseDeck] = useState<ReverseQuizQuestion[]>(() =>
    buildReverseQuizDeck(words, allWords, 10)
  );
  const [reverseIndex, setReverseIndex] = useState(0);
  const [reverseSelectedIdx, setReverseSelectedIdx] = useState<number | null>(null);
  const [reverseCorrectCount, setReverseCorrectCount] = useState(0);
  const [reverseCombo, setReverseCombo] = useState(0);
  const [reverseBestCombo, setReverseBestCombo] = useState(0);
  const [reverseMissedWords, setReverseMissedWords] = useState<WordItem[]>([]);
  const [reverseFinished, setReverseFinished] = useState(false);

  // --- 1D. POLYSEMY ALL-MEANING QUIZ (多義語 全意味当て切り) STATE ---
  const [polyDeck, setPolyDeck] = useState<PolysemyQuestion[]>(() =>
    buildPolysemyQuizDeck(words, allWords, 8)
  );
  const [polyIndex, setPolyIndex] = useState(0);
  const [polySelectedUids, setPolySelectedUids] = useState<Set<string>>(new Set());
  const [polySubmitted, setPolySubmitted] = useState(false);
  const [polyCorrectCount, setPolyCorrectCount] = useState(0);
  const [polyCombo, setPolyCombo] = useState(0);
  const [polyBestCombo, setPolyBestCombo] = useState(0);
  const [polyMissedWords, setPolyMissedWords] = useState<WordItem[]>([]);
  const [polyFinished, setPolyFinished] = useState(false);

  // --- 2. TIME ATTACK (60s RUSH) STATE ---
  const validPoolForRush = useMemo(
    () => words.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）'),
    [words]
  );
  const validAllForRush = useMemo(
    () => allWords.filter(w => w.word && getPlainMeaning(w) !== '（意味未入力）'),
    [allWords]
  );

  const pickNextRushQuestion = useCallback((): QuizQuestion | null => {
    const src = validPoolForRush.length > 0 ? validPoolForRush : validAllForRush;
    if (src.length === 0 || validAllForRush.length < 4) return null;
    const target = src[Math.floor(Math.random() * src.length)];
    return buildSingleQuestion(target, validAllForRush);
  }, [validPoolForRush, validAllForRush]);

  const [rushPhase, setRushPhase] = useState<'ready' | 'running' | 'finished'>('ready');
  const [rushRemainingSec, setRushRemainingSec] = useState<number>(60.0);
  const [rushScore, setRushScore] = useState<number>(0);
  const [rushCombo, setRushCombo] = useState<number>(0);
  const [rushBestCombo, setRushBestCombo] = useState<number>(0);
  const [rushCorrectCount, setRushCorrectCount] = useState<number>(0);
  const [rushAnsweredCount, setRushAnsweredCount] = useState<number>(0);
  const [rushQuestion, setRushQuestion] = useState<QuizQuestion | null>(() => pickNextRushQuestion());
  const [rushFeedback, setRushFeedback] = useState<{
    idx: number;
    isCorrect: boolean;
    deltaText: string;
  } | null>(null);
  const [rushMissedWords, setRushMissedWords] = useState<WordItem[]>([]);
  const [isNewRushHighScore, setIsNewRushHighScore] = useState(false);

  // --- 3. MEMORY MATCH (神経衰弱) STATE ---
  const [memoryCards, setMemoryCards] = useState<MemoryCard[]>(() =>
    buildMemoryDeck(words, allWords, 6)
  );
  const [flippedIndices, setFlippedIndices] = useState<number[]>([]);
  const [matchedWordIds, setMatchedWordIds] = useState<Set<number>>(new Set());
  const [memoryMoves, setMemoryMoves] = useState<number>(0);
  const [memoryElapsedSec, setMemoryElapsedSec] = useState<number>(0);
  const [memoryLocked, setMemoryLocked] = useState<boolean>(false);
  const [memoryStarted, setMemoryStarted] = useState<boolean>(false);
  const [memoryFinished, setMemoryFinished] = useState<boolean>(false);
  const [isNewMemoryBest, setIsNewMemoryBest] = useState<boolean>(false);

  // --- 4. FLASHCARD STATE ---
  const [flashDeck, setFlashDeck] = useState<WordItem[]>(() => [...words]);
  const [flashIndex, setFlashIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [flashReviewIds, setFlashReviewIds] = useState<number[]>([]);
  const [flashMasteredSessionCount, setFlashMasteredSessionCount] = useState(0);
  const [flashFinished, setFlashFinished] = useState(false);

  const fireConfetti = useCallback((big = false) => {
    try {
      confetti({
        particleCount: big ? 85 : 32,
        spread: big ? 75 : 50,
        origin: { y: 0.65 },
        colors: ['#B83B2A', '#D96B78', '#1E3F5A', '#D97706', '#2F5D46'],
      });
    } catch {
      // ignore confetti issues
    }
  }, []);

  const persistSession = useCallback(
    (wordsReviewed: number, completed: boolean, customDurationSec?: number) => {
      if (savedRef.current) return;
      const elapsedSec =
        customDurationSec !== undefined
          ? customDurationSec
          : Math.round((Date.now() - sessionStartRef.current) / 1000);
      if (elapsedSec < 2 || wordsReviewed <= 0) return;

      const ids = words.map(w => w.id);
      const minId = ids.length > 0 ? Math.min(...ids) : settings.rangeStart;
      const maxId = ids.length > 0 ? Math.max(...ids) : settings.rangeEnd;

      recordLearningSession({
        durationSeconds: elapsedSec,
        wordsCount: wordsReviewed,
        rangeStart: minId,
        rangeEnd: maxId,
        displayMode: 'word_and_timer',
        completed,
      });
      savedRef.current = true;
    },
    [words, settings.rangeStart, settings.rangeEnd]
  );

  const handleExit = useCallback(() => {
    if (mode === 'quiz') {
      persistSession(quizIndex + (quizFinished ? 0 : 1), quizFinished);
    } else if (mode === 'bold_quiz') {
      persistSession(boldQuizIndex + (boldQuizFinished ? 0 : 1), boldQuizFinished);
    } else if (mode === 'reverse_quiz') {
      persistSession(reverseIndex + (reverseFinished ? 0 : 1), reverseFinished);
    } else if (mode === 'polysemy_quiz') {
      persistSession(polyIndex + (polyFinished ? 0 : 1), polyFinished);
    } else if (mode === 'timeattack') {
      persistSession(rushAnsweredCount, rushPhase === 'finished');
    } else if (mode === 'memory') {
      persistSession(matchedWordIds.size, memoryFinished, memoryElapsedSec);
    } else if (mode === 'flashcard') {
      persistSession(flashIndex, flashFinished);
    }
    onExit();
  }, [
    mode,
    quizIndex,
    quizFinished,
    boldQuizIndex,
    boldQuizFinished,
    reverseIndex,
    reverseFinished,
    polyIndex,
    polyFinished,
    rushAnsweredCount,
    rushPhase,
    matchedWordIds.size,
    memoryFinished,
    memoryElapsedSec,
    flashIndex,
    flashFinished,
    persistSession,
    onExit,
  ]);

  const switchMode = (nextMode: DojoMode) => {
    if (nextMode === mode) return;
    sessionStartRef.current = Date.now();
    savedRef.current = false;
    setBestSushidaPlatesRecord(getGamificationStats().bestSushidaPlates);
    setMode(nextMode);
    if (nextMode === 'quiz') {
      setQuizDeck(buildQuizDeck(words, allWords, 10));
      setQuizIndex(0);
      setSelectedChoiceIdx(null);
      setCorrectCount(0);
      setCombo(0);
      setBestCombo(0);
      setMissedWords([]);
      setQuizFinished(false);
    } else if (nextMode === 'bold_quiz') {
      setBoldQuizDeck(buildBoldQuizDeck(words, allWords, 10));
      setBoldQuizIndex(0);
      setBoldSelectedIdx(null);
      setBoldCorrectCount(0);
      setBoldCombo(0);
      setBoldBestCombo(0);
      setBoldMissedWords([]);
      setBoldQuizFinished(false);
    } else if (nextMode === 'reverse_quiz') {
      setReverseDeck(buildReverseQuizDeck(words, allWords, 10));
      setReverseIndex(0);
      setReverseSelectedIdx(null);
      setReverseCorrectCount(0);
      setReverseCombo(0);
      setReverseBestCombo(0);
      setReverseMissedWords([]);
      setReverseFinished(false);
    } else if (nextMode === 'polysemy_quiz') {
      setPolyDeck(buildPolysemyQuizDeck(words, allWords, 8));
      setPolyIndex(0);
      setPolySelectedUids(new Set());
      setPolySubmitted(false);
      setPolyCorrectCount(0);
      setPolyCombo(0);
      setPolyBestCombo(0);
      setPolyMissedWords([]);
      setPolyFinished(false);
    } else if (nextMode === 'timeattack') {
      setRushPhase('ready');
      setRushRemainingSec(60.0);
      setRushScore(0);
      setRushCombo(0);
      setRushBestCombo(0);
      setRushCorrectCount(0);
      setRushAnsweredCount(0);
      setRushFeedback(null);
      setRushMissedWords([]);
      setIsNewRushHighScore(false);
    } else if (nextMode === 'memory') {
      setMemoryCards(buildMemoryDeck(words, allWords, 6));
      setFlippedIndices([]);
      setMatchedWordIds(new Set());
      setMemoryMoves(0);
      setMemoryElapsedSec(0);
      setMemoryLocked(false);
      setMemoryStarted(false);
      setMemoryFinished(false);
      setIsNewMemoryBest(false);
    } else if (nextMode === 'flashcard') {
      setFlashDeck([...words]);
      setFlashIndex(0);
      setIsFlipped(false);
      setFlashReviewIds([]);
      setFlashMasteredSessionCount(0);
      setFlashFinished(false);
    }
  };

  const handleToggleBookmark = (id: number) => {
    toggleWordBookmark(id);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
  };

  const handleToggleMastered = (id: number) => {
    toggleWordMastered(id);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
  };

  // ================= 1. QUIZ LOGIC =================
  const restartQuiz = (customPool?: WordItem[]) => {
    const source = customPool && customPool.length > 0 ? customPool : words;
    setQuizDeck(buildQuizDeck(source, allWords, 10));
    setQuizIndex(0);
    setSelectedChoiceIdx(null);
    setCorrectCount(0);
    setCombo(0);
    setBestCombo(0);
    setMissedWords([]);
    setQuizFinished(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  const currentQuestion = quizDeck[quizIndex] || null;

  const handleSelectChoice = (idx: number) => {
    if (!currentQuestion || selectedChoiceIdx !== null) return;
    setSelectedChoiceIdx(idx);
    const picked = currentQuestion.choices[idx];
    if (picked.isCorrect) {
      recordWordHit(currentQuestion.target.id);
      const nextCombo = combo + 1;
      setCorrectCount(c => c + 1);
      setCombo(nextCombo);
      setBestCombo(b => Math.max(b, nextCombo));
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      if (nextCombo >= 3 && nextCombo % 3 === 0) {
        if (settings.soundEnabled) playHyoshigiSound(settings.soundVolume, 2);
        setDojoStamp({
          id: Date.now(),
          sealText: nextCombo >= 6 ? '神速' : 'あっぱれ',
          label: `${nextCombo}連勝達成！`,
          tone: nextCombo >= 6 ? 'gold' : 'crimson',
        });
      }
      if (nextCombo === 5 || nextCombo === 10 || nextCombo === 15) {
        fireConfetti(false);
        triggerWaCutin({
          sealText: nextCombo >= 10 ? '無双' : '連閃',
          title: `${nextCombo}連続正解！`,
          subtitle: 'かるた道場・集中冴えわたる',
          tone: nextCombo >= 10 ? 'gold' : 'crimson',
        });
      }
    } else {
      recordWordMiss(currentQuestion.target.id);
      setCombo(0);
      setMissedWords(prev =>
        prev.some(w => w.id === currentQuestion.target.id) ? prev : [...prev, currentQuestion.target]
      );
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleNextQuestion = () => {
    if (quizIndex + 1 < quizDeck.length) {
      setQuizIndex(i => i + 1);
      setSelectedChoiceIdx(null);
    } else {
      setQuizFinished(true);
      const updated = recordKarutaResult(correctCount, bestCombo);
      setBestKarutaComboRecord(updated.bestKarutaCombo);
      persistSession(quizDeck.length, true);
      if (correctCount >= Math.ceil(quizDeck.length * 0.7)) {
        fireConfetti(true);
      }
    }
  };

  // ================= 1B. BOLD-ONLY KARUTA LOGIC =================
  const restartBoldQuiz = (customPool?: WordItem[]) => {
    const source = customPool && customPool.length > 0 ? customPool : words;
    setBoldQuizDeck(buildBoldQuizDeck(source, allWords, 10));
    setBoldQuizIndex(0);
    setBoldSelectedIdx(null);
    setBoldCorrectCount(0);
    setBoldCombo(0);
    setBoldBestCombo(0);
    setBoldMissedWords([]);
    setBoldQuizFinished(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  const currentBoldQuestion = boldQuizDeck[boldQuizIndex] || null;

  const handleSelectBoldChoice = (idx: number) => {
    if (!currentBoldQuestion || boldSelectedIdx !== null) return;
    setBoldSelectedIdx(idx);
    const picked = currentBoldQuestion.choices[idx];
    if (picked.isCorrect) {
      recordWordHit(currentBoldQuestion.target.id);
      const nextCombo = boldCombo + 1;
      setBoldCorrectCount(c => c + 1);
      setBoldCombo(nextCombo);
      setBoldBestCombo(b => Math.max(b, nextCombo));
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      if (nextCombo === 5 || nextCombo === 10) {
        fireConfetti(false);
        triggerWaCutin({
          sealText: nextCombo >= 10 ? '極意' : '見抜',
          title: `${nextCombo}連勝・最重要意味！`,
          subtitle: '太字の核を射抜きました',
          tone: nextCombo >= 10 ? 'gold' : 'crimson',
        });
      }
    } else {
      recordWordMiss(currentBoldQuestion.target.id);
      setBoldCombo(0);
      setBoldMissedWords(prev =>
        prev.some(w => w.id === currentBoldQuestion.target.id)
          ? prev
          : [...prev, currentBoldQuestion.target]
      );
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleNextBoldQuestion = () => {
    if (boldQuizIndex + 1 < boldQuizDeck.length) {
      setBoldQuizIndex(i => i + 1);
      setBoldSelectedIdx(null);
    } else {
      setBoldQuizFinished(true);
      const updated = recordKarutaResult(boldCorrectCount, boldBestCombo);
      setBestKarutaComboRecord(updated.bestKarutaCombo);
      persistSession(boldQuizDeck.length, true);
      if (boldCorrectCount >= Math.ceil(boldQuizDeck.length * 0.7)) {
        fireConfetti(true);
      }
    }
  };

  // ================= 1C. REVERSE QUIZ LOGIC (現代語→古語) =================
  const restartReverseQuiz = (customPool?: WordItem[]) => {
    const source = customPool && customPool.length > 0 ? customPool : words;
    setReverseDeck(buildReverseQuizDeck(source, allWords, 10));
    setReverseIndex(0);
    setReverseSelectedIdx(null);
    setReverseCorrectCount(0);
    setReverseCombo(0);
    setReverseBestCombo(0);
    setReverseMissedWords([]);
    setReverseFinished(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  const currentReverseQuestion = reverseDeck[reverseIndex] || null;

  const handleSelectReverseChoice = (idx: number) => {
    if (!currentReverseQuestion || reverseSelectedIdx !== null) return;
    setReverseSelectedIdx(idx);
    const picked = currentReverseQuestion.choices[idx];
    if (picked.isCorrect) {
      recordWordHit(currentReverseQuestion.target.id);
      const nextCombo = reverseCombo + 1;
      setReverseCorrectCount(c => c + 1);
      setReverseCombo(nextCombo);
      setReverseBestCombo(b => Math.max(b, nextCombo));
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      if (nextCombo === 5 || nextCombo === 10) {
        fireConfetti(false);
        triggerWaCutin({
          sealText: '雅語',
          title: `${nextCombo}連勝・逆引き制覇！`,
          subtitle: '現代語から古語が瞬時に浮かぶ境地',
          tone: nextCombo >= 10 ? 'gold' : 'indigo',
        });
      }
    } else {
      recordWordMiss(currentReverseQuestion.target.id);
      setReverseCombo(0);
      setReverseMissedWords(prev =>
        prev.some(w => w.id === currentReverseQuestion.target.id)
          ? prev
          : [...prev, currentReverseQuestion.target]
      );
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleNextReverseQuestion = () => {
    if (reverseIndex + 1 < reverseDeck.length) {
      setReverseIndex(i => i + 1);
      setReverseSelectedIdx(null);
    } else {
      setReverseFinished(true);
      const updated = recordKarutaResult(reverseCorrectCount, reverseBestCombo);
      setBestKarutaComboRecord(updated.bestKarutaCombo);
      persistSession(reverseDeck.length, true);
      if (reverseCorrectCount >= Math.ceil(reverseDeck.length * 0.7)) {
        fireConfetti(true);
      }
    }
  };

  // ================= 1D. POLYSEMY ALL-MEANING LOGIC (多義語 全意味当て切り) =================
  const restartPolyQuiz = (customPool?: WordItem[]) => {
    const source = customPool && customPool.length > 0 ? customPool : words;
    setPolyDeck(buildPolysemyQuizDeck(source, allWords, 8));
    setPolyIndex(0);
    setPolySelectedUids(new Set());
    setPolySubmitted(false);
    setPolyCorrectCount(0);
    setPolyCombo(0);
    setPolyBestCombo(0);
    setPolyMissedWords([]);
    setPolyFinished(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  const currentPolyQuestion = polyDeck[polyIndex] || null;

  const handleTogglePolyOption = (uid: string) => {
    if (polySubmitted) return;
    setPolySelectedUids(prev => {
      const next = new Set(prev);
      if (next.has(uid)) next.delete(uid);
      else next.add(uid);
      return next;
    });
  };

  const polyCurrentExactMatch = useMemo(() => {
    if (!currentPolyQuestion) return false;
    const trueUids = currentPolyQuestion.options.filter(o => o.isTrue).map(o => o.uid);
    return (
      polySelectedUids.size === trueUids.length &&
      trueUids.every(uid => polySelectedUids.has(uid))
    );
  }, [currentPolyQuestion, polySelectedUids]);

  const handleSubmitPoly = () => {
    if (!currentPolyQuestion || polySubmitted || polySelectedUids.size === 0) return;
    setPolySubmitted(true);
    if (polyCurrentExactMatch) {
      recordWordHit(currentPolyQuestion.target.id);
      const nextCombo = polyCombo + 1;
      setPolyCorrectCount(c => c + 1);
      setPolyCombo(nextCombo);
      setPolyBestCombo(b => Math.max(b, nextCombo));
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      if (nextCombo === 5) {
        fireConfetti(false);
        triggerWaCutin({
          sealText: '悉皆',
          title: '5連続 全意味当て切り！',
          subtitle: '多義語の網羅が極めて正確です',
          tone: 'emerald',
        });
      }
    } else {
      recordWordMiss(currentPolyQuestion.target.id);
      setPolyCombo(0);
      setPolyMissedWords(prev =>
        prev.some(w => w.id === currentPolyQuestion.target.id)
          ? prev
          : [...prev, currentPolyQuestion.target]
      );
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleNextPolyQuestion = () => {
    if (polyIndex + 1 < polyDeck.length) {
      setPolyIndex(i => i + 1);
      setPolySelectedUids(new Set());
      setPolySubmitted(false);
    } else {
      setPolyFinished(true);
      const updated = recordKarutaResult(polyCorrectCount, polyBestCombo);
      setBestKarutaComboRecord(updated.bestKarutaCombo);
      persistSession(polyDeck.length, true);
      if (polyCorrectCount >= Math.ceil(polyDeck.length * 0.7)) {
        fireConfetti(true);
      }
    }
  };

  // ================= 2. TIME ATTACK (60s RUSH) LOGIC =================
  const startTimeAttack = () => {
    setRushPhase('running');
    setRushRemainingSec(60.0);
    setRushScore(0);
    setRushCombo(0);
    setRushBestCombo(0);
    setRushCorrectCount(0);
    setRushAnsweredCount(0);
    setRushFeedback(null);
    setRushMissedWords([]);
    setIsNewRushHighScore(false);
    setRushQuestion(pickNextRushQuestion());
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  useEffect(() => {
    if (mode !== 'timeattack' || rushPhase !== 'running') return;
    let last = performance.now();
    const timer = window.setInterval(() => {
      const now = performance.now();
      const dt = (now - last) / 1000;
      last = now;
      setRushRemainingSec(prev => {
        const next = Math.max(0, prev - dt);
        if (next <= 0) {
          window.clearInterval(timer);
          return 0;
        }
        return next;
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [mode, rushPhase]);

  useEffect(() => {
    if (mode === 'timeattack' && rushPhase === 'running' && rushRemainingSec <= 0) {
      setRushPhase('finished');
      const prevBest = getGamificationStats().bestTimeAttackScore;
      const updated = recordTimeAttackScore(rushScore, rushBestCombo, rushCorrectCount);
      setBestTimeAttackRecord(updated.bestTimeAttackScore);
      if (rushScore > prevBest && rushScore > 0) {
        setIsNewRushHighScore(true);
        fireConfetti(true);
      } else if (rushScore >= 100) {
        fireConfetti(true);
      }
      if (settings.soundEnabled) playAlertSound('chime', settings.soundVolume);
      persistSession(Math.max(1, rushAnsweredCount), true);
    }
  }, [
    mode,
    rushPhase,
    rushRemainingSec,
    rushScore,
    rushBestCombo,
    rushCorrectCount,
    rushAnsweredCount,
    settings.soundEnabled,
    settings.soundVolume,
    fireConfetti,
    persistSession,
  ]);

  const rushMultiplier = rushCombo >= 6 ? 2.0 : rushCombo >= 3 ? 1.5 : 1.0;

  const handleSelectRushChoice = (idx: number) => {
    if (rushPhase !== 'running' || !rushQuestion || rushFeedback !== null) return;
    const choice = rushQuestion.choices[idx];
    setRushAnsweredCount(c => c + 1);

    if (choice.isCorrect) {
      recordWordHit(rushQuestion.target.id);
      const nextCombo = rushCombo + 1;
      const mult = nextCombo >= 6 ? 2.0 : nextCombo >= 3 ? 1.5 : 1.0;
      const pts = Math.round(10 * mult);
      const timeBonus = nextCombo > 0 && nextCombo % 5 === 0 ? 2.0 : 0;

      setRushCombo(nextCombo);
      setRushBestCombo(b => Math.max(b, nextCombo));
      setRushCorrectCount(c => c + 1);
      setRushScore(s => s + pts);
      if (timeBonus > 0) {
        setRushRemainingSec(sec => Math.min(60, sec + timeBonus));
        fireConfetti(false);
        triggerWaCutin({
          sealText: nextCombo >= 10 ? '疾風' : '連撃',
          title: `${nextCombo}連勝・制限時間 +2秒！`,
          subtitle: '怒涛の勢いで言葉を射抜く',
          tone: nextCombo >= 10 ? 'gold' : 'crimson',
        });
      }
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      setRushFeedback({
        idx,
        isCorrect: true,
        deltaText: timeBonus > 0 ? `+${pts}点 / +2秒` : `+${pts}点`,
      });
    } else {
      recordWordMiss(rushQuestion.target.id);
      setRushCombo(0);
      setRushMissedWords(prev =>
        prev.some(w => w.id === rushQuestion.target.id) ? prev : [...prev, rushQuestion.target]
      );
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
      setRushFeedback({
        idx,
        isCorrect: false,
        deltaText: 'ミス！連勝リセット',
      });
    }

    window.setTimeout(() => {
      setRushFeedback(null);
      setRushQuestion(pickNextRushQuestion());
    }, 360);
  };

  // ================= 3. MEMORY MATCH (神経衰弱) LOGIC =================
  const restartMemory = () => {
    setMemoryCards(buildMemoryDeck(words, allWords, 6));
    setFlippedIndices([]);
    setMatchedWordIds(new Set());
    setMemoryMoves(0);
    setMemoryElapsedSec(0);
    setMemoryLocked(false);
    setMemoryStarted(false);
    setMemoryFinished(false);
    setIsNewMemoryBest(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  useEffect(() => {
    if (mode !== 'memory' || !memoryStarted || memoryFinished) return;
    const timer = window.setInterval(() => {
      setMemoryElapsedSec(s => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [mode, memoryStarted, memoryFinished]);

  const handleFlipMemoryCard = (idx: number) => {
    if (memoryLocked || memoryFinished) return;
    const card = memoryCards[idx];
    if (!card || matchedWordIds.has(card.wordId) || flippedIndices.includes(idx)) return;

    if (!memoryStarted) setMemoryStarted(true);

    const nextFlipped = [...flippedIndices, idx];
    setFlippedIndices(nextFlipped);

    if (nextFlipped.length === 2) {
      setMemoryMoves(m => m + 1);
      const first = memoryCards[nextFlipped[0]];
      const second = memoryCards[nextFlipped[1]];

      if (first.wordId === second.wordId && first.kind !== second.kind) {
        // Matched!
        recordWordHit(first.wordId);
        if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
        const nextMatched = new Set(matchedWordIds);
        nextMatched.add(first.wordId);
        setMatchedWordIds(nextMatched);
        setFlippedIndices([]);

        const totalPairs = memoryCards.length / 2;
        if (nextMatched.size === totalPairs) {
          setMemoryFinished(true);
          const prevBest = getGamificationStats().bestMemorySeconds;
          const updated = recordMemoryClear(Math.max(1, memoryElapsedSec));
          setBestMemoryRecord(updated.bestMemorySeconds);
          if (prevBest === null || Math.max(1, memoryElapsedSec) < prevBest) {
            setIsNewMemoryBest(true);
          }
          fireConfetti(true);
          if (settings.soundEnabled) {
            window.setTimeout(() => playAlertSound('chime', settings.soundVolume), 260);
          }
          persistSession(totalPairs, true, Math.max(2, memoryElapsedSec));
        }
      } else {
        // Mismatch — record miss slightly & hide after brief look
        recordWordMiss(first.wordId);
        if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
        setMemoryLocked(true);
        window.setTimeout(() => {
          setFlippedIndices([]);
          setMemoryLocked(false);
        }, 720);
      }
    }
  };

  // ================= 4. FLASHCARD LOGIC =================
  const restartFlashcards = (customDeck?: WordItem[]) => {
    setFlashDeck(customDeck && customDeck.length > 0 ? [...customDeck] : [...words]);
    setFlashIndex(0);
    setIsFlipped(false);
    setFlashReviewIds([]);
    setFlashMasteredSessionCount(0);
    setFlashFinished(false);
    sessionStartRef.current = Date.now();
    savedRef.current = false;
  };

  const currentFlashWord = flashDeck[flashIndex] || null;

  const handleFlashJudge = (known: boolean) => {
    if (!currentFlashWord) return;
    if (known) {
      recordWordHit(currentFlashWord.id);
      if (settings.soundEnabled) playQuizPinponSound(settings.soundVolume);
      if (!mastered.has(currentFlashWord.id)) {
        handleToggleMastered(currentFlashWord.id);
      }
      setFlashMasteredSessionCount(c => c + 1);
    } else {
      recordWordMiss(currentFlashWord.id);
      if (settings.soundEnabled) playQuizBubuuSound(settings.soundVolume);
      if (!bookmarks.has(currentFlashWord.id)) {
        handleToggleBookmark(currentFlashWord.id);
      }
      setFlashReviewIds(prev => [...prev, currentFlashWord.id]);
    }

    if (flashIndex + 1 < flashDeck.length) {
      setIsFlipped(false);
      setTimeout(() => setFlashIndex(i => i + 1), 120);
    } else {
      setFlashFinished(true);
      recordFlashcardReviewed(flashDeck.length);
      persistSession(flashDeck.length, true);
      if (flashReviewIds.length === 0 && known) {
        fireConfetti(true);
      }
    }
  };

  const boldWordsAvailableCount = useMemo(
    () => allWords.filter(w => w.word && hasBoldMeaning(w)).length,
    [allWords]
  );
  const polyWordsAvailableCount = useMemo(
    () => allWords.filter(w => w.word && getResolvedMeanings(w).length >= 2).length,
    [allWords]
  );

  const emptyState = useMemo(() => {
    if (mode === 'quiz' && quizDeck.length === 0) {
      return 'かるた四択を出題するには、意味が入力された単語が全体で4語以上必要です。';
    }
    if (mode === 'bold_quiz' && boldQuizDeck.length === 0) {
      return '太字意味限定かるたを出題するには、編集画面またはスプレッドシートで **太字** に設定された単語が必要です。';
    }
    if (mode === 'reverse_quiz' && reverseDeck.length === 0) {
      return '現代語→古語 逆引きクイズを出題するには、意味が入力された単語が全体で4語以上必要です。';
    }
    if (mode === 'polysemy_quiz' && polyDeck.length === 0) {
      return '多義語全意味当て切りモードには、意味が2つ以上登録された単語が1語以上必要です。';
    }
    if (mode === 'timeattack' && validAllForRush.length < 4) {
      return '60秒タイムアタックを始めるには、意味が入力された単語が全体で4語以上必要です。';
    }
    if (mode === 'memory' && memoryCards.length < 4) {
      return '古文神経衰弱を始めるには、異なる意味を持つ単語が2語以上必要です。';
    }
    if (mode === 'flashcard' && flashDeck.length === 0) {
      return 'めくり稽古を行う単語がありません。ホーム画面で範囲を確認してください。';
    }
    return null;
  }, [
    mode,
    quizDeck.length,
    boldQuizDeck.length,
    reverseDeck.length,
    polyDeck.length,
    validAllForRush.length,
    memoryCards.length,
    flashDeck.length,
  ]);

  const modeTabs: Array<{
    id: DojoMode;
    label: string;
    shortLabel: string;
    icon: React.ComponentType<{ className?: string }>;
    activeBg: string;
  }> = [
    { id: 'sushida', label: '古文寿司打', shortLabel: '寿司打', icon: Utensils, activeBg: 'bg-[#B83B2A]' },
    { id: 'quiz', label: 'かるた四択', shortLabel: 'かるた', icon: Sparkles, activeBg: 'bg-[#B83B2A]' },
    { id: 'typing', label: '記述道場', shortLabel: '記述', icon: Keyboard, activeBg: 'bg-[#1E3F5A]' },
    { id: 'boss_battle', label: '道場バトル', shortLabel: '決戦', icon: Swords, activeBg: 'bg-[#B83B2A]' },
    { id: 'context_quiz', label: '文脈クイズ', shortLabel: '文脈', icon: ScrollText, activeBg: 'bg-[#6B3FA0]' },
    { id: 'bold_quiz', label: '太字限定かるた', shortLabel: '太字', icon: Highlighter, activeBg: 'bg-[#8C2A1C]' },
    { id: 'reverse_quiz', label: '逆引き古語', shortLabel: '逆引き', icon: ArrowRightLeft, activeBg: 'bg-[#4C327A]' },
    { id: 'polysemy_quiz', label: '多義語全当て', shortLabel: '多義語', icon: ListChecks, activeBg: 'bg-[#0F766E]' },
    { id: 'timeattack', label: '60秒疾風', shortLabel: '60秒', icon: Zap, activeBg: 'bg-[#B46914]' },
    { id: 'memory', label: '神経衰弱', shortLabel: '札合', icon: Grid2x2, activeBg: 'bg-[#2F5D46]' },
    { id: 'flashcard', label: 'めくり札', shortLabel: 'めくり', icon: Layers, activeBg: 'bg-[#1E3F5A]' },
  ];

  return (
    <div className="fixed inset-0 h-[100dvh] washi-canvas text-[#1F1B18] flex flex-col justify-between overflow-hidden select-none z-40">
      <StampCelebrationOverlay stamp={dojoStamp} onDone={() => setDojoStamp(null)} />
      {/* Compact Header */}
      <header className="shrink-0 rpg-header-bar backdrop-blur-md px-2.5 sm:px-6 py-2.5 flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleExit}
            className="rpg-btn-wood min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">ホーム</span>
          </button>
          <SiteLogo className="w-7 h-7 sm:w-8 sm:h-8" />
          {mode !== 'select' && (
            <button
              type="button"
              onClick={() => switchMode('select')}
              className="rpg-btn-wood min-h-[40px] px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#8C2A1C] cursor-pointer whitespace-nowrap shrink-0 inline-flex items-center"
            >
              <span className="sm:hidden">道場</span>
              <span className="hidden sm:inline">道場選択</span>
            </button>
          )}
        </div>

        {/* Mode Switcher or Hub Title */}
        {mode === 'select' ? (
          <div className="flex items-center gap-2 font-mincho font-bold text-sm sm:text-base text-[#1F1B18]">
            <span>武芸ゲーム道場</span>
            {isCustomFocus && (
              <span className="px-2 py-0.5 rounded bg-[#B83B2A] text-[#FCF9F2] text-[10px] font-sans font-bold">
                今日の復習10語
              </span>
            )}
          </div>
        ) : (
          <div className="inline-flex p-1 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0] overflow-x-auto max-w-full">
            {modeTabs.map(tab => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => switchMode(tab.id)}
                  className={`min-h-[34px] px-2 sm:px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? `${tab.activeBg} text-[#FCF9F2] shadow-xs`
                      : 'text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden md:inline">{tab.label}</span>
                  <span className="md:hidden">{tab.shortLabel}</span>
                </button>
              );
            })}
          </div>
        )}

        <div className="flex items-center gap-2 shrink-0">
          {mode === 'select' && (
            <div className="hidden sm:block">
              <ThemeSwitcherBar compact />
            </div>
          )}
          <div className="text-xs font-mono tabular-nums text-[#5C544B] shrink-0 hidden sm:block min-w-[46px] text-right">
            {mode === 'select' && <span>{words.length}語</span>}
            {mode === 'quiz' && !quizFinished && quizDeck.length > 0 && (
              <span>
                {quizIndex + 1}/{quizDeck.length}
              </span>
            )}
            {mode === 'bold_quiz' && !boldQuizFinished && boldQuizDeck.length > 0 && (
              <span>
                {boldQuizIndex + 1}/{boldQuizDeck.length}
              </span>
            )}
            {mode === 'reverse_quiz' && !reverseFinished && reverseDeck.length > 0 && (
              <span>
                {reverseIndex + 1}/{reverseDeck.length}
              </span>
            )}
            {mode === 'polysemy_quiz' && !polyFinished && polyDeck.length > 0 && (
              <span>
                {polyIndex + 1}/{polyDeck.length}
              </span>
            )}
            {mode === 'timeattack' && (
              <span className={rushRemainingSec <= 10 && rushPhase === 'running' ? 'text-[#B83B2A] font-bold' : ''}>
                {rushRemainingSec.toFixed(1)}s
              </span>
            )}
            {mode === 'memory' && (
              <span>
                {matchedWordIds.size}/{memoryCards.length / 2}組
              </span>
            )}
            {mode === 'flashcard' && !flashFinished && flashDeck.length > 0 && (
              <span>
                {flashIndex + 1}/{flashDeck.length}
              </span>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main
        className={`flex-1 min-h-0 flex justify-center overflow-y-auto ${
          mode === 'sushida'
            ? 'items-center p-1.5 sm:p-2.5'
            : 'items-center p-3 sm:p-6'
        }`}
      >
        <div key={mode} className="w-full flex justify-center animate-tab-slide">
        {mode === 'select' ? (
          /* ================= 0. GAME DOJO QUEST HUB ================= */
          <div className="w-full max-w-4xl space-y-5 sm:space-y-6 my-auto py-2">
            <div className="text-center space-y-2 px-2">
              <RpgCrestDivider
                label={isCustomFocus ? 'FOCUS QUEST · 今日の復習10語' : 'DOJO QUESTS · 十一の武芸修練'}
                className="max-w-md mx-auto"
              />
              <h1 className="font-mincho text-2xl sm:text-3xl font-bold text-[#1F1B18]">
                どの道場で稽古しますか？
              </h1>
              <p className="text-xs sm:text-sm text-[#5C544B]">
                {isCustomFocus
                  ? `忘却曲線で選ばれた優先復習 ${words.length} 語を対象に稽古します。`
                  : `現在の選択範囲（No.${settings.rangeStart}〜${settings.rangeEnd}・${words.length}語）をもとに挑戦するクエストを選べます。`}
              </p>
            </div>

            {/* Featured Arcade Game: 古文寿司打 */}
            <button
              type="button"
              disabled={allWords.length === 0}
              onClick={() => switchMode('sushida')}
              className="rpg-quest-card w-full rounded-2xl p-4 sm:p-5 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-4 cursor-pointer disabled:opacity-45"
            >
              <div className="flex items-start sm:items-center gap-3.5 relative z-10">
                <RpgMonSeal kanji="寿" tier="crimson" size="md" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono tabular-nums text-[#8C2A1C] font-bold">
                    <span>FEATURED QUEST · 回転寿司タイピング</span>
                    <span aria-hidden="true">·</span>
                    <span>3,000円〜10,000円コース</span>
                  </div>
                  <h2 className="font-mincho text-xl font-bold text-[#1F1B18]">
                    古文寿司打（すしだ）
                  </h2>
                  <p className="text-xs sm:text-sm text-[#5C544B] leading-relaxed">
                    レーンを流れるお寿司の意味から古文単語をローマ字で素早く入力！特選金皿やコンボフィーバーを狙おう！
                  </p>
                </div>
              </div>

              <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 border-t sm:border-t-0 pt-2.5 sm:pt-0 border-[#C6A463]/35 relative z-10">
                <span className="text-[11px] font-mono tabular-nums text-[#5C544B]">
                  {bestSushidaPlatesRecord > 0
                    ? `自己最高：${bestSushidaPlatesRecord}皿`
                    : '自己最高：未挑戦'}
                </span>
                <span className="inline-flex items-center gap-0.5 text-xs sm:text-sm font-bold text-[#B83B2A] whitespace-nowrap">
                  <span>お店に入る</span>
                  <ChevronRight className="w-4 h-4" />
                </span>
              </div>
            </button>

            {/* 4 Core Games */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-5">
              {[
                {
                  id: 'quiz' as DojoMode,
                  title: 'かるた',
                  subtitle: 'CORE QUEST · 四択10問勝負',
                  desc: '古語に合う現代語訳を4択から選ぶ王道稽古。連勝コンボに対応しています。',
                  recordLabel: `最高連勝：${bestKarutaComboRecord}連勝`,
                  icon: Sparkles,
                  iconBg: 'bg-[#B83B2A] text-[#FCF9F2]',
                  actionText: 'かるたを始める',
                  actionColor: 'text-[#B83B2A]',
                  disabled: quizDeck.length === 0,
                },
                {
                  id: 'timeattack' as DojoMode,
                  title: '60秒疾風',
                  subtitle: 'SPEED QUEST · タイムアタック',
                  desc: '60秒間で何語答えられるか挑戦！連勝でスコア倍率が上がり、5連勝ごとに+2秒延長されます。',
                  recordLabel: `歴代最高：${bestTimeAttackRecord}点`,
                  icon: Zap,
                  iconBg: 'bg-[#B46914] text-[#FCF9F2]',
                  actionText: '60秒疾風へ',
                  actionColor: 'text-[#B46914]',
                  disabled: validAllForRush.length < 4,
                },
                {
                  id: 'memory' as DojoMode,
                  title: '神経衰弱',
                  subtitle: 'MEMORY QUEST · 古語と意味 札合',
                  desc: '裏返った12枚の札から「古文単語」と「現代語訳」のペアを揃える記憶パズルです。',
                  recordLabel:
                    bestMemoryRecord !== null ? `最速記録：${bestMemoryRecord}秒` : '最速記録：未挑戦',
                  icon: Grid2x2,
                  iconBg: 'bg-[#2F5D46] text-[#FCF9F2]',
                  actionText: '神経衰弱を始める',
                  actionColor: 'text-[#2F5D46]',
                  disabled: memoryCards.length < 4,
                },
                {
                  id: 'flashcard' as DojoMode,
                  title: 'めくり札',
                  subtitle: 'DECK QUEST · 両面カード暗記',
                  desc: '札をタップして意味と備考・派生語を確認し、「覚えた」「要復習」に仕分けます。',
                  recordLabel: `対象札：${words.length}枚`,
                  icon: Layers,
                  iconBg: 'bg-[#1E3F5A] text-[#FCF9F2]',
                  actionText: 'めくり札を始める',
                  actionColor: 'text-[#1E3F5A]',
                  disabled: words.length === 0,
                },
              ].map(card => {
                const Icon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={card.disabled}
                    onClick={() => switchMode(card.id)}
                    className="rpg-quest-card rounded-2xl p-5 sm:p-6 text-left flex flex-col justify-between gap-4 cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                  >
                    <div className="space-y-3 relative z-10">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-12 h-12 rounded-xl flex items-center justify-center shadow-xs shrink-0 ${card.iconBg}`}
                          >
                            <Icon className="w-6 h-6" />
                          </div>
                          <div className="min-w-0">
                            <div className="text-[10px] font-mono font-bold text-[#8C2A1C] truncate">
                              {card.subtitle}
                            </div>
                            <h2 className="font-mincho text-xl font-bold text-[#1F1B18]">
                              {card.title}
                            </h2>
                          </div>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-[#5C544B] shrink-0">
                          {card.recordLabel}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-[#5C544B] leading-relaxed">
                        {card.desc}
                      </p>
                    </div>

                    <div
                      className={`pt-2.5 border-t border-[#C6A463]/35 flex items-center justify-end gap-0.5 text-xs sm:text-sm font-bold relative z-10 ${card.actionColor}`}
                    >
                      <span>{card.actionText}</span>
                      <ChevronRight className="w-4 h-4" />
                    </div>
                  </button>
                );
              })}
            </div>

            {/* 3 Specialty Focus Modes: Bold-only Karuta, Reverse Quiz, Polysemy All-Select */}
            <div className="space-y-2.5 pt-1">
              <RpgCrestDivider label="SPECIALTY QUESTS · 集中特訓モード" />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    id: 'bold_quiz' as DojoMode,
                    title: '太字意味限定かるた',
                    badge: `重要語 ${boldWordsAvailableCount}語`,
                    desc: '太字設定した最頻出の現代語訳だけで勝負する試験直前向け4択です。',
                    icon: Highlighter,
                    iconBg: 'bg-[#8C2A1C] text-[#FCF9F2]',
                    actionColor: 'text-[#8C2A1C]',
                    disabled: boldQuizDeck.length === 0,
                  },
                  {
                    id: 'reverse_quiz' as DojoMode,
                    title: '現代語→古語 逆引き',
                    badge: '逆引き4択',
                    desc: '現代語訳のヒントから元の古文単語を当てます。想起力と実戦力を鍛えます。',
                    icon: ArrowRightLeft,
                    iconBg: 'bg-[#4C327A] text-[#FCF9F2]',
                    actionColor: 'text-[#4C327A]',
                    disabled: reverseDeck.length === 0,
                  },
                  {
                    id: 'polysemy_quiz' as DojoMode,
                    title: '多義語 全意味当て切り',
                    badge: `多義語 ${polyWordsAvailableCount}語`,
                    desc: '1語に複数ある意味をすべて選び切って判定する、記憶定着の総仕上げです。',
                    icon: ListChecks,
                    iconBg: 'bg-[#0F766E] text-[#FCF9F2]',
                    actionColor: 'text-[#0F766E]',
                    disabled: polyDeck.length === 0,
                  },
                ].map(spec => {
                  const Icon = spec.icon;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      disabled={spec.disabled}
                      onClick={() => switchMode(spec.id)}
                      className="rpg-quest-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                    >
                      <div className="space-y-2 relative z-10">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${spec.iconBg}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <h3 className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18] truncate">
                              {spec.title}
                            </h3>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums text-[#5C544B] shrink-0">
                            {spec.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C544B] leading-relaxed">{spec.desc}</p>
                      </div>
                      <div className={`text-xs font-bold flex items-center justify-end gap-0.5 relative z-10 ${spec.actionColor}`}>
                        <span>特訓を始める</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3 Interactive Modes: Typing Dojo, Boss Battle, Context Quiz */}
            <div className="space-y-2.5 pt-1">
              <RpgCrestDivider label="MASTER BATTLES · 決戦＆実戦道場" />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {[
                  {
                    id: 'boss_battle' as DojoMode,
                    title: '道場バトル（ボス戦）',
                    badge: 'BOSS · 5人の強敵',
                    desc: '連勝で会心ダメージを与え、紫式部や清少納言ら強敵5人を討ち取る白熱バトルです。',
                    icon: Swords,
                    iconBg: 'bg-[#B83B2A] text-[#FCF9F2]',
                    actionColor: 'text-[#B83B2A]',
                    disabled: words.length === 0,
                  },
                  {
                    id: 'typing' as DojoMode,
                    title: '記述・タイピング道場',
                    badge: 'TYPING · 自力入力',
                    desc: '意味や古文単語をキーボードで直接入力して判定！ヒント機能や語呂メモ付きで確実に定着します。',
                    icon: Keyboard,
                    iconBg: 'bg-[#1E3F5A] text-[#FCF9F2]',
                    actionColor: 'text-[#1E3F5A]',
                    disabled: words.length === 0,
                  },
                  {
                    id: 'context_quiz' as DojoMode,
                    title: '古文一節・文脈クイズ',
                    badge: 'STORY · 実戦読解',
                    desc: '枕草子・源氏物語・和歌などの一節の中で使われた古語の意味を文脈から見抜きます。',
                    icon: ScrollText,
                    iconBg: 'bg-[#6B3FA0] text-[#FCF9F2]',
                    actionColor: 'text-[#6B3FA0]',
                    disabled: words.length === 0,
                  },
                ].map(spec => {
                  const Icon = spec.icon;
                  return (
                    <button
                      key={spec.id}
                      type="button"
                      disabled={spec.disabled}
                      onClick={() => switchMode(spec.id)}
                      className="rpg-quest-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer disabled:opacity-45 disabled:pointer-events-none"
                    >
                      <div className="space-y-2 relative z-10">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${spec.iconBg}`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <h3 className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18] truncate">
                              {spec.title}
                            </h3>
                          </div>
                          <span className="text-[10px] font-mono tabular-nums text-[#5C544B] shrink-0">
                            {spec.badge}
                          </span>
                        </div>
                        <p className="text-xs text-[#5C544B] leading-relaxed">{spec.desc}</p>
                      </div>
                      <div className={`text-xs font-bold flex items-center justify-end gap-0.5 relative z-10 ${spec.actionColor}`}>
                        <span>挑戦する</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : emptyState ? (
          <div className="w-full max-w-md wa-card rounded-2xl p-7 text-center space-y-4 animate-wa-rise">
            <BookOpen className="w-10 h-10 text-[#9E9382] mx-auto" />
            <h2 className="font-mincho text-lg font-bold text-[#1F1B18]">単語が不足しています</h2>
            <p className="text-xs text-[#5C544B] leading-relaxed">{emptyState}</p>
            <button
              type="button"
              onClick={handleExit}
              className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
            >
              ホームへ戻る
            </button>
          </div>
        ) : mode === 'sushida' ? (
          <SushidaDojoMode
            words={words}
            allWords={allWords}
            settings={settings}
            onBackToDojo={() => switchMode('select')}
            onExitToHome={handleExit}
          />
        ) : mode === 'typing' ? (
          <TypingDojoMode
            words={words}
            allWords={allWords}
            settings={settings}
            onExitToHome={handleExit}
          />
        ) : mode === 'boss_battle' ? (
          <BossBattleMode
            words={words}
            allWords={allWords}
            settings={settings}
            onExitToHome={handleExit}
          />
        ) : mode === 'context_quiz' ? (
          <ContextQuizMode
            words={words}
            allWords={allWords}
            settings={settings}
            onExitToHome={handleExit}
          />
        ) : mode === 'quiz' ? (
          /* ================= 1. KARUTA QUIZ ================= */
          quizFinished ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#B83B2A] text-[#FCF9F2] shadow-sm">
                <Trophy className="w-8 h-8" />
              </div>

              <div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                  かるた道場 稽古完了
                </h2>
                <p className="text-xs text-[#5C544B] mt-1">
                  正答率 {Math.round((correctCount / Math.max(1, quizDeck.length)) * 100)}%
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">正解数</div>
                  <div className="font-mono text-2xl font-bold text-[#2F5D46] mt-0.5 tabular-nums">
                    {correctCount} <span className="text-xs font-normal">/ {quizDeck.length}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">最高連勝</div>
                  <div className="font-mono text-2xl font-bold text-[#B83B2A] mt-0.5 tabular-nums">
                    {bestCombo} <span className="text-xs font-normal">連勝</span>
                  </div>
                </div>
              </div>

              {missedWords.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30 text-left space-y-2">
                  <div className="text-xs font-bold text-[#8C2A1C]">
                    間違えた単語（{missedWords.length}語）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {missedWords.map(mw => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => handleToggleBookmark(mw.id)}
                        className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer flex items-center gap-1 ${
                          bookmarks.has(mw.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E] font-semibold'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${bookmarks.has(mw.id) ? 'fill-[#B46914]' : ''}`} />
                        <span>{mw.word}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => restartQuiz(missedWords)}
                    className="w-full min-h-[38px] rounded-lg bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    間違えた単語だけ再挑戦
                  </button>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => restartQuiz()}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一勝負</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            currentQuestion && (
              <div className="w-full max-w-2xl flex flex-col gap-3 sm:gap-4 animate-wa-rise">
                <div className="flex items-center justify-between px-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-semibold text-[#5C544B]">
                      正解 <strong className="text-[#2F5D46]">{correctCount}</strong>
                    </span>
                    {combo >= 2 && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#FDF2F0] border border-[#B83B2A]/40 text-[#B83B2A] font-bold animate-wa-ume">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{combo}連勝</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#6B635B]">
                    No.{currentQuestion.target.id} ｜ {getKobunPart(currentQuestion.target.id)?.shortName}
                  </div>
                </div>

                <div className="wa-card rounded-2xl p-5 sm:p-7 text-center relative">
                  <WordWithRelatedDisplay
                    word={currentQuestion.target}
                    includeMeaningArea={false}
                    size="lg"
                    centered
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentQuestion.choices.map((choice, idx) => {
                    const isAnswered = selectedChoiceIdx !== null;
                    const isPicked = selectedChoiceIdx === idx;
                    const labels = ['イ', 'ロ', 'ハ', 'ニ'];

                    let cardStyle =
                      'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#1E3F5A] hover:bg-[#F5F0E6] text-[#1F1B18]';
                    if (isAnswered) {
                      if (choice.isCorrect) {
                        cardStyle = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F] ring-2 ring-[#2F5D46]/30';
                      } else if (isPicked && !choice.isCorrect) {
                        cardStyle = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                      } else {
                        cardStyle = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectChoice(idx)}
                        className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${cardStyle}`}
                      >
                        <span className="w-6 h-6 rounded-md bg-[#EFE8D8] border border-[#CFC5B0] text-[11px] font-mincho font-bold text-[#1F1B18] flex items-center justify-center shrink-0 mt-0.5">
                          {labels[idx]}
                        </span>
                        <span className="text-xs sm:text-sm font-medium leading-snug break-words">
                          {choice.meaningText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {selectedChoiceIdx !== null && (
                  <div className="p-3.5 rounded-xl bg-[#FCF9F2] border border-[#D4CBB8] flex flex-wrap items-center justify-between gap-2.5 animate-wa-rise">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mincho font-bold text-sm ${
                          currentQuestion.choices[selectedChoiceIdx].isCorrect
                            ? 'text-[#2F5D46]'
                            : 'text-[#B83B2A]'
                        }`}
                      >
                        {currentQuestion.choices[selectedChoiceIdx].isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>お見事！正解</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>惜しい！</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(currentQuestion.target.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          bookmarks.has(currentQuestion.target.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                            : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                        }`}
                      >
                        <Star
                          className={`w-3 h-3 ${
                            bookmarks.has(currentQuestion.target.id) ? 'fill-[#B46914]' : ''
                          }`}
                        />
                        <span>要復習</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextQuestion}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{quizIndex + 1 < quizDeck.length ? '次の問題へ' : '結果を見る'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )
          )
        ) : mode === 'bold_quiz' ? (
          /* ================= 1B. BOLD-ONLY KARUTA QUIZ ================= */
          boldQuizFinished ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#8C2A1C] text-[#FCF9F2] shadow-sm">
                <Highlighter className="w-8 h-8" />
              </div>

              <div>
                <div className="inline-block px-2 py-0.5 rounded bg-[#FDF2F0] border border-[#8C2A1C]/30 text-[10px] font-bold text-[#8C2A1C] mb-1">
                  試験直前｜太字意味限定
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                  太字意味限定かるた 完了
                </h2>
                <p className="text-xs text-[#5C544B] mt-1">
                  正答率 {Math.round((boldCorrectCount / Math.max(1, boldQuizDeck.length)) * 100)}%
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">正解数</div>
                  <div className="font-mono text-2xl font-bold text-[#2F5D46] mt-0.5 tabular-nums">
                    {boldCorrectCount}{' '}
                    <span className="text-xs font-normal">/ {boldQuizDeck.length}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">最高連勝</div>
                  <div className="font-mono text-2xl font-bold text-[#8C2A1C] mt-0.5 tabular-nums">
                    {boldBestCombo} <span className="text-xs font-normal">連勝</span>
                  </div>
                </div>
              </div>

              {boldMissedWords.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30 text-left space-y-2">
                  <div className="text-xs font-bold text-[#8C2A1C]">
                    間違えた重要語（{boldMissedWords.length}語）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {boldMissedWords.map(mw => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => handleToggleBookmark(mw.id)}
                        className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer flex items-center gap-1 ${
                          bookmarks.has(mw.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E] font-semibold'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${bookmarks.has(mw.id) ? 'fill-[#B46914]' : ''}`} />
                        <span>{mw.word}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => restartBoldQuiz(boldMissedWords)}
                    className="w-full min-h-[38px] rounded-lg bg-[#8C2A1C] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    間違えた重要語だけ再挑戦
                  </button>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => restartBoldQuiz()}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一勝負</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            currentBoldQuestion && (
              <div className="w-full max-w-2xl flex flex-col gap-3 sm:gap-4 animate-wa-rise">
                <div className="flex items-center justify-between px-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#8C2A1C] text-[#FCF9F2] text-[10px] font-bold">
                      太字意味限定
                    </span>
                    <span className="font-mono font-semibold text-[#5C544B]">
                      正解 <strong className="text-[#2F5D46]">{boldCorrectCount}</strong>
                    </span>
                    {boldCombo >= 2 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDF2F0] border border-[#B83B2A]/40 text-[#B83B2A] font-bold animate-wa-ume">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{boldCombo}連勝</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#6B635B]">
                    No.{currentBoldQuestion.target.id} ｜{' '}
                    {getKobunPart(currentBoldQuestion.target.id)?.shortName}
                  </div>
                </div>

                <div className="wa-card rounded-2xl p-5 sm:p-7 text-center space-y-2.5 relative border-[#8C2A1C]/35">
                  <div className="text-[11px] font-mincho text-[#8C2A1C]">
                    最頻出の太字意味を選んでください
                  </div>

                  <WordWithRelatedDisplay
                    word={currentBoldQuestion.target}
                    includeMeaningArea={false}
                    size="lg"
                    centered
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentBoldQuestion.choices.map((choice, idx) => {
                    const isAnswered = boldSelectedIdx !== null;
                    const isPicked = boldSelectedIdx === idx;
                    const labels = ['イ', 'ロ', 'ハ', 'ニ'];

                    let cardStyle =
                      'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#8C2A1C] hover:bg-[#F5F0E6] text-[#1F1B18]';
                    if (isAnswered) {
                      if (choice.isCorrect) {
                        cardStyle = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F] ring-2 ring-[#2F5D46]/30';
                      } else if (isPicked && !choice.isCorrect) {
                        cardStyle = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                      } else {
                        cardStyle = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectBoldChoice(idx)}
                        className={`min-h-[60px] p-3.5 rounded-xl border text-left transition-all flex items-start gap-2.5 cursor-pointer disabled:cursor-default ${cardStyle}`}
                      >
                        <span className="w-6 h-6 rounded-md bg-[#EFE8D8] border border-[#CFC5B0] text-[11px] font-mincho font-bold text-[#1F1B18] flex items-center justify-center shrink-0 mt-0.5">
                          {labels[idx]}
                        </span>
                        <span className="text-xs sm:text-sm font-bold leading-snug break-words">
                          {choice.meaningText}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {boldSelectedIdx !== null && (
                  <div className="p-3.5 rounded-xl bg-[#FCF9F2] border border-[#D4CBB8] flex flex-wrap items-center justify-between gap-2.5 animate-wa-rise">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mincho font-bold text-sm ${
                          currentBoldQuestion.choices[boldSelectedIdx].isCorrect
                            ? 'text-[#2F5D46]'
                            : 'text-[#B83B2A]'
                        }`}
                      >
                        {currentBoldQuestion.choices[boldSelectedIdx].isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>重要意味を即答！</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>惜しい！</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(currentBoldQuestion.target.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          bookmarks.has(currentBoldQuestion.target.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                            : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                        }`}
                      >
                        <Star
                          className={`w-3 h-3 ${
                            bookmarks.has(currentBoldQuestion.target.id) ? 'fill-[#B46914]' : ''
                          }`}
                        />
                        <span>要復習</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextBoldQuestion}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#8C2A1C] hover:bg-[#701F14] text-[#FCF9F2] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{boldQuizIndex + 1 < boldQuizDeck.length ? '次の問題へ' : '結果を見る'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )
          )
        ) : mode === 'reverse_quiz' ? (
          /* ================= 1C. REVERSE QUIZ (現代語→古語 逆引き) ================= */
          reverseFinished ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#4C327A] text-[#FCF9F2] shadow-sm">
                <ArrowRightLeft className="w-8 h-8" />
              </div>

              <div>
                <div className="inline-block px-2 py-0.5 rounded bg-[#F3EFFA] border border-[#4C327A]/30 text-[10px] font-bold text-[#4C327A] mb-1">
                  現代語 → 古文単語
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                  逆引きクイズ 稽古完了
                </h2>
                <p className="text-xs text-[#5C544B] mt-1">
                  正答率 {Math.round((reverseCorrectCount / Math.max(1, reverseDeck.length)) * 100)}%
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">正解数</div>
                  <div className="font-mono text-2xl font-bold text-[#2F5D46] mt-0.5 tabular-nums">
                    {reverseCorrectCount}{' '}
                    <span className="text-xs font-normal">/ {reverseDeck.length}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">最高連勝</div>
                  <div className="font-mono text-2xl font-bold text-[#4C327A] mt-0.5 tabular-nums">
                    {reverseBestCombo} <span className="text-xs font-normal">連勝</span>
                  </div>
                </div>
              </div>

              {reverseMissedWords.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30 text-left space-y-2">
                  <div className="text-xs font-bold text-[#8C2A1C]">
                    逆引きで間違えた単語（{reverseMissedWords.length}語）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {reverseMissedWords.map(mw => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => handleToggleBookmark(mw.id)}
                        className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer flex items-center gap-1 ${
                          bookmarks.has(mw.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E] font-semibold'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${bookmarks.has(mw.id) ? 'fill-[#B46914]' : ''}`} />
                        <span>{mw.word}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => restartReverseQuiz(reverseMissedWords)}
                    className="w-full min-h-[38px] rounded-lg bg-[#4C327A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    間違えた単語だけ再挑戦
                  </button>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => restartReverseQuiz()}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一勝負</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            currentReverseQuestion && (
              <div className="w-full max-w-2xl flex flex-col gap-3 sm:gap-4 animate-wa-rise">
                <div className="flex items-center justify-between px-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#4C327A] text-[#FCF9F2] text-[10px] font-bold">
                      現代語 → 古語
                    </span>
                    <span className="font-mono font-semibold text-[#5C544B]">
                      正解 <strong className="text-[#2F5D46]">{reverseCorrectCount}</strong>
                    </span>
                    {reverseCombo >= 2 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F3EFFA] border border-[#4C327A]/40 text-[#4C327A] font-bold">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{reverseCombo}連勝</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#6B635B]">
                    No.{currentReverseQuestion.target.id} ｜{' '}
                    {getKobunPart(currentReverseQuestion.target.id)?.shortName}
                  </div>
                </div>

                {/* Meaning Prompt Card */}
                <div className="wa-card rounded-2xl p-5 sm:p-7 text-center space-y-3 border-[#4C327A]/35">
                  <div className="text-[11px] font-mincho text-[#4C327A] font-bold">
                    この意味にあたる古文単語はどれですか？
                  </div>
                  <div className="py-1 flex justify-center">
                    <MeaningDisplay
                      meaning={currentReverseQuestion.target.meaning}
                      meanings={currentReverseQuestion.target.meanings}
                      centered
                    />
                  </div>
                  {(currentReverseQuestion.target.partOfSpeech ||
                    currentReverseQuestion.target.conjugation) && (
                    <div className="flex justify-center">
                      <PartOfSpeechBadge
                        partOfSpeech={currentReverseQuestion.target.partOfSpeech}
                        conjugation={currentReverseQuestion.target.conjugation}
                        size="sm"
                      />
                    </div>
                  )}
                </div>

                {/* 4 Kobun Word Choices */}
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
                  {currentReverseQuestion.choices.map((choice, idx) => {
                    const isAnswered = reverseSelectedIdx !== null;
                    const isPicked = reverseSelectedIdx === idx;
                    const labels = ['イ', 'ロ', 'ハ', 'ニ'];

                    let cardStyle =
                      'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#4C327A] hover:bg-[#F5F0E6] text-[#1F1B18]';
                    if (isAnswered) {
                      if (choice.isCorrect) {
                        cardStyle = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F] ring-2 ring-[#2F5D46]/30';
                      } else if (isPicked && !choice.isCorrect) {
                        cardStyle = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                      } else {
                        cardStyle = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                      }
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleSelectReverseChoice(idx)}
                        className={`min-h-[68px] p-3.5 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer disabled:cursor-default ${cardStyle}`}
                      >
                        <span className="w-6 h-6 rounded-md bg-[#EFE8D8] border border-[#CFC5B0] text-[11px] font-mincho font-bold text-[#1F1B18] flex items-center justify-center shrink-0">
                          {labels[idx]}
                        </span>
                        {choice.relatedForms && choice.relatedForms.length > 0 ? (
                          <div className="flex-1 min-w-0 overflow-x-auto">
                            <div className="flex items-stretch divide-x divide-[#D4CBB8] gap-2">
                              <div className="min-w-0 pr-1.5">
                                <div className="text-[9px] font-semibold text-[#6B635B]">見出し語</div>
                                <div className="font-mincho text-base sm:text-lg font-bold leading-snug">
                                  {choice.wordText}
                                </div>
                                {isAnswered && choice.kanjiText && (
                                  <div className="text-[11px] text-[#5C544B] truncate">
                                    【{choice.kanjiText}】
                                  </div>
                                )}
                              </div>
                              {choice.relatedForms.map((rel, rIdx) => (
                                <div key={rIdx} className="min-w-0 pl-2">
                                  <div className="text-[9px] font-semibold text-[#1E3F5A]">
                                    {rel.relationType || '関連語'}
                                  </div>
                                  <div className="font-mincho text-base sm:text-lg font-bold leading-snug">
                                    {rel.word}
                                  </div>
                                  {isAnswered && rel.kanji && (
                                    <div className="text-[11px] text-[#5C544B] truncate">
                                      【{rel.kanji}】
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="min-w-0">
                            <div className="font-mincho text-lg sm:text-xl font-bold leading-snug truncate">
                              {choice.wordText}
                            </div>
                            {isAnswered && choice.kanjiText && (
                              <div className="text-[11px] text-[#5C544B] truncate">
                                【{choice.kanjiText}】
                              </div>
                            )}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {reverseSelectedIdx !== null && (
                  <div className="p-3.5 rounded-xl bg-[#FCF9F2] border border-[#D4CBB8] flex flex-wrap items-center justify-between gap-2.5 animate-wa-rise">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mincho font-bold text-sm ${
                          currentReverseQuestion.choices[reverseSelectedIdx].isCorrect
                            ? 'text-[#2F5D46]'
                            : 'text-[#B83B2A]'
                        }`}
                      >
                        {currentReverseQuestion.choices[reverseSelectedIdx].isCorrect ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>正解！「{currentReverseQuestion.target.word}」</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>正解は「{currentReverseQuestion.target.word}」</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(currentReverseQuestion.target.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          bookmarks.has(currentReverseQuestion.target.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                            : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                        }`}
                      >
                        <Star
                          className={`w-3 h-3 ${
                            bookmarks.has(currentReverseQuestion.target.id) ? 'fill-[#B46914]' : ''
                          }`}
                        />
                        <span>要復習</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextReverseQuestion}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#4C327A] hover:bg-[#3A2460] text-[#FCF9F2] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{reverseIndex + 1 < reverseDeck.length ? '次の問題へ' : '結果を見る'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )
          )
        ) : mode === 'polysemy_quiz' ? (
          /* ================= 1D. POLYSEMY ALL-MEANING QUIZ (多義語 全意味当て切り) ================= */
          polyFinished ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#0F766E] text-[#FCF9F2] shadow-sm">
                <ListChecks className="w-8 h-8" />
              </div>

              <div>
                <div className="inline-block px-2 py-0.5 rounded bg-[#CCFBF1] border border-[#0F766E]/30 text-[10px] font-bold text-[#0F766E] mb-1">
                  多義語 全意味当て切り
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                  多義語道場 稽古完了
                </h2>
                <p className="text-xs text-[#5C544B] mt-1">
                  完全制覇率 {Math.round((polyCorrectCount / Math.max(1, polyDeck.length)) * 100)}%
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">全意味的中</div>
                  <div className="font-mono text-2xl font-bold text-[#0F766E] mt-0.5 tabular-nums">
                    {polyCorrectCount}{' '}
                    <span className="text-xs font-normal">/ {polyDeck.length}</span>
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[11px] text-[#5C544B]">最高連勝</div>
                  <div className="font-mono text-2xl font-bold text-[#B83B2A] mt-0.5 tabular-nums">
                    {polyBestCombo} <span className="text-xs font-normal">連勝</span>
                  </div>
                </div>
              </div>

              {polyMissedWords.length > 0 && (
                <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30 text-left space-y-2">
                  <div className="text-xs font-bold text-[#8C2A1C]">
                    意味を取りこぼした多義語（{polyMissedWords.length}語）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                    {polyMissedWords.map(mw => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => handleToggleBookmark(mw.id)}
                        className={`px-2 py-1 rounded-md text-[11px] border cursor-pointer flex items-center gap-1 ${
                          bookmarks.has(mw.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E] font-semibold'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${bookmarks.has(mw.id) ? 'fill-[#B46914]' : ''}`} />
                        <span>{mw.word}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => restartPolyQuiz(polyMissedWords)}
                    className="w-full min-h-[38px] rounded-lg bg-[#0F766E] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    見落とした多義語だけ再挑戦
                  </button>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={() => restartPolyQuiz()}
                  className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一勝負</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            currentPolyQuestion && (
              <div className="w-full max-w-2xl flex flex-col gap-3 sm:gap-4 animate-wa-rise">
                <div className="flex items-center justify-between px-1 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-[#0F766E] text-[#FCF9F2] text-[10px] font-bold">
                      多義語全当て
                    </span>
                    <span className="font-mono font-semibold text-[#5C544B]">
                      制覇 <strong className="text-[#0F766E]">{polyCorrectCount}</strong>
                    </span>
                    {polyCombo >= 2 && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#CCFBF1] border border-[#0F766E]/40 text-[#0F766E] font-bold">
                        <Flame className="w-3.5 h-3.5 fill-current" />
                        <span>{polyCombo}連勝</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-[#6B635B]">
                    No.{currentPolyQuestion.target.id} ｜{' '}
                    {getKobunPart(currentPolyQuestion.target.id)?.shortName}
                  </div>
                </div>

                {/* Target Word Card */}
                <div className="wa-card rounded-2xl p-5 sm:p-6 text-center space-y-2.5 relative border-[#0F766E]/35">
                  <WordWithRelatedDisplay
                    word={currentPolyQuestion.target}
                    includeMeaningArea={false}
                    size="lg"
                    centered
                  />

                  <div className="pt-1 text-xs font-semibold text-[#0F766E]">
                    この単語の意味が <strong>{currentPolyQuestion.trueCount}個</strong> あります。すべて選んで判定してください
                  </div>
                </div>

                {/* Multi-select Meaning Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {currentPolyQuestion.options.map(opt => {
                    const isSelected = polySelectedUids.has(opt.uid);
                    let cardCls = isSelected
                      ? 'bg-[#CCFBF1]/70 border-[#0F766E] text-[#0F3F3B] ring-2 ring-[#0F766E]/25'
                      : 'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#0F766E] text-[#1F1B18]';
                    let badgeText: string | null = isSelected ? '選択中' : null;
                    let badgeCls = 'bg-[#0F766E] text-[#FCF9F2]';

                    if (polySubmitted) {
                      if (opt.isTrue && isSelected) {
                        cardCls = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F] ring-2 ring-[#2F5D46]/30';
                        badgeText = '正解';
                        badgeCls = 'bg-[#2F5D46] text-[#FCF9F2]';
                      } else if (opt.isTrue && !isSelected) {
                        cardCls = 'bg-[#FEF3C7] border-[#B46914] text-[#78350F]';
                        badgeText = '見落とし';
                        badgeCls = 'bg-[#B46914] text-[#FCF9F2]';
                      } else if (!opt.isTrue && isSelected) {
                        cardCls = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                        badgeText = '誤選択';
                        badgeCls = 'bg-[#B83B2A] text-[#FCF9F2]';
                      } else {
                        cardCls = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                        badgeText = null;
                      }
                    }

                    return (
                      <button
                        key={opt.uid}
                        type="button"
                        disabled={polySubmitted}
                        onClick={() => handleTogglePolyOption(opt.uid)}
                        className={`min-h-[56px] p-3.5 rounded-xl border text-left transition-all flex items-center justify-between gap-2.5 cursor-pointer disabled:cursor-default ${cardCls}`}
                      >
                        <span className="text-xs sm:text-sm font-medium leading-snug break-words">
                          {opt.text}
                        </span>
                        {badgeText && (
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${badgeCls}`}
                          >
                            {badgeText}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Judge or Next Bar */}
                {!polySubmitted ? (
                  <button
                    type="button"
                    disabled={polySelectedUids.size === 0}
                    onClick={handleSubmitPoly}
                    className="w-full min-h-[48px] rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] disabled:opacity-45 text-[#FCF9F2] text-sm font-bold cursor-pointer shadow-sm"
                  >
                    意味を判定する（{polySelectedUids.size} / {currentPolyQuestion.trueCount}個選択中）
                  </button>
                ) : (
                  <div className="p-3.5 rounded-xl bg-[#FCF9F2] border border-[#D4CBB8] flex flex-wrap items-center justify-between gap-2.5 animate-wa-rise">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 font-mincho font-bold text-sm ${
                          polyCurrentExactMatch ? 'text-[#2F5D46]' : 'text-[#B83B2A]'
                        }`}
                      >
                        {polyCurrentExactMatch ? (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>完全制覇！すべての意味を当てました</span>
                          </>
                        ) : (
                          <>
                            <XCircle className="w-4 h-4" />
                            <span>一部見落とし・誤選択があります</span>
                          </>
                        )}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleToggleBookmark(currentPolyQuestion.target.id)}
                        className={`min-h-[34px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer ${
                          bookmarks.has(currentPolyQuestion.target.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                            : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                        }`}
                      >
                        <Star
                          className={`w-3 h-3 ${
                            bookmarks.has(currentPolyQuestion.target.id) ? 'fill-[#B46914]' : ''
                          }`}
                        />
                        <span>要復習</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleNextPolyQuestion}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0F766E] hover:bg-[#0D5E58] text-[#FCF9F2] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <span>{polyIndex + 1 < polyDeck.length ? '次の多義語へ' : '結果を見る'}</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )
          )
        ) : mode === 'timeattack' ? (
          /* ================= 2. 60-SECOND TIME ATTACK (疾風) ================= */
          rushPhase === 'ready' ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#B46914] text-[#FCF9F2] shadow-sm">
                <Zap className="w-8 h-8" />
              </div>

              <div className="space-y-2">
                <h2 className="font-mincho text-2xl font-bold text-[#1F1B18]">60秒 疾風タイムアタック</h2>
                <p className="text-xs sm:text-sm text-[#5C544B] leading-relaxed">
                  60秒間に何語答えられるか挑戦！連続正解で倍率が上がり、5連勝ごとに <strong className="text-[#B83B2A]">+2.0秒</strong> 延長されます。
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#6B635B]">3連勝〜</div>
                  <div className="font-mono font-bold text-[#B46914] mt-0.5">1.5倍</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#6B635B]">6連勝〜</div>
                  <div className="font-mono font-bold text-[#B83B2A] mt-0.5">2.0倍</div>
                </div>
                <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#6B635B]">現在の最高</div>
                  <div className="font-mono font-bold text-[#1F1B18] mt-0.5 tabular-nums">
                    {bestTimeAttackRecord}点
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={startTimeAttack}
                className="w-full min-h-[50px] rounded-xl bg-[#B46914] hover:bg-[#92520D] text-[#FCF9F2] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer shadow-sm"
              >
                <Zap className="w-4 h-4 fill-current" />
                <span>60秒チャレンジ開始</span>
              </button>
            </div>
          ) : rushPhase === 'finished' ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#B46914] text-[#FCF9F2] shadow-sm">
                <Trophy className="w-8 h-8" />
              </div>

              <div>
                {isNewRushHighScore && (
                  <div className="inline-block px-2.5 py-0.5 rounded bg-[#B83B2A] text-[#FCF9F2] text-[10px] font-bold mb-1.5">
                    自己最高記録更新！
                  </div>
                )}
                <h2 className="font-mincho text-2xl font-bold text-[#1F1B18]">タイムアップ！</h2>
                <div className="font-mono text-4xl font-bold text-[#B46914] mt-2 tabular-nums">
                  {rushScore} <span className="text-sm font-normal text-[#5C544B]">点</span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">正解数</div>
                  <div className="font-mono text-lg font-bold text-[#2F5D46] tabular-nums">
                    {rushCorrectCount}/{rushAnsweredCount}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">最高連勝</div>
                  <div className="font-mono text-lg font-bold text-[#B83B2A] tabular-nums">
                    {rushBestCombo}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">歴代最高</div>
                  <div className="font-mono text-lg font-bold text-[#1F1B18] tabular-nums">
                    {bestTimeAttackRecord}
                  </div>
                </div>
              </div>

              {rushMissedWords.length > 0 && (
                <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30 text-left space-y-1.5">
                  <div className="text-xs font-bold text-[#8C2A1C]">
                    ミスした単語（ダッシュボードへ記録済）
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-20 overflow-y-auto">
                    {rushMissedWords.map(mw => (
                      <button
                        key={mw.id}
                        type="button"
                        onClick={() => handleToggleBookmark(mw.id)}
                        className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer flex items-center gap-1 ${
                          bookmarks.has(mw.id)
                            ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E] font-semibold'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
                        }`}
                      >
                        <Star className={`w-3 h-3 ${bookmarks.has(mw.id) ? 'fill-[#B46914]' : ''}`} />
                        <span>{mw.word}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={startTimeAttack}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#B46914] hover:bg-[#92520D] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>もう一度</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            rushQuestion && (
              <div className="w-full max-w-2xl flex flex-col gap-3 sm:gap-4">
                {/* Score & Countdown HUD */}
                <div className="wa-card rounded-xl p-3 sm:p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold text-base text-[#B46914] tabular-nums">
                        {rushScore}点
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#EFE8D8] border border-[#DDD4C0] font-mono font-bold text-[#1F1B18]">
                        {rushMultiplier.toFixed(1)}倍
                      </span>
                      {rushCombo >= 2 && (
                        <span className="inline-flex items-center gap-1 text-[#B83B2A] font-bold">
                          <Flame className="w-3.5 h-3.5 fill-current" />
                          {rushCombo}連勝
                        </span>
                      )}
                    </div>
                    <div
                      className={`flex items-center gap-1 font-mono font-bold text-base tabular-nums ${
                        rushRemainingSec <= 10 ? 'text-[#B83B2A]' : 'text-[#1F1B18]'
                      }`}
                    >
                      <TimerIcon className="w-4 h-4" />
                      <span>{rushRemainingSec.toFixed(1)}秒</span>
                    </div>
                  </div>
                  <div className="w-full h-2 bg-[#E5DEC9] rounded-full overflow-hidden">
                    <div
                      style={{ width: `${Math.min(100, (rushRemainingSec / 60) * 100)}%` }}
                      className={`h-full transition-all duration-100 ${
                        rushRemainingSec <= 10 ? 'bg-[#B83B2A]' : 'bg-[#B46914]'
                      }`}
                    />
                  </div>
                </div>

                {/* Question Card */}
                <div className="wa-card rounded-2xl p-5 sm:p-7 text-center space-y-2 relative">
                  <div className="text-[11px] font-mono text-[#6B635B]">No.{rushQuestion.target.id}</div>
                  <WordWithRelatedDisplay
                    word={rushQuestion.target}
                    includeMeaningArea={false}
                    showConjugation={false}
                    size="lg"
                    centered
                  />
                  {rushFeedback && (
                    <div
                      className={`inline-block mt-1 px-3 py-0.5 rounded text-xs font-bold ${
                        rushFeedback.isCorrect
                          ? 'bg-[#ECFDF5] text-[#2F5D46]'
                          : 'bg-[#FDF2F0] text-[#B83B2A]'
                      }`}
                    >
                      {rushFeedback.deltaText}
                    </div>
                  )}
                </div>

                {/* Choices */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {rushQuestion.choices.map((choice, idx) => {
                    let cls =
                      'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B46914] hover:bg-[#F5F0E6] text-[#1F1B18]';
                    if (rushFeedback) {
                      if (choice.isCorrect) {
                        cls = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F]';
                      } else if (rushFeedback.idx === idx) {
                        cls = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                      }
                    }
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={rushFeedback !== null}
                        onClick={() => handleSelectRushChoice(idx)}
                        className={`min-h-[58px] p-3.5 rounded-xl border text-left transition-colors cursor-pointer text-xs sm:text-sm font-medium leading-snug ${cls}`}
                      >
                        {choice.meaningText}
                      </button>
                    );
                  })}
                </div>
              </div>
            )
          )
        ) : mode === 'memory' ? (
          /* ================= 3. MEMORY MATCH (古文神経衰弱) ================= */
          memoryFinished ? (
            <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
              <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#2F5D46] text-[#FCF9F2] shadow-sm">
                <Trophy className="w-8 h-8" />
              </div>

              <div>
                {isNewMemoryBest && (
                  <div className="inline-block px-2.5 py-0.5 rounded bg-[#2F5D46] text-[#FCF9F2] text-[10px] font-bold mb-1.5">
                    最速クリア更新！
                  </div>
                )}
                <h2 className="font-mincho text-2xl font-bold text-[#1F1B18]">札合わせ 制覇！</h2>
                <p className="text-xs text-[#5C544B] mt-1">すべての古文単語と意味を揃えました。</p>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">クリア時間</div>
                  <div className="font-mono text-lg font-bold text-[#2F5D46] tabular-nums">
                    {memoryElapsedSec}秒
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">手数</div>
                  <div className="font-mono text-lg font-bold text-[#1F1B18] tabular-nums">
                    {memoryMoves}回
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                  <div className="text-[10px] text-[#5C544B]">最速記録</div>
                  <div className="font-mono text-lg font-bold text-[#B83B2A] tabular-nums">
                    {bestMemoryRecord ?? memoryElapsedSec}秒
                  </div>
                </div>
              </div>

              <div className="flex gap-2.5">
                <button
                  type="button"
                  onClick={restartMemory}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>新しい札で遊ぶ</span>
                </button>
                <button
                  type="button"
                  onClick={handleExit}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Home className="w-4 h-4" />
                  <span>ホームへ</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-3xl flex flex-col gap-3 sm:gap-4 animate-wa-rise">
              <div className="flex items-center justify-between text-xs px-1">
                <div className="flex items-center gap-3 font-mono tabular-nums">
                  <span>
                    揃い <strong className="text-[#2F5D46]">{matchedWordIds.size}</strong>/{memoryCards.length / 2}組
                  </span>
                  <span className="text-[#6B635B]">手数 {memoryMoves}回</span>
                  <span className="text-[#6B635B]">{memoryElapsedSec}秒</span>
                </div>
                <button
                  type="button"
                  onClick={restartMemory}
                  className="px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[11px] font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>シャッフル</span>
                </button>
              </div>

              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 sm:gap-3">
                {memoryCards.map((card, idx) => {
                  const isMatched = matchedWordIds.has(card.wordId);
                  const isFlippedCard = isMatched || flippedIndices.includes(idx);

                  return (
                    <button
                      key={card.uid}
                      type="button"
                      disabled={isMatched || memoryLocked}
                      onClick={() => handleFlipMemoryCard(idx)}
                      className={`min-h-[92px] sm:min-h-[112px] p-2.5 rounded-xl border transition-all flex flex-col items-center justify-center text-center cursor-pointer disabled:cursor-default ${
                        isMatched
                          ? 'bg-[#ECFDF5] border-[#2F5D46] text-[#1E3A2F]'
                          : isFlippedCard
                          ? card.kind === 'word'
                            ? 'bg-[#FCF9F2] border-[#B83B2A] text-[#1F1B18] shadow-sm'
                            : 'bg-[#F5F0E6] border-[#1E3F5A] text-[#1F1B18] shadow-sm'
                          : 'bg-gradient-to-br from-[#2C2420] to-[#1A1614] border-[#4A3F38] hover:border-[#B83B2A] text-[#D4CBB8]'
                      }`}
                    >
                      {isFlippedCard ? (
                        <>
                          <span
                            className={`text-[10px] font-mono mb-1 px-1.5 py-0.5 rounded ${
                              isMatched
                                ? 'bg-[#2F5D46] text-[#FCF9F2]'
                                : card.kind === 'word'
                                ? 'bg-[#FDF2F0] text-[#B83B2A]'
                                : 'bg-[#F0F4F8] text-[#1E3F5A]'
                            }`}
                          >
                            {card.kind === 'word' ? '古語' : '意味'}
                          </span>
                          {card.kind === 'word' &&
                          card.wordItem.relatedForms &&
                          card.wordItem.relatedForms.length > 0 ? (
                            <div className="flex items-center justify-center gap-1.5 divide-x divide-[#D4CBB8] flex-wrap">
                              <span className="font-mincho text-sm sm:text-base font-bold">
                                {card.text}
                              </span>
                              {card.wordItem.relatedForms.map((rel, rIdx) => (
                                <span
                                  key={rIdx}
                                  className="pl-1.5 font-mincho text-sm sm:text-base font-bold"
                                >
                                  {rel.word}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span
                              className={`${
                                card.kind === 'word'
                                  ? 'font-mincho text-base sm:text-lg font-bold'
                                  : 'text-[11px] sm:text-xs font-medium leading-snug line-clamp-3'
                              }`}
                            >
                              {card.text}
                            </span>
                          )}
                        </>
                      ) : (
                        <div className="flex flex-col items-center gap-1 opacity-75">
                          <Flower2 className="w-6 h-6 text-[#D97683]" />
                          <span className="font-mincho text-[10px] tracking-widest">言の葉札</span>
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )
        ) : flashFinished ? (
          /* ================= 4. FLASHCARD FINISHED ================= */
          <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-wa-rise">
            <div className="relative inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#1E3F5A] text-[#FCF9F2] shadow-sm">
              <CheckCircle className="w-8 h-8" />
            </div>

            <div>
              <h2 className="font-mincho text-xl font-bold text-[#1F1B18]">めくり稽古 完了</h2>
              <p className="text-xs text-[#5C544B] mt-1">
                {flashDeck.length} 枚の札を確認しました。
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#2F5D46]/30">
                <div className="text-[11px] text-[#2F5D46]">覚えた札</div>
                <div className="font-mono text-2xl font-bold text-[#2F5D46] mt-0.5 tabular-nums">
                  {flashMasteredSessionCount} 枚
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#B46914]/30">
                <div className="text-[11px] text-[#92400E]">要復習の札</div>
                <div className="font-mono text-2xl font-bold text-[#92400E] mt-0.5 tabular-nums">
                  {flashReviewIds.length} 枚
                </div>
              </div>
            </div>

            {flashReviewIds.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  const idSet = new Set(flashReviewIds);
                  restartFlashcards(words.filter(w => idSet.has(w.id)));
                }}
                className="w-full min-h-[44px] rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold cursor-pointer"
              >
                要復習の {flashReviewIds.length} 枚だけをもう一度めくる
              </button>
            )}

            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => restartFlashcards()}
                className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-bold text-[#1F1B18] cursor-pointer"
              >
                最初から
              </button>
              <button
                type="button"
                onClick={handleExit}
                className="flex-1 min-h-[44px] rounded-xl bg-[#1F1B18] text-[#FCF9F2] text-xs font-bold cursor-pointer"
              >
                ホームへ
              </button>
            </div>
          </div>
        ) : (
          /* ACTIVE 3D FLIP FLASHCARD */
          currentFlashWord && (
            <div
              className={`w-full ${
                currentFlashWord.relatedForms && currentFlashWord.relatedForms.length > 0
                  ? 'max-w-2xl'
                  : 'max-w-lg'
              } flex flex-col gap-4 animate-wa-rise`}
            >
              <div className="flex items-center justify-between text-xs text-[#5C544B] px-1">
                <span className="font-mono font-semibold">
                  札 {flashIndex + 1} / {flashDeck.length}
                </span>
                <span>カードをタップして裏返す</span>
              </div>

              <div
                onClick={() => {
                  if (settings.soundEnabled) playCardFlipSound(settings.soundVolume);
                  setIsFlipped(f => !f);
                }}
                className="perspective-1000 w-full cursor-pointer"
              >
                <div
                  className={`relative w-full ${
                    currentFlashWord.relatedForms && currentFlashWord.relatedForms.length > 0
                      ? 'min-h-[340px] sm:min-h-[380px]'
                      : 'min-h-[290px] sm:min-h-[330px]'
                  } transition-transform duration-500 transform-style-3d ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* FRONT */}
                  <div className="absolute inset-0 backface-hidden wa-card rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-between text-center overflow-y-auto">
                    <div className="w-full flex items-center justify-between text-xs text-[#6B635B] font-mono shrink-0">
                      <span>
                        No.{currentFlashWord.id} ｜ {getKobunPart(currentFlashWord.id)?.shortName}
                      </span>
                    </div>

                    <div className="w-full py-3">
                      <WordWithRelatedDisplay
                        word={currentFlashWord}
                        includeMeaningArea={false}
                        size="lg"
                        centered
                      />
                    </div>

                    <div className="text-xs text-[#8C8378] font-mincho inline-flex items-center gap-1 shrink-0">
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>タップして意味を確認</span>
                    </div>
                  </div>

                  {/* BACK */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 wa-card rounded-2xl p-5 sm:p-7 flex flex-col items-center justify-between text-center overflow-y-auto">
                    <div className="w-full flex items-center justify-between pb-2 border-b border-[#E5DEC9] text-xs shrink-0">
                      <span className="font-mincho font-bold text-[#1F1B18]">
                        {currentFlashWord.word}
                        {currentFlashWord.kanji ? `（${currentFlashWord.kanji}）` : ''}
                      </span>
                      <span className="font-mono text-[#6B635B]">No.{currentFlashWord.id}</span>
                    </div>

                    <div className="py-3 w-full">
                      <WordWithRelatedDisplay
                        word={currentFlashWord}
                        showMeanings
                        includeMeaningArea
                        showNotes
                        mnemonic={getWordKnowledge(currentFlashWord, allWords).mnemonic}
                        size="md"
                        centered
                      />
                    </div>

                    <div className="text-xs text-[#8C8378] shrink-0">下のボタンで記憶状況を記録</div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => handleFlashJudge(false)}
                  className="min-h-[52px] px-4 py-3 rounded-xl border border-[#B46914] bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <Star className="w-4 h-4 fill-[#B46914]" />
                  <span>まだ・要復習</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleFlashJudge(true)}
                  className="min-h-[52px] px-4 py-3 rounded-xl bg-[#2F5D46] hover:bg-[#234735] text-[#FCF9F2] font-bold text-xs sm:text-sm flex items-center justify-center gap-2 cursor-pointer active:scale-[0.98]"
                >
                  <CheckCircle className="w-4 h-4" />
                  <span>覚えた！次へ</span>
                </button>
              </div>
            </div>
          )
        )}
        </div>
      </main>
    </div>
  );
};
