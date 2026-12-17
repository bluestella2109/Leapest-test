import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Swords,
  ShieldAlert,
  Flame,
  Trophy,
  RotateCcw,
  Heart,
  Clock,
  Sparkles,
} from 'lucide-react';
import { WordItem, TimerSettings, getKobunPart } from '../../types';
import {
  playQuizPinponSound,
  playQuizBubuuSound,
  playHyoshigiSound,
  playDojoFanfareSound,
  playCardFlipSound,
} from '../../utils/audio';
import { recordLearningSession } from '../../utils/history';
import { recordKarutaResult, recordWordHit, recordWordMiss } from '../../utils/gamification';
import { formatMeaningsPlain, parseMeaningEntries, stripMeaningMarkers } from '../../utils/meaning';
import { WordWithRelatedDisplay } from '../WordWithRelatedDisplay';
import { StampCelebrationOverlay, StampCelebrationData } from '../StampCelebrationOverlay';
import { triggerWaCutin } from '../../utils/cutin';

interface BossStage {
  id: number;
  name: string;
  title: string;
  seal: string;
  quote: string;
  bossHp: number;
  playerHp: number;
  turnSeconds: number;
  attackPower: number;
  accentColor: string;
}

const BOSS_STAGES: BossStage[] = [
  {
    id: 1,
    name: '初陣の門下生',
    title: '壱の陣・道場入門戦',
    seal: '壱',
    quote: '基本の古語、まずはお手並み拝見！',
    bossHp: 100,
    playerHp: 100,
    turnSeconds: 15,
    attackPower: 25,
    accentColor: '#2F5D46',
  },
  {
    id: 2,
    name: '雅の歌仙',
    title: '弐の陣・和歌連撃戦',
    seal: '弐',
    quote: '連勝を重ねねば、わが一撃を防げまい。',
    bossHp: 140,
    playerHp: 100,
    turnSeconds: 13,
    attackPower: 25,
    accentColor: '#1E3F5A',
  },
  {
    id: 3,
    name: '紫式部',
    title: '参の陣・源氏の奥義',
    seal: '紫',
    quote: '「あはれ」の機微、読み解くことができますか。',
    bossHp: 180,
    playerHp: 100,
    turnSeconds: 12,
    attackPower: 30,
    accentColor: '#6B3FA0',
  },
  {
    id: 4,
    name: '清少納言',
    title: '肆の陣・枕の疾風',
    seal: '清',
    quote: 'いみじうをかしき言葉、瞬時に見極めてみせよ！',
    bossHp: 220,
    playerHp: 100,
    turnSeconds: 10,
    attackPower: 30,
    accentColor: '#C93B5B',
  },
  {
    id: 5,
    name: '古語大師範',
    title: '終の陣・師範代昇格戦',
    seal: '極',
    quote: 'これぞ道場最高峰。全問会心で打ち破れ！',
    bossHp: 280,
    playerHp: 100,
    turnSeconds: 9,
    attackPower: 34,
    accentColor: '#B83B2A',
  },
];

const BOSS_PROGRESS_KEY = 'kobuntimer_boss_progress_v1';

interface BossProgress {
  clearedStageIds: number[];
  highestCleared: number;
}

function getBossProgress(): BossProgress {
  try {
    const raw = localStorage.getItem(BOSS_PROGRESS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        clearedStageIds: Array.isArray(parsed.clearedStageIds) ? parsed.clearedStageIds : [],
        highestCleared: Number(parsed.highestCleared) || 0,
      };
    }
  } catch {
    // ignore
  }
  return { clearedStageIds: [], highestCleared: 0 };
}

function saveBossStageCleared(stageId: number): BossProgress {
  const prev = getBossProgress();
  const nextSet = Array.from(new Set([...prev.clearedStageIds, stageId]));
  const next: BossProgress = {
    clearedStageIds: nextSet,
    highestCleared: Math.max(prev.highestCleared, stageId),
  };
  try {
    localStorage.setItem(BOSS_PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

function getShortPlainMeaning(w: WordItem): string {
  const entries =
    w.meanings && w.meanings.length > 0 ? w.meanings : parseMeaningEntries(w.meaning || '');
  const plain = formatMeaningsPlain(entries);
  return plain || stripMeaningMarkers(w.meaning || '');
}

interface BossBattleModeProps {
  words: WordItem[];
  allWords: WordItem[];
  settings: TimerSettings;
  onExitToHome: () => void;
}

type BattleState = 'STAGE_SELECT' | 'PLAYING' | 'VICTORY' | 'DEFEAT';

export const BossBattleMode: React.FC<BossBattleModeProps> = ({
  words,
  allWords,
  settings,
  onExitToHome,
}) => {
  const [battleState, setBattleState] = useState<BattleState>('STAGE_SELECT');
  const [progress, setProgress] = useState<BossProgress>(() => getBossProgress());
  const [activeStage, setActiveStage] = useState<BossStage>(BOSS_STAGES[0]);

  const [bossHp, setBossHp] = useState(100);
  const [playerHp, setPlayerHp] = useState(100);
  const [combo, setCombo] = useState(0);
  const [maxCombo, setMaxCombo] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [turnIndex, setTurnIndex] = useState(0);
  const [turnTimeLeft, setTurnTimeLeft] = useState(15);
  const [selectedChoiceIdx, setSelectedChoiceIdx] = useState<number | null>(null);
  const [battleLog, setBattleLog] = useState<string>('技を放って強敵に立ち向かえ！');
  const [shakeTarget, setShakeTarget] = useState<'none' | 'boss' | 'player'>('none');
  const [stamp, setStamp] = useState<StampCelebrationData | null>(null);

  const sessionStartRef = useRef<number>(Date.now());

  const validPool = useMemo(
    () => words.filter(w => w.word && getShortPlainMeaning(w).length > 0),
    [words]
  );
  const distractorPool = useMemo(
    () => allWords.filter(w => w.word && getShortPlainMeaning(w).length > 0),
    [allWords]
  );

  const currentQuestion = useMemo(() => {
    if (validPool.length === 0 || distractorPool.length < 4) return null;
    const target = validPool[Math.floor(Math.random() * validPool.length)];
    const targetMeaning = getShortPlainMeaning(target);
    const others = distractorPool
      .filter(w => w.id !== target.id)
      .sort(() => Math.random() - 0.5)
      .slice(0, 3);
    const choices = [
      { wordId: target.id, text: targetMeaning, isCorrect: true },
      ...others.map(o => ({
        wordId: o.id,
        text: getShortPlainMeaning(o),
        isCorrect: false,
      })),
    ].sort(() => Math.random() - 0.5);
    return { target, choices };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnIndex, activeStage.id, battleState, validPool, distractorPool]);

  const startBattle = (stage: BossStage) => {
    playHyoshigiSound(settings.soundVolume, 2);
    setActiveStage(stage);
    setBossHp(stage.bossHp);
    setPlayerHp(stage.playerHp);
    setCombo(0);
    setMaxCombo(0);
    setCorrectCount(0);
    setTurnIndex(t => t + 1);
    setTurnTimeLeft(stage.turnSeconds);
    setSelectedChoiceIdx(null);
    setBattleLog(`「${stage.name}」が現れた！ ${stage.quote}`);
    setShakeTarget('none');
    setBattleState('PLAYING');
    sessionStartRef.current = Date.now();
  };

  // Turn countdown timer
  useEffect(() => {
    if (battleState !== 'PLAYING' || selectedChoiceIdx !== null) return;
    const timer = window.setInterval(() => {
      setTurnTimeLeft(prev => {
        if (prev <= 0.1) {
          return 0;
        }
        return Math.max(0, Number((prev - 0.1).toFixed(1)));
      });
    }, 100);
    return () => window.clearInterval(timer);
  }, [battleState, selectedChoiceIdx, turnIndex]);

  // Trigger timeout damage when turnTimeLeft reaches 0
  useEffect(() => {
    if (battleState !== 'PLAYING' || selectedChoiceIdx !== null || turnTimeLeft > 0 || !currentQuestion) {
      return;
    }
    handleJudge(-1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turnTimeLeft, battleState, selectedChoiceIdx]);

  const finishBattle = (won: boolean, finalCorrect: number, finalMaxCombo: number) => {
    recordKarutaResult(finalCorrect, finalMaxCombo);
    const elapsedSec = Math.max(5, Math.round((Date.now() - sessionStartRef.current) / 1000));
    recordLearningSession({
      durationSeconds: elapsedSec,
      wordsCount: Math.max(1, finalCorrect),
      rangeStart: settings.rangeStart,
      rangeEnd: settings.rangeEnd,
      displayMode: settings.displayMode,
      completed: won,
    });
    if (won) {
      const updated = saveBossStageCleared(activeStage.id);
      setProgress(updated);
      playDojoFanfareSound(settings.soundVolume);
      setStamp({
        id: Date.now(),
        sealText: activeStage.id === 5 ? '皆伝' : '撃破',
        label: `${activeStage.name}に勝利！`,
        subLabel: `最大 ${finalMaxCombo} 連撃`,
        tone: 'gold',
      });
      triggerWaCutin({
        sealText: activeStage.id === 5 ? '皆伝' : '討伐',
        title: `${activeStage.name} 撃破！`,
        subtitle: `最大 ${finalMaxCombo} 連撃で見事勝利しました`,
        tone: 'gold',
      });
      setBattleState('VICTORY');
    } else {
      playQuizBubuuSound(settings.soundVolume);
      setBattleState('DEFEAT');
    }
  };

  const handleJudge = (choiceIdx: number) => {
    if (selectedChoiceIdx !== null || !currentQuestion || battleState !== 'PLAYING') return;
    setSelectedChoiceIdx(choiceIdx);

    const isTimeout = choiceIdx < 0;
    const picked = !isTimeout ? currentQuestion.choices[choiceIdx] : null;
    const isCorrect = Boolean(picked?.isCorrect);

    if (isCorrect) {
      const nextCombo = combo + 1;
      const nextMax = Math.max(maxCombo, nextCombo);
      const nextCorrect = correctCount + 1;
      const multiplier = nextCombo >= 5 ? 2.0 : nextCombo >= 3 ? 1.5 : nextCombo >= 2 ? 1.2 : 1.0;
      const damage = Math.round(28 * multiplier);
      const nextBossHp = Math.max(0, bossHp - damage);

      setCombo(nextCombo);
      setMaxCombo(nextMax);
      setCorrectCount(nextCorrect);
      setBossHp(nextBossHp);
      setShakeTarget('boss');
      recordWordHit(currentQuestion.target.id);
      playQuizPinponSound(settings.soundVolume);

      if (nextCombo >= 3) {
        playHyoshigiSound(settings.soundVolume, 1);
      }
      if (nextCombo === 3 || nextCombo === 5) {
        triggerWaCutin({
          sealText: nextCombo >= 5 ? '奥義' : '一閃',
          title: `会心の一撃！（${nextCombo}連撃）`,
          subtitle: `倍率 ${multiplier}倍 で ${damage} ダメージ`,
          tone: nextCombo >= 5 ? 'gold' : 'crimson',
          playSound: false,
        });
      }
      setBattleLog(
        nextCombo >= 3
          ? `会心の一撃！ ${nextCombo}連勝倍率（${multiplier}倍）で ${damage} ダメージ！`
          : `見事な太刀筋！ 相手に ${damage} ダメージ！`
      );

      window.setTimeout(() => {
        setShakeTarget('none');
        if (nextBossHp <= 0) {
          finishBattle(true, nextCorrect, nextMax);
        } else {
          setSelectedChoiceIdx(null);
          setTurnIndex(i => i + 1);
          setTurnTimeLeft(activeStage.turnSeconds);
        }
      }, 650);
    } else {
      const nextPlayerHp = Math.max(0, playerHp - activeStage.attackPower);
      setCombo(0);
      setPlayerHp(nextPlayerHp);
      setShakeTarget('player');
      recordWordMiss(currentQuestion.target.id);
      playQuizBubuuSound(settings.soundVolume);

      const correctChoice = currentQuestion.choices.find(c => c.isCorrect);
      setBattleLog(
        isTimeout
          ? `時間切れ！ 敵の反撃で ${activeStage.attackPower} ダメージ（正解：${correctChoice?.text || ''}）`
          : `防御失敗！ ${activeStage.attackPower} ダメージ（正解：${correctChoice?.text || ''}）`
      );

      window.setTimeout(() => {
        setShakeTarget('none');
        if (nextPlayerHp <= 0) {
          finishBattle(false, correctCount, maxCombo);
        } else {
          setSelectedChoiceIdx(null);
          setTurnIndex(i => i + 1);
          setTurnTimeLeft(activeStage.turnSeconds);
        }
      }, 1150);
    }
  };

  if (validPool.length === 0 || distractorPool.length < 4) {
    return (
      <div className="w-full max-w-md wa-card rounded-2xl p-7 text-center space-y-4">
        <Swords className="w-10 h-10 text-[#9E9382] mx-auto" />
        <h2 className="font-mincho text-lg font-bold">単語が不足しています（4語以上必要）</h2>
        <button
          type="button"
          onClick={onExitToHome}
          className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
        >
          ホームへ戻る
        </button>
      </div>
    );
  }

  if (battleState === 'STAGE_SELECT') {
    return (
      <div className="w-full max-w-3xl space-y-4 animate-tanzaku-unfold my-auto">
        <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />

        <div className="text-center space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-mincho font-bold tracking-[0.2em] text-[#B83B2A]">
            <Swords className="w-4 h-4" />
            <span>連勝で強敵を討つ</span>
          </div>
          <h2 className="font-mincho text-2xl font-bold">道場バトル — 対戦相手を選ぶ</h2>
          <p className="text-xs text-[#5C544B]">
            連続正解で会心倍率（最大2.0倍）が発動します。制限時間内に討ち取れ！
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {BOSS_STAGES.map(stage => {
            const isCleared = progress.clearedStageIds.includes(stage.id);
            const isUnlocked = stage.id === 1 || progress.highestCleared >= stage.id - 1;
            return (
              <button
                key={stage.id}
                type="button"
                disabled={!isUnlocked}
                onClick={() => startBattle(stage)}
                className={`wa-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 transition-all ${
                  isUnlocked
                    ? 'cursor-pointer hover:-translate-y-0.5 border-[#C6A463]'
                    : 'opacity-50 cursor-not-allowed'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="w-9 h-9 rounded-xl text-[#FCF9F2] font-mincho font-bold text-base flex items-center justify-center shadow-xs"
                      style={{ backgroundColor: stage.accentColor }}
                    >
                      {stage.seal}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        isCleared
                          ? 'bg-[#2F5D46] text-[#FCF9F2]'
                          : isUnlocked
                          ? 'bg-[#FEF3C7] text-[#92400E]'
                          : 'bg-[#EFE8D8] text-[#8C8378]'
                      }`}
                    >
                      {isCleared ? '撃破済' : isUnlocked ? '挑戦可能' : '未開放'}
                    </span>
                  </div>

                  <div>
                    <div className="text-[10px] text-[#6B635B] font-medium">{stage.title}</div>
                    <h3 className="font-mincho text-lg font-bold">{stage.name}</h3>
                  </div>

                  <p className="text-[11px] text-[#5C544B] leading-snug">{stage.quote}</p>
                </div>

                <div className="pt-2 border-t border-[#E5DEC9] flex items-center justify-between text-[11px] font-mono text-[#5C544B]">
                  <span>敵HP: {stage.bossHp}</span>
                  <span>制限: {stage.turnSeconds}s</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (battleState === 'VICTORY' || battleState === 'DEFEAT') {
    const won = battleState === 'VICTORY';
    return (
      <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-tanzaku-unfold">
        <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />

        <div
          className={`inline-flex items-center justify-center w-16 h-16 rounded-2xl text-[#FCF9F2] shadow-md ${
            won ? 'bg-[#B46914]' : 'bg-[#8C2A1C]'
          }`}
        >
          {won ? <Trophy className="w-8 h-8" /> : <ShieldAlert className="w-8 h-8" />}
        </div>

        <div>
          <h2 className="font-mincho text-2xl font-bold">
            {won ? `${activeStage.name} 撃破！` : `${activeStage.name} に敗北…`}
          </h2>
          <p className="text-xs text-[#5C544B] mt-1">
            {won
              ? '見事な古語の太刀筋でした！次の強敵へ挑めます。'
              : 'あと少し！苦手語を確認して再戦しましょう。'}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[#6B635B]">正解打数</div>
            <div className="font-mono text-xl font-bold text-[#2F5D46]">{correctCount} 撃</div>
          </div>
          <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[#6B635B]">最大連勝</div>
            <div className="font-mono text-xl font-bold text-[#B83B2A]">{maxCombo} 連撃</div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => startBattle(activeStage)}
            className="flex-1 min-h-[44px] rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>もう一度戦う</span>
          </button>
          <button
            type="button"
            onClick={() => {
              playCardFlipSound(0.35);
              setBattleState('STAGE_SELECT');
            }}
            className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-bold cursor-pointer"
          >
            相手を選ぶ
          </button>
        </div>
      </div>
    );
  }

  // PLAYING STATE
  const bossHpPct = Math.round((bossHp / activeStage.bossHp) * 100);
  const playerHpPct = Math.round((playerHp / activeStage.playerHp) * 100);
  const timePct = Math.round((turnTimeLeft / activeStage.turnSeconds) * 100);

  return (
    <div className="w-full max-w-2xl space-y-4 animate-tanzaku-unfold my-auto">
      <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />

      {/* Dual HUD: Boss HP + Player HP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Boss Panel */}
        <div
          className={`wa-card rounded-2xl p-3.5 space-y-2 border-2 ${
            shakeTarget === 'boss' ? 'animate-battle-shake border-[#B83B2A]' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-8 h-8 rounded-lg text-[#FCF9F2] font-mincho font-bold text-sm flex items-center justify-center shrink-0"
                style={{ backgroundColor: activeStage.accentColor }}
              >
                {activeStage.seal}
              </span>
              <div className="min-w-0">
                <div className="text-[10px] text-[#6B635B] truncate">{activeStage.title}</div>
                <div className="font-mincho font-bold text-sm truncate">{activeStage.name}</div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#B83B2A] tabular-nums shrink-0">
              敵HP: {bossHp}/{activeStage.bossHp}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#E5DEC9] overflow-hidden">
            <div
              className="h-full bg-[#B83B2A] transition-all duration-300"
              style={{ width: `${bossHpPct}%` }}
            />
          </div>
        </div>

        {/* Player Panel */}
        <div
          className={`wa-card rounded-2xl p-3.5 space-y-2 border-2 ${
            shakeTarget === 'player' ? 'animate-battle-shake border-[#B83B2A]' : ''
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Heart className="w-5 h-5 text-[#2F5D46] fill-[#2F5D46]" />
              <div>
                <div className="text-[10px] text-[#6B635B]">挑戦者</div>
                <div className="font-mincho font-bold text-sm flex items-center gap-1.5">
                  <span>己の体力</span>
                  {combo >= 2 && (
                    <span className="px-1.5 py-0.5 rounded bg-[#B83B2A] text-[#FCF9F2] text-[10px] font-mono flex items-center gap-0.5">
                      <Flame className="w-3 h-3" />
                      {combo}連撃
                    </span>
                  )}
                </div>
              </div>
            </div>
            <span className="font-mono text-xs font-bold text-[#2F5D46] tabular-nums">
              己HP: {playerHp}/{activeStage.playerHp}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#E5DEC9] overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${
                playerHpPct <= 35 ? 'bg-[#B83B2A]' : 'bg-[#2F5D46]'
              }`}
              style={{ width: `${playerHpPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Battle Log + Turn Timer */}
      <div className="px-3.5 py-2 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0] flex items-center justify-between gap-3 text-xs">
        <span className="font-medium flex items-center gap-1.5 min-w-0 truncate">
          <Sparkles className="w-3.5 h-3.5 text-[#B46914] shrink-0" />
          <span className="truncate">{battleLog}</span>
        </span>
        <span className="font-mono font-bold shrink-0 flex items-center gap-1 tabular-nums">
          <Clock className="w-3.5 h-3.5 text-[#B83B2A]" />
          {turnTimeLeft.toFixed(1)}s
        </span>
      </div>
      <div className="w-full h-1.5 rounded-full bg-[#E5DEC9] overflow-hidden -mt-2">
        <div
          className={`h-full transition-all duration-100 ${
            turnTimeLeft <= 4 ? 'bg-[#B83B2A]' : 'bg-[#C6A463]'
          }`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      {/* Question + 4 Choices */}
      {currentQuestion && (
        <div className="wa-card rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between text-xs text-[#6B635B] font-mono">
            <span>
              No.{currentQuestion.target.id} ｜ {getKobunPart(currentQuestion.target.id)?.shortName}
            </span>
          </div>

          <div className="py-1">
            <WordWithRelatedDisplay
              word={currentQuestion.target}
              includeMeaningArea={false}
              size="lg"
              centered
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {currentQuestion.choices.map((choice, idx) => {
              const revealed = selectedChoiceIdx !== null;
              const isPicked = selectedChoiceIdx === idx;
              let btnStyle =
                'bg-[#FCF9F2] border-[#DDD4C0] hover:border-[#B83B2A] text-[#1F1B18]';
              if (revealed) {
                if (choice.isCorrect) {
                  btnStyle = 'bg-[#ECFDF5] border-[#2F5D46] text-[#2F5D46] font-bold';
                } else if (isPicked) {
                  btnStyle = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                } else {
                  btnStyle = 'bg-[#F5F0E6] border-[#E5DEC9] opacity-55';
                }
              }

              return (
                <button
                  key={`${choice.wordId}-${idx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleJudge(idx)}
                  className={`min-h-[56px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm leading-snug transition-all cursor-pointer active:scale-[0.98] ${btnStyle}`}
                >
                  <span className="font-mono text-[10px] opacity-65 mr-1.5">{idx + 1}.</span>
                  <span>{choice.text}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
