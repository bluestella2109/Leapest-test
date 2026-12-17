import React, { useMemo, useState, useEffect } from 'react';
import {
  ArrowLeft,
  Play,
  Settings,
  Clock,
  Eye,
  RotateCw,
  Sparkles,
  AlertTriangle,
  ArrowRightLeft,
  Layers,
  Hash,
  BookOpen,
  Zap,
  Grid2x2,
  CalendarCheck,
  Target,
  ArrowLeftRight,
  ListChecks,
  FileCheck2,
  ScrollText,
  Check,
  Utensils,
  ChevronRight,
} from 'lucide-react';
import { TimerSettings, WordItem, ScreenDisplayMode, KOBUN_CHAPTERS } from '../types';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';
import { getDailyOmikujiWord, getGamificationStats } from '../utils/gamification';
import { getWordBookmarks, getMasteredWords } from '../utils/wordbook';
import { getForgettingCurveSummary } from '../utils/forgettingCurve';
import { hasBoldMeaning } from '../utils/meaning';
import { WordWithRelatedDisplay } from './WordWithRelatedDisplay';
import { DojoMode } from './PracticeDojoScreen';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { WordSetQuickBar } from './WordSetQuickBar';
import { SavedWordSet, formatCompactWordIds } from '../utils/wordSets';
import { JODOSHI_ENTRIES, JodoshiEntry } from '../data/jodoshiData';

interface StudyConsolePageProps {
  settings: TimerSettings;
  words: WordItem[];
  activeWordSetId?: string | null;
  customSessionWordIds?: number[] | null;
  onClearCustomSelection?: () => void;
  onApplyWordSet?: (set: SavedWordSet, target?: 'apply_only' | 'timer' | 'test' | 'dojo') => void;
  onBackToHome: () => void;
  onStart: () => void;
  onOpenTest: () => void;
  onOpenJodoshiTest?: () => void;
  onStartExamTimer: () => void;
  onStartTodayReview10: (target?: 'timer' | DojoMode) => void;
  onStartDojo: (mode: DojoMode) => void;
  onOpenSettings: (tab?: 'display' | 'time' | 'range' | 'audio') => void;
  onOpenWordbook: () => void;
  onOpenJodoshi?: () => void;
  jodoshiEntries?: JodoshiEntry[];
  onStartJodoshiTimer?: (entries: JodoshiEntry[], label: string) => void;
  onQuickIntervalChange: (sec: number) => void;
  onQuickRangeChange: (start: number, end: number) => void;
  onDisplayModeChange: (mode: ScreenDisplayMode) => void;
  isSyncingSheet?: boolean;
  hasCustomSheetUrl?: boolean;
  onSyncSheet?: () => void;
}

export const StudyConsolePage: React.FC<StudyConsolePageProps> = ({
  settings,
  words,
  activeWordSetId = null,
  customSessionWordIds = null,
  onClearCustomSelection,
  onApplyWordSet,
  onBackToHome,
  onStart,
  onOpenTest,
  onOpenJodoshiTest,
  onStartExamTimer,
  onStartTodayReview10,
  onStartDojo,
  onOpenSettings,
  onOpenWordbook,
  onOpenJodoshi,
  jodoshiEntries = JODOSHI_ENTRIES,
  onStartJodoshiTimer,
  onQuickIntervalChange,
  onQuickRangeChange,
  onDisplayModeChange,
  isSyncingSheet,
  hasCustomSheetUrl,
  onSyncSheet,
}) => {
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());
  const [omikujiRevealed, setOmikujiRevealed] = useState(false);

  const [studySubject, setStudySubject] = useState<'words' | 'jodoshi'>('words');
  const maxJodoshiId = useMemo(
    () => (jodoshiEntries.length > 0 ? Math.max(...jodoshiEntries.map(e => e.id)) : 28),
    [jodoshiEntries]
  );
  const [jodoshiStartId, setJodoshiStartId] = useState<number>(1);
  const [jodoshiEndId, setJodoshiEndId] = useState<number>(maxJodoshiId);
  const [jodoshiSelectMode, setJodoshiSelectMode] = useState<'range' | 'individual'>('range');
  const [selectedJodoshiIds, setSelectedJodoshiIds] = useState<number[]>([]);

  useEffect(() => {
    setJodoshiEndId(prev => (prev > maxJodoshiId ? maxJodoshiId : prev));
  }, [maxJodoshiId]);

  const [rangeStartInput, setRangeStartInput] = useState<string>(String(settings.rangeStart));
  const [rangeEndInput, setRangeEndInput] = useState<string>(String(settings.rangeEnd));
  const [rangePickerTab, setRangePickerTab] = useState<'chapter' | 'slice'>('chapter');

  useEffect(() => {
    setRangeStartInput(String(settings.rangeStart));
    setRangeEndInput(String(settings.rangeEnd));
  }, [settings.rangeStart, settings.rangeEnd]);

  useEffect(() => {
    const updateLogo = () => setLogoSrc(getSiteLogoSrc());
    window.addEventListener('kobuntimer:logo-updated', updateLogo);
    return () => window.removeEventListener('kobuntimer:logo-updated', updateLogo);
  }, []);

  const totalWords = words.length;
  const maxWordId = words.length > 0 ? Math.max(...words.map(w => w.id)) : 0;
  const maxAllowedId = Math.max(380, maxWordId);

  const rangeValidation = useMemo(() => {
    const rawStart = rangeStartInput.trim();
    const rawEnd = rangeEndInput.trim();

    if (!rawStart || !rawEnd) {
      return {
        isValid: false,
        error: '開始番号と終了番号の両方を入力してください。',
      };
    }

    const start = Number(rawStart);
    const end = Number(rawEnd);

    if (
      !Number.isFinite(start) ||
      !Number.isInteger(start) ||
      !Number.isFinite(end) ||
      !Number.isInteger(end)
    ) {
      return {
        isValid: false,
        error: '番号は半角の整数値で入力してください。',
      };
    }

    if (start < 1) {
      return {
        isValid: false,
        error: `開始番号（${start}）は 1 以上を指定してください。`,
        canClamp: true,
      };
    }

    if (end > maxAllowedId) {
      return {
        isValid: false,
        error: `終了番号（${end}）が最大番号（${maxAllowedId}）を超えています。1〜${maxAllowedId}の範囲で指定してください。`,
        canClamp: true,
      };
    }

    if (start > end) {
      return {
        isValid: false,
        error: `開始番号（No.${start}）が終了番号（No.${end}）より大きくなっています。`,
        canSwap: true,
      };
    }

    return {
      isValid: true,
      error: null,
      startNum: start,
      endNum: end,
    };
  }, [rangeStartInput, rangeEndInput, maxAllowedId]);

  const isCustomSparseSelection = Boolean(customSessionWordIds && customSessionWordIds.length > 0);
  const customIdSet = useMemo(
    () => (customSessionWordIds && customSessionWordIds.length > 0 ? new Set(customSessionWordIds) : null),
    [customSessionWordIds]
  );

  const matchedWordsInRange = useMemo(() => {
    if (customIdSet) {
      return words.filter(w => customIdSet.has(w.id)).length;
    }
    if (
      !rangeValidation.isValid ||
      rangeValidation.startNum === undefined ||
      rangeValidation.endNum === undefined
    ) {
      return 0;
    }
    return words.filter(
      w => w.id >= rangeValidation.startNum! && w.id <= rangeValidation.endNum!
    ).length;
  }, [words, rangeValidation, customIdSet]);

  const totalSec = matchedWordsInRange * (settings.intervalSeconds + settings.cooldownSeconds);
  const estMin = Math.floor(totalSec / 60);
  const estSec = Math.round(totalSec % 60);

  const dailyWord = useMemo(() => getDailyOmikujiWord(words), [words]);

  const totalBoldWords = useMemo(() => words.filter(hasBoldMeaning).length, [words]);
  const rangedBoldWords = useMemo(() => {
    if (customIdSet) {
      return words.filter(w => customIdSet.has(w.id) && hasBoldMeaning(w)).length;
    }
    if (
      !rangeValidation.isValid ||
      rangeValidation.startNum === undefined ||
      rangeValidation.endNum === undefined
    ) {
      return 0;
    }
    return words.filter(
      w =>
        w.id >= rangeValidation.startNum! &&
        w.id <= rangeValidation.endNum! &&
        hasBoldMeaning(w)
    ).length;
  }, [words, rangeValidation, customIdSet]);

  const dueCount = useMemo(() => {
    const summary = getForgettingCurveSummary({
      words,
      bookmarks: getWordBookmarks(),
      mastered: getMasteredWords(),
      missCounts: getGamificationStats().wordMissCounts,
    });
    return summary.dueWords.length;
  }, [words]);

  const chapterCounts = useMemo(() => {
    return KOBUN_CHAPTERS.map(ch => ({
      ...ch,
      count: words.filter(w => w.id >= ch.start && w.id <= ch.end).length,
    }));
  }, [words]);

  const quickSlices = useMemo(() => {
    const slices: Array<{ label: string; s: number; e: number }> = [
      { label: '1〜20', s: 1, e: 20 },
      { label: '1〜46', s: 1, e: 46 },
      { label: '1〜100', s: 1, e: 100 },
      { label: '1〜200', s: 1, e: 200 },
      { label: '全380語', s: 1, e: maxAllowedId },
    ];
    if (maxWordId > 0) {
      slices.unshift({ label: `収録(${maxWordId}迄)`, s: 1, e: maxWordId });
    }
    return slices;
  }, [maxWordId, maxAllowedId]);

  const handleStartInputChange = (val: string) => {
    setRangeStartInput(val);
    const parsedStart = Number(val.trim());
    const parsedEnd = Number(rangeEndInput.trim());
    if (
      val.trim() !== '' &&
      Number.isInteger(parsedStart) &&
      Number.isInteger(parsedEnd) &&
      parsedStart >= 1 &&
      parsedEnd <= maxAllowedId &&
      parsedStart <= parsedEnd
    ) {
      onQuickRangeChange(parsedStart, parsedEnd);
    }
  };

  const handleEndInputChange = (val: string) => {
    setRangeEndInput(val);
    const parsedStart = Number(rangeStartInput.trim());
    const parsedEnd = Number(val.trim());
    if (
      val.trim() !== '' &&
      Number.isInteger(parsedStart) &&
      Number.isInteger(parsedEnd) &&
      parsedStart >= 1 &&
      parsedEnd <= maxAllowedId &&
      parsedStart <= parsedEnd
    ) {
      onQuickRangeChange(parsedStart, parsedEnd);
    }
  };

  const handleSwapRange = () => {
    const s = rangeEndInput.trim();
    const e = rangeStartInput.trim();
    setRangeStartInput(s);
    setRangeEndInput(e);
    const ns = parseInt(s, 10);
    const ne = parseInt(e, 10);
    if (Number.isFinite(ns) && Number.isFinite(ne) && ns >= 1 && ne <= maxAllowedId && ns <= ne) {
      onQuickRangeChange(ns, ne);
    }
  };

  const handleClampRange = () => {
    const rawS = parseInt(rangeStartInput, 10);
    const rawE = parseInt(rangeEndInput, 10);
    const s = Math.max(1, Math.min(maxAllowedId, Number.isFinite(rawS) ? rawS : 1));
    const e = Math.max(s, Math.min(maxAllowedId, Number.isFinite(rawE) ? rawE : maxAllowedId));
    setRangeStartInput(String(s));
    setRangeEndInput(String(e));
    onQuickRangeChange(s, e);
  };

  const toggleJodoshiId = (id: number) => {
    setSelectedJodoshiIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const filteredJodoshi = useMemo(() => {
    if (jodoshiSelectMode === 'individual') {
      const idSet = new Set(selectedJodoshiIds);
      return jodoshiEntries.filter(entry => idSet.has(entry.id));
    }
    const s = Math.min(jodoshiStartId, jodoshiEndId);
    const e = Math.max(jodoshiStartId, jodoshiEndId);
    return jodoshiEntries.filter(entry => entry.id >= s && entry.id <= e);
  }, [jodoshiEntries, jodoshiSelectMode, selectedJodoshiIds, jodoshiStartId, jodoshiEndId]);

  const jodoshiTotalSec =
    filteredJodoshi.length * (settings.intervalSeconds + settings.cooldownSeconds);
  const jodoshiEstMin = Math.floor(jodoshiTotalSec / 60);
  const jodoshiEstSec = Math.round(jodoshiTotalSec % 60);

  const canStartStudy =
    studySubject === 'jodoshi'
      ? filteredJodoshi.length > 0 && Boolean(onStartJodoshiTimer)
      : (isCustomSparseSelection || rangeValidation.isValid) && matchedWordsInRange > 0;

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col select-none relative z-10">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 rpg-header-bar backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="rpg-btn-wood min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ホーム</span>
            </button>
            <img
              src={logoSrc || DEFAULT_LOGO_PATH}
              alt="ことのは時計ロゴ"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain bg-transparent shrink-0 drop-shadow-xs"
            />
            <div className="min-w-0">
              <h1 className="font-mincho text-base sm:text-xl font-bold text-[#1F1B18] truncate">
                タイマー稽古台
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:block">
              <ThemeSwitcherBar compact />
            </div>
            {hasCustomSheetUrl && onSyncSheet && (
              <button
                type="button"
                onClick={onSyncSheet}
                disabled={isSyncingSheet}
                className="rpg-btn-wood min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#2F5D46] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
                title="スプレッドシート最新同期"
              >
                <RotateCw className={`w-4 h-4 ${isSyncingSheet ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isSyncingSheet ? '同期中' : '同期'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenWordbook}
              className="rpg-btn-wood min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#1E3F5A]" />
              <span className="hidden sm:inline">秘録図鑑</span>
            </button>

            {onOpenJodoshi && (
              <button
                type="button"
                onClick={onOpenJodoshi}
                className="rpg-btn-wood min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold text-[#7A3540] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                title="助動詞・縦書き活用表＆専用道場を開く"
              >
                <ScrollText className="w-4 h-4 text-[#9E5B63]" />
                <span className="hidden sm:inline">助動詞</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onOpenSettings('display')}
              className="rpg-btn-wood min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-[#5C544B] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Settings className="w-4 h-4" />
              <span className="hidden sm:inline">設定</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Study Console */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 pb-24 md:py-8 md:pb-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-7 items-stretch animate-wa-rise">
          {/* Left Zone: Urushi & Washi Timepiece + 4 Game Modes */}
          <section className="lg:col-span-7 rpg-frame rounded-2xl p-4 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-mincho text-[#8C2A1C] tracking-widest mb-1">
                  <span>古典の響きと韻律を刻む</span>
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] tracking-tight">
                  古文単語 韻律時計
                </h2>
                <p className="text-xs sm:text-sm text-[#5C544B] mt-1 leading-relaxed">
                  持ち時間と表示形式を整えてタイマー稽古、または4種の道場へ。
                </p>
              </div>
            </div>

            {/* Display Mode Segmented Control */}
            <div className="space-y-2">
              <div className="flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-xl border border-[#DDD4C0]">
                <button
                  type="button"
                  onClick={() => onDisplayModeChange('word_and_timer')}
                  className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    settings.displayMode === 'word_and_timer'
                      ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs border border-[#D4CBB8]'
                      : 'text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  <Eye className="w-4 h-4 shrink-0" />
                  <span>単語付き表示</span>
                </button>
                <button
                  type="button"
                  onClick={() => onDisplayModeChange('timer_only')}
                  className={`flex-1 min-h-[42px] flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    settings.displayMode === 'timer_only'
                      ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs border border-[#D4CBB8]'
                      : 'text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  <Clock className="w-4 h-4 shrink-0" />
                  <span>番号タイマー</span>
                </button>
              </div>
              <p className="text-[11px] sm:text-xs text-[#6B635B]">
                {settings.displayMode === 'word_and_timer'
                  ? '画面に「単語・漢字・品詞・活用・番号付き意味・派生語」とタイマーを表示します。'
                  : '画面にはタイマーと単語番号のみを表示します（お手元の紙の単語帳を使う学習向け）。'}
              </p>
            </div>

            {/* Urushi Digital Timepiece Window */}
            <div className="urushi-surface border border-[#2F2824] rounded-xl p-5 sm:p-7 flex flex-col items-center justify-center shadow-inner relative">
              <div className="text-[11px] font-mincho text-[#C2B8A3] tracking-[0.25em] mb-1.5">
                一語あたりの持ち時間
              </div>
              <div className="relative inline-flex items-center justify-center font-7seg select-none my-1 px-3 py-1">
                <span className="text-[#2D2622] font-bold text-5xl sm:text-6xl lg:text-7xl italic tracking-wider select-none pointer-events-none">
                  88.88
                </span>
                <span className="absolute inset-0 flex items-center justify-center font-bold text-5xl sm:text-6xl lg:text-7xl italic tracking-wider text-[#FCF9F2] digital-glow-white">
                  {settings.intervalSeconds < 10
                    ? `0${settings.intervalSeconds.toFixed(2)}`
                    : settings.intervalSeconds.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-3 text-xs text-[#B5AA96] mt-2 font-mono tabular-nums">
                <span>切替間合い {settings.cooldownSeconds.toFixed(1)}秒</span>
                <span aria-hidden="true">｜</span>
                <span>自動送り</span>
              </div>
            </div>

            {/* Quick Interval Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-[#5C544B]">
                <span>持ち時間の選択（{settings.unrestrictedTimeRange ? '0.5秒〜60秒' : '5秒〜20秒'}）</span>
                <span className="font-mono tabular-nums text-[#1F1B18] font-semibold">
                  {settings.intervalSeconds}秒
                </span>
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                {[5, 7, 10, 12, 15, 20].map(sec => (
                  <button
                    key={sec}
                    type="button"
                    onClick={() => onQuickIntervalChange(sec)}
                    className={`min-h-[42px] py-2 px-2.5 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors cursor-pointer border whitespace-nowrap ${
                      settings.intervalSeconds === sec
                        ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18] font-semibold'
                        : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B] hover:text-[#1F1B18] hover:border-[#B8AFA0]'
                    }`}
                  >
                    {sec}.0秒
                  </button>
                ))}
              </div>
            </div>

            {/* Featured Arcade Game + 4 Interactive Game Launchers */}
            <div className="pt-3 border-t border-[#E5DEC9] space-y-2.5">
              <button
                type="button"
                onClick={() => onStartDojo('sushida')}
                disabled={words.length === 0}
                className="w-full min-h-[50px] px-3.5 py-2.5 rounded-xl bg-gradient-to-r from-[#FDF2F0] via-[#FEF8EC] to-[#FCF9F2] hover:border-[#B83B2A] disabled:opacity-45 border border-[#C68B2C]/70 text-left flex items-center justify-between gap-2.5 cursor-pointer transition-all"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-[#B83B2A] text-[#FCF9F2] flex items-center justify-center shrink-0">
                    <Utensils className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1F1B18] truncate">
                      古文寿司打（回転寿司タイピング）
                    </div>
                    <div className="text-[10px] text-[#8C2A1C] truncate">
                      1皿+100円！3,000円の元を取ってお得を目指そう
                    </div>
                  </div>
                </div>
                <span className="text-[11px] font-bold text-[#B83B2A] shrink-0 inline-flex items-center gap-0.5">
                  遊ぶ
                  <ChevronRight className="w-3.5 h-3.5" />
                </span>
              </button>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => onStartDojo('quiz')}
                  disabled={words.length < 4}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#FDF2F0] hover:bg-[#FCE6E2] disabled:opacity-45 border border-[#B83B2A]/35 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#B83B2A] text-[#FCF9F2] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1F1B18] truncate">かるた四択道場</div>
                    <div className="text-[10px] text-[#8C2A1C] truncate">連勝を狙って10問勝負</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartDojo('timeattack')}
                  disabled={words.length < 4}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#FEF8EC] hover:bg-[#FDEFD2] disabled:opacity-45 border border-[#B46914]/35 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#B46914] text-[#FCF9F2] flex items-center justify-center shrink-0">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1F1B18] truncate">60秒疾風アタック</div>
                    <div className="text-[10px] text-[#92400E] truncate">連続ボーナスで高得点</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartDojo('memory')}
                  disabled={words.length < 2}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#EEF6F1] hover:bg-[#DFEEE5] disabled:opacity-45 border border-[#2F5D46]/35 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#2F5D46] text-[#FCF9F2] flex items-center justify-center shrink-0">
                    <Grid2x2 className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1F1B18] truncate">古文神経衰弱（札合）</div>
                    <div className="text-[10px] text-[#2F5D46] truncate">古語と現代語訳を揃える</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartDojo('flashcard')}
                  disabled={words.length === 0}
                  className="min-h-[48px] px-3 py-2.5 rounded-xl bg-[#F0F4F8] hover:bg-[#E2EAF2] disabled:opacity-45 border border-[#1E3F5A]/30 text-left flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <div className="w-8 h-8 rounded-lg bg-[#1E3F5A] text-[#FCF9F2] flex items-center justify-center shrink-0">
                    <Layers className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-[#1F1B18] truncate">めくり札暗記</div>
                    <div className="text-[10px] text-[#1E3F5A] truncate">札を裏返して記憶仕分け</div>
                  </div>
                </button>
              </div>

              {/* 3 Specialty Focus Game Launchers */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => onStartDojo('bold_quiz')}
                  disabled={totalBoldWords === 0 || words.length < 4}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#FDF2F0] hover:bg-[#FCE6E2] disabled:opacity-45 border border-[#B83B2A]/35 text-left flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Target className="w-4 h-4 text-[#B83B2A] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#1F1B18] truncate">太字意味限定かるた</div>
                    <div className="text-[10px] text-[#8C2A1C] truncate">最頻出の太字意味だけ出題</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartDojo('reverse_quiz')}
                  disabled={words.length < 4}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#F0F4F8] hover:bg-[#E2EAF2] disabled:opacity-45 border border-[#1E3F5A]/30 text-left flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <ArrowLeftRight className="w-4 h-4 text-[#1E3F5A] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#1F1B18] truncate">現代語→古語 逆引き</div>
                    <div className="text-[10px] text-[#1E3F5A] truncate">意味から元の古語を当てる</div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => onStartDojo('polysemy_quiz')}
                  disabled={words.length < 4}
                  className="min-h-[42px] px-3 py-2 rounded-xl bg-[#EEF6F1] hover:bg-[#DFEEE5] disabled:opacity-45 border border-[#2F5D46]/35 text-left flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <ListChecks className="w-4 h-4 text-[#2F5D46] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-[#1F1B18] truncate">多義語 全意味当て切り</div>
                    <div className="text-[10px] text-[#2F5D46] truncate">複数の意味をすべて見抜く</div>
                  </div>
                </button>
              </div>

              {dailyWord && (
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#DDD4C0] flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-1.5 text-[10px] font-mincho font-bold text-[#8C2A1C]">
                      <span>今日の一語</span>
                      <span className="font-mono text-[#6B635B]">No.{dailyWord.id}</span>
                    </div>
                    <WordWithRelatedDisplay
                      word={dailyWord}
                      showMeanings={omikujiRevealed}
                      includeMeaningArea
                      centered={false}
                      size="sm"
                      compactMeaning
                      onRevealMeanings={() => setOmikujiRevealed(true)}
                      revealPromptText="意味を見る"
                    />
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
                    <button
                      type="button"
                      onClick={() => setOmikujiRevealed(r => !r)}
                      className="min-h-[36px] px-2.5 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[11px] font-semibold text-[#1F1B18] cursor-pointer whitespace-nowrap"
                    >
                      {omikujiRevealed ? '隠す' : '意味を見る'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Right Zone: Subject Switcher (Words vs Auxiliary Verbs) + Range + Launch */}
          <section className="lg:col-span-5 rpg-frame rounded-2xl p-4 sm:p-7 flex flex-col justify-between gap-5 relative overflow-hidden">
            <div className="space-y-4">
              {onStartJodoshiTimer && (
                <div className="p-1 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0] grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={() => setStudySubject('words')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      studySubject === 'words'
                        ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs border border-[#D4CBB8]'
                        : 'text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5 text-[#1E3F5A]" />
                    <span>古文単語</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setStudySubject('jodoshi')}
                    className={`min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      studySubject === 'jodoshi'
                        ? 'bg-[#FCF9F2] text-[#7A3540] shadow-xs border border-[#9E5B63]/45'
                        : 'text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                  >
                    <ScrollText className="w-3.5 h-3.5 text-[#9E5B63]" />
                    <span>助動詞（全{jodoshiEntries.length}語）</span>
                  </button>
                </div>
              )}

              <div key={studySubject} className="animate-tab-slide space-y-4">
              {studySubject === 'jodoshi' && onStartJodoshiTimer ? (
                <div className="space-y-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0]">
                      <button
                        type="button"
                        onClick={() => setJodoshiSelectMode('range')}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                          jodoshiSelectMode === 'range'
                            ? 'bg-[#FCF9F2] text-[#7A3540] shadow-xs'
                            : 'text-[#5C544B] hover:text-[#1F1B18]'
                        }`}
                      >
                        範囲・接続で選択
                      </button>
                      <button
                        type="button"
                        onClick={() => setJodoshiSelectMode('individual')}
                        className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer transition-colors ${
                          jodoshiSelectMode === 'individual'
                            ? 'bg-[#FCF9F2] text-[#7A3540] shadow-xs'
                            : 'text-[#5C544B] hover:text-[#1F1B18]'
                        }`}
                      >
                        個別に選択 ({selectedJodoshiIds.length})
                      </button>
                    </div>
                    <div className="text-xs font-mono tabular-nums text-[#7A3540] font-semibold">
                      {filteredJodoshi.length}語 · 約{jodoshiEstMin}分{jodoshiEstSec}秒
                    </div>
                  </div>

                  {jodoshiSelectMode === 'range' ? (
                    <>
                      <div className="pb-3.5 border-b border-[#E5DEC9] space-y-2.5">
                        <div className="text-xs font-mincho font-semibold text-[#5C544B]">
                          助動詞の出題範囲（全{jodoshiEntries.length}語）
                        </div>

                        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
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
                      </div>

                      <div className="space-y-2">
                        <div className="text-xs font-mincho font-semibold text-[#5C544B]">
                          接続グループから範囲選択
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          {[
                            { label: `全${jodoshiEntries.length}語`, s: 1, e: maxJodoshiId, span: true },
                            { label: '未然形接続 (1〜11)', s: 1, e: 11 },
                            { label: '連用形接続 (12〜18)', s: 12, e: 18 },
                            { label: '終止形接続 (19〜24)', s: 19, e: 24 },
                            { label: '体言・その他 (25〜)', s: 25, e: maxJodoshiId },
                          ].map(preset => {
                            const isSelected = jodoshiStartId === preset.s && jodoshiEndId === preset.e;
                            const presetCount = jodoshiEntries.filter(
                              item => item.id >= preset.s && item.id <= preset.e
                            ).length;
                            return (
                              <button
                                key={preset.label}
                                type="button"
                                onClick={() => {
                                  setJodoshiStartId(preset.s);
                                  setJodoshiEndId(preset.e);
                                }}
                                className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-bold transition-colors border cursor-pointer flex items-center justify-between ${
                                  preset.span ? 'col-span-2' : ''
                                } ${
                                  isSelected
                                    ? 'bg-[#7A3540] text-[#FCF9F2] border-[#7A3540]'
                                    : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:border-[#9E5B63]'
                                }`}
                              >
                                <span>{preset.label}</span>
                                <span className="font-mono text-[10px] opacity-85">
                                  {presetCount}語
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-mincho font-semibold text-[#5C544B]">
                          学習する助動詞をタップで選択
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedJodoshiIds(jodoshiEntries.map(e => e.id))}
                            className="px-2 py-1 rounded border border-[#CFC5B0] bg-[#F5F0E6] text-[11px] font-semibold cursor-pointer"
                          >
                            全選択
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedJodoshiIds([])}
                            className="px-2 py-1 rounded border border-[#CFC5B0] bg-[#F5F0E6] text-[11px] font-semibold cursor-pointer"
                          >
                            解除
                          </button>
                        </div>
                      </div>
                      <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-[210px] overflow-y-auto pr-1">
                        {jodoshiEntries.map(item => {
                          const checked = selectedJodoshiIds.includes(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() => toggleJodoshiId(item.id)}
                              className={`min-h-[38px] px-2 py-1.5 rounded-lg border text-xs font-bold flex items-center justify-between gap-1 cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-[#7A3540] border-[#7A3540] text-[#FCF9F2]'
                                  : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:border-[#9E5B63]'
                              }`}
                            >
                              <span className="truncate font-mincho">
                                <span className="font-mono text-[10px] opacity-75 mr-1">
                                  {item.id}.
                                </span>
                                {item.word}
                              </span>
                              {checked && <Check className="w-3 h-3 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <p className="text-[11px] text-[#6B635B] leading-relaxed">
                    タイマー中は各助動詞の意味・縦書き活用表（基本形→未然→命令）・覚え方を表示します。
                  </p>
                </div>
              ) : (
                <>
                  {onApplyWordSet && (
                    <WordSetQuickBar
                      allWords={words}
                      currentRangeStart={settings.rangeStart}
                      currentRangeEnd={settings.rangeEnd}
                      customSessionWordIds={customSessionWordIds}
                      activeWordSetId={activeWordSetId}
                      onApplyWordSet={onApplyWordSet}
                      allowCreate
                      showLaunchActions
                      title="保存済み単語セット（1タップ適用）"
                    />
                  )}

                  {isCustomSparseSelection && customSessionWordIds && (
                    <div className="p-3 rounded-xl bg-[#F0F4F8] border border-[#1E3F5A]/45 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-[#1E3F5A]">
                          飛び番・指定単語セットを適用中（{matchedWordsInRange}語）
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-[#1F1B18] mt-0.5 break-words">
                          {formatCompactWordIds(customSessionWordIds)} · 約{estMin}分{estSec}秒
                        </div>
                      </div>
                      {onClearCustomSelection && (
                        <button
                          type="button"
                          onClick={onClearCustomSelection}
                          className="min-h-[30px] px-2.5 py-1 rounded-lg border border-[#1E3F5A]/40 bg-[#FCF9F2] hover:bg-[#E2EAF2] text-[11px] font-semibold text-[#1E3F5A] shrink-0 cursor-pointer"
                        >
                          通常範囲へ
                        </button>
                      )}
                    </div>
                  )}

                  {/* Direct Number Input Bar */}
                  <div className="pb-4 border-b border-[#E5DEC9] space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="text-xs font-mincho font-semibold text-[#5C544B]">
                        {isCustomSparseSelection ? '連続範囲の指定（上書き用）' : '出題範囲（番号直接入力）'}
                      </div>
                      <div className="text-xs font-mono tabular-nums text-[#5C544B]">
                        {isCustomSparseSelection || rangeValidation.isValid
                          ? `${matchedWordsInRange}語 · 約${estMin}分${estSec}秒`
                          : '入力要確認'}
                      </div>
                    </div>

                    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                      <div
                        className={`flex items-center gap-1.5 bg-[#F5F0E6] border rounded-lg px-2.5 h-11 transition-colors ${
                          !rangeValidation.isValid
                            ? 'border-[#B83B2A] ring-1 ring-[#B83B2A]/25'
                            : 'border-[#CFC5B0] focus-within:border-[#1E3F5A]'
                        }`}
                      >
                        <span className="text-[11px] font-mono text-[#6B635B] shrink-0">No.</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label="開始番号"
                          value={rangeStartInput}
                          onChange={e => handleStartInputChange(e.target.value)}
                          className="w-full bg-transparent text-[#1F1B18] font-mono font-bold text-sm outline-none tabular-nums"
                        />
                      </div>

                      <span className="text-xs font-bold text-[#6B635B]">〜</span>

                      <div
                        className={`flex items-center gap-1.5 bg-[#F5F0E6] border rounded-lg px-2.5 h-11 transition-colors ${
                          !rangeValidation.isValid
                            ? 'border-[#B83B2A] ring-1 ring-[#B83B2A]/25'
                            : 'border-[#CFC5B0] focus-within:border-[#1E3F5A]'
                        }`}
                      >
                        <span className="text-[11px] font-mono text-[#6B635B] shrink-0">No.</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          aria-label="終了番号"
                          value={rangeEndInput}
                          onChange={e => handleEndInputChange(e.target.value)}
                          className="w-full bg-transparent text-[#1F1B18] font-mono font-bold text-sm outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Contradiction Alert */}
                    {!rangeValidation.isValid && (
                      <div className="p-3 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/40 text-[#8C2A1C] text-[11px] space-y-2">
                        <div className="flex items-start gap-2">
                          <AlertTriangle className="w-3.5 h-3.5 text-[#B83B2A] shrink-0 mt-0.5" />
                          <span className="leading-snug">{rangeValidation.error}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {rangeValidation.canSwap && (
                            <button
                              type="button"
                              onClick={handleSwapRange}
                              className="min-h-[34px] px-2.5 py-1 rounded bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>開始と終了を入替</span>
                            </button>
                          )}
                          {rangeValidation.canClamp && (
                            <button
                              type="button"
                              onClick={handleClampRange}
                              className="min-h-[34px] px-2.5 py-1 rounded bg-[#1F1B18] text-[#FCF9F2] font-semibold cursor-pointer"
                            >
                              1〜{maxAllowedId}の範囲に補正
                            </button>
                          )}
                        </div>
                      </div>
                    )}

                    {rangeValidation.isValid && matchedWordsInRange === 0 && (
                      <div className="p-2.5 rounded-lg bg-[#F5F0E6] border border-[#DDD4C0] text-[11px] text-[#5C544B]">
                        この範囲には現在まだ単語が登録されていません（収録: {totalWords > 0 ? `No.1〜${maxWordId}` : '0語'}）。
                      </div>
                    )}
                  </div>

                  {/* Chapters vs Slices */}
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0]">
                        <button
                          type="button"
                          onClick={() => setRangePickerTab('chapter')}
                          className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                            rangePickerTab === 'chapter'
                              ? 'bg-[#FCF9F2] text-[#1F1B18] font-semibold shadow-xs'
                              : 'text-[#5C544B] hover:text-[#1F1B18]'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>章別（全7章）</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setRangePickerTab('slice')}
                          className={`min-h-[34px] px-2.5 py-1 rounded-md text-xs font-medium flex items-center gap-1 cursor-pointer transition-colors ${
                            rangePickerTab === 'slice'
                              ? 'bg-[#FCF9F2] text-[#1F1B18] font-semibold shadow-xs'
                              : 'text-[#5C544B] hover:text-[#1F1B18]'
                          }`}
                        >
                          <Hash className="w-3.5 h-3.5" />
                          <span>区切り</span>
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenSettings('range')}
                        className="text-[11px] text-[#1E3F5A] hover:underline cursor-pointer font-medium inline-flex items-center gap-0.5"
                      >
                        <span>詳細設定へ</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div key={rangePickerTab} className="animate-tab-slide">
                    {rangePickerTab === 'chapter' ? (
                      <div className="grid grid-cols-2 gap-2">
                        {chapterCounts.map(ch => {
                          const isSelected = settings.rangeStart === ch.start && settings.rangeEnd === ch.end;
                          return (
                            <button
                              key={ch.id}
                              type="button"
                              onClick={() => {
                                setRangeStartInput(String(ch.start));
                                setRangeEndInput(String(ch.end));
                                onQuickRangeChange(ch.start, ch.end);
                              }}
                              className={`min-h-[44px] px-3 py-2 rounded-lg text-left transition-colors border cursor-pointer flex items-center justify-between gap-1.5 ${
                                ch.id === 'ch7' ? 'col-span-2' : ''
                              } ${
                                isSelected
                                  ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                                  : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#1F1B18] hover:border-[#B8AFA0]'
                              }`}
                            >
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-mincho text-xs font-bold shrink-0">{ch.shortName}</span>
                                <span className={`text-[10px] font-mono tabular-nums ${isSelected ? 'text-[#CBD5E1]' : 'text-[#6B635B]'}`}>
                                  {ch.start}〜{ch.end}
                                </span>
                              </div>
                              <span
                                className={`text-[10px] font-mono tabular-nums shrink-0 ${
                                  isSelected
                                    ? 'text-[#E2E8F0]'
                                    : ch.count > 0
                                    ? 'text-[#2F5D46] font-semibold'
                                    : 'text-[#9E9382]'
                                }`}
                              >
                                {ch.count}語
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2">
                        {quickSlices.map(sec => {
                          const isSelected = settings.rangeStart === sec.s && settings.rangeEnd === sec.e;
                          return (
                            <button
                              key={sec.label}
                              type="button"
                              onClick={() => {
                                setRangeStartInput(String(sec.s));
                                setRangeEndInput(String(sec.e));
                                onQuickRangeChange(sec.s, sec.e);
                              }}
                              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-mono tabular-nums transition-colors border whitespace-nowrap cursor-pointer ${
                                isSelected
                                  ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18] font-semibold'
                                  : 'bg-[#F5F0E6] border-[#DDD4C0] text-[#5C544B] hover:text-[#1F1B18] hover:border-[#B8AFA0]'
                              }`}
                            >
                              {sec.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                    </div>
                  </div>
                </>
              )}
              </div>
            </div>

            {/* Primary Actions */}
            <div className="pt-4 border-t border-[#E5DEC9] space-y-2.5">
              {studySubject === 'jodoshi' && onStartJodoshiTimer ? (
                <button
                  type="button"
                  onClick={() =>
                    onStartJodoshiTimer(
                      filteredJodoshi,
                      jodoshiSelectMode === 'individual'
                        ? `個別選択（${filteredJodoshi.length}語）`
                        : `助動詞 No.${Math.min(jodoshiStartId, jodoshiEndId)}〜${Math.max(
                            jodoshiStartId,
                            jodoshiEndId
                          )}（${filteredJodoshi.length}語）`
                    )
                  }
                  disabled={!canStartStudy}
                  className="rpg-btn-primary w-full min-h-[52px] py-3.5 px-6 rounded-xl disabled:opacity-45 disabled:pointer-events-none font-bold text-base flex items-center justify-center gap-3 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span className="font-mincho tracking-wider text-lg">
                    助動詞タイマーを出陣（{filteredJodoshi.length}語）
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onStart}
                  disabled={!canStartStudy}
                  className="rpg-btn-primary w-full min-h-[52px] py-3.5 px-6 rounded-xl disabled:opacity-45 disabled:pointer-events-none font-bold text-base flex items-center justify-center gap-3 cursor-pointer"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span className="font-mincho tracking-wider text-lg">
                    {!rangeValidation.isValid
                      ? '範囲を確認してください'
                      : matchedWordsInRange === 0
                      ? isSyncingSheet
                        ? 'シート読込中...'
                        : '該当範囲に単語なし'
                      : 'いざ出陣・タイマー稽古を開始'}
                  </span>
                </button>
              )}

              {studySubject === 'jodoshi' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {onOpenJodoshi && (
                    <button
                      type="button"
                      onClick={onOpenJodoshi}
                      className="rpg-btn-wood min-h-[44px] py-2 px-3 rounded-xl text-[#7A3540] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <ScrollText className="w-4 h-4 shrink-0" />
                      <span>助動詞 活用表・道場へ</span>
                    </button>
                  )}
                  {onOpenJodoshiTest && (
                    <button
                      type="button"
                      onClick={onOpenJodoshiTest}
                      className="rpg-btn-wood min-h-[44px] py-2 px-3 rounded-xl text-[#1E3F5A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <FileCheck2 className="w-4 h-4 shrink-0" />
                      <span>助動詞 本格確認テスト</span>
                    </button>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onStartExamTimer}
                  disabled={totalBoldWords === 0}
                  className="rpg-btn-wood min-h-[44px] py-2 px-3 rounded-xl disabled:opacity-45 text-[#8C2A1C] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Target className="w-4 h-4 text-[#B83B2A] shrink-0" />
                  <span>
                    試験直前（太字のみ{totalBoldWords > 0 ? ` ${rangedBoldWords > 0 ? rangedBoldWords : totalBoldWords}語` : ''}）
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartTodayReview10('timer')}
                  disabled={words.length === 0}
                  className="rpg-btn-wood min-h-[44px] py-2 px-3 rounded-xl disabled:opacity-45 text-[#1E3F5A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <CalendarCheck className="w-4 h-4 shrink-0" />
                  <span>今日の復習10語{dueCount > 0 ? `（要復習${dueCount}）` : ''}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={onOpenTest}
                  disabled={words.length === 0}
                  className="rpg-btn-wood min-h-[44px] py-2.5 px-2.5 rounded-xl disabled:opacity-45 text-[#1E3F5A] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <FileCheck2 className="w-3.5 h-3.5 shrink-0" />
                  <span>本格テスト</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenWordbook}
                  className="rpg-btn-wood min-h-[44px] py-2.5 px-2.5 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  古文秘録図鑑
                </button>
                <button
                  type="button"
                  onClick={() => onOpenSettings('display')}
                  className="rpg-btn-wood min-h-[44px] py-2.5 px-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5 text-[#5C544B]" />
                  <span>詳細設定</span>
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};
