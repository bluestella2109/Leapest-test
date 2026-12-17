import React, { useState } from 'react';
import { BookOpen, Play, Sparkles, Utensils } from 'lucide-react';
import { ChapterMasterySummary } from '../utils/masteryMap';
import { TimeMoodId, useAppTheme } from '../utils/theme';
import { DojoMode } from './PracticeDojoScreen';

interface CastleGrowthScrollProps {
  chapters: ChapterMasterySummary[];
  streakDays: number;
  timeMood: TimeMoodId;
  onStartWordsTimer: (wordIds: number[]) => void;
  onStartWordsDojo: (wordIds: number[], mode: DojoMode) => void;
  onOpenWordbook: () => void;
}

const TIER_LABELS: Record<0 | 1 | 2 | 3, string> = {
  0: '墨下絵（未着手）',
  1: '淡彩（着手中）',
  2: '本彩（過半数）',
  3: '極彩色・金箔（制覇）',
};

function renderLandmarkArt(
  chapterId: string,
  tier: 0 | 1 | 2 | 3,
  isNightLike: boolean,
  isDark: boolean
) {
  const roofColor =
    tier === 3
      ? '#D97706'
      : tier === 2
        ? '#B83B2A'
        : tier === 1
          ? '#6B7280'
          : isDark
            ? '#4B4238'
            : '#A89F91';
  const wallColor =
    tier === 3
      ? '#FEF9C3'
      : tier === 2
        ? '#FCF9F2'
        : tier === 1
          ? '#EDE8DE'
          : isDark
            ? '#2B2520'
            : '#E5DEC9';
  const strokeColor =
    tier === 3 ? '#92400E' : tier >= 1 ? '#3F3831' : isDark ? '#786E62' : '#8C8378';
  const windowLit = tier >= 1 && isNightLike ? '#FBBF24' : tier >= 2 ? '#F59E0B' : '#9CA3AF';

  switch (chapterId) {
    case 'ch1':
      // 一ノ関所 (Gatehouse)
      return (
        <g>
          <path d="M12 46 L40 28 L68 46 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.6" />
          <rect x="19" y="46" width="8" height="24" fill={wallColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="53" y="46" width="8" height="24" fill={wallColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="27" y="46" width="26" height="8" fill={roofColor} stroke={strokeColor} strokeWidth="1.2" />
          {tier >= 1 && <circle cx="40" cy="59" r="3.5" fill={windowLit} opacity="0.9" />}
        </g>
      );
    case 'ch2':
      // 二ノ茶屋 (Tea house)
      return (
        <g>
          <path d="M10 44 Q40 24 70 44 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.6" />
          <rect x="16" y="44" width="48" height="26" fill={wallColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="24" y="51" width="12" height="12" fill={windowLit} stroke={strokeColor} strokeWidth="1" />
          <rect x="44" y="51" width="12" height="19" fill={tier >= 2 ? '#8C2A1C' : '#9A8F82'} />
          {tier >= 2 && <circle cx="15" cy="49" r="3" fill="#EF4444" />}
        </g>
      );
    case 'ch3':
      // 三ノ寺子屋 (Pavilion)
      return (
        <g>
          <path d="M8 44 L40 24 L72 44 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.6" />
          <rect x="14" y="44" width="52" height="26" fill={wallColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="22" y="50" width="36" height="12" rx="1" fill={windowLit} stroke={strokeColor} strokeWidth="1" />
          <line x1="34" y1="50" x2="34" y2="62" stroke={strokeColor} strokeWidth="1" />
          <line x1="46" y1="50" x2="46" y2="62" stroke={strokeColor} strokeWidth="1" />
        </g>
      );
    case 'ch4':
      // 四ノ五重塔 (Pagoda)
      return (
        <g>
          <line x1="40" y1="8" x2="40" y2="18" stroke={tier === 3 ? '#F59E0B' : strokeColor} strokeWidth="2" />
          <path d="M22 25 L40 16 L58 25 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.3" />
          <rect x="28" y="25" width="24" height="10" fill={wallColor} stroke={strokeColor} strokeWidth="1.2" />
          <path d="M18 39 L40 29 L62 39 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.3" />
          <rect x="25" y="39" width="30" height="11" fill={wallColor} stroke={strokeColor} strokeWidth="1.2" />
          <path d="M14 54 L40 43 L66 54 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="22" y="54" width="36" height="16" fill={wallColor} stroke={strokeColor} strokeWidth="1.3" />
          <rect x="36" y="58" width="8" height="12" fill={windowLit} />
        </g>
      );
    case 'ch5':
      // 五ノ商家蔵 (Storehouse)
      return (
        <g>
          <path d="M12 38 L40 22 L68 38 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.6" />
          <rect x="16" y="38" width="48" height="32" fill={wallColor} stroke={strokeColor} strokeWidth="1.5" />
          <rect x="22" y="45" width="12" height="10" fill={windowLit} stroke={strokeColor} strokeWidth="1" />
          <rect x="42" y="48" width="14" height="22" fill={tier >= 2 ? '#374151' : '#9A8F82'} stroke={strokeColor} strokeWidth="1" />
        </g>
      );
    case 'ch6':
      // 六ノ大手門 (Castle Gate)
      return (
        <g>
          <path d="M10 34 L40 18 L70 34 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.6" />
          <rect x="18" y="34" width="44" height="14" fill={wallColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="14" y="48" width="52" height="22" fill={tier >= 1 ? '#5C544B' : '#9CA3AF'} stroke={strokeColor} strokeWidth="1.4" />
          <path d="M31 70 L31 53 Q40 48 49 53 L49 70 Z" fill={windowLit} stroke={strokeColor} strokeWidth="1.2" />
        </g>
      );
    case 'ch7':
    default:
      // 七ノ天守閣 (Castle Keep)
      return (
        <g>
          <path d="M22 22 L40 10 L58 22 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.4" />
          {tier === 3 && (
            <>
              <circle cx="24" cy="14" r="2.2" fill="#FDE047" />
              <circle cx="56" cy="14" r="2.2" fill="#FDE047" />
            </>
          )}
          <rect x="27" y="22" width="26" height="12" fill={wallColor} stroke={strokeColor} strokeWidth="1.3" />
          <path d="M15 36 L40 25 L65 36 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="21" y="36" width="38" height="15" fill={wallColor} stroke={strokeColor} strokeWidth="1.3" />
          <path d="M9 53 L40 41 L71 53 Z" fill={roofColor} stroke={strokeColor} strokeWidth="1.5" />
          <polygon points="14,70 18,53 62,53 66,70" fill={tier >= 1 ? '#78716C' : '#A8A29E'} stroke={strokeColor} strokeWidth="1.4" />
          <rect x="33" y="39" width="14" height="9" fill={windowLit} stroke={strokeColor} strokeWidth="1" />
        </g>
      );
  }
}

export const CastleGrowthScroll: React.FC<CastleGrowthScrollProps> = ({
  chapters,
  streakDays,
  timeMood,
  onStartWordsTimer,
  onStartWordsDojo,
  onOpenWordbook,
}) => {
  const { isDark } = useAppTheme();
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(
    chapters[0]?.chapter.id ?? 'ch1'
  );

  const isNightLike = timeMood === 'evening' || timeMood === 'night' || isDark;
  const completedChapters = chapters.filter(c => c.growthTier === 3).length;
  const selectedChapter =
    chapters.find(c => c.chapter.id === selectedChapterId) ?? chapters[0] ?? null;

  return (
    <section
      aria-label="七章絵巻・古文城下の成長"
      className="rpg-frame rounded-3xl p-5 sm:p-7 space-y-4 animate-wa-rise relative overflow-hidden"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9] dark:border-[#352E27]">
        <div>
          <div className="text-xs font-mincho font-bold text-[#8C2A1C] dark:text-[#F38E98] tracking-widest">
            七章絵巻 · 古文城下の彩り
          </div>
          <h2 className="font-mincho text-lg sm:text-xl font-bold text-[#1F1B18] dark:text-[#F4EFE6] mt-0.5">
            章を進めるほど城下が色づき、灯りが増える
          </h2>
        </div>
        <div className="text-xs text-[#5C544B] dark:text-[#C2B8AA] font-mono tabular-nums">
          制覇 {completedChapters} / {chapters.length} 章 · 連続 {streakDays}日灯火
        </div>
      </div>

      {/* Horizontal Scenic Castle Town Scroll */}
      <div
        className={`relative rounded-2xl border border-[#D4CBB8] dark:border-[#3E362E] p-3 sm:p-4 overflow-x-auto ${
          timeMood === 'night'
            ? 'bg-gradient-to-b from-[#1A243E] via-[#252E4A] to-[#2C2520]'
            : timeMood === 'evening'
              ? 'bg-gradient-to-b from-[#F9D6B8] via-[#F7E5C8] to-[#EFE5D1] dark:from-[#3A201E] dark:via-[#2C1F1B] dark:to-[#241D18]'
              : timeMood === 'morning'
                ? 'bg-gradient-to-b from-[#E5F0F8] via-[#F6F4EC] to-[#EFE7D6] dark:from-[#1B2B3D] dark:via-[#1F2429] dark:to-[#221D19]'
                : 'bg-gradient-to-b from-[#F2EFE7] via-[#F8F3E8] to-[#EDE3CE] dark:from-[#1E2228] dark:via-[#231F1B] dark:to-[#221C17]'
        }`}
      >
        <div className="grid grid-cols-7 min-w-[630px] gap-2 items-end">
          {chapters.map(ch => {
            const isSelected = selectedChapter?.chapter.id === ch.chapter.id;
            return (
              <button
                key={ch.chapter.id}
                type="button"
                onClick={() => setSelectedChapterId(ch.chapter.id)}
                className={`group flex flex-col items-center p-2 rounded-xl border text-center cursor-pointer wa-btn-spring ${
                  isSelected
                    ? 'bg-[#FCF9F2]/92 dark:bg-[#1E1A17]/95 border-[#B83B2A] shadow-sm'
                    : 'bg-[#FCF9F2]/65 dark:bg-[#1E1A17]/70 border-transparent hover:border-[#C6A463]/70'
                }`}
              >
                <div className="relative w-full flex justify-center">
                  <svg viewBox="0 0 80 74" className="w-16 h-14 sm:w-20 sm:h-16">
                    {/* Ground Horizon */}
                    <line
                      x1="4"
                      y1="70"
                      x2="76"
                      y2="70"
                      stroke={ch.growthTier === 3 ? '#D97706' : '#9C8F7C'}
                      strokeWidth="1.5"
                    />
                    {renderLandmarkArt(ch.chapter.id, ch.growthTier, isNightLike, isDark)}
                  </svg>
                  {ch.growthTier === 3 && (
                    <span
                      className="absolute -top-0.5 right-1 text-[10px] font-mincho font-black text-[#D97706] animate-wa-gold-shimmer"
                      aria-hidden="true"
                    >
                      金
                    </span>
                  )}
                </div>

                <div className="font-mincho text-xs font-bold text-[#1F1B18] dark:text-[#F4EFE6] mt-1 whitespace-nowrap">
                  {ch.landmarkName}
                </div>
                <div className="text-[10px] text-[#5C544B] dark:text-[#C2B8AA] font-mono tabular-nums whitespace-nowrap">
                  {ch.chapter.shortName} · {ch.masteryPct}%
                </div>
                {ch.weakCount > 0 && (
                  <div className="text-[10px] font-bold text-[#B83B2A] dark:text-[#F2748F] whitespace-nowrap">
                    苦 {ch.weakCount}語
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Landmark Detail Drawer */}
      {selectedChapter && (
        <div
          key={selectedChapter.chapter.id}
          className="rounded-2xl border border-[#E5DEC9] dark:border-[#3E362E] bg-[#F5F0E6] dark:bg-[#25201C] p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 animate-tab-slide"
        >
          <div className="space-y-1">
            <div className="text-xs font-mono text-[#6B635B] dark:text-[#C2B8AA] tabular-nums">
              {selectedChapter.chapter.name} · {selectedChapter.landmarkName} ·{' '}
              {TIER_LABELS[selectedChapter.growthTier]}
            </div>
            <div className="font-mincho text-base font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
              {selectedChapter.landmarkDesc}
            </div>
            <div className="text-xs text-[#5C544B] dark:text-[#C2B8AA] font-mono tabular-nums flex flex-wrap gap-x-3 gap-y-1">
              <span>済 習得: {selectedChapter.masteredCount}語</span>
              <span className="text-[#B83B2A] dark:text-[#F2748F] font-semibold">
                苦 苦手: {selectedChapter.weakCount}語
              </span>
              <span>要 要復習: {selectedChapter.reviewCount}語</span>
              <span>未 未着手: {selectedChapter.unstudiedCount}語</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onStartWordsTimer(selectedChapter.focusWordIds)}
              disabled={selectedChapter.focusWordIds.length === 0}
              className="rpg-btn-primary min-h-[42px] px-4 py-2 rounded-xl disabled:opacity-45 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>この章を復習タイマー</span>
            </button>
            <button
              type="button"
              onClick={() => onStartWordsDojo(selectedChapter.focusWordIds, 'quiz')}
              disabled={selectedChapter.focusWordIds.length === 0}
              className="rpg-btn-wood min-h-[42px] px-3.5 py-2 rounded-xl disabled:opacity-45 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#B46914]" />
              <span>かるた</span>
            </button>
            <button
              type="button"
              onClick={() => onStartWordsDojo(selectedChapter.focusWordIds, 'sushida')}
              disabled={selectedChapter.focusWordIds.length === 0}
              className="rpg-btn-wood min-h-[42px] px-3.5 py-2 rounded-xl disabled:opacity-45 text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Utensils className="w-3.5 h-3.5 text-[#B83B2A]" />
              <span>寿司打</span>
            </button>
            <button
              type="button"
              onClick={onOpenWordbook}
              className="rpg-btn-wood min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-3.5 h-3.5 text-[#1E3F5A]" />
              <span>秘録図鑑</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
