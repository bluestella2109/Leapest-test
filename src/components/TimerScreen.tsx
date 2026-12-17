import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import {
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  SkipBack,
  Volume2,
  VolumeX,
  X,
  Home,
  History,
  Star,
  CheckCircle,
} from 'lucide-react';
import { TimerSettings, WordItem, TimerPhase, getKobunPart } from '../types';
import {
  JodoshiEntry,
  JodoshiProgress,
  loadJodoshiProgress,
  toggleJodoshiMastered,
  toggleJodoshiReview,
} from '../data/jodoshiData';
import {
  VerticalConjugationTable,
  JodoshiMeaningLines,
} from './JodoshiSharedViews';
import { formatWordTimer, formatTotalTime } from '../utils/timer';
import { playAlertSound } from '../utils/audio';
import { recordLearningSession } from '../utils/history';
import {
  getWordBookmarks,
  toggleWordBookmark,
  getMasteredWords,
  toggleWordMastered,
} from '../utils/wordbook';
import { recordWordStudied } from '../utils/gamification';
import confetti from 'canvas-confetti';
import { WordWithRelatedDisplay } from './WordWithRelatedDisplay';
import { getWordKnowledge } from '../utils/wordKnowledge';
import { RpgMonSeal } from './RpgDecorations';
import { SiteLogo } from './SiteLogo';

interface TimerScreenProps {
  words: WordItem[];
  totalMasterWords: number;
  settings: TimerSettings;
  isCustomSelection?: boolean;
  boldOnly?: boolean;
  jodoshiEntries?: JodoshiEntry[] | null;
  jodoshiRangeLabel?: string;
  onExit: () => void;
  onOpenHistory?: () => void;
}

export const TimerScreen: React.FC<TimerScreenProps> = ({
  words,
  totalMasterWords,
  settings,
  isCustomSelection = false,
  boldOnly = false,
  jodoshiEntries = null,
  jodoshiRangeLabel = '',
  onExit,
  onOpenHistory,
}) => {
  const isJodoshiMode = Boolean(jodoshiEntries && jodoshiEntries.length > 0);
  const activeCount = isJodoshiMode ? (jodoshiEntries?.length ?? 0) : words.length;
  const effectiveDisplayMode = boldOnly ? 'word_and_timer' : settings.displayMode;
  const safeInterval = Math.max(0.5, settings.intervalSeconds || 10);
  const safeCooldown = Math.max(0.1, settings.cooldownSeconds || 1.0);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [phase, setPhase] = useState<TimerPhase>('word');
  const [isPaused, setIsPaused] = useState(false);

  const [wordTimeRemaining, setWordTimeRemaining] = useState<number>(safeInterval);
  const [cooldownTimeRemaining, setCooldownTimeRemaining] = useState<number>(safeCooldown);
  const [totalElapsedTime, setTotalElapsedTime] = useState<number>(0);

  const [isMuted, setIsMuted] = useState(!settings.soundEnabled);
  const [isManualMeaningRevealed, setIsManualMeaningRevealed] = useState(false);

  const [bookmarks, setBookmarks] = useState<Set<number>>(() => getWordBookmarks());
  const [mastered, setMastered] = useState<Set<number>>(() => getMasteredWords());
  const [jodoshiProgress, setJodoshiProgress] = useState<JodoshiProgress>(() =>
    loadJodoshiProgress()
  );

  useEffect(() => {
    setIsManualMeaningRevealed(false);
  }, [currentIndex]);

  useEffect(() => {
    if (activeCount > 0 && currentIndex >= activeCount) {
      setCurrentIndex(0);
    }
  }, [activeCount, currentIndex]);

  const lastTimeRef = useRef<number>(performance.now());
  const rafRef = useRef<number | null>(null);
  const studiedWordIdsRef = useRef<Set<number>>(new Set());

  const currentWord: WordItem | null = !isJodoshiMode ? words[currentIndex] || null : null;
  const currentJodoshi: JodoshiEntry | null =
    isJodoshiMode && jodoshiEntries ? jodoshiEntries[currentIndex] || null : null;

  useEffect(() => {
    if (
      !isJodoshiMode &&
      currentWord &&
      phase === 'word' &&
      !studiedWordIdsRef.current.has(currentWord.id)
    ) {
      studiedWordIdsRef.current.add(currentWord.id);
      recordWordStudied(currentWord.id);
    }
  }, [isJodoshiMode, currentWord, phase]);

  const nextWord =
    !isJodoshiMode && words.length > 0
      ? currentIndex + 1 < words.length
        ? words[currentIndex + 1]
        : settings.loop
        ? words[0]
        : null
      : null;

  const nextJodoshi =
    isJodoshiMode && jodoshiEntries && jodoshiEntries.length > 0
      ? currentIndex + 1 < jodoshiEntries.length
        ? jodoshiEntries[currentIndex + 1]
        : settings.loop
        ? jodoshiEntries[0]
        : null
      : null;

  const handleToggleBookmark = useCallback(
    (id: number) => {
      if (isJodoshiMode) {
        setJodoshiProgress(toggleJodoshiReview(id));
        return;
      }
      toggleWordBookmark(id);
      setBookmarks(new Set(getWordBookmarks()));
      setMastered(new Set(getMasteredWords()));
    },
    [isJodoshiMode]
  );

  const handleToggleMastered = useCallback(
    (id: number) => {
      if (isJodoshiMode) {
        setJodoshiProgress(toggleJodoshiMastered(id));
        return;
      }
      toggleWordMastered(id);
      setBookmarks(new Set(getWordBookmarks()));
      setMastered(new Set(getMasteredWords()));
    },
    [isJodoshiMode]
  );

  const advanceToNextWord = useCallback(() => {
    if (currentIndex + 1 < activeCount) {
      const nextIdx = currentIndex + 1;
      setCurrentIndex(nextIdx);
      setPhase('word');
      setWordTimeRemaining(safeInterval);
      setCooldownTimeRemaining(safeCooldown);
    } else {
      if (settings.loop && activeCount > 0) {
        setCurrentIndex(0);
        setPhase('word');
        setWordTimeRemaining(safeInterval);
        setCooldownTimeRemaining(safeCooldown);
      } else {
        setPhase('finished');
      }
    }
  }, [currentIndex, activeCount, safeInterval, safeCooldown, settings.loop]);

  const goToPreviousWord = useCallback(() => {
    if (currentIndex > 0) {
      const prevIdx = currentIndex - 1;
      setCurrentIndex(prevIdx);
      setPhase('word');
      setWordTimeRemaining(safeInterval);
      setCooldownTimeRemaining(safeCooldown);
    } else {
      setWordTimeRemaining(safeInterval);
    }
  }, [currentIndex, safeInterval, safeCooldown]);

  const restartCurrentWord = useCallback(() => {
    setPhase('word');
    setWordTimeRemaining(safeInterval);
    setCooldownTimeRemaining(safeCooldown);
  }, [safeInterval, safeCooldown]);

  const sessionSavedRef = useRef(false);

  const saveCurrentSession = useCallback(
    (completed: boolean) => {
      if (totalElapsedTime >= 2 && !sessionSavedRef.current && activeCount > 0) {
        if (isJodoshiMode && jodoshiEntries) {
          const ids = jodoshiEntries.map(e => e.id);
          recordLearningSession({
            durationSeconds: totalElapsedTime,
            wordsCount: completed ? jodoshiEntries.length : Math.max(1, currentIndex + 1),
            rangeStart: Math.min(...ids),
            rangeEnd: Math.max(...ids),
            displayMode: settings.displayMode,
            completed,
          });
          sessionSavedRef.current = true;
          return;
        }
        const ids = words.map(w => w.id);
        const minId = Math.min(...ids);
        const maxId = Math.max(...ids);
        recordLearningSession({
          durationSeconds: totalElapsedTime,
          wordsCount: completed ? words.length : Math.max(1, currentIndex + 1),
          rangeStart: isCustomSelection ? minId : settings.rangeStart,
          rangeEnd: isCustomSelection ? maxId : settings.rangeEnd,
          displayMode: settings.displayMode,
          completed,
        });
        sessionSavedRef.current = true;
      }
    },
    [
      totalElapsedTime,
      activeCount,
      isJodoshiMode,
      jodoshiEntries,
      words,
      currentIndex,
      settings,
      isCustomSelection,
    ]
  );

  const handleExitWithSave = useCallback(() => {
    saveCurrentSession(phase === 'finished');
    onExit();
  }, [saveCurrentSession, phase, onExit]);

  const restartSession = useCallback(() => {
    saveCurrentSession(phase === 'finished');
    sessionSavedRef.current = false;
    setCurrentIndex(0);
    setPhase('word');
    setIsPaused(false);
    setWordTimeRemaining(safeInterval);
    setCooldownTimeRemaining(safeCooldown);
    setTotalElapsedTime(0);
  }, [saveCurrentSession, phase, safeInterval, safeCooldown]);

  // Smooth 60fps Clock Loop
  useEffect(() => {
    if (activeCount === 0) return;
    lastTimeRef.current = performance.now();

    const loop = (now: number) => {
      const speed =
        settings.speedMultiplier && settings.speedMultiplier > 1 ? settings.speedMultiplier : 1;
      const rawDelta = Math.max(0, Math.min(0.25, (now - lastTimeRef.current) / 1000));
      const deltaSec = rawDelta * speed;
      lastTimeRef.current = now;

      if (!isPaused && phase !== 'finished') {
        setTotalElapsedTime(prev => prev + deltaSec);

        if (phase === 'word') {
          setWordTimeRemaining(prev => {
            const nextVal = prev - deltaSec;
            if (nextVal <= 0) {
              if (!isMuted) {
                playAlertSound(settings.soundType, settings.soundVolume);
              }
              setPhase('cooldown');
              return 0;
            }
            return nextVal;
          });
        } else if (phase === 'cooldown') {
          setCooldownTimeRemaining(prev => {
            const nextVal = prev - deltaSec;
            if (nextVal <= 0) {
              advanceToNextWord();
              return 0;
            }
            return nextVal;
          });
        }
      }

      rafRef.current = requestAnimationFrame(loop);
    };

    rafRef.current = requestAnimationFrame(loop);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [
    activeCount,
    isPaused,
    phase,
    isMuted,
    settings.soundType,
    settings.soundVolume,
    settings.speedMultiplier,
    advanceToNextWord,
  ]);

  useEffect(() => {
    if (phase === 'finished') {
      saveCurrentSession(true);
      try {
        confetti({
          particleCount: 70,
          spread: 70,
          origin: { y: 0.65 },
          colors: ['#B83B2A', '#D96B78', '#1E3F5A', '#D97706', '#2F5D46'],
        });
      } catch {
        // ignore
      }
    }
  }, [phase, saveCurrentSession]);

  // Keyboard shortcuts
  const activeItemId = isJodoshiMode ? currentJodoshi?.id : currentWord?.id;

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!activeItemId) {
        if (e.code === 'Escape') {
          e.preventDefault();
          onExit();
        }
        return;
      }

      if (phase === 'finished') {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          restartSession();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          handleExitWithSave();
        }
        return;
      }

      if (e.code === 'Space') {
        e.preventDefault();
        setIsPaused(p => !p);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        advanceToNextWord();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        goToPreviousWord();
      } else if (e.code === 'KeyR') {
        e.preventDefault();
        restartCurrentWord();
      } else if (e.code === 'KeyB') {
        e.preventDefault();
        handleToggleBookmark(activeItemId);
      } else if (e.code === 'KeyK') {
        e.preventDefault();
        handleToggleMastered(activeItemId);
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        setIsMuted(m => !m);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        handleExitWithSave();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    phase,
    advanceToNextWord,
    goToPreviousWord,
    restartCurrentWord,
    restartSession,
    handleExitWithSave,
    onExit,
    activeItemId,
    handleToggleBookmark,
    handleToggleMastered,
  ]);

  const wordTimeFormatted = formatWordTimer(
    phase === 'cooldown' ? cooldownTimeRemaining : wordTimeRemaining
  );
  const totalFormatted = formatTotalTime(totalElapsedTime);

  const wordProgressRatio = Math.max(0, Math.min(1, wordTimeRemaining / safeInterval));
  const cooldownProgressRatio = Math.max(0, Math.min(1, cooldownTimeRemaining / safeCooldown));
  const activeBarPercent =
    phase === 'cooldown' ? cooldownProgressRatio * 100 : wordProgressRatio * 100;

  const totalProgressPercent = activeCount > 0 ? ((currentIndex + 1) / activeCount) * 100 : 0;

  const isMeaningVisible = useMemo(() => {
    if (effectiveDisplayMode !== 'word_and_timer' || !settings.showMeaning) return false;
    if (isManualMeaningRevealed) return true;

    const mode = settings.meaningTimingMode || 'immediate';
    if (mode === 'immediate') return true;
    if (mode === 'manual') return isManualMeaningRevealed;

    const delay = settings.meaningDelaySeconds ?? 2.0;
    if (mode === 'after_delay') {
      const elapsedInWord = safeInterval - wordTimeRemaining;
      return elapsedInWord >= delay;
    }
    if (mode === 'last_seconds') {
      return wordTimeRemaining <= delay;
    }
    return true;
  }, [
    effectiveDisplayMode,
    settings.showMeaning,
    settings.meaningTimingMode,
    settings.meaningDelaySeconds,
    safeInterval,
    wordTimeRemaining,
    isManualMeaningRevealed,
  ]);

  const currentKnowledge = useMemo(
    () => (!isJodoshiMode && currentWord ? getWordKnowledge(currentWord, words) : null),
    [isJodoshiMode, currentWord, words]
  );

  if (!activeItemId) {
    return (
      <div className="fixed inset-0 h-[100dvh] overflow-hidden washi-canvas text-[#1F1B18] flex flex-col items-center justify-center p-6 select-none z-50 animate-backdrop-fade">
        <div className="w-full max-w-md rpg-frame rounded-2xl p-8 flex flex-col items-center text-center space-y-4 relative overflow-hidden animate-modal-slide">
          <SiteLogo className="w-12 h-12" />
          <h2 className="font-mincho text-xl font-bold text-[#1F1B18]">
            {isJodoshiMode ? '学習対象の助動詞がありません' : '学習対象の古文単語がありません'}
          </h2>
          <p className="text-xs text-[#5C544B]">
            範囲設定を確認してもう一度開始してください。
          </p>
          <button
            onClick={onExit}
            className="rpg-btn-primary px-6 py-2.5 rounded-lg text-xs font-bold cursor-pointer"
          >
            ホームへ戻る (Esc)
          </button>
        </div>
      </div>
    );
  }

  const partInfo = !isJodoshiMode && currentWord ? getKobunPart(currentWord.id, totalMasterWords) : null;
  const isCurrentBookmarked = isJodoshiMode
    ? jodoshiProgress.reviewIds.includes(activeItemId)
    : bookmarks.has(activeItemId);
  const isCurrentMastered = isJodoshiMode
    ? jodoshiProgress.masteredIds.includes(activeItemId)
    : mastered.has(activeItemId);
  const hasRelated = Boolean(
    !isJodoshiMode && currentWord?.relatedForms && currentWord.relatedForms.length > 0
  );

  // FINISHED STATE
  if (phase === 'finished') {
    return (
      <div className="fixed inset-0 h-[100dvh] overflow-hidden washi-canvas text-[#1F1B18] flex flex-col items-center justify-center p-4 sm:p-6 select-none z-50 animate-backdrop-fade">
        <div className="w-full max-w-md rpg-frame rounded-2xl p-6 sm:p-8 flex flex-col items-center text-center space-y-5 animate-modal-slide relative overflow-hidden">
          <div className="relative">
            <RpgMonSeal kanji="完" tier="gold" size="lg" />
          </div>
          <div className="w-24 wagara-divider" aria-hidden="true" />
          <div>
            <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] tracking-tight">
              {isJodoshiMode
                ? '助動詞タイマー稽古 完了'
                : boldOnly
                ? '試験直前モード 稽古完了'
                : '古文単語の稽古 完了'}
            </h2>
            <p className="text-xs sm:text-sm text-[#5C544B] mt-1">
              {isJodoshiMode
                ? `${jodoshiRangeLabel || '選択範囲'}（全 ${activeCount} 助動詞）を確認し切りました。`
                : boldOnly
                ? `太字重要意味（全 ${words.length} 語）を確認し切りました。`
                : `${isCustomSelection ? '選択した単語' : '指定範囲'}（全 ${words.length} 単語）を最後まで走り切りました。`}
            </p>
          </div>

          <div className="w-full urushi-surface rounded-xl p-4 flex items-center justify-between border border-[#2F2824]">
            <span className="text-xs text-[#C2B8A3]">今回の稽古時間</span>
            <span className="font-7seg text-2xl sm:text-3xl font-bold italic text-[#FCF9F2] digital-glow-white tracking-wider">
              {totalFormatted}
            </span>
          </div>

          <div className="flex flex-col gap-2.5 w-full pt-1">
            {onOpenHistory && (
              <button
                onClick={onOpenHistory}
                className="w-full min-h-[44px] py-2.5 px-3 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#1F1B18] flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <History className="w-3.5 h-3.5 text-[#5C544B]" />
                <span>学習履歴・朱印帳を見る</span>
              </button>
            )}

            <div className="flex gap-2 w-full">
              <button
                onClick={restartSession}
                className="rpg-btn-wood flex-1 min-h-[44px] py-3 px-3 rounded-xl font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>もう一度</span>
              </button>
              <button
                onClick={handleExitWithSave}
                className="rpg-btn-primary flex-1 min-h-[44px] py-3 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-3.5 h-3.5" />
                <span>ホームへ</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 h-[100dvh] washi-canvas text-[#1F1B18] flex flex-col justify-between select-none overflow-hidden">
      {/* Compact Top Header */}
      <header className="shrink-0 px-3 sm:px-6 py-2 flex items-center justify-between rpg-header-bar backdrop-blur-sm z-20">
        <div className="flex items-center gap-2">
          <button
            onClick={handleExitWithSave}
            className="rpg-btn-wood flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <X className="w-3.5 h-3.5" />
            <span>終了</span>
          </button>
          <SiteLogo className="w-7 h-7" />
          <span className="text-xs font-mono tabular-nums text-[#5C544B]">
            {currentIndex + 1} / {activeCount} 語
          </span>
          {isJodoshiMode ? (
            <span className="px-2 py-0.5 rounded bg-[#FDF2F0] border border-[#9E5B63]/45 text-[11px] text-[#7A3540] font-bold whitespace-nowrap">
              助動詞タイマー{jodoshiRangeLabel ? `｜${jodoshiRangeLabel}` : ''}
            </span>
          ) : boldOnly ? (
            <span className="px-2 py-0.5 rounded bg-[#FDF2F0] border border-[#B83B2A]/40 text-[11px] text-[#B83B2A] font-bold whitespace-nowrap">
              試験直前｜太字限定
            </span>
          ) : (
            isCustomSelection && (
              <span className="hidden sm:inline text-xs text-[#1E3F5A] font-medium">
                ｜ 個別選択
              </span>
            )
          )}
        </div>

        {/* Phase Indicator */}
        <div className="flex items-center gap-2 text-xs font-medium">
          {phase === 'cooldown' ? (
            <span className="px-2.5 py-0.5 rounded-md bg-[#FEF3C7] border border-[#D97706]/40 text-[#92400E] font-mono tabular-nums font-semibold">
              間合い ({safeCooldown.toFixed(1)}秒)
            </span>
          ) : isPaused ? (
            <span className="px-2.5 py-0.5 rounded-md bg-[#EFE8D8] border border-[#CFC5B0] text-[#5C544B] font-semibold">
              一時停止中
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-md bg-[#ECFDF5] border border-[#2F5D46]/35 text-[#2F5D46] font-semibold">
              計測中
            </span>
          )}
        </div>

        {/* Alert Sound Quick Toggle */}
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setIsMuted(m => !m)}
            className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
              isMuted
                ? 'border-[#CFC5B0] text-[#9E9382] bg-[#F5F0E6]'
                : 'border-[#CFC5B0] text-[#1F1B18] bg-[#FCF9F2] hover:bg-[#EFE8D8]'
            }`}
            title={isMuted ? '通知音を有効化 (M)' : '通知音を消音 (M)'}
          >
            {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Single-Viewport Stage (Zero Outer Scrolling) */}
      <main className="flex-1 min-h-0 flex items-center justify-center px-3 py-2 sm:px-6 sm:py-3 max-w-6xl mx-auto w-full relative z-10 overflow-hidden">
        <div
          className={`flex flex-col sm:flex-row items-center justify-center gap-2.5 sm:gap-5 md:gap-7 w-full ${
            hasRelated ? 'max-w-5xl' : 'max-w-4xl'
          } max-h-full`}
        >
          {/* Central Area */}
          <div
            className={`flex-1 flex flex-col items-center justify-center min-w-0 w-full ${
              hasRelated ? 'max-w-4xl' : 'max-w-2xl'
            }`}
          >
            {/* Compact 1/100s Digital Urushi Timepiece + Real-time Countdown Bar */}
            <div className="flex flex-col items-center mb-2 sm:mb-2.5 shrink-0">
              <div className="relative inline-flex items-center justify-center font-7seg select-none px-5 py-1.5 sm:px-7 sm:py-2 rounded-xl urushi-surface border border-[#2F2824] shadow-md">
                <span className="text-[#2D2622] font-bold text-4xl sm:text-5xl md:text-6xl italic tracking-wider select-none pointer-events-none leading-none">
                  88.88
                </span>
                <span
                  className={`absolute inset-0 flex items-center justify-center font-bold text-4xl sm:text-5xl md:text-6xl italic tracking-wider leading-none ${
                    phase === 'cooldown'
                      ? 'text-[#F59E0B] digital-glow-amber'
                      : wordTimeRemaining <= 2.0
                      ? 'text-[#F87171] digital-glow-red'
                      : 'text-[#FCF9F2] digital-glow-white'
                  }`}
                >
                  {wordTimeFormatted.whole}.{wordTimeFormatted.hundredths}
                </span>
              </div>

              <div className="w-60 sm:w-80 mt-1.5 space-y-1">
                <div className="w-full h-2.5 bg-[#E5DEC9] border border-[#C8BEA8] rounded-full overflow-hidden">
                  <div
                    className={`h-full ${
                      phase === 'cooldown'
                        ? 'bg-[#D97706]'
                        : wordTimeRemaining <= 2.0
                        ? 'bg-[#B83B2A]'
                        : 'bg-[#1F1B18]'
                    }`}
                    style={{
                      width: `${activeBarPercent.toFixed(2)}%`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] font-mono tabular-nums text-[#6B635B] leading-none">
                  <span>{phase === 'cooldown' ? '切替間合い' : '制限時間'}</span>
                  <span>
                    {phase === 'cooldown'
                      ? `${cooldownTimeRemaining.toFixed(1)} / ${safeCooldown.toFixed(1)}秒`
                      : `${Math.ceil(wordTimeRemaining)} / ${safeInterval}秒`}
                  </span>
                </div>
              </div>

              <div className="h-4 mt-0.5 flex items-center justify-center">
                {phase === 'cooldown' && (nextWord || nextJodoshi) && (
                  <p className="text-[11px] text-[#5C544B] font-mono leading-none">
                    次:{' '}
                    <span className="text-[#1F1B18] font-bold">
                      No. {nextJodoshi ? nextJodoshi.id : nextWord!.id}
                    </span>
                    {effectiveDisplayMode === 'word_and_timer' && (
                      <span className="text-[#1E3F5A] ml-1.5 font-sans font-semibold">
                        {nextJodoshi
                          ? `${nextJodoshi.word}（${nextJodoshi.connectionGroup}）`
                          : `${nextWord!.word}${nextWord!.kanji ? `（${nextWord!.kanji}）` : ''}`}
                      </span>
                    )}
                  </p>
                )}
              </div>
            </div>

            {/* CONTENT CARD */}
            <div key={currentIndex} className="w-full animate-tab-slide">
            {effectiveDisplayMode === 'timer_only' ? (
              <div className="w-full rpg-frame rounded-2xl p-4 sm:p-6 flex flex-col items-center text-center relative overflow-hidden">
                <div className="flex items-center gap-2 text-xs font-mono text-[#6B635B] mb-2">
                  <span>{isJodoshiMode ? '助動詞番号' : '古文単語番号'}</span>
                  {isJodoshiMode && currentJodoshi ? (
                    <>
                      <span aria-hidden="true">｜</span>
                      <span>{currentJodoshi.connectionGroup}接続</span>
                    </>
                  ) : (
                    partInfo && (
                      <>
                        <span aria-hidden="true">｜</span>
                        <span>{partInfo.shortName}</span>
                      </>
                    )
                  )}
                </div>
                <div className="flex items-baseline justify-center gap-3">
                  <span className="font-mincho text-lg sm:text-xl font-bold text-[#5C544B]">
                    第
                  </span>
                  <div className="relative inline-flex items-center justify-center font-7seg select-none px-4 py-1 rounded-lg urushi-surface">
                    <span className="text-[#2D2622] font-bold text-4xl sm:text-5xl italic tracking-wider select-none pointer-events-none leading-none">
                      {activeItemId < 10
                        ? '8'
                        : activeItemId < 100
                        ? '88'
                        : activeItemId < 1000
                        ? '888'
                        : '8888'}
                    </span>
                    <span className="absolute inset-0 flex items-center justify-center font-bold text-4xl sm:text-5xl italic tracking-wider text-[#FCF9F2] digital-glow-white leading-none">
                      {activeItemId}
                    </span>
                  </div>
                  <span className="font-mincho text-lg sm:text-xl font-bold text-[#5C544B]">
                    番
                  </span>
                </div>
                <p className="text-xs text-[#5C544B] mt-3">
                  {isJodoshiMode
                    ? 'お手元の助動詞表 '
                    : 'お手元の単語帳 '}
                  <strong className="text-[#1F1B18]">No. {activeItemId}</strong> を確認してください
                </p>

                <div className="w-full mt-4 pt-3 border-t border-[#E5DEC9] flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(activeItemId)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentBookmarked
                        ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                    title="要復習に切り替え (B)"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-[#B46914] text-[#B46914]' : ''}`}
                    />
                    <span>{isCurrentBookmarked ? '要復習 (選択中)' : '要復習'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleMastered(activeItemId)}
                    className={`px-3.5 py-2 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentMastered
                        ? 'bg-[#ECFDF5] border-[#2F5D46] text-[#2F5D46]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                    title="習得済みに切り替え (K)"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isCurrentMastered ? '習得済み (選択中)' : '習得済み'}</span>
                  </button>
                </div>
              </div>
            ) : isJodoshiMode && currentJodoshi ? (
              /* Dedicated Auxiliary Verb Card inside Timer Screen (Essential-only layout + Vertical Table) */
              <div className="w-full rpg-frame rounded-2xl px-4 py-3 sm:px-5 sm:py-3.5 flex flex-col items-center text-center max-h-[58dvh] sm:max-h-[64dvh] overflow-y-auto space-y-2.5">
                <div className="w-full flex items-center justify-between gap-2 pb-1.5 border-b border-[#E5DEC9] text-[11px] text-[#5C544B] shrink-0">
                  <div className="flex items-center gap-1.5 font-mono tabular-nums flex-wrap">
                    <span className="font-semibold text-[#1F1B18]">No. {currentJodoshi.id}</span>
                    <span aria-hidden="true">｜</span>
                    <span className="px-1.5 py-0.5 rounded bg-[#EAE2D0] text-[#1F1B18] font-bold">
                      {currentJodoshi.connectionGroup}接続
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#1E3F5A] text-[#FCF9F2] font-bold">
                      {currentJodoshi.conjugationType}
                    </span>
                  </div>
                </div>

                <div className="py-0.5 space-y-0.5 shrink-0">
                  <h2 className="font-mincho text-3xl sm:text-4xl font-bold text-[#1F1B18] tracking-wide">
                    {currentJodoshi.word}
                  </h2>
                  <p className="text-[11px] text-[#5C544B]">
                    接続：{currentJodoshi.connectionDetail}
                  </p>
                </div>

                {settings.showMeaning && (
                  <div className="w-full">
                    {!isMeaningVisible ? (
                      <button
                        type="button"
                        onClick={() => setIsManualMeaningRevealed(true)}
                        className="w-full py-4 px-4 rounded-xl border border-dashed border-[#CFC5B0] bg-[#F5F0E6]/70 hover:bg-[#EFE8D8] text-xs sm:text-sm font-semibold text-[#5C544B] cursor-pointer transition-colors"
                      >
                        {settings.meaningTimingMode === 'after_delay'
                          ? '意味・活用を想起中（タップで即時表示）'
                          : settings.meaningTimingMode === 'last_seconds'
                          ? `残り${Math.max(
                              1,
                              Math.round(wordTimeRemaining - (settings.meaningDelaySeconds || 2))
                            )}秒で意味・活用を表示`
                          : 'タップして意味・活用を表示'}
                      </button>
                    ) : (
                      <div
                        className={`grid gap-2.5 text-left items-start animate-tanzaku-unfold ${
                          settings.showConjugation !== false
                            ? 'grid-cols-1 sm:grid-cols-[1fr_185px]'
                            : 'grid-cols-1'
                        }`}
                      >
                        <div className="space-y-2 min-w-0">
                          <div className="p-2.5 rounded-xl bg-[#F5F0E6] dark:bg-[#2A231E] border border-[#E5DEC9] dark:border-[#4A3F37]">
                            <JodoshiMeaningLines
                              meanings={currentJodoshi.meanings}
                              size="sm"
                              showMnemonics={settings.showNotes !== false}
                              boldOnly={boldOnly}
                            />
                          </div>

                          {settings.showNotes !== false && currentJodoshi.mnemonic && (
                            <div className="p-2 rounded-xl bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] text-[11px] text-[#6B4A12] dark:text-[#EBB862] leading-snug">
                              <strong>覚え方：</strong>
                              {currentJodoshi.mnemonic}
                            </div>
                          )}
                        </div>

                        {settings.showConjugation !== false && (
                          <div className="w-full max-w-[200px] mx-auto sm:mx-0">
                            <VerticalConjugationTable entry={currentJodoshi} compact />
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                <div className="w-full pt-2 border-t border-[#E5DEC9] flex items-center justify-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(currentJodoshi.id)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentBookmarked
                        ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EFE8D8]'
                    }`}
                    title="要復習に切り替え (B)"
                  >
                    <Star
                      className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-[#B46914] text-[#B46914]' : ''}`}
                    />
                    <span>{isCurrentBookmarked ? '要復習 (選択中)' : '要復習'}</span>
                    <kbd className="hidden sm:inline text-[10px] opacity-70 font-mono ml-0.5">B</kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleMastered(currentJodoshi.id)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentMastered
                        ? 'bg-[#ECFDF5] border-[#2F5D46] text-[#2F5D46]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EFE8D8]'
                    }`}
                    title="習得済みに切り替え (K)"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isCurrentMastered ? '習得済み (選択中)' : '習得済み'}</span>
                    <kbd className="hidden sm:inline text-[10px] opacity-70 font-mono ml-0.5">K</kbd>
                  </button>
                </div>
              </div>
            ) : (
              /* Tanzaku Washi Word Card */
              <div className="w-full rpg-frame rounded-2xl px-4 py-3 sm:px-6 sm:py-3.5 flex flex-col items-center text-center max-h-[56dvh] sm:max-h-[62dvh] overflow-y-auto">
                {/* Top Metadata */}
                <div className="w-full flex items-center justify-between pb-1.5 border-b border-[#E5DEC9] text-xs text-[#5C544B] shrink-0">
                  <div className="flex items-center gap-2 font-mono tabular-nums">
                    <span className="font-semibold text-[#1F1B18]">No. {currentWord!.id}</span>
                    {partInfo && (
                      <>
                        <span aria-hidden="true">｜</span>
                        <span className="font-mincho">{partInfo.shortName}</span>
                      </>
                    )}
                  </div>
                </div>

                {/* ① 見出し語 + 派生語（意味表示前から右横に同一レイアウトで表示） & 意味・備考・覚え方 */}
                <div className="w-full py-1.5 sm:py-2">
                  <WordWithRelatedDisplay
                    word={currentWord!}
                    showKanji={settings.showKanji !== false}
                    showConjugation={settings.showConjugation !== false}
                    showMeanings={settings.showMeaning && isMeaningVisible}
                    includeMeaningArea={settings.showMeaning}
                    showNotes={settings.showNotes !== false}
                    mnemonic={currentKnowledge?.mnemonic}
                    boldOnly={boldOnly}
                    centered
                    size="lg"
                    compactMeaning
                    onRevealMeanings={() => setIsManualMeaningRevealed(true)}
                    revealPromptText={
                      settings.meaningTimingMode === 'after_delay'
                        ? '想起中（タップで即時表示）'
                        : settings.meaningTimingMode === 'last_seconds'
                        ? `残り${Math.max(1, Math.round(wordTimeRemaining - (settings.meaningDelaySeconds || 2)))}秒で意味を表示`
                        : 'タップして意味を表示'
                    }
                  />
                </div>

                {/* Mutually Exclusive Bookmark / Mastered Buttons */}
                <div className="w-full mt-2 pt-2 border-t border-[#E5DEC9] flex items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(currentWord!.id)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentBookmarked
                        ? 'bg-[#FEF3C7] border-[#B46914] text-[#92400E]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EFE8D8]'
                    }`}
                    title="要復習に切り替え (B)"
                  >
                    <Star className={`w-3.5 h-3.5 ${isCurrentBookmarked ? 'fill-[#B46914] text-[#B46914]' : ''}`} />
                    <span>{isCurrentBookmarked ? '要復習 (選択中)' : '要復習'}</span>
                    <kbd className="hidden sm:inline text-[10px] opacity-70 font-mono ml-0.5">B</kbd>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleToggleMastered(currentWord!.id)}
                    className={`px-3.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                      isCurrentMastered
                        ? 'bg-[#ECFDF5] border-[#2F5D46] text-[#2F5D46]'
                        : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EFE8D8]'
                    }`}
                    title="習得済みに切り替え (K)"
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>{isCurrentMastered ? '習得済み (選択中)' : '習得済み'}</span>
                    <kbd className="hidden sm:inline text-[10px] opacity-70 font-mono ml-0.5">K</kbd>
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Control Panel */}
          <aside
            className="flex flex-row sm:flex-col items-stretch justify-center gap-1.5 p-2 rounded-2xl rpg-frame shrink-0 w-full sm:w-auto"
            aria-label="タイマー操作盤"
          >
            <div className="hidden sm:block text-[10px] font-mincho font-semibold text-[#6B635B] text-center py-0.5 border-b border-[#C6A463]/40">
              操作盤
            </div>

            <button
              onClick={() => setIsPaused(p => !p)}
              className={`flex-1 sm:flex-initial sm:w-[72px] min-h-[44px] py-2 sm:py-2.5 px-2 rounded-lg flex flex-col items-center justify-center transition-colors cursor-pointer ${
                isPaused
                  ? 'bg-gradient-to-b from-[#3D7A5B] to-[#2F5D46] border-b-2 border-[#1A3B2B] text-[#FCF9F2]'
                  : 'rpg-btn-primary'
              }`}
              title="一時停止 / 再開 (Space)"
            >
              {isPaused ? (
                <Play className="w-4 h-4 fill-current mb-0.5" />
              ) : (
                <Pause className="w-4 h-4 fill-current mb-0.5" />
              )}
              <span className="text-[11px] leading-tight font-bold whitespace-nowrap">
                {isPaused ? '再開' : '停止'}
              </span>
            </button>

            <button
              onClick={goToPreviousWord}
              disabled={currentIndex === 0}
              className="rpg-btn-wood flex-1 sm:flex-initial sm:w-[72px] min-h-[44px] py-2 px-2 rounded-lg disabled:opacity-30 disabled:pointer-events-none flex flex-col items-center justify-center cursor-pointer"
              title="前の単語に戻る (←)"
            >
              <SkipBack className="w-4 h-4 mb-0.5" />
              <span className="text-[11px] font-semibold whitespace-nowrap">前へ</span>
            </button>

            <button
              onClick={advanceToNextWord}
              className="rpg-btn-wood flex-1 sm:flex-initial sm:w-[72px] min-h-[44px] py-2 px-2 rounded-lg flex flex-col items-center justify-center cursor-pointer"
              title="次の単語へ進む (→)"
            >
              <SkipForward className="w-4 h-4 mb-0.5" />
              <span className="text-[11px] font-semibold whitespace-nowrap">次へ</span>
            </button>

            <button
              onClick={restartCurrentWord}
              className="rpg-btn-wood flex-1 sm:flex-initial sm:w-[72px] min-h-[44px] py-2 px-2 rounded-lg flex flex-col items-center justify-center cursor-pointer"
              title="現在の単語をやり直す (R)"
            >
              <RotateCcw className="w-4 h-4 mb-0.5" />
              <span className="text-[11px] font-semibold whitespace-nowrap">やり直し</span>
            </button>
          </aside>
        </div>
      </main>

      {/* Compact Bottom Progress & Elapsed Bar */}
      <footer className="shrink-0 w-full border-t border-[#D4CBB8] bg-[#FCF9F2]/95 backdrop-blur-md px-3 sm:px-6 pt-2 pb-safe z-20">
        <div className="max-w-5xl mx-auto flex flex-col gap-1.5">
          <div className="w-full h-1 bg-[#EFE8D8] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#B83B2A] transition-all duration-300"
              style={{ width: `${totalProgressPercent}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2 font-mono tabular-nums text-[#5C544B]">
              <span>
                進捗 <strong className="text-[#1F1B18]">{currentIndex + 1}</strong> / {activeCount}
              </span>
              <span className="text-[#6B635B]">({Math.round(totalProgressPercent)}%)</span>
              <span className="hidden sm:inline text-[#B8AFA0]">｜</span>
              <span className="hidden sm:inline">
                残り {Math.max(0, activeCount - (currentIndex + 1))} 語
              </span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[#5C544B] text-[11px] sm:text-xs">経過時間</span>
              <span className="font-7seg text-base sm:text-lg font-bold italic text-[#FCF9F2] digital-glow-white tracking-widest urushi-surface px-2.5 py-0.5 rounded-md">
                {totalFormatted}
              </span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
