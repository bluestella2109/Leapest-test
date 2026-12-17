import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  ArrowLeft,
  FileCheck2,
  Clock,
  CheckCircle2,
  XCircle,
  Flag,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  ArrowLeftRight,
  Eye,
  Volume2,
  VolumeX,
  ClipboardCheck,
  AlertCircle,
  ScrollText,
  HelpCircle,
} from 'lucide-react';
import { WordItem, TimerSettings, KOBUN_CHAPTERS } from '../types';
import {
  JODOSHI_ENTRIES,
  JodoshiEntry,
  JodoshiExample,
  gradeJodoshiWrittenAnswer,
} from '../data/jodoshiData';
import {
  UnderlinedSentence,
  VerticalConjugationTable,
} from './JodoshiSharedViews';
import {
  formatMeaningsPlain,
  getResolvedMeanings,
  hasBoldMeaning,
  parseMeaningEntries,
} from '../utils/meaning';
import { recordLearningSession, formatDurationHuman } from '../utils/history';
import { recordWordHit, recordWordMiss, getGamificationStats } from '../utils/gamification';
import { getForgettingCurveSummary } from '../utils/forgettingCurve';
import { getWordBookmarks, getMasteredWords } from '../utils/wordbook';
import { playQuizPinponSound, playQuizBubuuSound } from '../utils/audio';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { MeaningDisplay } from './MeaningDisplay';
import { WordWithRelatedDisplay } from './WordWithRelatedDisplay';
import { getWordKnowledge } from '../utils/wordKnowledge';
import { SiteLogo } from './SiteLogo';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { WordSetQuickBar } from './WordSetQuickBar';
import {
  SavedWordSet,
  WORD_SETS_UPDATED_EVENT,
  formatCompactWordIds,
  getSavedWordSets,
  resolveWordSetWords,
} from '../utils/wordSets';

export type TestDirection = 'word_to_meaning' | 'meaning_to_word' | 'mixed';
export type TestAnswerStyle = 'choice' | 'written';
export type TestScopeMode = 'range' | 'wordset' | 'custom' | 'all' | 'bold' | 'review' | 'chapter';
export type TestTimeLimit = 'none' | 'total_300' | 'total_600' | 'per_15';
export type TestGradingMode = 'batch' | 'immediate';
export type JodoshiTestScope = 'all' | 'connection' | 'range' | 'individual';
export type JodoshiConnFilter = '未然形' | '連用形' | '終止形' | '体言・その他';

interface ExamQuestion {
  index: number;
  word: WordItem;
  direction: 'word_to_meaning' | 'meaning_to_word';
  promptText: string;
  subHint?: string;
  options: Array<{ id: number; label: string; sub?: string }>;
  expectedLabels: string[];
  correctChoiceId: number;
}

interface GradedItem {
  question: ExamQuestion;
  userAnswerLabel: string;
  userChoiceId: number | null;
  isCorrect: boolean;
  answered: boolean;
}

interface JodoshiExamQuestion {
  index: number;
  entry: JodoshiEntry;
  example: JodoshiExample;
}

interface JodoshiWrittenAnswer {
  meaning: string;
  baseForm: string;
  conjugationForm: string;
}

interface JodoshiGradedItem {
  question: JodoshiExamQuestion;
  userAnswer: JodoshiWrittenAnswer;
  meaningOk: boolean;
  baseFormOk: boolean;
  conjugationFormOk: boolean;
  allOk: boolean;
  answered: boolean;
}

interface SeriousTestScreenProps {
  words: WordItem[];
  settings: TimerSettings;
  jodoshiEntries?: JodoshiEntry[];
  initialSubject?: 'words' | 'jodoshi';
  customSessionWordIds?: number[] | null;
  activeWordSetId?: string | null;
  onApplyWordSet?: (set: SavedWordSet, target?: 'apply_only' | 'timer' | 'test' | 'dojo') => void;
  onExit: () => void;
}

function normalizeAnswerText(raw: string): string {
  return raw
    .trim()
    .replace(/\*\*/g, '')
    .replace(/[①②③④⑤⑥⑦⑧⑨⑩・、。,.\s　]/g, '')
    .replace(/[〜～\-ー]/g, '')
    .replace(/[（）()【】\[\]「」『』]/g, '')
    .toLowerCase();
}

function splitAcceptableTokens(word: WordItem, dir: 'word_to_meaning' | 'meaning_to_word'): string[] {
  if (dir === 'meaning_to_word') {
    const tokens = new Set<string>();
    const add = (s?: string) => {
      if (!s) return;
      const cleaned = s.trim();
      if (!cleaned) return;
      tokens.add(normalizeAnswerText(cleaned));
      cleaned.split(/[・／/、,，\s]+/).forEach(part => {
        const norm = normalizeAnswerText(part);
        if (norm.length >= 1) tokens.add(norm);
      });
    };
    add(word.word);
    add(word.kanji);
    return Array.from(tokens).filter(Boolean);
  }

  const tokens = new Set<string>();
  const entries =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning || '');
  entries.forEach(entry => {
    const plain = entry.text.replace(/\*\*/g, '').trim();
    if (!plain) return;
    tokens.add(normalizeAnswerText(plain));
    plain.split(/[・／/、,，。；;]+/).forEach(part => {
      const strippedParen = part.replace(/[（(][^）)]*[）)]/g, '').trim();
      const normA = normalizeAnswerText(part);
      const normB = normalizeAnswerText(strippedParen);
      if (normA.length >= 2) tokens.add(normA);
      if (normB.length >= 2) tokens.add(normB);
    });
  });
  const fullPlain = formatMeaningsPlain(entries);
  if (fullPlain) tokens.add(normalizeAnswerText(fullPlain));
  return Array.from(tokens).filter(Boolean);
}

function getChoiceLabel(word: WordItem, dir: 'word_to_meaning' | 'meaning_to_word'): string {
  if (dir === 'meaning_to_word') {
    return word.kanji ? `${word.word}（${word.kanji}）` : word.word;
  }
  const entries = getResolvedMeanings(word);
  if (entries.length > 0) {
    return formatMeaningsPlain(entries.slice(0, 2));
  }
  return formatMeaningsPlain(word.meanings || []) || word.meaning || '—';
}

function getPromptMeaningsText(word: WordItem): string {
  const entries =
    word.meanings && word.meanings.length > 0
      ? word.meanings
      : parseMeaningEntries(word.meaning || '');
  if (entries.length > 0) {
    return entries
      .map((e, idx) => `${idx + 1}. ${e.text.replace(/\*\*/g, '')}`)
      .join('　');
  }
  return word.meaning.replace(/\*\*/g, '') || '—';
}

function getGradeSeal(pct: number): { seal: string; label: string; colorClass: string } {
  if (pct >= 90) return { seal: '秀', label: '合格（最優秀）', colorClass: 'bg-[#2F5D46] text-[#FCF9F2] border-[#1F4231]' };
  if (pct >= 80) return { seal: '優', label: '合格（優秀）', colorClass: 'bg-[#1E3F5A] text-[#FCF9F2] border-[#142C40]' };
  if (pct >= 70) return { seal: '良', label: '合格（良好）', colorClass: 'bg-[#B46914] text-[#FCF9F2] border-[#8C500E]' };
  if (pct >= 60) return { seal: '可', label: '合格（基礎到達）', colorClass: 'bg-[#5C544B] text-[#FCF9F2] border-[#3F3831]' };
  return { seal: '再', label: '要復習（再試験推奨）', colorClass: 'bg-[#B83B2A] text-[#FCF9F2] border-[#8C2A1C]' };
}

export const SeriousTestScreen: React.FC<SeriousTestScreenProps> = ({
  words,
  settings,
  jodoshiEntries = JODOSHI_ENTRIES,
  initialSubject = 'words',
  customSessionWordIds = null,
  activeWordSetId = null,
  onApplyWordSet,
  onExit,
}) => {
  // Configuration state
  const [subject, setSubject] = useState<'words' | 'jodoshi'>(initialSubject);
  const [savedWordSets, setSavedWordSets] = useState<SavedWordSet[]>(() => getSavedWordSets());
  const [selectedWordSetId, setSelectedWordSetId] = useState<string | null>(() => {
    if (activeWordSetId) return activeWordSetId;
    return null;
  });
  const [stage, setStage] = useState<'setup' | 'active' | 'summary'>('setup');
  const [direction, setDirection] = useState<TestDirection>('word_to_meaning');
  const [answerStyle, setAnswerStyle] = useState<TestAnswerStyle>('choice');
  const [scopeMode, setScopeMode] = useState<TestScopeMode>(() =>
    activeWordSetId
      ? 'wordset'
      : customSessionWordIds && customSessionWordIds.length > 0
      ? 'custom'
      : 'range'
  );
  const [selectedChapterId, setSelectedChapterId] = useState<string>('ch1');
  const [questionCount, setQuestionCount] = useState<number>(20);
  const [timeLimit, setTimeLimit] = useState<TestTimeLimit>('none');
  const [gradingMode, setGradingMode] = useState<TestGradingMode>('batch');
  const [showKanjiHint, setShowKanjiHint] = useState<boolean>(true);
  const [examSoundOn, setExamSoundOn] = useState<boolean>(false);

  // Jodoshi configuration state
  const maxJodoshiId = useMemo(
    () => (jodoshiEntries.length > 0 ? Math.max(...jodoshiEntries.map(e => e.id)) : 28),
    [jodoshiEntries]
  );
  const [jodoshiScope, setJodoshiScope] = useState<JodoshiTestScope>('all');
  const [jodoshiConnGroup, setJodoshiConnGroup] = useState<JodoshiConnFilter>('未然形');
  const [jodoshiStartId, setJodoshiStartId] = useState<number>(1);
  const [jodoshiEndId, setJodoshiEndId] = useState<number>(maxJodoshiId);
  const [selectedJodoshiIds, setSelectedJodoshiIds] = useState<number[]>([]);
  const [jodoshiQuestionCount, setJodoshiQuestionCount] = useState<number>(10);
  const [showJodoshiTransHint, setShowJodoshiTransHint] = useState<boolean>(true);

  useEffect(() => {
    setJodoshiEndId(prev => (prev > maxJodoshiId ? maxJodoshiId : prev));
  }, [maxJodoshiId]);

  useEffect(() => {
    if (stage === 'setup') {
      setSubject(initialSubject);
    }
  }, [initialSubject, stage]);

  useEffect(() => {
    if (subject === 'jodoshi' && timeLimit === 'per_15') {
      setTimeLimit('none');
    }
  }, [subject, timeLimit]);

  useEffect(() => {
    const sync = () => setSavedWordSets(getSavedWordSets());
    window.addEventListener(WORD_SETS_UPDATED_EVENT, sync);
    return () => window.removeEventListener(WORD_SETS_UPDATED_EVENT, sync);
  }, []);

  useEffect(() => {
    if (activeWordSetId) {
      setSelectedWordSetId(activeWordSetId);
      setScopeMode('wordset');
    } else if (customSessionWordIds && customSessionWordIds.length > 0) {
      setScopeMode('custom');
    }
  }, [activeWordSetId, customSessionWordIds]);

  // Active exam state (Words)
  const [questions, setQuestions] = useState<ExamQuestion[]>([]);
  const [currentIdx, setCurrentIdx] = useState<number>(0);
  const [choiceAnswers, setChoiceAnswers] = useState<Record<number, number | null>>({});
  const [writtenAnswers, setWrittenAnswers] = useState<Record<number, string>>({});
  const [flaggedIndices, setFlaggedIndices] = useState<Set<number>>(new Set());
  const [immediateChecked, setImmediateChecked] = useState<Record<number, boolean>>({});
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [perQRemainSec, setPerQRemainSec] = useState<number>(15);
  const [confirmExitOpen, setConfirmExitOpen] = useState<boolean>(false);
  const [confirmSubmitOpen, setConfirmSubmitOpen] = useState<boolean>(false);

  // Active exam state (Jodoshi)
  const [jodoshiQuestions, setJodoshiQuestions] = useState<JodoshiExamQuestion[]>([]);
  const [jodoshiAnswers, setJodoshiAnswers] = useState<Record<number, JodoshiWrittenAnswer>>({});
  const [jodoshiHintShown, setJodoshiHintShown] = useState<Record<number, boolean>>({});
  const [jodoshiGradedItems, setJodoshiGradedItems] = useState<JodoshiGradedItem[]>([]);

  // Summary state
  const [gradedItems, setGradedItems] = useState<GradedItem[]>([]);
  const [summaryFilter, setSummaryFilter] = useState<'all' | 'wrong'>('all');

  const writtenInputRef = useRef<HTMLInputElement | null>(null);
  const jodoshiMeaningInputRef = useRef<HTMLInputElement | null>(null);
  const jodoshiBaseInputRef = useRef<HTMLInputElement | null>(null);
  const jodoshiConjInputRef = useRef<HTMLInputElement | null>(null);
  const hasRecordedSessionRef = useRef<boolean>(false);

  const boldCount = useMemo(() => words.filter(hasBoldMeaning).length, [words]);

  const poolWords = useMemo(() => {
    if (words.length === 0) return [];
    if (scopeMode === 'custom' && customSessionWordIds && customSessionWordIds.length > 0) {
      const idSet = new Set(customSessionWordIds);
      const customMatched = words.filter(w => idSet.has(w.id));
      if (customMatched.length > 0) return customMatched;
    }
    if (scopeMode === 'wordset') {
      const targetSet =
        savedWordSets.find(s => s.id === selectedWordSetId) || savedWordSets[0] || null;
      if (targetSet) {
        const resolved = resolveWordSetWords(targetSet, words);
        if (resolved.length > 0) return resolved;
      }
    }
    if (scopeMode === 'range') {
      const ranged = words.filter(w => w.id >= settings.rangeStart && w.id <= settings.rangeEnd);
      return ranged.length >= 4 ? ranged : words;
    }
    if (scopeMode === 'bold') {
      const b = words.filter(hasBoldMeaning);
      return b.length > 0 ? b : words;
    }
    if (scopeMode === 'chapter') {
      const ch = KOBUN_CHAPTERS.find(c => c.id === selectedChapterId);
      if (ch) {
        const cw = words.filter(w => w.id >= ch.start && w.id <= ch.end);
        if (cw.length > 0) return cw;
      }
      return words;
    }
    if (scopeMode === 'review') {
      const summary = getForgettingCurveSummary({
        words,
        bookmarks: getWordBookmarks(),
        mastered: getMasteredWords(),
        missCounts: getGamificationStats().wordMissCounts,
      });
      return summary.dueWords.length >= 4 ? summary.dueWords : summary.todayReview10;
    }
    return words;
  }, [
    words,
    scopeMode,
    customSessionWordIds,
    savedWordSets,
    selectedWordSetId,
    settings.rangeStart,
    settings.rangeEnd,
    selectedChapterId,
  ]);

  const poolJodoshiExamples = useMemo(() => {
    let entriesPool = jodoshiEntries;
    if (jodoshiScope === 'connection') {
      entriesPool = jodoshiEntries.filter(e =>
        jodoshiConnGroup === '体言・その他'
          ? e.connectionGroup === '体言・連体形' ||
            e.connectionGroup === '体言' ||
            e.connectionGroup === 'その他'
          : e.connectionGroup === jodoshiConnGroup
      );
    } else if (jodoshiScope === 'range') {
      const lo = Math.min(jodoshiStartId, jodoshiEndId);
      const hi = Math.max(jodoshiStartId, jodoshiEndId);
      entriesPool = jodoshiEntries.filter(e => e.id >= lo && e.id <= hi);
    } else if (jodoshiScope === 'individual') {
      const idSet = new Set(selectedJodoshiIds);
      entriesPool = jodoshiEntries.filter(e => idSet.has(e.id));
    }

    const pairs: Array<{ entry: JodoshiEntry; example: JodoshiExample }> = [];
    entriesPool.forEach(entry => {
      (entry.examples || []).forEach(example => {
        pairs.push({ entry, example });
      });
    });
    return { entriesCount: entriesPool.length, pairs };
  }, [
    jodoshiEntries,
    jodoshiScope,
    jodoshiConnGroup,
    jodoshiStartId,
    jodoshiEndId,
    selectedJodoshiIds,
  ]);

  const effectiveMaxQuestions =
    subject === 'jodoshi' ? poolJodoshiExamples.pairs.length : poolWords.length;

  const buildQuestions = useCallback(
    (sourceWords: WordItem[], count: number): ExamQuestion[] => {
      const shuffled = [...sourceWords];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      const selected = shuffled.slice(0, Math.min(count, shuffled.length));
      const distractorPool = words.length >= 4 ? words : sourceWords;

      return selected.map((target, index) => {
        const resolvedDir: 'word_to_meaning' | 'meaning_to_word' =
          direction === 'mixed'
            ? index % 2 === 0
              ? 'word_to_meaning'
              : 'meaning_to_word'
            : direction;

        const others = distractorPool
          .filter(w => w.id !== target.id)
          .sort(() => Math.random() - 0.5)
          .slice(0, 3);

        const rawChoices = [target, ...others].sort(() => Math.random() - 0.5);

        return {
          index,
          word: target,
          direction: resolvedDir,
          promptText:
            resolvedDir === 'word_to_meaning' ? target.word : getPromptMeaningsText(target),
          subHint:
            resolvedDir === 'word_to_meaning'
              ? [
                  showKanjiHint && target.kanji ? `【${target.kanji}】` : '',
                  target.partOfSpeech || '',
                  target.conjugation || '',
                ]
                  .filter(Boolean)
                  .join(' ・ ')
              : target.partOfSpeech
              ? `品詞：${target.partOfSpeech}${target.conjugation ? `（${target.conjugation}）` : ''}`
              : undefined,
          options: rawChoices.map(opt => ({
            id: opt.id,
            label: getChoiceLabel(opt, resolvedDir),
            sub:
              resolvedDir === 'word_to_meaning'
                ? undefined
                : opt.partOfSpeech || undefined,
          })),
          expectedLabels: splitAcceptableTokens(target, resolvedDir),
          correctChoiceId: target.id,
        };
      });
    },
    [words, direction, showKanjiHint]
  );

  const startExam = useCallback(
    (overrideWords?: WordItem[]) => {
      const basePool = overrideWords && overrideWords.length > 0 ? overrideWords : poolWords;
      if (basePool.length === 0) return;
      const targetCount =
        overrideWords && overrideWords.length > 0
          ? overrideWords.length
          : questionCount === 0
          ? basePool.length
          : Math.min(questionCount, basePool.length);

      const built = buildQuestions(basePool, targetCount);
      setQuestions(built);
      setCurrentIdx(0);
      setChoiceAnswers({});
      setWrittenAnswers({});
      setFlaggedIndices(new Set());
      setImmediateChecked({});
      setElapsedSec(0);
      setPerQRemainSec(15);
      setGradedItems([]);
      setSummaryFilter('all');
      setConfirmExitOpen(false);
      setConfirmSubmitOpen(false);
      hasRecordedSessionRef.current = false;
      setStage('active');
    },
    [poolWords, questionCount, buildQuestions]
  );

  const gradeSingleQuestion = useCallback(
    (q: ExamQuestion, choiceId: number | null | undefined, writtenText: string | undefined): GradedItem => {
      if (answerStyle === 'choice') {
        const chosen = choiceId ?? null;
        const chosenOpt = q.options.find(o => o.id === chosen);
        return {
          question: q,
          userChoiceId: chosen,
          userAnswerLabel: chosenOpt ? chosenOpt.label : '未解答',
          isCorrect: chosen === q.correctChoiceId,
          answered: chosen !== null,
        };
      }

      const rawInput = (writtenText || '').trim();
      if (!rawInput) {
        return {
          question: q,
          userChoiceId: null,
          userAnswerLabel: '未記入',
          isCorrect: false,
          answered: false,
        };
      }
      const normInput = normalizeAnswerText(rawInput);
      const isMatch =
        normInput.length > 0 &&
        q.expectedLabels.some(
          expected =>
            expected === normInput ||
            (normInput.length >= 2 && expected.includes(normInput)) ||
            (expected.length >= 2 && normInput.includes(expected))
        );
      return {
        question: q,
        userChoiceId: null,
        userAnswerLabel: rawInput,
        isCorrect: isMatch,
        answered: true,
      };
    },
    [answerStyle]
  );

  const startJodoshiExam = useCallback(
    (overridePairs?: Array<{ entry: JodoshiEntry; example: JodoshiExample }>) => {
      const basePairs =
        overridePairs && overridePairs.length > 0 ? overridePairs : poolJodoshiExamples.pairs;
      if (basePairs.length === 0) return;

      const shuffled = [...basePairs];
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }

      const targetCount =
        overridePairs && overridePairs.length > 0
          ? shuffled.length
          : jodoshiQuestionCount === 0
          ? shuffled.length
          : Math.min(jodoshiQuestionCount, shuffled.length);

      const built: JodoshiExamQuestion[] = shuffled
        .slice(0, targetCount)
        .map((pair, index) => ({
          index,
          entry: pair.entry,
          example: pair.example,
        }));

      setJodoshiQuestions(built);
      setJodoshiAnswers({});
      setJodoshiHintShown({});
      setJodoshiGradedItems([]);
      setCurrentIdx(0);
      setFlaggedIndices(new Set());
      setImmediateChecked({});
      setElapsedSec(0);
      setSummaryFilter('all');
      setConfirmExitOpen(false);
      setConfirmSubmitOpen(false);
      hasRecordedSessionRef.current = false;
      setStage('active');
    },
    [poolJodoshiExamples.pairs, jodoshiQuestionCount]
  );

  const gradeSingleJodoshi = useCallback(
    (q: JodoshiExamQuestion, rawAns?: JodoshiWrittenAnswer): JodoshiGradedItem => {
      const userAnswer: JodoshiWrittenAnswer = {
        meaning: (rawAns?.meaning || '').trim(),
        baseForm: (rawAns?.baseForm || '').trim(),
        conjugationForm: (rawAns?.conjugationForm || '').trim(),
      };
      const answered = Boolean(
        userAnswer.meaning || userAnswer.baseForm || userAnswer.conjugationForm
      );
      const checked = gradeJodoshiWrittenAnswer(
        q.example,
        userAnswer.meaning,
        userAnswer.baseForm,
        userAnswer.conjugationForm
      );
      return {
        question: q,
        userAnswer,
        meaningOk: checked.meaningOk,
        baseFormOk: checked.baseFormOk,
        conjugationFormOk: checked.conjugationFormOk,
        allOk: checked.allOk,
        answered,
      };
    },
    []
  );

  const finishAndGradeJodoshiExam = useCallback(() => {
    if (jodoshiQuestions.length === 0) return;
    const results = jodoshiQuestions.map(q => gradeSingleJodoshi(q, jodoshiAnswers[q.index]));
    setJodoshiGradedItems(results);
    setConfirmSubmitOpen(false);
    setStage('summary');

    if (!hasRecordedSessionRef.current) {
      hasRecordedSessionRef.current = true;
      const ids = results.map(r => r.question.entry.id);
      const jodoshiCorrect = results.filter(r => r.allOk).length;
      recordLearningSession({
        durationSeconds: Math.max(5, elapsedSec),
        wordsCount: results.length,
        rangeStart: Math.min(...ids),
        rangeEnd: Math.max(...ids),
        displayMode: 'word_and_timer',
        completed: true,
        correctCount: jodoshiCorrect,
        totalQuestions: results.length,
      });
    }
  }, [jodoshiQuestions, jodoshiAnswers, gradeSingleJodoshi, elapsedSec]);

  const finishAndGradeExam = useCallback(() => {
    if (subject === 'jodoshi') {
      finishAndGradeJodoshiExam();
      return;
    }
    if (questions.length === 0) return;
    const results = questions.map(q =>
      gradeSingleQuestion(q, choiceAnswers[q.index], writtenAnswers[q.index])
    );
    setGradedItems(results);
    setConfirmSubmitOpen(false);
    setStage('summary');

    if (!hasRecordedSessionRef.current) {
      hasRecordedSessionRef.current = true;
      results.forEach(item => {
        if (item.isCorrect) {
          recordWordHit(item.question.word.id);
        } else {
          recordWordMiss(item.question.word.id);
        }
      });
      const ids = results.map(r => r.question.word.id);
      const wordsCorrect = results.filter(r => r.isCorrect).length;
      recordLearningSession({
        durationSeconds: Math.max(5, elapsedSec),
        wordsCount: results.length,
        rangeStart: Math.min(...ids),
        rangeEnd: Math.max(...ids),
        displayMode: 'word_and_timer',
        completed: true,
        correctCount: wordsCorrect,
        totalQuestions: results.length,
        skipAccuracyBatch: true,
      });
    }
  }, [
    subject,
    finishAndGradeJodoshiExam,
    questions,
    choiceAnswers,
    writtenAnswers,
    gradeSingleQuestion,
    elapsedSec,
  ]);

  const activeTotalCount = subject === 'jodoshi' ? jodoshiQuestions.length : questions.length;

  // Exam timer tick
  useEffect(() => {
    if (stage !== 'active') return;
    const id = window.setInterval(() => {
      setElapsedSec(prev => {
        const next = prev + 1;
        if (timeLimit === 'total_300' && next >= 300) {
          finishAndGradeExam();
        } else if (timeLimit === 'total_600' && next >= 600) {
          finishAndGradeExam();
        }
        return next;
      });
      if (subject === 'words' && timeLimit === 'per_15') {
        setPerQRemainSec(prev => {
          if (prev <= 1) {
            setCurrentIdx(c => {
              if (c + 1 >= activeTotalCount) {
                finishAndGradeExam();
                return c;
              }
              return c + 1;
            });
            return 15;
          }
          return prev - 1;
        });
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [stage, subject, timeLimit, activeTotalCount, finishAndGradeExam]);

  useEffect(() => {
    if (stage !== 'active') return;
    if (subject === 'jodoshi') {
      jodoshiMeaningInputRef.current?.focus();
    } else if (answerStyle === 'written') {
      writtenInputRef.current?.focus();
    }
  }, [stage, currentIdx, subject, answerStyle]);

  const currentQuestion = subject === 'words' ? questions[currentIdx] || null : null;
  const currentJodoshiQuestion =
    subject === 'jodoshi' ? jodoshiQuestions[currentIdx] || null : null;
  const currentQuestionIndex =
    subject === 'jodoshi'
      ? currentJodoshiQuestion?.index ?? -1
      : currentQuestion?.index ?? -1;
  const isCurrentChecked =
    currentQuestionIndex >= 0 ? Boolean(immediateChecked[currentQuestionIndex]) : false;

  const handleSelectChoice = useCallback(
    (optionId: number) => {
      if (!currentQuestion) return;
      if (gradingMode === 'immediate' && immediateChecked[currentQuestion.index]) return;

      setChoiceAnswers(prev => ({ ...prev, [currentQuestion.index]: optionId }));

      if (gradingMode === 'immediate') {
        setImmediateChecked(prev => ({ ...prev, [currentQuestion.index]: true }));
        if (examSoundOn && settings.soundEnabled) {
          if (optionId === currentQuestion.correctChoiceId) {
            playQuizPinponSound(settings.soundVolume);
          } else {
            playQuizBubuuSound(settings.soundVolume);
          }
        }
      }
    },
    [currentQuestion, gradingMode, immediateChecked, examSoundOn, settings.soundEnabled, settings.soundVolume]
  );

  const handleSubmitWrittenImmediate = useCallback(() => {
    if (!currentQuestion) return;
    if (gradingMode === 'immediate') {
      if (immediateChecked[currentQuestion.index]) {
        if (currentIdx + 1 < questions.length) {
          setCurrentIdx(c => c + 1);
          setPerQRemainSec(15);
        } else {
          finishAndGradeExam();
        }
        return;
      }
      setImmediateChecked(prev => ({ ...prev, [currentQuestion.index]: true }));
      const check = gradeSingleQuestion(
        currentQuestion,
        null,
        writtenAnswers[currentQuestion.index]
      );
      if (examSoundOn && settings.soundEnabled) {
        if (check.isCorrect) {
          playQuizPinponSound(settings.soundVolume);
        } else {
          playQuizBubuuSound(settings.soundVolume);
        }
      }
    } else {
      if (currentIdx + 1 < questions.length) {
        setCurrentIdx(c => c + 1);
        setPerQRemainSec(15);
      } else {
        setConfirmSubmitOpen(true);
      }
    }
  }, [
    currentQuestion,
    gradingMode,
    immediateChecked,
    currentIdx,
    questions.length,
    finishAndGradeExam,
    gradeSingleQuestion,
    writtenAnswers,
    examSoundOn,
    settings.soundEnabled,
    settings.soundVolume,
  ]);

  const handleSubmitJodoshiImmediate = useCallback(() => {
    if (!currentJodoshiQuestion) return;
    const qIdx = currentJodoshiQuestion.index;
    if (gradingMode === 'immediate') {
      if (immediateChecked[qIdx]) {
        if (currentIdx + 1 < jodoshiQuestions.length) {
          setCurrentIdx(c => c + 1);
        } else {
          finishAndGradeExam();
        }
        return;
      }
      setImmediateChecked(prev => ({ ...prev, [qIdx]: true }));
      const check = gradeSingleJodoshi(currentJodoshiQuestion, jodoshiAnswers[qIdx]);
      if (examSoundOn && settings.soundEnabled) {
        if (check.allOk) {
          playQuizPinponSound(settings.soundVolume);
        } else {
          playQuizBubuuSound(settings.soundVolume);
        }
      }
    } else {
      if (currentIdx + 1 < jodoshiQuestions.length) {
        setCurrentIdx(c => c + 1);
      } else {
        setConfirmSubmitOpen(true);
      }
    }
  }, [
    currentJodoshiQuestion,
    gradingMode,
    immediateChecked,
    currentIdx,
    jodoshiQuestions.length,
    finishAndGradeExam,
    gradeSingleJodoshi,
    jodoshiAnswers,
    examSoundOn,
    settings.soundEnabled,
    settings.soundVolume,
  ]);

  // Keyboard shortcuts during active choice test (1-4)
  useEffect(() => {
    if (stage !== 'active' || subject !== 'words' || answerStyle !== 'choice' || !currentQuestion) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (confirmExitOpen || confirmSubmitOpen) return;
      const idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (idx >= 0 && currentQuestion.options[idx]) {
        e.preventDefault();
        handleSelectChoice(currentQuestion.options[idx].id);
      } else if (e.code === 'ArrowRight' && currentIdx + 1 < questions.length) {
        setCurrentIdx(c => c + 1);
        setPerQRemainSec(15);
      } else if (e.code === 'ArrowLeft' && currentIdx > 0 && timeLimit !== 'per_15') {
        setCurrentIdx(c => c - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    stage,
    subject,
    answerStyle,
    currentQuestion,
    confirmExitOpen,
    confirmSubmitOpen,
    handleSelectChoice,
    currentIdx,
    questions.length,
    timeLimit,
  ]);

  const answeredCount = useMemo(() => {
    if (subject === 'jodoshi') {
      return jodoshiQuestions.filter(q => {
        const a = jodoshiAnswers[q.index];
        return Boolean(
          a && (a.meaning.trim() || a.baseForm.trim() || a.conjugationForm.trim())
        );
      }).length;
    }
    return questions.filter(q =>
      answerStyle === 'choice'
        ? choiceAnswers[q.index] !== undefined && choiceAnswers[q.index] !== null
        : Boolean((writtenAnswers[q.index] || '').trim())
    ).length;
  }, [subject, jodoshiQuestions, jodoshiAnswers, questions, answerStyle, choiceAnswers, writtenAnswers]);

  const toggleFlag = (idx: number) => {
    setFlaggedIndices(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const remainingTotalDisplay = useMemo(() => {
    if (timeLimit === 'total_300') {
      const rem = Math.max(0, 300 - elapsedSec);
      return `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    }
    if (timeLimit === 'total_600') {
      const rem = Math.max(0, 600 - elapsedSec);
      return `${String(Math.floor(rem / 60)).padStart(2, '0')}:${String(rem % 60).padStart(2, '0')}`;
    }
    if (subject === 'words' && timeLimit === 'per_15') {
      return `残り ${perQRemainSec}秒`;
    }
    return `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(elapsedSec % 60).padStart(2, '0')}`;
  }, [subject, timeLimit, elapsedSec, perQRemainSec]);

  const summaryStats = useMemo(() => {
    const total = gradedItems.length;
    const correct = gradedItems.filter(g => g.isCorrect).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const w2m = gradedItems.filter(g => g.question.direction === 'word_to_meaning');
    const m2w = gradedItems.filter(g => g.question.direction === 'meaning_to_word');
    const wrongWords = gradedItems.filter(g => !g.isCorrect).map(g => g.question.word);
    return {
      total,
      correct,
      pct,
      w2mTotal: w2m.length,
      w2mCorrect: w2m.filter(g => g.isCorrect).length,
      m2wTotal: m2w.length,
      m2wCorrect: m2w.filter(g => g.isCorrect).length,
      wrongWords,
      grade: getGradeSeal(pct),
    };
  }, [gradedItems]);

  const jodoshiSummaryStats = useMemo(() => {
    const total = jodoshiGradedItems.length;
    const correct = jodoshiGradedItems.filter(g => g.allOk).length;
    const pct = total > 0 ? Math.round((correct / total) * 100) : 0;
    const meaningOkCount = jodoshiGradedItems.filter(g => g.meaningOk).length;
    const baseOkCount = jodoshiGradedItems.filter(g => g.baseFormOk).length;
    const conjOkCount = jodoshiGradedItems.filter(g => g.conjugationFormOk).length;
    const wrongPairs = jodoshiGradedItems
      .filter(g => !g.allOk)
      .map(g => ({ entry: g.question.entry, example: g.question.example }));
    return {
      total,
      correct,
      pct,
      meaningOkCount,
      baseOkCount,
      conjOkCount,
      wrongPairs,
      grade: getGradeSeal(pct),
    };
  }, [jodoshiGradedItems]);

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col relative z-10">
      {/* Calm Scholarly Exam Header */}
      <header className="sticky top-0 z-30 bg-[#FCF9F2]/95 backdrop-blur-md border-b border-[#D4CBB8] px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (stage === 'active') setConfirmExitOpen(true);
                else onExit();
              }}
              className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[#1F1B18] flex items-center gap-1.5 text-xs font-medium cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>{stage === 'active' ? '中断' : 'ホーム'}</span>
            </button>
            <SiteLogo className="w-7 h-7" />
            <div className="min-w-0">
              <h1 className="font-mincho text-sm sm:text-lg font-bold text-[#1F1B18] truncate">
                {subject === 'jodoshi'
                  ? '助動詞 本格確認テスト（例文・記述）'
                  : '本格確認テスト（古→現・現→古）'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {stage === 'setup' && (
              <div className="hidden md:block">
                <ThemeSwitcherBar compact />
              </div>
            )}

            {stage === 'active' && (
              <>
                <button
                  type="button"
                  onClick={() => setExamSoundOn(s => !s)}
                  className="min-h-[36px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-[11px] font-medium text-[#5C544B] flex items-center gap-1 cursor-pointer"
                  title="試験中の効果音切替"
                >
                  {examSoundOn ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">{examSoundOn ? '音あり' : '無音試験'}</span>
                </button>
                <div className="px-3 py-1.5 rounded-lg bg-[#1F1B18] text-[#FCF9F2] font-mono text-xs font-bold tabular-nums flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{remainingTotalDisplay}</span>
                </div>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-3.5 sm:px-6 py-5 sm:py-8">
        {/* ==================== SETUP SCREEN ==================== */}
        {stage === 'setup' && (
          <div className="wa-card rounded-2xl p-5 sm:p-8 space-y-6 animate-tab-slide">
            {/* Subject Switcher: 古文単語 vs 助動詞 */}
            <div className="p-1 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0] grid grid-cols-2 gap-1">
              <button
                type="button"
                onClick={() => setSubject('words')}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  subject === 'words'
                    ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs border border-[#D4CBB8]'
                    : 'text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                <FileCheck2 className="w-4 h-4 text-[#1E3F5A] shrink-0" />
                <span>古文単語（古→現・現→古）</span>
              </button>
              <button
                type="button"
                onClick={() => setSubject('jodoshi')}
                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-all ${
                  subject === 'jodoshi'
                    ? 'bg-[#FCF9F2] text-[#7A3540] shadow-xs border border-[#9E5B63]/45'
                    : 'text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                <ScrollText className="w-4 h-4 text-[#9E5B63] shrink-0" />
                <span>助動詞（例文・記述テスト）</span>
              </button>
            </div>

            <div className="border-b border-[#E5DEC9] pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <div className="text-[11px] font-mincho tracking-[0.22em] text-[#8C2A1C] font-bold">
                  実力検定・確認試験室
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] mt-0.5">
                  {subject === 'jodoshi' ? '助動詞 確認試験要項を設定する' : '試験要項を設定する'}
                </h2>
                <p className="text-xs text-[#5C544B] mt-1">
                  {subject === 'jodoshi'
                    ? '例文の下線部の助動詞について、文脈での意味・基本形（終止形）・活用形の3点を記述で答える実戦試験です。'
                    : 'ゲーム演出を排した、集中型の確認テストです。「語→意味（古→現）」と「意味→語（現→古）」に対応しています。'}
                </p>
              </div>
              <div className="px-3 py-2 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] text-xs font-mono tabular-nums text-[#1F1B18] shrink-0">
                {subject === 'jodoshi' ? (
                  <>
                    対象候補：<span className="font-bold">{effectiveMaxQuestions}例文</span>（{poolJodoshiExamples.entriesCount}語）
                  </>
                ) : (
                  <>
                    対象候補：<span className="font-bold">{effectiveMaxQuestions}語</span>
                  </>
                )}
              </div>
            </div>

            {subject === 'jodoshi' ? (
              /* ==================== JODOSHI EXAM SETUP ==================== */
              <>
                <div className="p-3.5 rounded-xl bg-[#FDF2F0] border border-[#9E5B63]/35 text-xs text-[#7A3540] leading-relaxed">
                  <strong>試験形式：</strong>例文・下線部記述（意味・基本形・活用形）のみで行います。各例文の助動詞を見抜き、3項目すべて正解で得点となります。
                </div>

                {/* Jodoshi Scope */}
                <div className="space-y-2.5">
                  <label className="text-xs font-mincho font-bold text-[#1F1B18]">出題範囲（助動詞）</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'all' as JodoshiTestScope, label: `全助動詞 (${jodoshiEntries.length}語)` },
                      { id: 'connection' as JodoshiTestScope, label: '接続別グループ' },
                      { id: 'range' as JodoshiTestScope, label: '番号範囲を指定' },
                      { id: 'individual' as JodoshiTestScope, label: `個別選択 (${selectedJodoshiIds.length})` },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setJodoshiScope(opt.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                          jodoshiScope === opt.id
                            ? 'bg-[#7A3540] text-[#FCF9F2] border-[#7A3540]'
                            : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {jodoshiScope === 'connection' && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {(['未然形', '連用形', '終止形', '体言・その他'] as JodoshiConnFilter[]).map(grp => (
                        <button
                          key={grp}
                          type="button"
                          onClick={() => setJodoshiConnGroup(grp)}
                          className={`px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            jodoshiConnGroup === grp
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#FCF9F2] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {grp}接続
                        </button>
                      ))}
                    </div>
                  )}

                  {jodoshiScope === 'range' && (
                    <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 pt-1 max-w-md">
                      <select
                        aria-label="助動詞の開始"
                        value={jodoshiStartId}
                        onChange={e => {
                          const v = Number(e.target.value);
                          setJodoshiStartId(v);
                          if (v > jodoshiEndId) setJodoshiEndId(v);
                        }}
                        className="w-full min-w-0 h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-bold text-[#1F1B18] outline-none"
                      >
                        {jodoshiEntries.map(item => (
                          <option key={item.id} value={item.id}>
                            No.{item.id} {item.word}
                          </option>
                        ))}
                      </select>
                      <span className="text-xs font-bold text-[#6B635B]">〜</span>
                      <select
                        aria-label="助動詞の終了"
                        value={jodoshiEndId}
                        onChange={e => {
                          const v = Number(e.target.value);
                          setJodoshiEndId(v);
                          if (v < jodoshiStartId) setJodoshiStartId(v);
                        }}
                        className="w-full min-w-0 h-11 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg px-2.5 text-xs font-bold text-[#1F1B18] outline-none"
                      >
                        {jodoshiEntries.map(item => (
                          <option key={item.id} value={item.id}>
                            No.{item.id} {item.word}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {jodoshiScope === 'individual' && (
                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setSelectedJodoshiIds(jodoshiEntries.map(e => e.id))}
                          className="px-2.5 py-1 rounded border border-[#CFC5B0] bg-[#F5F0E6] font-semibold cursor-pointer"
                        >
                          全選択
                        </button>
                        <button
                          type="button"
                          onClick={() => setSelectedJodoshiIds([])}
                          className="px-2.5 py-1 rounded border border-[#CFC5B0] bg-[#F5F0E6] font-semibold cursor-pointer"
                        >
                          解除
                        </button>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 max-h-[200px] overflow-y-auto pr-1">
                        {jodoshiEntries.map(item => {
                          const checked = selectedJodoshiIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                setSelectedJodoshiIds(prev =>
                                  prev.includes(item.id)
                                    ? prev.filter(x => x !== item.id)
                                    : [...prev, item.id]
                                )
                              }
                              className={`min-h-[36px] px-2 py-1 rounded-lg border text-xs font-bold text-left cursor-pointer transition-colors truncate ${
                                checked
                                  ? 'bg-[#7A3540] border-[#7A3540] text-[#FCF9F2]'
                                  : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:border-[#9E5B63]'
                              }`}
                            >
                              <span className="font-mono text-[10px] opacity-75 mr-1">{item.id}.</span>
                              <span className="font-mincho">{item.word}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Grading & Count & Time Limit */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">採点方式</label>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'batch' as TestGradingMode, label: '一括採点' },
                        { id: 'immediate' as TestGradingMode, label: '1問ごと' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setGradingMode(opt.id)}
                          className={`min-h-[42px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            gradingMode === opt.id
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">出題数</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[10, 20, 30, 0].map(cnt => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setJodoshiQuestionCount(cnt)}
                          className={`min-h-[42px] px-3 py-1.5 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                            jodoshiQuestionCount === cnt
                              ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {cnt === 0 ? '全例文' : `${cnt}問`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">制限時間</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'none' as TestTimeLimit, label: '無制限' },
                        { id: 'total_300' as TestTimeLimit, label: '総合5分' },
                        { id: 'total_600' as TestTimeLimit, label: '総合10分' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTimeLimit(opt.id)}
                          className={`min-h-[42px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            timeLimit === opt.id
                              ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Extra Jodoshi Options */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showJodoshiTransHint}
                      onChange={e => setShowJodoshiTransHint(e.target.checked)}
                      className="w-4 h-4 accent-[#7A3540]"
                    />
                    <span>現代語訳ヒントボタンを表示する</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examSoundOn}
                      onChange={e => setExamSoundOn(e.target.checked)}
                      className="w-4 h-4 accent-[#7A3540]"
                    />
                    <span>1問ごと確認時に効果音（ピンポーン／ブブー）を鳴らす</span>
                  </label>
                </div>

                <div className="pt-4 border-t border-[#E5DEC9]">
                  <button
                    type="button"
                    disabled={poolJodoshiExamples.pairs.length === 0}
                    onClick={() => startJodoshiExam()}
                    className="w-full min-h-[52px] py-3.5 px-6 rounded-xl bg-[#7A3540] hover:bg-[#612730] disabled:opacity-45 text-[#FCF9F2] font-bold text-base flex items-center justify-center gap-2.5 shadow-md cursor-pointer transition-colors"
                  >
                    <FileCheck2 className="w-5 h-5" />
                    <span className="font-mincho tracking-wider">助動詞テストを開始する</span>
                  </button>
                </div>
              </>
            ) : (
              /* ==================== WORDS EXAM SETUP ==================== */
              <>
                {/* 1. Direction (古→現 / 現→古 / 混合) */}
                <div className="space-y-2">
                  <label className="text-xs font-mincho font-bold text-[#1F1B18] flex items-center gap-1.5">
                    <ArrowLeftRight className="w-3.5 h-3.5 text-[#B83B2A]" />
                    <span>出題方向（古→現・現→古）</span>
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {[
                      {
                        id: 'word_to_meaning' as TestDirection,
                        title: '語 → 意味（古→現）',
                        desc: '見出し語から訳・意味を答える',
                      },
                      {
                        id: 'meaning_to_word' as TestDirection,
                        title: '意味 → 語（現→古）',
                        desc: '訳・意味から見出し語を答える',
                      },
                      {
                        id: 'mixed' as TestDirection,
                        title: '混合出題（古→現＋現→古）',
                        desc: '両方向を交互・ランダムに出題',
                      },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setDirection(opt.id)}
                        className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer ${
                          direction === opt.id
                            ? 'bg-[#FDF2F0] border-[#B83B2A] ring-1 ring-[#B83B2A]/35'
                            : 'bg-[#F5F0E6] border-[#DDD4C0] hover:bg-[#EFE8D8]'
                        }`}
                      >
                        <div className="text-xs sm:text-sm font-bold text-[#1F1B18]">{opt.title}</div>
                        <div className="text-[11px] text-[#5C544B] mt-0.5">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. Answer Style & Grading Timing */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">解答形式</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'choice' as TestAnswerStyle, label: '四択マークシート' },
                        { id: 'written' as TestAnswerStyle, label: '記述・タイピング' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setAnswerStyle(opt.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            answerStyle === opt.id
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">採点方式</label>
                    <div className="grid grid-cols-2 gap-2">
                      {[
                        { id: 'batch' as TestGradingMode, label: '本番一括採点' },
                        { id: 'immediate' as TestGradingMode, label: '1問ごとに確認' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setGradingMode(opt.id)}
                          className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            gradingMode === opt.id
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* 3. Scope */}
                <div className="space-y-2.5">
                  <label className="text-xs font-mincho font-bold text-[#1F1B18]">出題範囲</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      ...(customSessionWordIds && customSessionWordIds.length > 0
                        ? [
                            {
                              id: 'custom' as TestScopeMode,
                              label: `飛び番・選択 (${customSessionWordIds.length}語)`,
                            },
                          ]
                        : []),
                      { id: 'range' as TestScopeMode, label: `設定範囲 (${settings.rangeStart}〜${settings.rangeEnd})` },
                      { id: 'wordset' as TestScopeMode, label: `マイ単語セット (${savedWordSets.length})` },
                      { id: 'all' as TestScopeMode, label: `全単語 (${words.length}語)` },
                      { id: 'chapter' as TestScopeMode, label: '章別指定' },
                      { id: 'bold' as TestScopeMode, label: `太字重要語のみ (${boldCount}語)` },
                      { id: 'review' as TestScopeMode, label: '要復習・苦手優先' },
                    ].map(opt => (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={opt.id === 'bold' && boldCount === 0}
                        onClick={() => setScopeMode(opt.id)}
                        className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer disabled:opacity-45 ${
                          scopeMode === opt.id
                            ? 'bg-[#B83B2A] text-[#FCF9F2] border-[#B83B2A]'
                            : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:bg-[#EFE8D8]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>

                  {scopeMode === 'custom' && customSessionWordIds && customSessionWordIds.length > 0 && (
                    <div className="p-3 rounded-xl bg-[#F0F4F8] border border-[#1E3F5A]/40 text-xs text-[#1E3F5A] font-mono">
                      指定番号：{formatCompactWordIds(customSessionWordIds)}（{customSessionWordIds.length}語）
                    </div>
                  )}

                  {scopeMode === 'wordset' && (
                    <WordSetQuickBar
                      allWords={words}
                      currentRangeStart={settings.rangeStart}
                      currentRangeEnd={settings.rangeEnd}
                      customSessionWordIds={customSessionWordIds}
                      activeWordSetId={selectedWordSetId}
                      onApplyWordSet={set => {
                        setSelectedWordSetId(set.id);
                        setScopeMode('wordset');
                        onApplyWordSet?.(set, 'apply_only');
                      }}
                      allowCreate
                      title="出題に使うマイ単語セット"
                    />
                  )}

                  {scopeMode === 'chapter' && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {KOBUN_CHAPTERS.map(ch => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => setSelectedChapterId(ch.id)}
                          className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                            selectedChapterId === ch.id
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#FCF9F2] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {ch.name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* 4. Count & Time Limit */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">出題数</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[10, 20, 30, 50, 0].map(cnt => (
                        <button
                          key={cnt}
                          type="button"
                          onClick={() => setQuestionCount(cnt)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-mono font-bold cursor-pointer ${
                            questionCount === cnt
                              ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {cnt === 0 ? '全問' : `${cnt}問`}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="text-xs font-mincho font-bold text-[#1F1B18]">制限時間</label>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'none' as TestTimeLimit, label: '無制限' },
                        { id: 'total_300' as TestTimeLimit, label: '総合5分' },
                        { id: 'total_600' as TestTimeLimit, label: '総合10分' },
                        { id: 'per_15' as TestTimeLimit, label: '1問15秒' },
                      ].map(opt => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setTimeLimit(opt.id)}
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                            timeLimit === opt.id
                              ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                              : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Extra Exam Options */}
                <div className="flex flex-wrap items-center gap-4 pt-1 text-xs">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={showKanjiHint}
                      onChange={e => setShowKanjiHint(e.target.checked)}
                      className="w-4 h-4 accent-[#B83B2A]"
                    />
                    <span>語→意味の問題で漢字・品詞を併記する</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={examSoundOn}
                      onChange={e => setExamSoundOn(e.target.checked)}
                      className="w-4 h-4 accent-[#B83B2A]"
                    />
                    <span>1問ごと確認時に効果音（ピンポーン／ブブー）を鳴らす</span>
                  </label>
                </div>

                <div className="pt-4 border-t border-[#E5DEC9]">
                  <button
                    type="button"
                    disabled={poolWords.length < (answerStyle === 'choice' ? 4 : 1)}
                    onClick={() => startExam()}
                    className="w-full min-h-[52px] py-3.5 px-6 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] disabled:opacity-45 text-[#FCF9F2] font-bold text-base flex items-center justify-center gap-2.5 shadow-md cursor-pointer transition-colors"
                  >
                    <FileCheck2 className="w-5 h-5" />
                    <span className="font-mincho tracking-wider">試験を開始する</span>
                  </button>
                </div>
              </>
            )}
          </div>
        )}

        {/* ==================== ACTIVE EXAM (JODOSHI) ==================== */}
        {stage === 'active' && subject === 'jodoshi' && currentJodoshiQuestion && (
          <div className="space-y-4">
            <div className="wa-card rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#1F1B18] tabular-nums">
                    問 {currentIdx + 1} / {jodoshiQuestions.length}
                  </span>
                  <span className="text-[11px] font-semibold text-[#7A3540]">
                    例文記述（意味・基本形・活用形）
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono tabular-nums text-[#5C544B]">
                    解答済 {answeredCount}/{jodoshiQuestions.length}
                  </span>
                  {gradingMode === 'batch' && (
                    <button
                      type="button"
                      onClick={() => toggleFlag(currentIdx)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        flaggedIndices.has(currentIdx)
                          ? 'bg-[#FEF8EC] border-[#B46914] text-[#92400E]'
                          : 'bg-[#FCF9F2] border-[#DDD4C0] text-[#5C544B]'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{flaggedIndices.has(currentIdx) ? '見直し中' : '見直し付箋'}</span>
                    </button>
                  )}
                </div>
              </div>

              {gradingMode === 'batch' && (
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {jodoshiQuestions.map(q => {
                    const ans = jodoshiAnswers[q.index];
                    const isAns = Boolean(
                      ans && (ans.meaning.trim() || ans.baseForm.trim() || ans.conjugationForm.trim())
                    );
                    const isFlag = flaggedIndices.has(q.index);
                    const isCurrent = q.index === currentIdx;
                    return (
                      <button
                        key={q.index}
                        type="button"
                        onClick={() => setCurrentIdx(q.index)}
                        className={`min-w-[30px] h-[30px] px-1.5 rounded-md text-[11px] font-mono font-bold border cursor-pointer shrink-0 transition-colors ${
                          isCurrent
                            ? 'bg-[#7A3540] text-[#FCF9F2] border-[#7A3540]'
                            : isFlag
                            ? 'bg-[#FEF8EC] text-[#92400E] border-[#B46914]'
                            : isAns
                            ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                            : 'bg-[#F5F0E6] text-[#5C544B] border-[#DDD4C0]'
                        }`}
                      >
                        {q.index + 1}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="wa-card rounded-2xl p-5 sm:p-8 space-y-6">
              <div className="space-y-3 border-b border-[#E5DEC9] pb-5">
                <div className="flex items-center justify-between gap-2 text-xs text-[#6B635B]">
                  <span className="font-mono">例文問題 {currentIdx + 1}</span>
                  {showJodoshiTransHint && currentJodoshiQuestion.example.translation && (
                    <button
                      type="button"
                      onClick={() =>
                        setJodoshiHintShown(prev => ({
                          ...prev,
                          [currentJodoshiQuestion.index]: !prev[currentJodoshiQuestion.index],
                        }))
                      }
                      className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[11px] font-semibold text-[#1E3F5A] flex items-center gap-1 cursor-pointer"
                    >
                      <HelpCircle className="w-3.5 h-3.5" />
                      <span>
                        {jodoshiHintShown[currentJodoshiQuestion.index]
                          ? '現代語訳ヒントを隠す'
                          : '現代語訳ヒントを見る'}
                      </span>
                    </button>
                  )}
                </div>

                <div className="p-4 sm:p-5 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0]">
                  <UnderlinedSentence
                    sentence={currentJodoshiQuestion.example.sentence}
                    underlineText={currentJodoshiQuestion.example.underlineText}
                    underlineIndex={currentJodoshiQuestion.example.underlineIndex}
                    className="font-mincho text-lg sm:text-2xl leading-relaxed text-[#1F1B18]"
                  />
                </div>

                {jodoshiHintShown[currentJodoshiQuestion.index] &&
                  currentJodoshiQuestion.example.translation && (
                    <div className="p-3 rounded-lg bg-[#F0F4F8] border border-[#1E3F5A]/30 text-xs text-[#1E3F5A]">
                      <strong>現代語訳：</strong>
                      {currentJodoshiQuestion.example.translation}
                    </div>
                  )}
              </div>

              {/* 3 Written Fields */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F1B18]">
                    文脈での意味
                  </label>
                  <input
                    ref={jodoshiMeaningInputRef}
                    type="text"
                    value={jodoshiAnswers[currentJodoshiQuestion.index]?.meaning || ''}
                    disabled={isCurrentChecked}
                    onChange={e =>
                      setJodoshiAnswers(prev => ({
                        ...prev,
                        [currentJodoshiQuestion.index]: {
                          meaning: e.target.value,
                          baseForm: prev[currentJodoshiQuestion.index]?.baseForm || '',
                          conjugationForm:
                            prev[currentJodoshiQuestion.index]?.conjugationForm || '',
                        },
                      }))
                    }
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        jodoshiBaseInputRef.current?.focus();
                      }
                    }}
                    placeholder="例：推量 / 打消 / 過去"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFC5B0] bg-[#FCF9F2] text-sm font-medium text-[#1F1B18] focus:outline-none focus:border-[#7A3540]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F1B18]">
                    基本形（終止形）
                  </label>
                  <input
                    ref={jodoshiBaseInputRef}
                    type="text"
                    value={jodoshiAnswers[currentJodoshiQuestion.index]?.baseForm || ''}
                    disabled={isCurrentChecked}
                    onChange={e =>
                      setJodoshiAnswers(prev => ({
                        ...prev,
                        [currentJodoshiQuestion.index]: {
                          meaning: prev[currentJodoshiQuestion.index]?.meaning || '',
                          baseForm: e.target.value,
                          conjugationForm:
                            prev[currentJodoshiQuestion.index]?.conjugationForm || '',
                        },
                      }))
                    }
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        jodoshiConjInputRef.current?.focus();
                      }
                    }}
                    placeholder="例：む / ず / けり"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFC5B0] bg-[#FCF9F2] text-sm font-medium text-[#1F1B18] focus:outline-none focus:border-[#7A3540]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-[#1F1B18]">
                    活用形
                  </label>
                  <input
                    ref={jodoshiConjInputRef}
                    type="text"
                    value={jodoshiAnswers[currentJodoshiQuestion.index]?.conjugationForm || ''}
                    disabled={isCurrentChecked}
                    onChange={e =>
                      setJodoshiAnswers(prev => ({
                        ...prev,
                        [currentJodoshiQuestion.index]: {
                          meaning: prev[currentJodoshiQuestion.index]?.meaning || '',
                          baseForm: prev[currentJodoshiQuestion.index]?.baseForm || '',
                          conjugationForm: e.target.value,
                        },
                      }))
                    }
                    onKeyDown={e => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleSubmitJodoshiImmediate();
                      }
                    }}
                    placeholder="例：連体形 / 連用形"
                    className="w-full min-h-[46px] px-3.5 py-2 rounded-xl border border-[#CFC5B0] bg-[#FCF9F2] text-sm font-medium text-[#1F1B18] focus:outline-none focus:border-[#7A3540]"
                  />
                </div>
              </div>

              {gradingMode === 'immediate' && !isCurrentChecked && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={handleSubmitJodoshiImmediate}
                    className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#7A3540] hover:bg-[#612730] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                  >
                    解答を確認する
                  </button>
                </div>
              )}

              {isCurrentChecked && (
                <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8] space-y-3 animate-wa-rise">
                  {(() => {
                    const res = gradeSingleJodoshi(
                      currentJodoshiQuestion,
                      jodoshiAnswers[currentJodoshiQuestion.index]
                    );
                    const ex = currentJodoshiQuestion.example;
                    return (
                      <>
                        <div className="flex items-center gap-2 text-xs font-bold">
                          {res.allOk ? (
                            <span className="text-[#2F5D46] flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              全項目正解
                            </span>
                          ) : (
                            <span className="text-[#B83B2A] flex items-center gap-1">
                              <XCircle className="w-4 h-4" />
                              不正解・一部誤り
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">文脈での意味</div>
                            <div className="font-bold text-[#1F1B18] mt-0.5">{ex.contextMeaning}</div>
                            <div className={res.meaningOk ? 'text-[#2F5D46] text-[11px] flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] text-[11px] flex items-center gap-1 mt-0.5'}>
                              {res.meaningOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>正解</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>入力: {res.userAnswer.meaning || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">基本形</div>
                            <div className="font-bold text-[#1F1B18] mt-0.5">{ex.baseForm}</div>
                            <div className={res.baseFormOk ? 'text-[#2F5D46] text-[11px] flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] text-[11px] flex items-center gap-1 mt-0.5'}>
                              {res.baseFormOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>正解</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>入力: {res.userAnswer.baseForm || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">活用形</div>
                            <div className="font-bold text-[#1F1B18] mt-0.5">{ex.conjugationForm}</div>
                            <div className={res.conjugationFormOk ? 'text-[#2F5D46] text-[11px] flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] text-[11px] flex items-center gap-1 mt-0.5'}>
                              {res.conjugationFormOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>正解</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>入力: {res.userAnswer.conjugationForm || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-[1fr_185px] gap-3 items-start pt-1">
                          <div className="space-y-1.5 text-xs text-[#4A423A]">
                            {ex.translation && (
                              <div>
                                <strong className="text-[#1F1B18]">現代語訳：</strong>
                                {ex.translation}
                              </div>
                            )}
                            {ex.grammarNote && (
                              <div>
                                <strong className="text-[#1E3F5A]">解説：</strong>
                                {ex.grammarNote}
                              </div>
                            )}
                            {currentJodoshiQuestion.entry.mnemonic && (
                              <div className="p-2 rounded-lg bg-[#FEF8EC] border border-[#E5DEC9] text-[#6B4A12] text-[11px]">
                                <strong>覚え方：</strong>
                                {currentJodoshiQuestion.entry.mnemonic}
                              </div>
                            )}
                          </div>
                          <div className="w-full max-w-[200px]">
                            <VerticalConjugationTable entry={currentJodoshiQuestion.entry} compact />
                          </div>
                        </div>
                      </>
                    );
                  })()}
                </div>
              )}

              <div className="pt-4 border-t border-[#E5DEC9] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx(c => Math.max(0, c - 1))}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>前の問題</span>
                </button>

                <div className="flex items-center gap-2">
                  {currentIdx + 1 < jodoshiQuestions.length ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx(c => c + 1)}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1E3F5A] hover:bg-[#173248] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>次の問題</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (gradingMode === 'immediate') finishAndGradeExam();
                        else setConfirmSubmitOpen(true);
                      }}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#7A3540] hover:bg-[#612730] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>答案を提出・採点する</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== ACTIVE EXAM (WORDS) ==================== */}
        {stage === 'active' && subject === 'words' && currentQuestion && (
          <div className="space-y-4">
            {/* Progress & Question Number Strip */}
            <div className="wa-card rounded-2xl p-3.5 sm:p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-sm text-[#1F1B18]">
                    問 {currentIdx + 1} / {questions.length}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#F5F0E6] border border-[#DDD4C0] text-[11px] font-bold text-[#1E3F5A]">
                    {currentQuestion.direction === 'word_to_meaning'
                      ? '語 → 意味（古→現）'
                      : '意味 → 語（現→古）'}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#5C544B]">
                    解答済 {answeredCount}/{questions.length}
                  </span>
                  {gradingMode === 'batch' && (
                    <button
                      type="button"
                      onClick={() => toggleFlag(currentIdx)}
                      className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                        flaggedIndices.has(currentIdx)
                          ? 'bg-[#FEF8EC] border-[#B46914] text-[#92400E]'
                          : 'bg-[#FCF9F2] border-[#DDD4C0] text-[#5C544B]'
                      }`}
                    >
                      <Flag className="w-3.5 h-3.5" />
                      <span>{flaggedIndices.has(currentIdx) ? '見直し中' : '見直し付箋'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Question Jump Strip (Batch mode without per-question lock) */}
              {gradingMode === 'batch' && timeLimit !== 'per_15' && (
                <div className="flex items-center gap-1 overflow-x-auto pb-1">
                  {questions.map(q => {
                    const isAns =
                      answerStyle === 'choice'
                        ? choiceAnswers[q.index] !== undefined && choiceAnswers[q.index] !== null
                        : Boolean((writtenAnswers[q.index] || '').trim());
                    const isFlag = flaggedIndices.has(q.index);
                    const isCurrent = q.index === currentIdx;
                    return (
                      <button
                        key={q.index}
                        type="button"
                        onClick={() => setCurrentIdx(q.index)}
                        className={`min-w-[30px] h-[30px] px-1.5 rounded-md text-[11px] font-mono font-bold border cursor-pointer shrink-0 transition-colors ${
                          isCurrent
                            ? 'bg-[#B83B2A] text-[#FCF9F2] border-[#B83B2A]'
                            : isFlag
                            ? 'bg-[#FEF8EC] text-[#92400E] border-[#B46914]'
                            : isAns
                            ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                            : 'bg-[#F5F0E6] text-[#5C544B] border-[#DDD4C0]'
                        }`}
                      >
                        {q.index + 1}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Question Card */}
            <div className="wa-card rounded-2xl p-5 sm:p-8 space-y-6">
              <div className="space-y-3 border-b border-[#E5DEC9] pb-5">
                <div className="flex items-center justify-between text-[11px] text-[#6B635B] font-mono">
                  <span>問題番号 No.{currentQuestion.word.id}</span>
                  {currentQuestion.direction === 'meaning_to_word' &&
                    currentQuestion.word.partOfSpeech && (
                      <PartOfSpeechBadge
                        partOfSpeech={currentQuestion.word.partOfSpeech}
                        conjugation={currentQuestion.word.conjugation}
                        size="sm"
                      />
                    )}
                </div>

                {currentQuestion.direction === 'word_to_meaning' ? (
                  <WordWithRelatedDisplay
                    word={currentQuestion.word}
                    showKanji={showKanjiHint}
                    showConjugation
                    showMeanings={false}
                    includeMeaningArea={false}
                    size="lg"
                    centered={false}
                  />
                ) : currentQuestion.word.relatedForms &&
                  currentQuestion.word.relatedForms.length > 0 ? (
                  <div className="w-full overflow-x-auto">
                    <div
                      className="grid divide-x divide-[#D4CBB8] items-stretch"
                      style={{
                        gridTemplateColumns: `repeat(${
                          1 + currentQuestion.word.relatedForms.length
                        }, minmax(160px, 1fr))`,
                      }}
                    >
                      <div className="pr-3 space-y-1.5">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#EFE8D8] border border-[#D4CBB8] text-[#5C544B] text-[10px] font-semibold">
                          見出し語の意味
                        </span>
                        <MeaningDisplay
                          meaning={currentQuestion.word.meaning}
                          meanings={currentQuestion.word.meanings}
                        />
                      </div>
                      {currentQuestion.word.relatedForms.map((rel, rIdx) => (
                        <div key={rIdx} className="pl-3 pr-2 space-y-1.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#1E3F5A] text-[#FCF9F2] text-[10px] font-semibold">
                            {rel.relationType || '関連語'}の意味
                          </span>
                          <MeaningDisplay meaning="" meanings={rel.meanings} />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="font-mincho font-bold text-[#1F1B18] leading-snug text-lg sm:text-2xl py-2">
                      {currentQuestion.promptText}
                    </div>
                    {currentQuestion.subHint && (
                      <div className="text-xs text-[#5C544B]">{currentQuestion.subHint}</div>
                    )}
                  </>
                )}
              </div>

              {/* Answer Input Area */}
              {answerStyle === 'choice' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {currentQuestion.options.map((opt, oIdx) => {
                    const selectedId = choiceAnswers[currentQuestion.index];
                    const isSelected = selectedId === opt.id;
                    const isCorrectOpt = opt.id === currentQuestion.correctChoiceId;
                    let cls =
                      'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18] hover:bg-[#EFE8D8]';

                    if (isCurrentChecked) {
                      if (isCorrectOpt) {
                        cls = 'bg-[#ECFDF5] border-[#2F5D46] text-[#1F4231] ring-1 ring-[#2F5D46]';
                      } else if (isSelected) {
                        cls = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                      } else {
                        cls = 'bg-[#F5F0E6] border-[#E5DEC9] text-[#8C8378] opacity-70';
                      }
                    } else if (isSelected) {
                      cls = 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2] shadow-sm';
                    }

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={isCurrentChecked}
                        onClick={() => handleSelectChoice(opt.id)}
                        className={`min-h-[60px] p-4 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${cls}`}
                      >
                        <span
                          className={`w-7 h-7 rounded-md font-mono text-xs font-bold flex items-center justify-center shrink-0 border ${
                            isSelected && !isCurrentChecked
                              ? 'bg-[#FCF9F2]/20 border-[#FCF9F2]/40 text-[#FCF9F2]'
                              : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#1F1B18]'
                          }`}
                        >
                          {String.fromCharCode(65 + oIdx)}
                        </span>
                        <span className="font-semibold text-sm leading-snug">{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-[#5C544B]">
                    {currentQuestion.direction === 'word_to_meaning'
                      ? '意味・現代語訳を入力してください'
                      : '該当する語句（見出し語または漢字）を入力してください'}
                  </label>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      ref={writtenInputRef}
                      type="text"
                      value={writtenAnswers[currentQuestion.index] || ''}
                      disabled={isCurrentChecked}
                      onChange={e =>
                        setWrittenAnswers(prev => ({
                          ...prev,
                          [currentQuestion.index]: e.target.value,
                        }))
                      }
                      onKeyDown={e => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleSubmitWrittenImmediate();
                        }
                      }}
                      placeholder={
                        currentQuestion.direction === 'word_to_meaning'
                          ? '解答を入力（例：風情がある）'
                          : '解答を入力'
                      }
                      className="flex-1 min-h-[48px] px-4 py-2.5 rounded-xl border border-[#CFC5B0] bg-[#FCF9F2] text-base font-medium text-[#1F1B18] focus:outline-none focus:border-[#1E3F5A]"
                    />
                    {gradingMode === 'immediate' && !isCurrentChecked && (
                      <button
                        type="button"
                        onClick={handleSubmitWrittenImmediate}
                        className="min-h-[48px] px-5 py-2.5 rounded-xl bg-[#1E3F5A] text-[#FCF9F2] text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        解答を確認
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Immediate Check Feedback */}
              {isCurrentChecked && (
                <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8] space-y-3 animate-wa-rise">
                  {(() => {
                    const res = gradeSingleQuestion(
                      currentQuestion,
                      choiceAnswers[currentQuestion.index],
                      writtenAnswers[currentQuestion.index]
                    );
                    const k = getWordKnowledge(currentQuestion.word, words);
                    return (
                      <>
                        <div className="flex items-center gap-2 text-xs font-bold">
                          {res.isCorrect ? (
                            <span className="text-[#2F5D46] flex items-center gap-1">
                              <CheckCircle2 className="w-4 h-4" />
                              正解
                            </span>
                          ) : (
                            <span className="text-[#B83B2A] flex items-center gap-1">
                              <XCircle className="w-4 h-4" />
                              不正解
                            </span>
                          )}
                        </div>
                        <WordWithRelatedDisplay
                          word={currentQuestion.word}
                          showMeanings
                          includeMeaningArea
                          showNotes
                          mnemonic={k.mnemonic}
                          compactMeaning
                          centered={false}
                          size="sm"
                        />
                      </>
                    );
                  })()}
                </div>
              )}

              {/* Exam Navigation Footer */}
              <div className="pt-4 border-t border-[#E5DEC9] flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={currentIdx === 0 || timeLimit === 'per_15'}
                  onClick={() => setCurrentIdx(c => Math.max(0, c - 1))}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] disabled:opacity-40 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  <span>前の問題</span>
                </button>

                <div className="flex items-center gap-2">
                  {currentIdx + 1 < questions.length ? (
                    <button
                      type="button"
                      onClick={() => {
                        setCurrentIdx(c => c + 1);
                        setPerQRemainSec(15);
                      }}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#1E3F5A] hover:bg-[#173248] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>次の問題</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (gradingMode === 'immediate') finishAndGradeExam();
                        else setConfirmSubmitOpen(true);
                      }}
                      className="min-h-[44px] px-5 py-2 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                    >
                      <ClipboardCheck className="w-4 h-4" />
                      <span>答案を提出・採点する</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ==================== EXAM SUMMARY SHEET (JODOSHI) ==================== */}
        {stage === 'summary' && subject === 'jodoshi' && (
          <div className="space-y-5 animate-wa-rise">
            <div className="wa-card rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DEC9] pb-5">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 font-mincho font-bold text-3xl sm:text-4xl flex items-center justify-center shrink-0 shadow-md ${jodoshiSummaryStats.grade.colorClass}`}
                  >
                    {jodoshiSummaryStats.grade.seal}
                  </div>
                  <div>
                    <div className="text-xs font-mincho font-bold text-[#5C544B]">
                      {jodoshiSummaryStats.grade.label}
                    </div>
                    <div className="font-mono text-3xl sm:text-4xl font-bold text-[#1F1B18] tabular-nums">
                      {jodoshiSummaryStats.pct}
                      <span className="text-base font-normal ml-1">点</span>
                      <span className="text-sm font-normal text-[#5C544B] ml-3">
                        （{jodoshiSummaryStats.correct} / {jodoshiSummaryStats.total} 問完全正解）
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs shrink-0">
                  <div className="px-3 py-2 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0]">
                    <div className="text-[10px] text-[#6B635B]">所要時間</div>
                    <div className="font-mono font-bold text-[#1F1B18] tabular-nums">
                      {formatDurationHuman(elapsedSec)}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0]">
                    <div className="text-[10px] text-[#6B635B]">平均解答時間</div>
                    <div className="font-mono font-bold text-[#1F1B18] tabular-nums">
                      {jodoshiSummaryStats.total > 0
                        ? (elapsedSec / jodoshiSummaryStats.total).toFixed(1)
                        : '0.0'}
                      秒/問
                    </div>
                  </div>
                </div>
              </div>

              {/* 3-Part Breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-between">
                  <span className="font-bold text-[#1F1B18]">意味 正答率</span>
                  <span className="font-mono font-bold text-[#7A3540] tabular-nums">
                    {jodoshiSummaryStats.meaningOkCount}/{jodoshiSummaryStats.total}（
                    {jodoshiSummaryStats.total > 0
                      ? Math.round((jodoshiSummaryStats.meaningOkCount / jodoshiSummaryStats.total) * 100)
                      : 0}
                    %）
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-between">
                  <span className="font-bold text-[#1F1B18]">基本形 正答率</span>
                  <span className="font-mono font-bold text-[#1E3F5A] tabular-nums">
                    {jodoshiSummaryStats.baseOkCount}/{jodoshiSummaryStats.total}（
                    {jodoshiSummaryStats.total > 0
                      ? Math.round((jodoshiSummaryStats.baseOkCount / jodoshiSummaryStats.total) * 100)
                      : 0}
                    %）
                  </span>
                </div>
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-between">
                  <span className="font-bold text-[#1F1B18]">活用形 正答率</span>
                  <span className="font-mono font-bold text-[#2F5D46] tabular-nums">
                    {jodoshiSummaryStats.conjOkCount}/{jodoshiSummaryStats.total}（
                    {jodoshiSummaryStats.total > 0
                      ? Math.round((jodoshiSummaryStats.conjOkCount / jodoshiSummaryStats.total) * 100)
                      : 0}
                    %）
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5">
                {jodoshiSummaryStats.wrongPairs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startJodoshiExam(jodoshiSummaryStats.wrongPairs)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#7A3540] hover:bg-[#612730] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>間違えた例文だけ再テスト（{jodoshiSummaryStats.wrongPairs.length}問）</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStage('setup')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E3F5A] hover:bg-[#173248] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>設定を変えてもう一回</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[#1F1B18] text-xs font-semibold cursor-pointer"
                >
                  ホームへ戻る
                </button>
              </div>
            </div>

            <div className="wa-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-mincho text-base font-bold text-[#1F1B18] flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#1E3F5A]" />
                  <span>助動詞答案明細・解説</span>
                </h3>
                <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0] text-xs">
                  <button
                    type="button"
                    onClick={() => setSummaryFilter('all')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      summaryFilter === 'all' ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs' : 'text-[#5C544B]'
                    }`}
                  >
                    全問 ({jodoshiGradedItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryFilter('wrong')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      summaryFilter === 'wrong' ? 'bg-[#FCF9F2] text-[#B83B2A] shadow-xs' : 'text-[#5C544B]'
                    }`}
                  >
                    誤答のみ ({jodoshiSummaryStats.wrongPairs.length})
                  </button>
                </div>
              </div>

              <div className="space-y-3">
                {jodoshiGradedItems
                  .filter(item => summaryFilter === 'all' || !item.allOk)
                  .map(item => {
                    const ex = item.question.example;
                    return (
                      <div
                        key={item.question.index}
                        className={`p-4 rounded-xl border space-y-3 ${
                          item.allOk
                            ? 'bg-[#FCF9F2] border-[#E5DEC9]'
                            : 'bg-[#FDF2F0] border-[#B83B2A]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-[#6B635B]">
                            Q{item.question.index + 1} (No.{item.question.entry.id} {item.question.entry.word})
                          </span>
                          <span
                            className={`text-xs font-bold flex items-center gap-1 ${
                              item.allOk ? 'text-[#2F5D46]' : 'text-[#B83B2A]'
                            }`}
                          >
                            {item.allOk ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>完全正解</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                <span>不正解・一部誤り</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="p-3 rounded-lg bg-[#F5F0E6] border border-[#DDD4C0]">
                          <UnderlinedSentence
                            sentence={ex.sentence}
                            underlineText={ex.underlineText}
                            underlineIndex={ex.underlineIndex}
                            className="font-mincho text-base leading-relaxed text-[#1F1B18]"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">文脈での意味</div>
                            <div className="font-bold text-[#1F1B18]">正答：{ex.contextMeaning}</div>
                            <div className={item.meaningOk ? 'text-[#2F5D46] font-semibold flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] font-semibold flex items-center gap-1 mt-0.5'}>
                              {item.meaningOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.meaning}</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.meaning || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">基本形</div>
                            <div className="font-bold text-[#1F1B18]">正答：{ex.baseForm}</div>
                            <div className={item.baseFormOk ? 'text-[#2F5D46] font-semibold flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] font-semibold flex items-center gap-1 mt-0.5'}>
                              {item.baseFormOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.baseForm}</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.baseForm || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <div className="p-2.5 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
                            <div className="text-[10px] text-[#6B635B]">活用形</div>
                            <div className="font-bold text-[#1F1B18]">正答：{ex.conjugationForm}</div>
                            <div className={item.conjugationFormOk ? 'text-[#2F5D46] font-semibold flex items-center gap-1 mt-0.5' : 'text-[#B83B2A] font-semibold flex items-center gap-1 mt-0.5'}>
                              {item.conjugationFormOk ? (
                                <>
                                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.conjugationForm}</span>
                                </>
                              ) : (
                                <>
                                  <XCircle className="w-3.5 h-3.5 shrink-0" />
                                  <span>解答：{item.userAnswer.conjugationForm || '未記入'}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="text-xs text-[#4A423A] space-y-1 pt-1 border-t border-[#E5DEC9]/70">
                          {ex.translation && (
                            <div>
                              <strong className="text-[#1F1B18]">現代語訳：</strong>
                              {ex.translation}
                            </div>
                          )}
                          {ex.grammarNote && (
                            <div>
                              <strong className="text-[#1E3F5A]">解説：</strong>
                              {ex.grammarNote}
                            </div>
                          )}
                          {item.question.entry.mnemonic && (
                            <div>
                              <strong className="text-[#6B4A12]">覚え方：</strong>
                              {item.question.entry.mnemonic}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}

        {/* ==================== EXAM SUMMARY SHEET (WORDS) ==================== */}
        {stage === 'summary' && subject === 'words' && (
          <div className="space-y-5 animate-wa-rise">
            <div className="wa-card rounded-2xl p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#E5DEC9] pb-5">
                <div className="flex items-center gap-4">
                  <div
                    className={`w-16 h-16 sm:w-20 sm:h-20 rounded-2xl border-2 font-mincho font-bold text-3xl sm:text-4xl flex items-center justify-center shrink-0 shadow-md ${summaryStats.grade.colorClass}`}
                  >
                    {summaryStats.grade.seal}
                  </div>
                  <div>
                    <div className="text-xs font-mincho font-bold text-[#5C544B]">
                      {summaryStats.grade.label}
                    </div>
                    <div className="font-mono text-3xl sm:text-4xl font-bold text-[#1F1B18] tabular-nums">
                      {summaryStats.pct}
                      <span className="text-base font-normal ml-1">点</span>
                      <span className="text-sm font-normal text-[#5C544B] ml-3">
                        （{summaryStats.correct} / {summaryStats.total} 問正解）
                      </span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2 text-xs shrink-0">
                  <div className="px-3 py-2 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0]">
                    <div className="text-[10px] text-[#6B635B]">所要時間</div>
                    <div className="font-mono font-bold text-[#1F1B18]">
                      {formatDurationHuman(elapsedSec)}
                    </div>
                  </div>
                  <div className="px-3 py-2 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0]">
                    <div className="text-[10px] text-[#6B635B]">平均解答時間</div>
                    <div className="font-mono font-bold text-[#1F1B18]">
                      {summaryStats.total > 0 ? (elapsedSec / summaryStats.total).toFixed(1) : '0.0'}秒/問
                    </div>
                  </div>
                </div>
              </div>

              {/* Direction Breakdown */}
              {(summaryStats.w2mTotal > 0 || summaryStats.m2wTotal > 0) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {summaryStats.w2mTotal > 0 && (
                    <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-between">
                      <span className="font-bold text-[#1F1B18]">語 → 意味（古→現）正答率</span>
                      <span className="font-mono font-bold text-[#1E3F5A]">
                        {summaryStats.w2mCorrect}/{summaryStats.w2mTotal}（
                        {Math.round((summaryStats.w2mCorrect / summaryStats.w2mTotal) * 100)}%）
                      </span>
                    </div>
                  )}
                  {summaryStats.m2wTotal > 0 && (
                    <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex items-center justify-between">
                      <span className="font-bold text-[#1F1B18]">意味 → 語（現→古）正答率</span>
                      <span className="font-mono font-bold text-[#2F5D46]">
                        {summaryStats.m2wCorrect}/{summaryStats.m2wTotal}（
                        {Math.round((summaryStats.m2wCorrect / summaryStats.m2wTotal) * 100)}%）
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Summary Actions */}
              <div className="flex flex-wrap gap-2.5">
                {summaryStats.wrongWords.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startExam(summaryStats.wrongWords)}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>間違えた問題だけ再テスト（{summaryStats.wrongWords.length}問）</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setStage('setup')}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-[#1E3F5A] hover:bg-[#173248] text-[#FCF9F2] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileCheck2 className="w-4 h-4" />
                  <span>設定を変えてもう一回</span>
                </button>
                <button
                  type="button"
                  onClick={onExit}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[#1F1B18] text-xs font-semibold cursor-pointer"
                >
                  ホームへ戻る
                </button>
              </div>
            </div>

            {/* Answer Review Sheet */}
            <div className="wa-card rounded-2xl p-5 sm:p-6 space-y-4">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <h3 className="font-mincho text-base font-bold text-[#1F1B18] flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#1E3F5A]" />
                  <span>答案明細・解説</span>
                </h3>
                <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0] text-xs">
                  <button
                    type="button"
                    onClick={() => setSummaryFilter('all')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      summaryFilter === 'all' ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs' : 'text-[#5C544B]'
                    }`}
                  >
                    全問 ({gradedItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSummaryFilter('wrong')}
                    className={`px-3 py-1 rounded-md font-semibold cursor-pointer ${
                      summaryFilter === 'wrong' ? 'bg-[#FCF9F2] text-[#B83B2A] shadow-xs' : 'text-[#5C544B]'
                    }`}
                  >
                    誤答のみ ({summaryStats.wrongWords.length})
                  </button>
                </div>
              </div>

              <div className="space-y-2.5">
                {gradedItems
                  .filter(item => summaryFilter === 'all' || !item.isCorrect)
                  .map(item => {
                    const k = getWordKnowledge(item.question.word, words);
                    return (
                      <div
                        key={item.question.index}
                        className={`p-3.5 rounded-xl border space-y-2.5 ${
                          item.isCorrect
                            ? 'bg-[#FCF9F2] border-[#E5DEC9]'
                            : 'bg-[#FDF2F0] border-[#B83B2A]/40'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-mono text-xs font-bold text-[#6B635B]">
                              Q{item.question.index + 1} (No.{item.question.word.id})
                            </span>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F5F0E6] border border-[#DDD4C0] text-[#5C544B]">
                              {item.question.direction === 'word_to_meaning' ? '古→現' : '現→古'}
                            </span>
                          </div>

                          <span
                            className={`text-xs font-bold flex items-center gap-1 shrink-0 ${
                              item.isCorrect ? 'text-[#2F5D46]' : 'text-[#B83B2A]'
                            }`}
                          >
                            {item.isCorrect ? (
                              <>
                                <CheckCircle2 className="w-4 h-4" />
                                <span>正解</span>
                              </>
                            ) : (
                              <>
                                <XCircle className="w-4 h-4" />
                                <span>不正解</span>
                              </>
                            )}
                          </span>
                        </div>

                        <div className="text-xs text-[#5C544B]">
                          <span>あなたの解答：</span>
                          <span className={item.isCorrect ? 'font-bold text-[#2F5D46]' : 'font-bold text-[#B83B2A]'}>
                            {item.userAnswerLabel}
                          </span>
                        </div>

                        <div className="pt-2 border-t border-[#E5DEC9]/70">
                          <WordWithRelatedDisplay
                            word={item.question.word}
                            showMeanings
                            includeMeaningArea
                            showNotes
                            mnemonic={k.mnemonic}
                            compactMeaning
                            centered={false}
                            size="sm"
                          />
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Confirm Exit Modal */}
      {confirmExitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/60 backdrop-blur-xs animate-backdrop-fade">
          <div className="w-full max-w-sm wa-card rounded-2xl p-6 space-y-4 animate-modal-slide">
            <div className="flex items-center gap-2 font-mincho font-bold text-base text-[#1F1B18]">
              <AlertCircle className="w-5 h-5 text-[#B83B2A]" />
              <span>試験を中断しますか？</span>
            </div>
            <p className="text-xs text-[#5C544B] leading-relaxed">
              現在の回答状況は採点されず破棄されます。そのままホームへ戻りますか？
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmExitOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
              >
                試験を続ける
              </button>
              <button
                type="button"
                onClick={onExit}
                className="min-h-[40px] px-4 rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
              >
                中断して戻る
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Submit Modal */}
      {confirmSubmitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/60 backdrop-blur-xs animate-backdrop-fade">
          <div className="w-full max-w-sm wa-card rounded-2xl p-6 space-y-4 animate-modal-slide">
            <div className="flex items-center gap-2 font-mincho font-bold text-base text-[#1F1B18]">
              <ClipboardCheck className="w-5 h-5 text-[#B83B2A]" />
              <span>答案を提出しますか？</span>
            </div>
            <p className="text-xs text-[#5C544B] leading-relaxed">
              解答済み：<span className="font-bold">{answeredCount} / {activeTotalCount}問</span>
              {answeredCount < activeTotalCount && '（未解答の問題があります）'}
              {flaggedIndices.size > 0 && `・見直し付箋 ${flaggedIndices.size}問`}
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmSubmitOpen(false)}
                className="min-h-[40px] px-4 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-semibold cursor-pointer"
              >
                見直す
              </button>
              <button
                type="button"
                onClick={finishAndGradeExam}
                className="min-h-[40px] px-4 rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
              >
                提出して採点する
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
