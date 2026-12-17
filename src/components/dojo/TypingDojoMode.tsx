import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Keyboard,
  Lightbulb,
  Send,
  SkipForward,
  CheckCircle,
  XCircle,
  Trophy,
  Flame,
  RotateCcw,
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
import { triggerWaCutin } from '../../utils/cutin';
import {
  recordKarutaResult,
  recordWordHit,
  recordWordMiss,
} from '../../utils/gamification';
import { getWordKnowledge, judgeTypingAnswer } from '../../utils/wordKnowledge';
import { formatMeaningsPlain, parseMeaningEntries, stripMeaningMarkers } from '../../utils/meaning';
import { PartOfSpeechBadge } from '../PartOfSpeechBadge';
import { MeaningDisplay } from '../MeaningDisplay';
import { WordWithRelatedDisplay } from '../WordWithRelatedDisplay';
import { StampCelebrationOverlay, StampCelebrationData } from '../StampCelebrationOverlay';

interface TypingDojoModeProps {
  words: WordItem[];
  allWords: WordItem[];
  settings: TimerSettings;
  onExitToHome: () => void;
}

export const TypingDojoMode: React.FC<TypingDojoModeProps> = ({
  words,
  allWords,
  settings,
  onExitToHome,
}) => {
  const [targetKind, setTargetKind] = useState<'meaning' | 'reading'>('meaning');
  const [deckSeed, setDeckSeed] = useState(1);
  const [index, setIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [hintLevel, setHintLevel] = useState<0 | 1 | 2>(0);
  const [judged, setJudged] = useState<{
    isCorrect: boolean;
    matchedExample: string;
    skipped?: boolean;
  } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [combo, setCombo] = useState(0);
  const [bestCombo, setBestCombo] = useState(0);
  const [finished, setFinished] = useState(false);
  const [stamp, setStamp] = useState<StampCelebrationData | null>(null);

  const inputRef = useRef<HTMLInputElement>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const deck = useMemo(() => {
    const valid = words.filter(w => {
      const m = formatMeaningsPlain(w.meanings || []) || stripMeaningMarkers(w.meaning || '');
      return Boolean(w.word && m);
    });
    const shuffled = [...valid].sort(() => Math.random() - 0.5);
    return shuffled.slice(0, Math.min(10, shuffled.length));
  }, [words, deckSeed, targetKind]);

  const currentWord = deck[index] || null;
  const knowledge = useMemo(
    () => (currentWord ? getWordKnowledge(currentWord, allWords) : null),
    [currentWord, allWords]
  );

  useEffect(() => {
    if (!judged && !finished) {
      inputRef.current?.focus();
    }
  }, [index, judged, finished, targetKind]);

  const firstCleanMeaning = useMemo(() => {
    if (!currentWord) return '';
    const entries =
      currentWord.meanings && currentWord.meanings.length > 0
        ? currentWord.meanings
        : parseMeaningEntries(currentWord.meaning || '');
    const first = entries.map(e => stripMeaningMarkers(e.text)).find(Boolean);
    return first || stripMeaningMarkers(currentWord.meaning || '');
  }, [currentWord]);

  const firstCharHint = useMemo(() => {
    if (!currentWord) return '';
    if (targetKind === 'reading') {
      const w = currentWord.word.trim();
      return `最初の文字：「${w.slice(0, Math.min(2, w.length))}…」 （全${w.length}文字）`;
    }
    return `ヒント頭文字：「${firstCleanMeaning.slice(0, Math.min(2, firstCleanMeaning.length))}…」`;
  }, [currentWord, targetKind, firstCleanMeaning]);

  const resetSession = (nextKind?: 'meaning' | 'reading') => {
    if (nextKind) setTargetKind(nextKind);
    playCardFlipSound(0.4);
    setDeckSeed(s => s + 1);
    setIndex(0);
    setUserInput('');
    setHintLevel(0);
    setJudged(null);
    setCorrectCount(0);
    setCombo(0);
    setBestCombo(0);
    setFinished(false);
    sessionStartRef.current = Date.now();
  };

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentWord || judged) return;
    if (!userInput.trim()) return;

    const result = judgeTypingAnswer(userInput, currentWord, targetKind);
    setJudged(result);

    if (result.isCorrect) {
      const nextCombo = combo + 1;
      setCombo(nextCombo);
      setBestCombo(prev => Math.max(prev, nextCombo));
      setCorrectCount(c => c + 1);
      recordWordHit(currentWord.id);
      playQuizPinponSound(settings.soundVolume);

      if (nextCombo >= 3 && nextCombo % 3 === 0) {
        playHyoshigiSound(settings.soundVolume, 2);
        triggerWaCutin({
          sealText: nextCombo >= 6 ? '神技' : '達筆',
          title: `${nextCombo}連続 記述正解！`,
          subtitle: '確かな筆致が冴えわたる',
          tone: nextCombo >= 6 ? 'gold' : 'crimson',
        });
        setStamp({
          id: Date.now(),
          sealText: nextCombo >= 6 ? '神技' : 'あっぱれ',
          label: `${nextCombo}連続記述正解！`,
          tone: nextCombo >= 6 ? 'gold' : 'crimson',
        });
      }
    } else {
      setCombo(0);
      recordWordMiss(currentWord.id);
      playQuizBubuuSound(settings.soundVolume);
    }
  };

  const handleSkip = () => {
    if (!currentWord || judged) return;
    setCombo(0);
    recordWordMiss(currentWord.id);
    playQuizBubuuSound(settings.soundVolume);
    setJudged({
      isCorrect: false,
      matchedExample: targetKind === 'reading' ? currentWord.word : firstCleanMeaning,
      skipped: true,
    });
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
          sealText: '見事',
          label: '記述道場 修了！',
          subLabel: `${correctCount}/${deck.length} 問正解`,
          tone: 'gold',
        });
      }
      return;
    }
    setIndex(i => i + 1);
    setUserInput('');
    setHintLevel(0);
    setJudged(null);
  };

  if (deck.length === 0) {
    return (
      <div className="w-full max-w-md wa-card rounded-2xl p-7 text-center space-y-4 animate-tanzaku-unfold">
        <Keyboard className="w-10 h-10 text-[#9E9382] mx-auto" />
        <h2 className="font-mincho text-lg font-bold">出題できる単語が不足しています</h2>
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
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-[#1E3F5A] text-[#FCF9F2] shadow-md">
          <Trophy className="w-8 h-8" />
        </div>
        <div>
          <h2 className="font-mincho text-2xl font-bold">記述・タイピング道場 完了</h2>
          <p className="text-xs text-[#5C544B] mt-1">
            正答率 {rate}% ・ 最高 {bestCombo} 連続記述
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[11px] text-[#6B635B]">正解数</div>
            <div className="font-mono text-2xl font-bold text-[#2F5D46] tabular-nums">
              {correctCount} / {deck.length}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
            <div className="text-[11px] text-[#6B635B]">最高連勝</div>
            <div className="font-mono text-2xl font-bold text-[#B83B2A] tabular-nums">
              {bestCombo} 連勝
            </div>
          </div>
        </div>

        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => resetSession()}
            className="flex-1 min-h-[44px] rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>もう一度挑戦</span>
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
    <div className={`w-full ${currentWord?.relatedForms?.length ? 'max-w-2xl' : 'max-w-xl'} space-y-4 animate-tanzaku-unfold my-auto`}>
      <StampCelebrationOverlay stamp={stamp} onDone={() => setStamp(null)} />

      {/* Top Target Mode Switch + Stats */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <div className="inline-flex p-1 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0]">
          <button
            type="button"
            onClick={() => resetSession('meaning')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              targetKind === 'meaning'
                ? 'bg-[#1E3F5A] text-[#FCF9F2]'
                : 'text-[#5C544B] hover:text-[#1F1B18]'
            }`}
          >
            意味を打ち込む
          </button>
          <button
            type="button"
            onClick={() => resetSession('reading')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
              targetKind === 'reading'
                ? 'bg-[#B83B2A] text-[#FCF9F2]'
                : 'text-[#5C544B] hover:text-[#1F1B18]'
            }`}
          >
            古語を打ち込む
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-lg bg-[#FCF9F2] border border-[#DDD4C0]">
            {index + 1} / {deck.length}
          </span>
          {combo >= 2 && (
            <span className="px-2.5 py-1 rounded-lg bg-[#B83B2A] text-[#FCF9F2] font-bold flex items-center gap-1 animate-wa-stamp">
              <Flame className="w-3.5 h-3.5" />
              <span>{combo}連勝</span>
            </span>
          )}
        </div>
      </div>

      {/* Prompt Card */}
      {currentWord && (
        <div className="wa-card rounded-2xl p-5 sm:p-7 space-y-5">
          <div className="flex items-center justify-between text-xs text-[#6B635B] font-mono">
            <span>
              No.{currentWord.id} ｜ {getKobunPart(currentWord.id)?.shortName}
            </span>
            {targetKind === 'reading' && (currentWord.partOfSpeech || currentWord.conjugation) && (
              <PartOfSpeechBadge
                partOfSpeech={currentWord.partOfSpeech}
                conjugation={currentWord.conjugation}
                size="sm"
              />
            )}
          </div>

          <div className="text-center space-y-2 py-2">
            {targetKind === 'meaning' ? (
              <>
                <div className="text-[11px] font-bold text-[#1E3F5A]">
                  この古文単語の意味を記述しよう
                </div>
                <WordWithRelatedDisplay
                  word={currentWord}
                  includeMeaningArea={false}
                  size="lg"
                  centered
                />
              </>
            ) : (
              <>
                <div className="text-[11px] font-bold text-[#B83B2A]">
                  この意味に当てはまる古文単語を記述しよう
                </div>
                {currentWord.relatedForms && currentWord.relatedForms.length > 0 ? (
                  <div className="w-full overflow-x-auto rounded-xl bg-[#F5F0E6] border border-[#E5DEC9] p-3">
                    <div
                      className="grid divide-x divide-[#D4CBB8] items-stretch"
                      style={{
                        gridTemplateColumns: `repeat(${1 + currentWord.relatedForms.length}, minmax(150px, 1fr))`,
                      }}
                    >
                      <div className="px-2.5 flex flex-col items-center gap-1.5">
                        <span className="inline-block px-2 py-0.5 rounded bg-[#EFE8D8] border border-[#D4CBB8] text-[#5C544B] text-[10px] font-semibold">
                          見出し語
                        </span>
                        <MeaningDisplay
                          meaning={currentWord.meaning}
                          meanings={currentWord.meanings}
                          centered
                        />
                      </div>
                      {currentWord.relatedForms.map((rel, rIdx) => (
                        <div key={rIdx} className="px-2.5 flex flex-col items-center gap-1.5">
                          <span className="inline-block px-2 py-0.5 rounded bg-[#1E3F5A] text-[#FCF9F2] text-[10px] font-semibold">
                            {rel.relationType || '関連語'}
                          </span>
                          <MeaningDisplay meaning="" meanings={rel.meanings} centered />
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                    <MeaningDisplay
                      meaning={currentWord.meaning}
                      meanings={currentWord.meanings}
                      centered
                    />
                  </div>
                )}
              </>
            )}
          </div>

          {/* Progressive Hint Box */}
          {hintLevel > 0 && !judged && (
            <div className="p-3 rounded-xl bg-[#FEF8EC] border border-[#E5DEC9] text-xs text-[#92400E] space-y-1 animate-tanzaku-unfold">
              <div className="font-bold flex items-center gap-1.5">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>ヒント {hintLevel}</span>
              </div>
              <p>{firstCharHint}</p>
              {hintLevel >= 2 && knowledge?.mnemonic && (
                <p className="text-[11px] opacity-90">覚え方：{knowledge.mnemonic}</p>
              )}
            </div>
          )}

          {/* Input Form or Result Reveal */}
          {!judged ? (
            <form onSubmit={handleSubmit} className="space-y-3">
              <input
                ref={inputRef}
                type="text"
                value={userInput}
                onChange={e => setUserInput(e.target.value)}
                placeholder={
                  targetKind === 'meaning'
                    ? '現代語訳を入力（例：しみじみと趣深い / かわいらしい）'
                    : '古文単語をひらがな等で入力（例：あはれ / をかし）'
                }
                autoComplete="off"
                autoCorrect="off"
                className="w-full min-h-[48px] px-4 py-3 rounded-xl border-2 border-[#CFC5B0] bg-[#FCF9F2] text-sm sm:text-base font-medium focus:outline-none focus:border-[#B83B2A]"
              />

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setHintLevel(h => (h < 2 ? ((h + 1) as 1 | 2) : h))}
                    disabled={hintLevel >= 2}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] disabled:opacity-45 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Lightbulb className="w-3.5 h-3.5 text-[#B46914]" />
                    <span>{hintLevel === 0 ? 'ヒント' : hintLevel === 1 ? 'さらにヒント' : 'ヒント表示済'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSkip}
                    className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#5C544B] flex items-center gap-1 cursor-pointer"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                    <span>答えを見る</span>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={!userInput.trim()}
                  className="min-h-[42px] px-5 py-2 rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] disabled:opacity-40 text-[#FCF9F2] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-sm"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>判定する</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3 animate-tanzaku-unfold">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  judged.isCorrect
                    ? 'bg-[#ECFDF5] border-[#2F5D46]/45 text-[#2F5D46]'
                    : 'bg-[#FDF2F0] border-[#B83B2A]/45 text-[#8C2A1C]'
                }`}
              >
                {judged.isCorrect ? (
                  <CheckCircle className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="space-y-2 text-xs sm:text-sm flex-1 min-w-0">
                  <div className="font-bold">
                    {judged.isCorrect
                      ? `正解！「${judged.matchedExample}」`
                      : judged.skipped
                      ? '模範解答を確認しましょう'
                      : `惜しい！（あなたの入力：「${userInput}」）`}
                  </div>
                  <WordWithRelatedDisplay
                    word={currentWord}
                    showMeanings
                    includeMeaningArea
                    showNotes
                    mnemonic={knowledge?.mnemonic}
                    centered={false}
                    size="md"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={handleNext}
                className="w-full min-h-[46px] rounded-xl bg-[#1F1B18] hover:bg-[#332C27] text-[#FCF9F2] text-sm font-bold cursor-pointer"
              >
                {index + 1 >= deck.length ? '結果を見る →' : '次の問題へ →'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
