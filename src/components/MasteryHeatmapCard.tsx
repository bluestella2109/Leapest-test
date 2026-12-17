import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Flame,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { ChapterMasterySummary, MasteryBlockSummary, WordMasteryStatus } from '../utils/masteryMap';
import { DojoMode } from './PracticeDojoScreen';
import { formatMeaningsPlain, parseMeaningEntries, stripMeaningMarkers } from '../utils/meaning';

interface MasteryHeatmapCardProps {
  chapters: ChapterMasterySummary[];
  dueCount: number;
  todayWordsCount: number;
  dailyGoal: number;
  streakDays: number;
  reminderNotificationEnabled?: boolean;
  onChangeDailyGoal: (goal: number) => void;
  onToggleReminderNotification: () => Promise<void> | void;
  onStartTodayReview10: (target?: 'timer' | DojoMode) => void;
  onStartFocusWords: (wordIds: number[]) => void;
  onStartDojoWithWords: (wordIds: number[], mode: DojoMode) => void;
}

const STATUS_STYLE: Record<
  WordMasteryStatus,
  { mark: string; label: string; tileClass: string; textClass: string }
> = {
  mastered: {
    mark: '済',
    label: '定着済み',
    tileClass:
      'bg-[#ECFDF5] dark:bg-[#152E24] border-[#2F5D46]/45 text-[#1D402E] dark:text-[#86EFAC]',
    textClass: 'text-[#2F5D46] dark:text-[#86EFAC]',
  },
  review: {
    mark: '要',
    label: '要復習',
    tileClass:
      'bg-[#FEF8EC] dark:bg-[#2F2414] border-[#D97706]/55 text-[#92400E] dark:text-[#FDE68A]',
    textClass: 'text-[#B46914] dark:text-[#FDE68A]',
  },
  weak: {
    mark: '苦',
    label: '苦手集中',
    tileClass:
      'bg-[#FDF2F0] dark:bg-[#351817] border-[#B83B2A]/65 text-[#8C2A1C] dark:text-[#FCA5A5]',
    textClass: 'text-[#B83B2A] dark:text-[#FCA5A5]',
  },
  unstudied: {
    mark: '未',
    label: '未着手',
    tileClass:
      'bg-[#F5F0E6] dark:bg-[#25201C] border-[#D4CBB8] dark:border-[#3E362E] text-[#6B635B] dark:text-[#A89F91]',
    textClass: 'text-[#6B635B] dark:text-[#A89F91]',
  },
};

export const MasteryHeatmapCard: React.FC<MasteryHeatmapCardProps> = ({
  chapters,
  dueCount,
  todayWordsCount,
  dailyGoal,
  streakDays,
  reminderNotificationEnabled = false,
  onChangeDailyGoal,
  onToggleReminderNotification,
  onStartTodayReview10,
  onStartFocusWords,
  onStartDojoWithWords,
}) => {
  const [selectedChapterFilter, setSelectedChapterFilter] = useState<string>('all');
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null);

  const allWeakIds = useMemo(() => {
    const ids: number[] = [];
    for (const ch of chapters) {
      for (const e of ch.entries) {
        if (e.status === 'weak' || e.status === 'review') {
          ids.push(e.word.id);
        }
      }
    }
    return ids;
  }, [chapters]);

  const totalWeakCount = useMemo(
    () => chapters.reduce((sum, ch) => sum + ch.weakCount, 0),
    [chapters]
  );
  const totalMasteredCount = useMemo(
    () => chapters.reduce((sum, ch) => sum + ch.masteredCount, 0),
    [chapters]
  );

  const visibleChapters = useMemo(() => {
    if (selectedChapterFilter === 'all') return chapters;
    return chapters.filter(c => c.chapter.id === selectedChapterFilter);
  }, [chapters, selectedChapterFilter]);

  const selectedBlock: MasteryBlockSummary | null = useMemo(() => {
    if (!selectedBlockId) return null;
    for (const ch of chapters) {
      const found = ch.blocks.find(b => b.blockId === selectedBlockId);
      if (found) return found;
    }
    return null;
  }, [chapters, selectedBlockId]);

  const goalPct = Math.min(100, Math.round((todayWordsCount / Math.max(1, dailyGoal)) * 100));
  const goalDone = todayWordsCount >= dailyGoal;
  const ringCircumference = 2 * Math.PI * 24;
  const ringOffset = ringCircumference * (1 - goalPct / 100);

  return (
    <section
      aria-label="本日の復習リマインドと苦手単語習熟度マップ"
      className="rpg-frame rounded-3xl p-5 sm:p-7 space-y-6 animate-wa-rise relative overflow-hidden"
    >
      {/* Part A: 本日の巻物リマインド ＋ 日次目標リング */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 pb-5 border-b border-[#E5DEC9] dark:border-[#352E27]">
        <div className="flex items-center gap-4">
          {/* Circular Progress Gauge */}
          <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 60 60" className="w-16 h-16 -rotate-90">
              <circle
                cx="30"
                cy="30"
                r="24"
                fill="none"
                stroke="currentColor"
                strokeWidth="5"
                className="text-[#E5DEC9] dark:text-[#352E27]"
              />
              <circle
                cx="30"
                cy="30"
                r="24"
                fill="none"
                stroke={goalDone ? '#2F5D46' : '#B83B2A'}
                strokeWidth="5"
                strokeLinecap="round"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringOffset}
                className="transition-all duration-700"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-xs font-black tabular-nums text-[#1F1B18] dark:text-[#F4EFE6]">
                {goalPct}%
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <div className="text-xs font-mincho font-bold text-[#8C2A1C] dark:text-[#F38E98] flex items-center gap-1.5">
              {goalDone && (
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2F5D46] dark:text-[#86EFAC] shrink-0" />
              )}
              <span>
                本日の巻物リマインド · 目標 {todayWordsCount} / {dailyGoal}語
              </span>
            </div>
            <h2 className="font-mincho text-lg sm:text-xl font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
              {dueCount > 0
                ? `忘却曲線に基づく要復習が ${dueCount}語 あります`
                : goalDone
                  ? '本日の学習目標を達成しました！'
                  : `あと ${Math.max(0, dailyGoal - todayWordsCount)}語で今日の目標達成です`}
            </h2>
            <div className="text-xs text-[#5C544B] dark:text-[#C2B8AA] flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
              <span className="inline-flex items-center gap-1">
                <Flame className="w-3.5 h-3.5 text-[#B83B2A]" />
                連続 {streakDays}日
              </span>
              <span>定着 {totalMasteredCount}語</span>
              <span>苦手 {totalWeakCount}語</span>
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          {/* Daily Goal Switcher */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F5F0E6] dark:bg-[#25201C] border border-[#DDD4C0] dark:border-[#3E362E]">
            <span className="px-2 text-[11px] font-semibold text-[#5C544B] dark:text-[#C2B8AA]">
              目標
            </span>
            {[10, 20, 30, 50].map(g => (
              <button
                key={g}
                type="button"
                onClick={() => onChangeDailyGoal(g)}
                className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold tabular-nums cursor-pointer transition-colors ${
                  dailyGoal === g
                    ? 'bg-[#1F1B18] dark:bg-[#F4EFE6] text-[#FCF9F2] dark:text-[#1F1B18]'
                    : 'text-[#5C544B] dark:text-[#C2B8AA] hover:text-[#1F1B18]'
                }`}
              >
                {g}語
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onStartTodayReview10('timer')}
              className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-b from-[#264E6E] to-[#1E3F5A] hover:brightness-110 text-[#FCF9F2] border border-[#93C5FD]/35 border-b-[3px] border-b-[#102536] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <CalendarCheck className="w-4 h-4" />
              <span>今すぐ復習10語</span>
            </button>

            {allWeakIds.length > 0 && (
              <button
                type="button"
                onClick={() => onStartFocusWords(allWeakIds)}
                className="rpg-btn-primary min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>苦手 {allWeakIds.length}語を集中稽古</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => onToggleReminderNotification()}
              aria-pressed={reminderNotificationEnabled}
              title="ブラウザの復習リマインド通知を切り替え"
              className={`rpg-btn-wood min-h-[42px] px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                reminderNotificationEnabled
                  ? '!bg-[#ECFDF5] dark:!bg-[#152E24] !border-[#2F5D46]/60 text-[#2F5D46] dark:text-[#86EFAC]'
                  : 'text-[#5C544B] dark:text-[#C2B8AA]'
              }`}
            >
              <Bell className="w-3.5 h-3.5" />
              <span>{reminderNotificationEnabled ? '通知ON' : '通知リマインド'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Part B: 習熟度ヒートマップ（全7章・12語ごとの巻物タイル） */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-mincho text-base sm:text-lg font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
              古文単語・習熟度マップ
            </h3>
            <p className="text-xs text-[#5C544B] dark:text-[#C2B8AA]">
              各ブロック（12語単位）をタップすると苦手単語の内訳を確認し、その範囲だけで復習を開始できます。
            </p>
          </div>

          {/* 凡例（色＋文字・記号併用） */}
          <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
            {(['mastered', 'review', 'weak', 'unstudied'] as WordMasteryStatus[]).map(st => {
              const info = STATUS_STYLE[st];
              return (
                <span key={st} className={`inline-flex items-center gap-1 ${info.textClass}`}>
                  <span
                    className={`w-4 h-4 rounded border text-[10px] font-bold flex items-center justify-center ${info.tileClass}`}
                  >
                    {info.mark}
                  </span>
                  <span>{info.label}</span>
                </span>
              );
            })}
          </div>
        </div>

        {/* Chapter Filter Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setSelectedChapterFilter('all');
              setSelectedBlockId(null);
            }}
            className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors ${
              selectedChapterFilter === 'all'
                ? 'bg-[#B83B2A] border-[#8C2A1C] text-[#FCF9F2]'
                : 'bg-[#F5F0E6] dark:bg-[#25201C] border-[#DDD4C0] dark:border-[#3E362E] text-[#5C544B] dark:text-[#C2B8AA]'
            }`}
          >
            全章一覧
          </button>
          {chapters.map(ch => (
            <button
              key={ch.chapter.id}
              type="button"
              onClick={() => {
                setSelectedChapterFilter(ch.chapter.id);
                setSelectedBlockId(ch.blocks[0]?.blockId ?? null);
              }}
              className={`min-h-[36px] px-3 py-1 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0 transition-colors tabular-nums ${
                selectedChapterFilter === ch.chapter.id
                  ? 'bg-[#1E3F5A] border-[#173248] text-[#FCF9F2]'
                  : 'bg-[#F5F0E6] dark:bg-[#25201C] border-[#DDD4C0] dark:border-[#3E362E] text-[#5C544B] dark:text-[#C2B8AA]'
              }`}
            >
              {ch.chapter.shortName}
              {ch.weakCount > 0 ? ` (苦${ch.weakCount})` : ''}
            </button>
          ))}
        </div>

        {/* Block Grid by Chapter */}
        <div className="space-y-3">
          {visibleChapters.map(ch => (
            <div key={ch.chapter.id} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs text-[#5C544B] dark:text-[#C2B8AA] px-0.5 tabular-nums">
                <span className="font-mincho font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
                  {ch.chapter.name} — {ch.landmarkName}
                </span>
                <span className="font-mono">
                  定着 {ch.masteredCount}/{ch.totalCount} ({ch.masteryPct}%)
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
                {ch.blocks.map(block => {
                  const st = STATUS_STYLE[block.dominantStatus];
                  const active = selectedBlock?.blockId === block.blockId;
                  return (
                    <button
                      key={block.blockId}
                      type="button"
                      onClick={() =>
                        setSelectedBlockId(prev =>
                          prev === block.blockId ? null : block.blockId
                        )
                      }
                      className={`min-h-[54px] px-2.5 py-2 rounded-xl border text-left cursor-pointer wa-btn-spring flex flex-col justify-between gap-1 ${
                        st.tileClass
                      } ${active ? 'ring-2 ring-[#B83B2A] shadow-sm' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-1 text-[11px] font-mono font-bold tabular-nums">
                        <span>{block.label}</span>
                        <span className="font-mincho">{st.mark}</span>
                      </div>
                      <div className="text-[10px] font-mono tabular-nums opacity-90 flex items-center justify-between">
                        <span>済{block.masteredCount}</span>
                        {block.weakCount > 0 ? (
                          <span className="font-bold">苦{block.weakCount}</span>
                        ) : block.reviewCount > 0 ? (
                          <span>要{block.reviewCount}</span>
                        ) : (
                          <span>{block.masteryPct}%</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Expanded Block Inspector */}
        {selectedBlock && (
          <div
            key={selectedBlock.blockId}
            className="rounded-2xl border border-[#D4CBB8] dark:border-[#3E362E] bg-[#F5F0E6] dark:bg-[#25201C] p-4 space-y-3 animate-tab-slide"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-[#E5DEC9] dark:border-[#352E27]">
              <div>
                <div className="font-mincho text-sm font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
                  {selectedBlock.label} の単語一覧（全{selectedBlock.entries.length}語）
                </div>
                <div className="text-[11px] text-[#5C544B] dark:text-[#C2B8AA] font-mono tabular-nums">
                  済 {selectedBlock.masteredCount} · 苦 {selectedBlock.weakCount} · 要{' '}
                  {selectedBlock.reviewCount} · 未 {selectedBlock.unstudiedCount}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onStartFocusWords(selectedBlock.focusWordIds)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold flex items-center gap-1 cursor-pointer wa-btn-spring"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>この範囲をタイマー稽古</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartDojoWithWords(selectedBlock.focusWordIds, 'quiz')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C6A463] bg-[#FCF9F2] dark:bg-[#1E1A17] text-[#1F1B18] dark:text-[#F4EFE6] text-xs font-semibold flex items-center gap-1 cursor-pointer wa-btn-spring"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#B46914]" />
                  <span>かるた</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartDojoWithWords(selectedBlock.focusWordIds, 'sushida')}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#C6A463] bg-[#FCF9F2] dark:bg-[#1E1A17] text-[#1F1B18] dark:text-[#F4EFE6] text-xs font-semibold flex items-center gap-1 cursor-pointer wa-btn-spring"
                >
                  <Utensils className="w-3.5 h-3.5 text-[#B83B2A]" />
                  <span>寿司打</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {selectedBlock.entries.map(entry => {
                const st = STATUS_STYLE[entry.status];
                const meanings =
                  entry.word.meanings && entry.word.meanings.length > 0
                    ? entry.word.meanings
                    : parseMeaningEntries(entry.word.meaning || '');
                const meaningSummary =
                  formatMeaningsPlain(meanings) || stripMeaningMarkers(entry.word.meaning || '');
                return (
                  <div
                    key={entry.word.id}
                    className="rounded-xl border border-[#E5DEC9] dark:border-[#3E362E] bg-[#FCF9F2] dark:bg-[#1E1A17] p-2.5 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono text-[#8C8378] tabular-nums">
                          No.{entry.word.id}
                        </span>
                        <span className="font-mincho font-bold text-sm text-[#1F1B18] dark:text-[#F4EFE6] truncate">
                          {entry.word.word}
                        </span>
                        {entry.word.kanji && (
                          <span className="text-[11px] text-[#6B635B] dark:text-[#C2B8AA] truncate">
                            【{entry.word.kanji}】
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#5C544B] dark:text-[#C2B8AA] truncate">
                        {meaningSummary}
                      </div>
                    </div>
                    <span
                      className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${st.tileClass}`}
                    >
                      {st.mark} {entry.reasonLabel}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
