import React, { useState, useMemo, useRef } from 'react';
import {
  ScrollText,
  CheckCircle,
  XCircle,
  Trophy,
  Flame,
  RotateCcw,
  BookOpen,
} from 'lucide-react';
import { WordItem, TimerSettings } from '../../types';
import {
  playQuizPinponSound,
  playQuizBubuuSound,
  playHyoshigiSound,
  playDojoFanfareSound,
  playCardFlipSound,
} from '../../utils/audio';
import { recordLearningSession } from '../../utils/history';
import { triggerWaCutin } from '../../utils/cutin';
import { recordKarutaResult, recordWordHit, recordWordMiss } from '../../utils/gamification';
import { buildContextQuizDeck, getWordKnowledge } from '../../utils/wordKnowledge';
import { PartOfSpeechBadge } from '../PartOfSpeechBadge';
import { WordWithRelatedDisplay } from '../WordWithRelatedDisplay';
import { StampCelebrationOverlay, StampCelebrationData } from '../StampCelebrationOverlay';

interface ContextQuizModeProps {
  words: WordItem[];
  allWords: WordItem[];
  settings: TimerSettings;
  onExitToHome: () => void;
}

export const ContextQuizMode: React.FC<ContextQuizModeProps> = ({
  words,
  allWords,
  settings,
  onExitToHome,
}) => {
  const [deckSeed, setDeckSeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [pickedIdx, setPickedIdx] = useState<number | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stamp, setStamp] = useState<StampCelebrationData | null>(null);

  const sessionStartRef = useRef<number>(Date.now());

  const deck = useMemo(
    () => buildContextQuizDeck(words, allWords, 10),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [words, allWords, deckSeed]
  );

  const currentQ = deck[index] || null;
  const currentKnowledge = useMemo(
    () => (currentQ ? getWordKnowledge(currentQ.target, allWords) : null),
    [currentQ, allWords]
  );

  const renderHighlightedExcerpt = (excerpt: string, targetForm: string) => {
    if (!targetForm) return excerpt;
    const idx = excerpt.indexOf(targetForm);
    if (idx < 0) return excerpt;
    return (
      <>
        <span>{excerpt.slice(0, idx)}</span>
        <mark className="px-1.5 py-0.5 rounded bg-[#B83B2A]/18 dark:bg-[#F06D52]/25 text-[#8C2A1C] dark:text-[#F7A394] font-bold underline decoration-[#B83B2A] decoration-2 underline-offset-4">
          {targetForm}
        </mark>
        <span>{excerpt.slice(idx + targetForm.length)}</span>
      </>
    );
  };

  const handleSelect = (choiceIdx: number) => {
    if (pickedIdx !== null || !currentQ) return;
    setPickedIdx(choiceIdx);

    const chosen = currentQ.choices[choiceIdx];
    if (chosen?.isCorrect) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setBestCombo(prev => Math.max(prev, nextCombo));
      setCorrectCount(c => c + 1);
      recordWordHit(currentQ.target.id);
      playQuizPinponSound(settings.soundVolume);

      if (nextCombo >= 3 && nextCombo % 3 === 0) {
        playHyoshigiSound(settings.soundVolume, 2);
        triggerWaCutin({
          sealText: nextCombo >= 6 ? '名読' : '見事',
          title: `${nextCombo}連続 文脈読破！`,
          subtitle: '古文の情景が鮮やかに浮かぶ',
          tone: nextCombo >= 6 ? 'gold' : 'indigo',
        });
        setStamp({
          id: Date.now(),
          sealText: nextCombo >= 6 ? '名読' : '見事',
          label: `${nextCombo}連続 文脈読破！`,
          tone: nextCombo >= 6 ? 'gold' : 'crimson',
        });
      }
    } else {
      setCombo(0);
      recordWordMiss(currentQ.target.id);
      playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleNext = () => {
    playCardFlipSound(0.35);
    if (index + 1 >= deck.length) {
      setFinished(true);
      recordKarutaResult(correctCount, bestCombo);
      const elapsedSec = Math.max(5, Math.round((Date.now() - sessionStartRef.current) / 1000));
      recordLearningSession({
        durationSeconds: elapsedSec,
        wordsCount: deck.length,
        rangeStart: settings.rangeStart,
        rangeEnd: settings.rangeEnd,
        displayMode: settings.displayMode,
        completed: true,
      });
      if (correctCount >= Math.ceil(deck.length * 0.7)) {
        playDojoFanfareSound(settings.soundVolume);
        setStamp({
          id: Date.now(),
          sealText: '文豪',
          label: '文脈読解 修了！',
          subLabel: `${correctCount}/${deck.length} 問正解`,
          tone: 'gold',
        });
      }
      return;
    }
    setIndex(i => i + 1);
    setPickedIdx(null);
  };

  const restart = () => {
    playCardFlipSound(0.4);
    setDeckSeed(s => s + 1);
    setIndex(0);
    setPickedIdx(null);
    setCorrectCount(0);
    setCombo(0);
    setBestCombo(0);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  if (deck.length === 0) {
    return (
      <div className="w-full max-w-md wa-card rounded-2xl p-7 text-center space-y-4 animate-tanzaku-unfold">
        <ScrollText className="w-10 h-10 text-[#9E9382] mx-auto" />
        <h2 className="font-mincho text-lg font-bold">文脈クイズを作成できる単語がありません</h2>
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

  if (finished) {
    const rate = Math.round((correctCount / Math.max(1, deck.length)) * 100);
    return (
      <div className="w-full max-w-md wa-card rounded-2xl p-6 sm:p-8 text-center space-y-5 animate-tanzaku-unfold">
        <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#6B3FA0] text-[#FCF9F2] shadow-md">
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <h2 className="font-mincho text-2xl font-bold">古文一節・文脈クイズ 完了</h2>
          <p className="text-xs text-[#5C544B] mt-1">
            正答率 {rate}% ・ 最高 {bestCombo} 連勝
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[#6B635B]">正解数</div>
            <div className="font-mono text-2xl font-bold text-[#2F5D46] tabular-nums">
              {correctCount} / {deck.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[#6B635B]">最高連勝</div>
            <div className="font-mono text-2xl font-bold text-[#B83B2A] tabular-nums">
              {bestCombo} 連勝
            </div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={restart}
            className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>もう一度</span>
          </button>
          <button
            type="button"
            onClick={onExitToHome}
            className="flex-1 min-h-[44px] rounded-xl bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
          >
            ホームへ
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-xl space-y-4 animate-tab-slide my-auto">
      <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />

      <div className="flex items-center justify-between text-xs px-1">
        <span className="font-mincho font-bold text-[#6B3FA0] dark:text-[#C5A3F0] flex items-center gap-1.5">
          <ScrollText className="w-4 h-4" />
          <span>一節の文脈から意味を選ぶ</span>
        </span>
        <div className="flex items-center gap-2 font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
            {index + 1} / {deck.length}
          </span>
          {combo >= 2 && (
            <span className="px-2.5 py-1 rounded-lg bg-[#B83B2A] text-[#FCF9F2] font-bold flex items-center gap-1">
              <Flame className="w-3.5 h-3.5" />
              <span>{combo}連勝</span>
            </span>
          )}
        </div>
      </div>

      {currentQ && (
        <div className="wa-card rounded-2xl p-5 sm:p-7 space-y-4">
          <div className="flex items-center justify-between gap-2 text-xs text-[#6B635B]">
            <span className="font-mincho font-bold">【{currentQ.source}】</span>
            <div className="flex items-center gap-1.5">
              <span className="font-mono">No.{currentQ.target.id}</span>
              {currentQ.target.partOfSpeech && (
                <PartOfSpeechBadge partOfSpeech={currentQ.target.partOfSpeech} size="sm" />
              )}
            </div>
          </div>

          {/* Classical Scroll Excerpt */}
          <div className="p-4 sm:p-5 rounded-xl bg-[#F5F0E6] border border-[#B83B2A]/45 shadow-inner">
            <p className="font-mincho text-base sm:text-lg leading-loose text-[#1F1B18]">
              {renderHighlightedExcerpt(currentQ.excerpt, currentQ.targetForm)}
            </p>
          </div>

          {currentQ.target.relatedForms && currentQ.target.relatedForms.length > 0 && (
            <div className="p-3 rounded-xl bg-[#FCF9F2] border border-[#DDD4C0]">
              <WordWithRelatedDisplay
                word={currentQ.target}
                showMeanings={pickedIdx !== null}
                includeMeaningArea={pickedIdx !== null}
                showNotes={false}
                size="sm"
                compactMeaning
                centered
              />
            </div>
          )}

          <div className="text-xs font-semibold text-[#5C544B] flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#B83B2A]" />
            <span>傍線・強調語「{currentQ.targetForm}」の文脈に合う意味はどれか？</span>
          </div>

          <div className="space-y-2.5">
            {currentQ.choices.map((choice, cIdx) => {
              const revealed = pickedIdx !== null;
              const isPicked = pickedIdx === cIdx;
              let cls =
                'bg-[#FCF9F2] border-[#DDD4C0] hover:border-[#6B3FA0] text-[#1F1B18]';
              if (revealed) {
                if (choice.isCorrect) {
                  cls = 'bg-[#ECFDF5] border-[#2F5D46] text-[#2F5D46] font-bold';
                } else if (isPicked) {
                  cls = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                } else {
                  cls = 'bg-[#F5F0E6] border-[#E5DEC9] opacity-55';
                }
              }

              return (
                <button
                  key={`${choice.text}-${cIdx}`}
                  type="button"
                  disabled={revealed}
                  onClick={() => handleSelect(cIdx)}
                  className={`w-full min-h-[50px] px-4 py-3 rounded-xl border text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-all cursor-pointer ${cls}`}
                >
                  <span>
                    <span className="font-mono text-[10px] opacity-65 mr-2">{cIdx + 1}.</span>
                    <span>{choice.text}</span>
                  </span>
                  {revealed && choice.isCorrect && (
                    <CheckCircle className="w-4 h-4 shrink-0 text-[#2F5D46]" />
                  )}
                  {revealed && !choice.isCorrect && isPicked && (
                    <XCircle className="w-4 h-4 shrink-0 text-[#B83B2A]" />
                  )}
                </button>
              );
            })}
          </div>

          {pickedIdx !== null && (
            <div className="space-y-3 pt-2 animate-tanzaku-unfold">
              {(currentQ.fullTranslation || currentKnowledge?.mnemonic) && (
                <div className="p-3.5 rounded-xl bg-[#FEF8EC] border border-[#E5DEC9] text-xs space-y-1.5">
                  {currentQ.fullTranslation && (
                    <p className="text-[#3F3831] leading-relaxed">
                      <span className="font-bold text-[#92400E]">現代語訳：</span>
                      {currentQ.fullTranslation}
                    </p>
                  )}
                  {currentKnowledge?.mnemonic && (
                    <p className="text-[#6B4A12] dark:text-[#EBB862]">
                      <span className="font-bold">覚え方：</span>
                      {currentKnowledge.mnemonic}
                    </p>
                  )}
                </div>
              )}

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[46px] rounded-xl bg-[#1F1B18] hover:bg-[#332C27] text-[#FCF9F2] text-sm font-bold cursor-pointer"
              >
                {index + 1 >= deck.length ? '結果を見る →' : '次の一節へ →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
