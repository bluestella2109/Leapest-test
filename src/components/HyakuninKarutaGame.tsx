import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Play,
  RotateCcw,
  Sparkles,
  Swords,
  Trophy,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HyakuninPoem } from '../data/hyakuninIsshuTypes';
import { playQuizBubuuSound, playQuizPinponSound } from '../utils/audio';

interface HyakuninKarutaGameProps {
  poems: HyakuninPoem[];
  filteredPoems: HyakuninPoem[];
  onOpenPoemDetail: (id: number) => void;
  soundEnabled?: boolean;
  soundVolume?: number;
}

type MatchMode = 'vs_cpu' | 'solo';
type CpuLevel = 'beginner' | 'intermediate' | 'master';
type DeckSizeOption = 12 | 20 | 50 | 100;
type MatchPhase = 'setup' | 'playing' | 'finished';

interface BoardSlot {
  poem: HyakuninPoem;
  takenBy: 'player' | 'cpu' | null;
}

interface MatchLogEntry {
  poem: HyakuninPoem;
  winner: 'player' | 'cpu';
  hadMistake: boolean;
}

const CPU_DELAY_RANGE_MS: Record<CpuLevel, [number, number]> = {
  beginner: [5200, 7200],
  intermediate: [3100, 4400],
  master: [1750, 2750],
};

const CPU_LABEL: Record<CpuLevel, string> = {
  beginner: '初級（入門）',
  intermediate: '中級（実戦）',
  master: '上級（名人）',
};

const BOARD_BATCH_SIZE = 12;

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const HyakuninKarutaGame: React.FC<HyakuninKarutaGameProps> = ({
  poems,
  filteredPoems,
  onOpenPoemDetail,
  soundEnabled = true,
  soundVolume = 0.7,
}) => {
  const [phase, setPhase] = useState<MatchPhase>('setup');
  const [matchMode, setMatchMode] = useState<MatchMode>('vs_cpu');
  const [cpuLevel, setCpuLevel] = useState<CpuLevel>('intermediate');
  const [deckSize, setDeckSize] = useState<DeckSizeOption>(12);
  const [useFilteredPool, setUseFilteredPool] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [showKimarijiHint, setShowKimarijiHint] = useState(false);

  // Active match state
  const [deckQueue, setDeckQueue] = useState<HyakuninPoem[]>([]);
  const [boardSlots, setBoardSlots] = useState<BoardSlot[]>([]);
  const [currentTargetId, setCurrentTargetId] = useState<number | null>(null);
  const [revealedChars, setRevealedChars] = useState(0);
  const [roundState, setRoundState] = useState<'reading' | 'resolved'>('reading');
  const [roundBanner, setRoundBanner] = useState<{
    kind: 'player' | 'cpu' | 'foul';
    message: string;
  } | null>(null);
  const [wrongCardId, setWrongCardId] = useState<number | null>(null);
  const [isLocked, setIsLocked] = useState(false);

  const [playerScore, setPlayerScore] = useState(0);
  const [cpuScore, setCpuScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [fouls, setFouls] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [matchLogs, setMatchLogs] = useState<MatchLogEntry[]>([]);

  const roundHadMistakeRef = useRef(false);
  const cpuTimeoutRef = useRef<number | null>(null);
  const advanceTimeoutRef = useRef<number | null>(null);

  const currentTarget = useMemo(
    () => boardSlots.find(s => s.poem.id === currentTargetId)?.poem || null,
    [boardSlots, currentTargetId]
  );

  const stopSpeech = useCallback(() => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // ignore speech synthesis restrictions
    }
  }, []);

  const speakPoem = useCallback(
    (poem: HyakuninPoem) => {
      if (!voiceEnabled) return;
      try {
        if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(poem.reading || poem.kamiNoKu);
        utter.lang = 'ja-JP';
        utter.rate = 0.92;
        window.speechSynthesis.speak(utter);
      } catch {
        // ignore
      }
    },
    [voiceEnabled]
  );

  const clearMatchTimers = useCallback(() => {
    if (cpuTimeoutRef.current !== null) {
      window.clearTimeout(cpuTimeoutRef.current);
      cpuTimeoutRef.current = null;
    }
    if (advanceTimeoutRef.current !== null) {
      window.clearTimeout(advanceTimeoutRef.current);
      advanceTimeoutRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      clearMatchTimers();
      stopSpeech();
    };
  }, [clearMatchTimers, stopSpeech]);

  // Match timer (counts seconds during active match)
  useEffect(() => {
    if (phase !== 'playing') return;
    const timer = window.setInterval(() => {
      setElapsedSeconds(s => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [phase]);

  // Progressive reading reveal on currentTarget
  useEffect(() => {
    if (phase !== 'playing' || roundState !== 'reading' || !currentTarget) return;
    const totalLen = currentTarget.kamiNoKu.length;
    setRevealedChars(1);
    speakPoem(currentTarget);

    const interval = window.setInterval(() => {
      setRevealedChars(prev => {
        if (prev >= totalLen) {
          window.clearInterval(interval);
          return totalLen;
        }
        return prev + 1;
      });
    }, 185);

    return () => window.clearInterval(interval);
  }, [phase, roundState, currentTarget, speakPoem]);

  const advanceToNextRound = useCallback(
    (latestSlots: BoardSlot[], latestQueue: HyakuninPoem[]) => {
      clearMatchTimers();
      const remainingOnBoard = latestSlots.filter(s => s.takenBy === null);

      if (remainingOnBoard.length > 0) {
        const nextPick =
          remainingOnBoard[Math.floor(Math.random() * remainingOnBoard.length)].poem;
        roundHadMistakeRef.current = false;
        setCurrentTargetId(nextPick.id);
        setRoundState('reading');
        setRoundBanner(null);
        setWrongCardId(null);
        setIsLocked(false);
        return;
      }

      if (latestQueue.length > 0) {
        const nextBatch = latestQueue.slice(0, BOARD_BATCH_SIZE);
        const restQueue = latestQueue.slice(BOARD_BATCH_SIZE);
        const nextSlots: BoardSlot[] = shuffleArray(nextBatch).map(poem => ({
          poem,
          takenBy: null,
        }));
        const nextPick = nextSlots[Math.floor(Math.random() * nextSlots.length)].poem;
        roundHadMistakeRef.current = false;
        setBoardSlots(nextSlots);
        setDeckQueue(restQueue);
        setCurrentTargetId(nextPick.id);
        setRoundState('reading');
        setRoundBanner(null);
        setWrongCardId(null);
        setIsLocked(false);
        return;
      }

      stopSpeech();
      setPhase('finished');
    },
    [clearMatchTimers, stopSpeech]
  );

  // Schedule CPU snatch in vs_cpu mode
  useEffect(() => {
    if (
      phase !== 'playing' ||
      matchMode !== 'vs_cpu' ||
      roundState !== 'reading' ||
      !currentTarget
    ) {
      return;
    }

    const [minMs, maxMs] = CPU_DELAY_RANGE_MS[cpuLevel];
    const cpuDelay = minMs + Math.random() * (maxMs - minMs);

    cpuTimeoutRef.current = window.setTimeout(() => {
      setRoundState('resolved');
      setCpuScore(s => s + 1);
      setCombo(0);
      setRevealedChars(currentTarget.kamiNoKu.length);
      setRoundBanner({
        kind: 'cpu',
        message: `相手が札を取りました（正解：${currentTarget.shimoNoKu}）`,
      });
      if (soundEnabled) playQuizBubuuSound(Math.min(0.6, soundVolume));

      const nextSlots = boardSlots.map(slot =>
        slot.poem.id === currentTarget.id ? { ...slot, takenBy: 'cpu' as const } : slot
      );
      setBoardSlots(nextSlots);
      setMatchLogs(prev => [
        ...prev,
        { poem: currentTarget, winner: 'cpu', hadMistake: true },
      ]);

      advanceTimeoutRef.current = window.setTimeout(() => {
        advanceToNextRound(nextSlots, deckQueue);
      }, 1500);
    }, cpuDelay);

    return () => {
      if (cpuTimeoutRef.current !== null) {
        window.clearTimeout(cpuTimeoutRef.current);
        cpuTimeoutRef.current = null;
      }
    };
  }, [
    phase,
    matchMode,
    roundState,
    currentTarget,
    cpuLevel,
    boardSlots,
    deckQueue,
    soundEnabled,
    soundVolume,
    advanceToNextRound,
  ]);

  const startMatch = () => {
    clearMatchTimers();
    stopSpeech();
    const basePool =
      useFilteredPool && filteredPoems.length >= 4 ? filteredPoems : poems;
    const targetCount = Math.min(deckSize, basePool.length);
    const chosenDeck = shuffleArray(basePool).slice(0, targetCount);
    const firstBatch = chosenDeck.slice(0, BOARD_BATCH_SIZE);
    const restQueue = chosenDeck.slice(BOARD_BATCH_SIZE);
    const initialSlots: BoardSlot[] = shuffleArray(firstBatch).map(poem => ({
      poem,
      takenBy: null,
    }));
    const firstTarget =
      initialSlots[Math.floor(Math.random() * initialSlots.length)]?.poem || null;

    roundHadMistakeRef.current = false;
    setDeckQueue(restQueue);
    setBoardSlots(initialSlots);
    setCurrentTargetId(firstTarget ? firstTarget.id : null);
    setRevealedChars(1);
    setRoundState('reading');
    setRoundBanner(null);
    setWrongCardId(null);
    setIsLocked(false);
    setPlayerScore(0);
    setCpuScore(0);
    setCombo(0);
    setMaxCombo(0);
    setFouls(0);
    setElapsedSeconds(0);
    setMatchLogs([]);
    setPhase('playing');
  };

  const handleTapCard = (slot: BoardSlot) => {
    if (
      phase !== 'playing' ||
      roundState !== 'reading' ||
      !currentTarget ||
      slot.takenBy !== null ||
      isLocked
    ) {
      return;
    }

    if (slot.poem.id === currentTarget.id) {
      // Correct card taken!
      clearMatchTimers();
      setRoundState('resolved');
      setRevealedChars(currentTarget.kamiNoKu.length);
      setPlayerScore(s => s + 1);
      setCombo(c => {
        const nextCombo = c + 1;
        setMaxCombo(m => Math.max(m, nextCombo));
        return nextCombo;
      });
      setRoundBanner({
        kind: 'player',
        message: `札を取りました！（第${currentTarget.id}首・${currentTarget.author}）`,
      });
      if (soundEnabled) playQuizPinponSound(soundVolume);

      const nextSlots = boardSlots.map(item =>
        item.poem.id === currentTarget.id
          ? { ...item, takenBy: 'player' as const }
          : item
      );
      setBoardSlots(nextSlots);
      setMatchLogs(prev => [
        ...prev,
        {
          poem: currentTarget,
          winner: 'player',
          hadMistake: roundHadMistakeRef.current,
        },
      ]);

      advanceTimeoutRef.current = window.setTimeout(() => {
        advanceToNextRound(nextSlots, deckQueue);
      }, 1250);
    } else {
      // Foul (お手つき)
      roundHadMistakeRef.current = true;
      setWrongCardId(slot.poem.id);
      setFouls(f => f + 1);
      setCombo(0);
      setIsLocked(true);
      setRoundBanner({
        kind: 'foul',
        message: 'お手つき！少し待ってから正しい札を選んでください',
      });
      if (soundEnabled) playQuizBubuuSound(soundVolume);

      window.setTimeout(() => {
        setWrongCardId(null);
        setIsLocked(false);
      }, 750);
    }
  };

  const totalRemaining =
    boardSlots.filter(s => s.takenBy === null).length + deckQueue.length;
  const totalDeckCount = playerScore + cpuScore + totalRemaining;

  const formatDuration = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  if (phase === 'setup') {
    const availableFiltered = filteredPoems.length >= 4;
    return (
      <section className="max-w-3xl mx-auto wa-card rounded-3xl p-5 sm:p-7 space-y-6 animate-tab-slide">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9]">
          <div className="flex items-center gap-2">
            <Swords className="w-5 h-5 text-[#B83B2A]" />
            <div>
              <h2 className="font-mincho text-lg sm:text-xl font-bold text-[#1F1B18]">
                百人一首 かるた対局
              </h2>
              <p className="text-xs text-[#5C544B]">
                読み上げられる上の句を聴いて（読んで）、畳に並んだ下の句の取り札を素早く取りましょう。
              </p>
            </div>
          </div>
        </div>

        {/* Mode selection */}
        <div className="space-y-2">
          <div className="text-xs font-bold text-[#5C544B]">対戦形式</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMatchMode('vs_cpu')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                matchMode === 'vs_cpu'
                  ? 'bg-[#FDF2F0] border-[#B83B2A] shadow-xs'
                  : 'bg-[#F5F0E6] border-[#D4CBB8] hover:border-[#B83B2A]/50'
              }`}
            >
              <div className="flex items-center gap-2 font-mincho font-bold text-sm text-[#1F1B18]">
                <Swords className="w-4 h-4 text-[#B83B2A]" />
                <span>競技かるた対戦（相手と勝負）</span>
              </div>
              <p className="text-xs text-[#5C544B] mt-1">
                相手より先に正しい取り札を取って枚数を競います。
              </p>
            </button>

            <button
              type="button"
              onClick={() => setMatchMode('solo')}
              className={`p-4 rounded-2xl border text-left transition-all cursor-pointer ${
                matchMode === 'solo'
                  ? 'bg-[#F0F4F8] border-[#1E3F5A] shadow-xs'
                  : 'bg-[#F5F0E6] border-[#D4CBB8] hover:border-[#1E3F5A]/50'
              }`}
            >
              <div className="flex items-center gap-2 font-mincho font-bold text-sm text-[#1F1B18]">
                <User className="w-4 h-4 text-[#1E3F5A]" />
                <span>ひとり稽古（早取り記録）</span>
              </div>
              <p className="text-xs text-[#5C544B] mt-1">
                自分のペースで畳の札を取り切り、クリアタイムを縮めます。
              </p>
            </button>
          </div>
        </div>

        {/* CPU level */}
        {matchMode === 'vs_cpu' && (
          <div className="space-y-2 animate-tab-slide">
            <div className="text-xs font-bold text-[#5C544B]">相手の強さ</div>
            <div className="grid grid-cols-3 gap-2">
              {(['beginner', 'intermediate', 'master'] as CpuLevel[]).map(lv => (
                <button
                  key={lv}
                  type="button"
                  onClick={() => setCpuLevel(lv)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                    cpuLevel === lv
                      ? 'bg-[#B83B2A] border-[#8C2A1C] text-[#FCF9F2]'
                      : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#1F1B18] hover:bg-[#EFE8D8]'
                  }`}
                >
                  {CPU_LABEL[lv]}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Deck size */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-2">
            <div className="text-xs font-bold text-[#5C544B]">使用枚数（1局12枚ずつ展開）</div>
            <div className="grid grid-cols-4 gap-2">
              {([12, 20, 50, 100] as DeckSizeOption[]).map(cnt => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => setDeckSize(cnt)}
                  className={`min-h-[40px] rounded-xl border text-xs font-mono font-bold cursor-pointer transition-colors ${
                    deckSize === cnt
                      ? 'bg-[#1E3F5A] border-[#173248] text-[#FCF9F2]'
                      : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#1F1B18] hover:bg-[#EFE8D8]'
                  }`}
                >
                  {cnt}枚
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-bold text-[#5C544B]">読み上げ・補助設定</div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setVoiceEnabled(v => !v)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  voiceEnabled
                    ? 'bg-[#EEF6F1] border-[#2F5D46] text-[#2F5D46]'
                    : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B]'
                }`}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{voiceEnabled ? '音声読み上げ ON' : '音声読み上げ OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowKimarijiHint(h => !h)}
                className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  showKimarijiHint
                    ? 'bg-[#FEF8EC] border-[#D97706] text-[#B46914]'
                    : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B]'
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>{showKimarijiHint ? '決まり字色分け ON' : '決まり字色分け OFF'}</span>
              </button>
            </div>
          </div>
        </div>

        {availableFiltered && filteredPoems.length < poems.length && (
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8] flex items-center justify-between gap-3">
            <span className="text-xs text-[#5C544B]">
              絞り込み中の {filteredPoems.length}首 のみで対局することもできます
            </span>
            <button
              type="button"
              onClick={() => setUseFilteredPool(v => !v)}
              className={`min-h-[34px] px-3 rounded-lg border text-xs font-bold cursor-pointer shrink-0 ${
                useFilteredPool
                  ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                  : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#1F1B18]'
              }`}
            >
              {useFilteredPool ? '絞り込み範囲のみ使用中' : '全首から出題中'}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={startMatch}
          className="w-full min-h-[48px] rounded-2xl rpg-btn-primary text-sm sm:text-base font-bold flex items-center justify-center gap-2 cursor-pointer"
        >
          <Play className="w-4 h-4 fill-current" />
          <span>対局を始める</span>
        </button>
      </section>
    );
  }

  if (phase === 'finished') {
    const isWin = matchMode === 'vs_cpu' ? playerScore > cpuScore : true;
    const isDraw = matchMode === 'vs_cpu' && playerScore === cpuScore;
    const reviewTargets = matchLogs.filter(l => l.winner === 'cpu' || l.hadMistake);

    return (
      <section className="max-w-3xl mx-auto wa-card rounded-3xl p-5 sm:p-7 space-y-5 animate-tab-slide">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#E5DEC9]">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center ${
                isDraw
                  ? 'bg-[#FEF8EC] text-[#B46914]'
                  : isWin
                    ? 'bg-[#EEF6F1] text-[#2F5D46]'
                    : 'bg-[#FDF2F0] text-[#B83B2A]'
              }`}
            >
              <Trophy className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#6B635B]">対局結果</div>
              <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                {matchMode === 'solo'
                  ? 'ひとり稽古 完走'
                  : isDraw
                    ? '引き分け'
                    : isWin
                      ? '勝利しました'
                      : '相手の勝ち'}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={startMatch}
              className="min-h-[40px] px-4 rounded-xl rpg-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>もう一局</span>
            </button>
            <button
              type="button"
              onClick={() => setPhase('setup')}
              className="min-h-[40px] px-3.5 rounded-xl rpg-btn-wood text-xs font-semibold cursor-pointer"
            >
              設定へ戻る
            </button>
          </div>
        </div>

        {/* Summary stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8]">
            <div className="text-[11px] text-[#6B635B]">取った札</div>
            <div className="font-mono text-xl font-bold text-[#2F5D46] tabular-nums">
              {playerScore}枚
            </div>
          </div>
          {matchMode === 'vs_cpu' ? (
            <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8]">
              <div className="text-[11px] text-[#6B635B]">相手の札</div>
              <div className="font-mono text-xl font-bold text-[#B83B2A] tabular-nums">
                {cpuScore}枚
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8]">
              <div className="text-[11px] text-[#6B635B]">最高連続</div>
              <div className="font-mono text-xl font-bold text-[#1E3F5A] tabular-nums">
                {maxCombo}連続
              </div>
            </div>
          )}
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8]">
            <div className="text-[11px] text-[#6B635B]">所要時間</div>
            <div className="font-mono text-xl font-bold text-[#1F1B18] tabular-nums">
              {formatDuration(elapsedSeconds)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#D4CBB8]">
            <div className="text-[11px] text-[#6B635B]">お手つき</div>
            <div className="font-mono text-xl font-bold text-[#B46914] tabular-nums">
              {fouls}回
            </div>
          </div>
        </div>

        {/* Review missed or CPU-taken cards */}
        <div className="space-y-2.5">
          <h3 className="font-mincho text-sm font-bold text-[#1F1B18]">
            {reviewTargets.length > 0
              ? `振り返り（相手に取られた札・お手つきした歌：${reviewTargets.length}首）`
              : 'すべての札をミスなく取り切りました'}
          </h3>
          {reviewTargets.length > 0 && (
            <div className="divide-y divide-[#E5DEC9] rounded-2xl border border-[#D4CBB8] overflow-hidden bg-[#FCF9F2]">
              {reviewTargets.map(item => (
                <div
                  key={item.poem.id}
                  className="p-3 flex flex-wrap items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-mincho text-sm font-bold text-[#1F1B18]">
                      <span className="text-[#8C2A1C] font-mono mr-1.5">
                        #{String(item.poem.id).padStart(3, '0')}
                      </span>
                      {item.poem.kamiNoKu} ／ {item.poem.shimoNoKu}
                    </div>
                    <div className="text-[11px] text-[#5C544B]">
                      {item.poem.author} · 決まり字「{item.poem.kimariji}」
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onOpenPoemDetail(item.poem.id)}
                    className="min-h-[34px] px-3 rounded-lg border border-[#1E3F5A]/40 bg-[#F0F4F8] text-[#1E3F5A] text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>品詞分解</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>
    );
  }

  // Active Match UI
  return (
    <section className="max-w-5xl mx-auto space-y-4 animate-tab-slide">
      {/* Top Match Scoreboard */}
      <div className="wa-card rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 sm:gap-5 text-xs font-mono tabular-nums">
          <div className="flex items-center gap-1.5 text-[#2F5D46] font-bold">
            <CheckCircle2 className="w-4 h-4" />
            <span>自分 {playerScore}枚</span>
          </div>
          {matchMode === 'vs_cpu' && (
            <div className="flex items-center gap-1.5 text-[#B83B2A] font-bold">
              <Swords className="w-4 h-4" />
              <span>相手 {cpuScore}枚</span>
            </div>
          )}
          <div className="text-[#5C544B]">
            残り {totalRemaining} / {totalDeckCount}首
          </div>
          <div className="flex items-center gap-1 text-[#1E3F5A]">
            <Clock className="w-3.5 h-3.5" />
            <span>{formatDuration(elapsedSeconds)}</span>
          </div>
          {combo >= 2 && (
            <span className="font-bold text-[#B46914]">{combo}連続</span>
          )}
          {fouls > 0 && (
            <span className="text-[#B83B2A]">お手つき {fouls}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setVoiceEnabled(v => !v)}
            className="min-h-[34px] px-2.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-medium text-[#5C544B] flex items-center gap-1 cursor-pointer"
            title="読み上げ音声切り替え"
          >
            {voiceEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">音声</span>
          </button>
          <button
            type="button"
            onClick={() => {
              clearMatchTimers();
              stopSpeech();
              setPhase('setup');
            }}
            className="min-h-[34px] px-3 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#5C544B] cursor-pointer"
          >
            中断して戻る
          </button>
        </div>
      </div>

      {/* Yomi-fuda (Reading Card Tray) */}
      {currentTarget && (
        <div className="wa-card rounded-2xl p-4 sm:p-5 text-center space-y-2">
          <div className="flex items-center justify-center gap-2 text-[11px] font-bold text-[#6B635B]">
            <span>読み札（上の句）</span>
            {roundState === 'resolved' && (
              <span className="text-[#1E3F5A]">
                第{currentTarget.id}首 · {currentTarget.author}
              </span>
            )}
          </div>

          <div className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] tracking-wide min-h-[2.2rem]">
            {(() => {
              const shown = currentTarget.kamiNoKu.slice(0, revealedChars);
              const kimariLen = currentTarget.kimariji.length;
              if (!showKimarijiHint) {
                return <span>{shown}</span>;
              }
              return (
                <>
                  <span className="text-[#B83B2A]">{shown.slice(0, kimariLen)}</span>
                  <span>{shown.slice(kimariLen)}</span>
                </>
              );
            })()}
          </div>

          {roundBanner && (
            <div
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold ${
                roundBanner.kind === 'player'
                  ? 'bg-[#EEF6F1] text-[#2F5D46]'
                  : roundBanner.kind === 'cpu'
                    ? 'bg-[#FDF2F0] text-[#B83B2A]'
                    : 'bg-[#FEF8EC] text-[#B46914]'
              }`}
            >
              {roundBanner.kind === 'player' ? (
                <CheckCircle2 className="w-3.5 h-3.5" />
              ) : (
                <AlertCircle className="w-3.5 h-3.5" />
              )}
              <span>{roundBanner.message}</span>
            </div>
          )}
        </div>
      )}

      {/* Tatami Board of Vertical Tori-fuda Cards */}
      <div className="rounded-3xl border border-[#B9B093] dark:border-[#3E4736] bg-[#EAE3CC] dark:bg-[#1E241A] p-3.5 sm:p-6 shadow-inner">
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 sm:gap-3.5">
          {boardSlots.map(slot => {
            const isEmpty = slot.takenBy !== null;
            const isWrong = wrongCardId === slot.poem.id;
            const isTargetResolved =
              roundState === 'resolved' && currentTarget?.id === slot.poem.id;

            if (isEmpty) {
              return (
                <div
                  key={slot.poem.id}
                  className={`min-h-[146px] sm:min-h-[172px] rounded-xl border border-dashed flex flex-col items-center justify-center text-[11px] font-bold transition-all ${
                    isTargetResolved
                      ? slot.takenBy === 'player'
                        ? 'border-[#2F5D46] bg-[#EEF6F1]/80 text-[#2F5D46]'
                        : 'border-[#B83B2A] bg-[#FDF2F0]/80 text-[#B83B2A]'
                      : 'border-[#C8BFA2]/60 dark:border-[#333C2D] bg-black/[0.03] text-transparent'
                  }`}
                >
                  {isTargetResolved && (
                    <span className="px-2 text-center font-mincho">
                      {slot.takenBy === 'player' ? '取得' : '相手取'}
                    </span>
                  )}
                </div>
              );
            }

            return (
              <button
                key={slot.poem.id}
                type="button"
                disabled={roundState !== 'reading' || isLocked}
                onClick={() => handleTapCard(slot)}
                className={`min-h-[146px] sm:min-h-[172px] p-2.5 sm:p-3 rounded-xl border-2 bg-[#FCF9F2] dark:bg-[#24201B] text-[#1F1B18] shadow-sm hover:-translate-y-0.5 hover:border-[#2F5D46] transition-all flex items-center justify-center cursor-pointer select-none ${
                  isWrong
                    ? 'border-[#B83B2A] bg-[#FDF2F0] animate-battle-shake'
                    : 'border-[#2F5D46]/70 dark:border-[#608A72]'
                }`}
              >
                <span className="wa-vertical-upright font-mincho text-sm sm:text-base font-bold tracking-wider leading-relaxed text-[#1F1B18]">
                  {slot.poem.shimoNoKu}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
};
