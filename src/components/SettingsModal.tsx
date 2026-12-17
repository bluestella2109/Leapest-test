import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Clock,
  BookOpen,
  Volume2,
  Tv,
  Shuffle,
  RotateCw,
  Eye,
  AlertTriangle,
  AlertCircle,
  ArrowRightLeft,
  Hand,
  Timer as TimerIcon,
  Hourglass,
  Zap,
} from 'lucide-react';
import {
  TimerSettings,
  SoundType,
  KOBUN_CHAPTERS,
  WordItem,
  TimeMoodMode,
} from '../types';
import { playAlertSound, playQuizPinponSound, playQuizBubuuSound } from '../utils/audio';
import { parseCsv } from '../utils/csv';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';
import { WordSetQuickBar } from './WordSetQuickBar';
import { SavedWordSet } from '../utils/wordSets';
import { useAppTheme } from '../utils/theme';

export type SettingsTabId = 'display' | 'time' | 'range' | 'audio';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: TimerSettings;
  onSave: (newSettings: TimerSettings) => void;
  totalAvailableWords: number;
  maxWordId?: number;
  initialTab?: SettingsTabId;
  allWords?: WordItem[];
  activeWordSetId?: string | null;
  onApplyWordSet?: (set: SavedWordSet, target?: 'apply_only' | 'timer' | 'test' | 'dojo') => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  totalAvailableWords,
  maxWordId = 0,
  initialTab = 'display',
  allWords = [],
  activeWordSetId = null,
  onApplyWordSet,
}) => {
  const { theme, setTimeMoodMode } = useAppTheme();
  const [localSettings, setLocalSettings] = useState<TimerSettings>({ ...settings });
  const [activeTab, setActiveTab] = useState<SettingsTabId>(initialTab);

  const [rangeStartInput, setRangeStartInput] = useState<string>(String(settings.rangeStart));
  const [rangeEndInput, setRangeEndInput] = useState<string>(String(settings.rangeEnd));

  const [contradictionAlert, setContradictionAlert] = useState<{
    title: string;
    message: string;
    canSwap?: boolean;
    canClamp?: boolean;
  } | null>(null);

  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());
  const prevOpenRef = React.useRef(false);

  useEffect(() => {
    if (isOpen && !prevOpenRef.current) {
      setLocalSettings({ ...settings });
      setRangeStartInput(String(settings.rangeStart));
      setRangeEndInput(String(settings.rangeEnd));
      setActiveTab(initialTab);
      setContradictionAlert(null);
      setLogoSrc(getSiteLogoSrc());
    }
    prevOpenRef.current = isOpen;
  }, [isOpen, settings, initialTab]);

  const minInterval = localSettings.unrestrictedTimeRange ? 0.5 : 5;
  const maxInterval = localSettings.unrestrictedTimeRange ? 60 : 20;

  const handleTimeChange = (seconds: number) => {
    const clamped = Math.max(minInterval, Math.min(maxInterval, Math.round(seconds * 2) / 2));
    setLocalSettings(prev => ({ ...prev, intervalSeconds: clamped }));
  };

  const handleCooldownChange = (seconds: number) => {
    const clamped = Math.max(0.5, Math.min(3.0, Math.round(seconds * 10) / 10));
    setLocalSettings(prev => ({ ...prev, cooldownSeconds: clamped }));
  };

  const previewWordCount = useMemo(() => {
    if (localSettings.customCsvText && localSettings.customCsvText.trim()) {
      const parsed = parseCsv(localSettings.customCsvText);
      if (parsed.length > 0) return parsed.length;
    }
    return totalAvailableWords;
  }, [localSettings.customCsvText, totalAvailableWords]);

  const maxRangeBound = Math.max(380, previewWordCount, maxWordId);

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
        startNum: start,
        endNum: end,
        canClamp: true,
      };
    }

    if (end > maxRangeBound) {
      return {
        isValid: false,
        error: `終了番号（${end}）が最大番号（${maxRangeBound}番）を超えています。1〜${maxRangeBound}の範囲で指定してください。`,
        startNum: start,
        endNum: end,
        canClamp: true,
      };
    }

    if (start > end) {
      return {
        isValid: false,
        error: `開始番号（No. ${start}）が終了番号（No. ${end}）より大きくなっています。`,
        startNum: start,
        endNum: end,
        canSwap: true,
      };
    }

    return {
      isValid: true,
      error: null,
      startNum: start,
      endNum: end,
    };
  }, [rangeStartInput, rangeEndInput, maxRangeBound]);

  const applyQuickRange = (start: number, end: number) => {
    const safeEnd = Math.min(maxRangeBound, Math.max(start, end));
    setRangeStartInput(String(start));
    setRangeEndInput(String(safeEnd));
    setLocalSettings(prev => ({ ...prev, rangeStart: start, rangeEnd: safeEnd }));
    setContradictionAlert(null);
  };

  const handleSaveAndClose = () => {
    if (!rangeValidation.isValid) {
      setContradictionAlert({
        title: '単語範囲の入力に矛盾があります',
        message: rangeValidation.error || '範囲の設定内容を確認してください。',
        canSwap: rangeValidation.canSwap,
        canClamp: rangeValidation.canClamp,
      });
      setActiveTab('range');
      return;
    }

    onSave({
      ...localSettings,
      rangeStart: rangeValidation.startNum!,
      rangeEnd: rangeValidation.endNum!,
    });
    onClose();
  };

  const activeWordCount =
    rangeValidation.isValid && rangeValidation.startNum !== undefined && rangeValidation.endNum !== undefined
      ? Math.max(1, rangeValidation.endNum - rangeValidation.startNum + 1)
      : 0;
  const totalEstimatedSec = activeWordCount * (localSettings.intervalSeconds + localSettings.cooldownSeconds);
  const estMin = Math.floor(totalEstimatedSec / 60);
  const estSec = Math.round(totalEstimatedSec % 60);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-5 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade">
      <div className="relative w-full max-w-3xl bg-[#FCF9F2] border border-[#D4CBB8] rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92dvh] text-[#1F1B18] animate-modal-slide">
        {/* Header */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-[#E5DEC9] bg-[#F5F0E6]">
          <div className="flex items-center gap-2.5">
            <img
              src={logoSrc || DEFAULT_LOGO_PATH}
              alt="ことのは時計ロゴ"
              className="w-8 h-8 object-contain bg-transparent shrink-0 drop-shadow-xs"
            />
            <h2 className="font-mincho text-base sm:text-lg font-bold text-[#1F1B18]">
              詳細設定
            </h2>
          </div>
          <button
            onClick={onClose}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EAE3D2] transition-colors cursor-pointer"
            aria-label="閉じる"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body Split: Left Menu Bar on iPad/Desktop, Single Compact Bar on Phone */}
        <div className="flex-1 min-h-0 flex flex-col sm:flex-row overflow-hidden">
          <aside
            className="shrink-0 sm:w-44 border-b sm:border-b-0 sm:border-r border-[#E5DEC9] bg-[#F5F0E6]/80 p-2 sm:p-3 flex flex-row sm:flex-col gap-1.5 overflow-x-auto sm:overflow-y-auto"
            aria-label="設定メニュー"
          >
            {[
              { id: 'display', label: '表示設定', icon: Tv },
              { id: 'time', label: '時間設定', icon: Clock },
              { id: 'range', label: '出題範囲', icon: BookOpen },
              { id: 'audio', label: '効果音設定', icon: Volume2 },
            ].map(tab => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id as SettingsTabId)}
                  className={`min-h-[40px] flex-1 sm:flex-initial flex items-center justify-center sm:justify-start gap-2 px-3 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    isActive
                      ? 'bg-[#FCF9F2] text-[#1F1B18] border-[#B83B2A] shadow-xs'
                      : 'border-transparent text-[#5C544B] hover:text-[#1F1B18] hover:bg-[#EFE8D8]/70'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-[#B83B2A]' : 'text-[#6B635B]'}`} />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </aside>

          <div key={activeTab} className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6 space-y-5 animate-tab-slide">
            {/* TAB 1: 表示設定 */}
            {activeTab === 'display' && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-mincho font-bold text-[#1F1B18] text-sm">画面の表示様式</h3>
                  <p className="text-xs text-[#5C544B] mt-1">
                    古文単語の情報（単語・漢字・品詞・活用・番号付き意味・備考・派生語）を表示するか、紙の単語帳向けに番号のみを表示するかを選びます。
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  <button
                    type="button"
                    onClick={() => setLocalSettings(prev => ({ ...prev, displayMode: 'word_and_timer' }))}
                    className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                      localSettings.displayMode === 'word_and_timer'
                        ? 'bg-[#F5F0E6] border-[#1F1B18]'
                        : 'bg-[#FCF9F2] border-[#DDD4C0] hover:border-[#B8AFA0]'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-lg shrink-0 ${
                        localSettings.displayMode === 'word_and_timer' ? 'bg-[#B83B2A] text-[#FCF9F2]' : 'bg-[#EFE8D8] text-[#5C544B]'
                      }`}
                    >
                      <Eye className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#1F1B18]">単語付き表示（単語・品詞・意味等）</span>
                        {localSettings.displayMode === 'word_and_timer' && (
                          <span className="text-xs font-semibold text-[#B83B2A] shrink-0">選択中</span>
                        )}
                      </div>
                      <p className="text-xs text-[#5C544B] mt-1">
                        画面上に古文単語・漢字・品詞・活用の種類・番号付き意味・派生語を表示します。
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setLocalSettings(prev => ({ ...prev, displayMode: 'timer_only' }))}
                    className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3.5 cursor-pointer ${
                      localSettings.displayMode === 'timer_only'
                        ? 'bg-[#F5F0E6] border-[#1F1B18]'
                        : 'bg-[#FCF9F2] border-[#DDD4C0] hover:border-[#B8AFA0]'
                    }`}
                  >
                    <div
                      className={`p-2.5 rounded-lg shrink-0 ${
                        localSettings.displayMode === 'timer_only' ? 'bg-[#B83B2A] text-[#FCF9F2]' : 'bg-[#EFE8D8] text-[#5C544B]'
                      }`}
                    >
                      <Clock className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#1F1B18]">タイマーのみ表示（単語番号のみ）</span>
                        {localSettings.displayMode === 'timer_only' && (
                          <span className="text-xs font-semibold text-[#B83B2A] shrink-0">選択中</span>
                        )}
                      </div>
                      <p className="text-xs text-[#5C544B] mt-1">
                        画面にはタイマーと単語番号のみを表示します。お手元の紙の古文単語帳を見ながらの学習向けです。
                      </p>
                    </div>
                  </button>
                </div>

                {localSettings.displayMode === 'word_and_timer' && (
                  <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 divide-y divide-[#E5DEC9]">
                    <label className="flex items-center justify-between gap-4 pb-3.5 cursor-pointer min-h-[44px]">
                      <div>
                        <div className="text-sm font-semibold text-[#1F1B18]">漢字等を表示</div>
                        <div className="text-xs text-[#5C544B] mt-0.5">単語の下に漢字表記（【好く】等）を表示</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={localSettings.showKanji !== false}
                        onChange={e => setLocalSettings(prev => ({ ...prev, showKanji: e.target.checked }))}
                        className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer min-h-[44px]">
                      <div>
                        <div className="text-sm font-semibold text-[#1F1B18]">品詞・活用の種類を表示</div>
                        <div className="text-xs text-[#5C544B] mt-0.5">色分けされた品詞ラベルと活用の種類を表示</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={localSettings.showConjugation !== false}
                        onChange={e => setLocalSettings(prev => ({ ...prev, showConjugation: e.target.checked }))}
                        className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                      />
                    </label>

                    <label className="flex items-center justify-between gap-4 py-3.5 cursor-pointer min-h-[44px]">
                      <div>
                        <div className="text-sm font-semibold text-[#1F1B18]">備考・補足を表示</div>
                        <div className="text-xs text-[#5C544B] mt-0.5">意味の下に備考・補足メモを表示</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={localSettings.showNotes !== false}
                        onChange={e => setLocalSettings(prev => ({ ...prev, showNotes: e.target.checked }))}
                        className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                      />
                    </label>

                    <div className="pt-3.5 space-y-4">
                      <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[44px]">
                        <div>
                          <div className="text-sm font-semibold text-[#1F1B18]">意味を表示</div>
                          <div className="text-xs text-[#5C544B] mt-0.5">単語と一緒に番号付き意味を表示するかどうか</div>
                        </div>
                        <input
                          type="checkbox"
                          checked={localSettings.showMeaning}
                          onChange={e => setLocalSettings(prev => ({ ...prev, showMeaning: e.target.checked }))}
                          className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                        />
                      </label>

                      {localSettings.showMeaning && (
                        <div className="pt-3 border-t border-[#E5DEC9] space-y-3">
                          <div>
                            <div className="text-xs font-semibold text-[#1F1B18]">意味を表示するタイミング</div>
                            <p className="text-xs text-[#5C544B] mt-0.5">
                              自力で意味を思い出す時間を設けることができます。
                            </p>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {[
                              { id: 'immediate', title: '最初から表示 (0秒)', desc: '単語と同時に意味も表示', icon: Zap },
                              { id: 'after_delay', title: '開始 X秒後に表示', desc: '思い出す時間を設けて表示', icon: Hourglass },
                              { id: 'last_seconds', title: '残り X秒で表示', desc: '終了直前の答え合わせ用', icon: TimerIcon },
                              { id: 'manual', title: 'タップで表示', desc: 'クリックして手動で開く', icon: Hand },
                            ].map(opt => {
                              const Icon = opt.icon;
                              const selected = (localSettings.meaningTimingMode || 'immediate') === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => setLocalSettings(prev => ({ ...prev, meaningTimingMode: opt.id as TimerSettings['meaningTimingMode'] }))}
                                  className={`p-3 rounded-lg border text-left transition-colors flex items-start gap-2.5 cursor-pointer min-h-[48px] ${
                                    selected
                                      ? 'bg-[#FCF9F2] border-[#1F1B18]'
                                      : 'bg-[#FCF9F2]/60 border-[#DDD4C0] hover:border-[#B8AFA0]'
                                  }`}
                                >
                                  <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${selected ? 'text-[#B83B2A]' : 'text-[#5C544B]'}`} />
                                  <div>
                                    <div className="text-xs font-bold text-[#1F1B18]">{opt.title}</div>
                                    <div className="text-[11px] text-[#5C544B]">{opt.desc}</div>
                                  </div>
                                </button>
                              );
                            })}
                          </div>

                          {(localSettings.meaningTimingMode === 'after_delay' || localSettings.meaningTimingMode === 'last_seconds') && (
                            <div className="bg-[#FCF9F2] p-3.5 rounded-lg border border-[#DDD4C0] space-y-2">
                              <div className="flex items-center justify-between text-xs">
                                <span className="text-[#5C544B] font-medium">
                                  {localSettings.meaningTimingMode === 'after_delay' ? '表示までの遅延秒数' : '答え合わせ開始の残り秒数'}
                                </span>
                                <span className="font-mono tabular-nums text-[#1F1B18] font-bold">
                                  {(localSettings.meaningDelaySeconds || 2).toFixed(1)} 秒
                                </span>
                              </div>
                              <input
                                type="range"
                                min="0.5"
                                max={Math.max(1, localSettings.intervalSeconds - 0.5)}
                                step="0.5"
                                value={localSettings.meaningDelaySeconds || 2}
                                onChange={e => setLocalSettings(prev => ({ ...prev, meaningDelaySeconds: parseFloat(e.target.value) }))}
                                className="w-full h-2 bg-[#DDD4C0] rounded-lg appearance-none cursor-pointer accent-[#B83B2A]"
                              />
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* Daily Goal & Time-of-Day Background Controls */}
                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="space-y-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#1F1B18]">1日の目標学習語数</h4>
                      <p className="text-xs text-[#5C544B] mt-0.5">
                        ホーム画面の「本日の巻物リマインド」で進捗リングとして表示されます
                      </p>
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {[10, 20, 30, 50].map(goal => {
                        const active = (localSettings.dailyWordGoal || 20) === goal;
                        return (
                          <button
                            key={goal}
                            type="button"
                            onClick={() =>
                              setLocalSettings(prev => ({ ...prev, dailyWordGoal: goal }))
                            }
                            className={`min-h-[40px] py-2 rounded-lg text-xs font-mono tabular-nums font-bold border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                                : 'bg-[#FCF9F2] text-[#5C544B] border-[#CFC5B0] hover:text-[#1F1B18]'
                            }`}
                          >
                            {goal}語
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="pt-3.5 border-t border-[#E5DEC9] space-y-2">
                    <div>
                      <h4 className="text-sm font-semibold text-[#1F1B18]">時間帯の空模様（背景演出）</h4>
                      <p className="text-xs text-[#5C544B] mt-0.5">
                        端末の現在時刻に合わせて自動変化させるか、好みの空色・天体に固定します
                      </p>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {(
                        [
                          { id: 'auto', label: '自動' },
                          { id: 'morning', label: '朝霧' },
                          { id: 'day', label: '日向' },
                          { id: 'evening', label: '黄昏' },
                          { id: 'night', label: '星夜' },
                        ] as { id: TimeMoodMode; label: string }[]
                      ).map(opt => {
                        const active = theme.timeMoodMode === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setTimeMoodMode(opt.id);
                              setLocalSettings(prev => ({ ...prev, timeMoodMode: opt.id }));
                            }}
                            className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                                : 'bg-[#FCF9F2] text-[#5C544B] border-[#CFC5B0] hover:text-[#1F1B18]'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: 時間設定 */}
            {activeTab === 'time' && (
              <div className="space-y-4">
                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-[#1F1B18] text-sm">1単語あたりの持ち時間</h3>
                      <p className="text-xs text-[#5C544B] mt-0.5">
                        {minInterval}秒から{maxInterval}秒の間隔で設定
                      </p>
                    </div>
                    <div className="flex items-baseline gap-1 urushi-surface px-3.5 py-2 rounded-lg shrink-0">
                      <span className="font-7seg text-xl sm:text-2xl font-bold italic text-[#FCF9F2]">
                        {localSettings.intervalSeconds.toFixed(1)}
                      </span>
                      <span className="text-xs text-[#C2B8A3]">秒</span>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <input
                      type="range"
                      min={minInterval}
                      max={maxInterval}
                      step="0.5"
                      value={localSettings.intervalSeconds}
                      onChange={e => handleTimeChange(parseFloat(e.target.value))}
                      className="w-full h-2 bg-[#DDD4C0] rounded-lg appearance-none cursor-pointer accent-[#B83B2A]"
                    />
                    <div className="flex justify-between text-[11px] text-[#6B635B] font-mono tabular-nums">
                      <span>{minInterval.toFixed(1)}秒</span>
                      <span>{((minInterval + maxInterval) / 2).toFixed(1)}秒</span>
                      <span>{maxInterval.toFixed(1)}秒</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 pt-1">
                    {[5, 7, 10, 12, 15, 20].map(sec => (
                      <button
                        key={sec}
                        type="button"
                        onClick={() => handleTimeChange(sec)}
                        className={`min-h-[42px] py-2 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors border cursor-pointer ${
                          localSettings.intervalSeconds === sec
                            ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                        }`}
                      >
                        {sec}秒
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <h3 className="font-semibold text-[#1F1B18] text-sm">単語切り替えの間合い（クールタイム）</h3>
                      <p className="text-xs text-[#5C544B] mt-0.5">
                        時間終了後、次の単語へ移るまでの待機時間
                      </p>
                    </div>
                    <div className="flex items-baseline gap-1 urushi-surface px-3.5 py-1.5 rounded-lg shrink-0">
                      <span className="font-7seg text-xl font-bold italic text-[#FCF9F2]">
                        {localSettings.cooldownSeconds.toFixed(1)}
                      </span>
                      <span className="text-xs text-[#C2B8A3]">秒</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[0.5, 1.0, 1.5, 2.0].map(cd => (
                      <button
                        key={cd}
                        type="button"
                        onClick={() => handleCooldownChange(cd)}
                        className={`min-h-[42px] py-2 px-3 rounded-lg text-xs font-mono tabular-nums font-medium transition-colors border cursor-pointer ${
                          localSettings.cooldownSeconds === cd
                            ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                            : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                        }`}
                      >
                        {cd.toFixed(1)}秒{cd === 1.0 ? ' (標準)' : ''}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#FCF9F2] border border-[#DDD4C0] flex items-center justify-between text-xs text-[#5C544B]">
                  <span>選択範囲の総時間（目安）</span>
                  <span className="text-[#1F1B18] font-mono tabular-nums font-semibold">
                    約 {estMin}分 {estSec}秒（{activeWordCount}単語分）
                  </span>
                </div>
              </div>
            )}

            {/* TAB 3: 出題範囲 */}
            {activeTab === 'range' && (
              <div className="space-y-4">
                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 space-y-5">
                  <div>
                    <h3 className="font-semibold text-[#1F1B18] text-sm">出題する番号の範囲</h3>
                    <p className="text-xs text-[#5C544B] mt-0.5">
                      第一章〜第七章（1〜380番）または収録中の {previewWordCount} 語から学習範囲を指定します。
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="text-xs text-[#5C544B] flex items-center justify-between">
                        <span>開始番号</span>
                        <span className="text-[11px] font-mono tabular-nums">1〜{maxRangeBound}</span>
                      </label>
                      <div
                        className={`flex items-center gap-2 bg-[#FCF9F2] border rounded-lg px-3 h-11 transition-colors ${
                          !rangeValidation.isValid
                            ? 'border-[#B83B2A] ring-1 ring-[#B83B2A]/30'
                            : 'border-[#CFC5B0] focus-within:border-[#1E3F5A]'
                        }`}
                      >
                        <span className="text-xs text-[#6B635B] font-mono">No.</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={rangeStartInput}
                          onChange={e => {
                            setRangeStartInput(e.target.value);
                            const parsed = parseInt(e.target.value, 10);
                            if (!isNaN(parsed)) {
                              setLocalSettings(prev => ({ ...prev, rangeStart: parsed }));
                            }
                          }}
                          className="w-full bg-transparent text-[#1F1B18] font-mono font-bold text-base outline-none tabular-nums"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-[#5C544B] flex items-center justify-between">
                        <span>終了番号</span>
                        <span className="text-[11px] font-mono tabular-nums">1〜{maxRangeBound}</span>
                      </label>
                      <div
                        className={`flex items-center gap-2 bg-[#FCF9F2] border rounded-lg px-3 h-11 transition-colors ${
                          !rangeValidation.isValid
                            ? 'border-[#B83B2A] ring-1 ring-[#B83B2A]/30'
                            : 'border-[#CFC5B0] focus-within:border-[#1E3F5A]'
                        }`}
                      >
                        <span className="text-xs text-[#6B635B] font-mono">No.</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          value={rangeEndInput}
                          onChange={e => {
                            setRangeEndInput(e.target.value);
                            const parsed = parseInt(e.target.value, 10);
                            if (!isNaN(parsed)) {
                              setLocalSettings(prev => ({ ...prev, rangeEnd: parsed }));
                            }
                          }}
                          className="w-full bg-transparent text-[#1F1B18] font-mono font-bold text-base outline-none tabular-nums"
                        />
                      </div>
                    </div>
                  </div>

                  {!rangeValidation.isValid && (
                    <div className="p-3.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/40 text-[#8C2A1C] text-xs flex items-start gap-3">
                      <AlertTriangle className="w-4 h-4 text-[#B83B2A] shrink-0 mt-0.5" />
                      <div className="flex-1 space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold">範囲の指定を確認してください</span>
                          {rangeValidation.canSwap && (
                            <button
                              type="button"
                              onClick={() => {
                                const s = rangeEndInput;
                                const e = rangeStartInput;
                                setRangeStartInput(s);
                                setRangeEndInput(e);
                                setLocalSettings(prev => ({
                                  ...prev,
                                  rangeStart: parseInt(s, 10) || 1,
                                  rangeEnd: parseInt(e, 10) || maxRangeBound,
                                }));
                              }}
                              className="text-[11px] font-semibold text-[#FCF9F2] bg-[#B83B2A] px-2.5 py-1 rounded flex items-center gap-1 cursor-pointer shrink-0"
                            >
                              <ArrowRightLeft className="w-3 h-3" />
                              <span>入替</span>
                            </button>
                          )}
                        </div>
                        <p>{rangeValidation.error}</p>
                      </div>
                    </div>
                  )}

                  {/* 7 Chapter Quick Buttons */}
                  <div className="space-y-2 pt-3 border-t border-[#E5DEC9]">
                    <div className="text-xs text-[#5C544B] font-medium">章別クイック範囲指定（全7章）</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {KOBUN_CHAPTERS.map(ch => (
                        <button
                          key={ch.id}
                          type="button"
                          onClick={() => applyQuickRange(ch.start, ch.end)}
                          className={`min-h-[42px] px-3 py-2 rounded-lg text-xs border transition-colors font-mono tabular-nums cursor-pointer flex items-center justify-between ${
                            Number(rangeStartInput) === ch.start && Number(rangeEndInput) === ch.end
                              ? 'bg-[#1E3F5A] text-[#FCF9F2] border-[#1E3F5A]'
                              : 'bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#1F1B18] border-[#CFC5B0]'
                          }`}
                        >
                          <span className="font-mincho font-bold">{ch.shortName}</span>
                          <span>{ch.start}〜{ch.end}</span>
                        </button>
                      ))}
                      {maxWordId > 0 && (
                        <button
                          type="button"
                          onClick={() => applyQuickRange(1, maxWordId)}
                          className="min-h-[42px] px-3 py-2 rounded-lg text-xs bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#2F5D46] border border-[#2F5D46]/40 transition-colors font-mono tabular-nums cursor-pointer font-semibold"
                        >
                          収録中 (1〜{maxWordId})
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {onApplyWordSet && (
                  <WordSetQuickBar
                    allWords={allWords}
                    currentRangeStart={Number(rangeStartInput) || localSettings.rangeStart}
                    currentRangeEnd={Number(rangeEndInput) || localSettings.rangeEnd}
                    activeWordSetId={activeWordSetId}
                    onApplyWordSet={(set, target) => {
                      setRangeStartInput(String(set.rangeStart));
                      setRangeEndInput(String(set.rangeEnd));
                      setLocalSettings(prev => ({
                        ...prev,
                        rangeStart: set.rangeStart,
                        rangeEnd: set.rangeEnd,
                      }));
                      onApplyWordSet(set, target);
                    }}
                    allowCreate
                    title="マイ単語セット（保存・ワンタップ設定）"
                  />
                )}

                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 divide-y divide-[#E5DEC9]">
                  <label className="flex items-center justify-between gap-4 pb-3.5 cursor-pointer min-h-[44px]">
                    <div className="flex items-center gap-3">
                      <Shuffle className="w-4 h-4 text-[#5C544B] shrink-0" />
                      <div>
                        <div className="text-sm text-[#1F1B18] font-medium">シャッフル出題</div>
                        <div className="text-xs text-[#5C544B]">選択範囲の単語をランダムな順序で出題</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSettings.shuffle}
                      onChange={e => setLocalSettings(prev => ({ ...prev, shuffle: e.target.checked }))}
                      className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 pt-3.5 cursor-pointer min-h-[44px]">
                    <div className="flex items-center gap-3">
                      <RotateCw className="w-4 h-4 text-[#5C544B] shrink-0" />
                      <div>
                        <div className="text-sm text-[#1F1B18] font-medium">ループ再生</div>
                        <div className="text-xs text-[#5C544B]">最後の単語が終わったら最初から繰り返す</div>
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSettings.loop}
                      onChange={e => setLocalSettings(prev => ({ ...prev, loop: e.target.checked }))}
                      className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                    />
                  </label>
                </div>
              </div>
            )}

            {/* TAB 4: 効果音設定 */}
            {activeTab === 'audio' && (
              <div className="space-y-4">
                <div className="bg-[#F5F0E6] border border-[#DDD4C0] rounded-xl p-4 sm:p-5 space-y-4">
                  <label className="flex items-center justify-between gap-4 cursor-pointer min-h-[44px]">
                    <div>
                      <h3 className="font-semibold text-[#1F1B18] text-sm">合図音・効果音を有効にする</h3>
                      <p className="text-xs text-[#5C544B] mt-0.5">タイマー終了時の合図音およびゲーム道場の正解・不正解効果音を鳴らします</p>
                    </div>
                    <input
                      type="checkbox"
                      checked={localSettings.soundEnabled}
                      onChange={e => setLocalSettings(prev => ({ ...prev, soundEnabled: e.target.checked }))}
                      className="w-5 h-5 rounded accent-[#B83B2A] cursor-pointer shrink-0"
                    />
                  </label>

                  {localSettings.soundEnabled && (
                    <div className="space-y-4 pt-3.5 border-t border-[#E5DEC9]">
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-[#5C544B] block">ゲーム効果音の試聴</label>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => playQuizPinponSound(localSettings.soundVolume)}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#2F5D46]/40 bg-[#ECFDF5] hover:bg-[#D1FAE5] text-[#2F5D46] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>正解：ピンポーン</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => playQuizBubuuSound(localSettings.soundVolume)}
                            className="min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold border border-[#B83B2A]/40 bg-[#FDF2F0] hover:bg-[#FCE6E2] text-[#B83B2A] flex items-center gap-1.5 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>不正解：ブブー</span>
                          </button>
                        </div>
                      </div>
                      <div className="space-y-2">
                        <label className="text-xs font-medium text-[#5C544B] block">音色を選択</label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                          {([
                            { id: 'chime', label: 'チャイム' },
                            { id: 'bell', label: '澄んだ鈴' },
                            { id: 'marimba', label: '木琴' },
                            { id: 'whistle', label: '笛' },
                            { id: 'beep', label: '電子音' },
                            { id: 'ping', label: 'ピン' },
                          ] as const).map(({ id, label }) => (
                            <button
                              key={id}
                              type="button"
                              onClick={() => {
                                setLocalSettings(prev => ({ ...prev, soundType: id as SoundType }));
                                playAlertSound(id, localSettings.soundVolume);
                              }}
                              className={`min-h-[42px] px-3 py-2 rounded-lg text-xs font-medium border flex items-center justify-between transition-colors cursor-pointer ${
                                localSettings.soundType === id
                                  ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18] font-semibold'
                                  : 'bg-[#FCF9F2] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                              }`}
                            >
                              <span>{label}</span>
                              <Volume2 className="w-3.5 h-3.5 opacity-70" />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs text-[#5C544B]">
                          <span>音量</span>
                          <span className="font-mono tabular-nums font-semibold text-[#1F1B18]">
                            {Math.round(localSettings.soundVolume * 100)}%
                          </span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="1"
                          step="0.05"
                          value={localSettings.soundVolume}
                          onChange={e => setLocalSettings(prev => ({ ...prev, soundVolume: parseFloat(e.target.value) }))}
                          className="w-full h-2 bg-[#DDD4C0] rounded-lg appearance-none cursor-pointer accent-[#B83B2A]"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="shrink-0 flex items-center justify-between px-4 sm:px-6 py-3.5 border-t border-[#E5DEC9] bg-[#F5F0E6]">
          <div className="hidden sm:block text-xs text-[#5C544B]">
            モード: <strong className="text-[#1F1B18]">
              {localSettings.displayMode === 'timer_only' ? 'タイマーのみ（番号）' : '単語・品詞・意味＋タイマー'}
            </strong>
          </div>
          <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] px-4 py-2 rounded-lg text-xs font-medium text-[#5C544B] hover:text-[#1F1B18] transition-colors cursor-pointer"
            >
              キャンセル
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="min-h-[42px] px-6 py-2 rounded-lg text-xs font-bold bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] transition-colors cursor-pointer"
            >
              設定を保存
            </button>
          </div>
        </div>

        {/* Contradiction Alert Modal */}
        {contradictionAlert && (
          <div className="absolute inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs">
            <div className="w-full max-w-md bg-[#FCF9F2] border border-[#B83B2A] rounded-xl p-6 shadow-2xl space-y-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-[#FDF2F0] text-[#B83B2A] shrink-0">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <h3 className="font-bold text-[#1F1B18] text-sm">{contradictionAlert.title}</h3>
                  <p className="text-xs text-[#5C544B] mt-1.5 leading-relaxed">
                    {contradictionAlert.message}
                  </p>
                </div>
              </div>

              <div className="pt-2 flex flex-col gap-2">
                {contradictionAlert.canSwap && (
                  <button
                    onClick={() => {
                      const s = rangeEndInput;
                      const e = rangeStartInput;
                      setRangeStartInput(s);
                      setRangeEndInput(e);
                      setLocalSettings(prev => ({
                        ...prev,
                        rangeStart: parseInt(s, 10) || 1,
                        rangeEnd: parseInt(e, 10) || maxRangeBound,
                      }));
                      setContradictionAlert(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ArrowRightLeft className="w-4 h-4" />
                    <span>開始と終了を入れ替える</span>
                  </button>
                )}

                {contradictionAlert.canClamp && (
                  <button
                    onClick={() => {
                      const s = Math.max(1, parseInt(rangeStartInput, 10) || 1);
                      const e = Math.min(maxRangeBound, Math.max(s, parseInt(rangeEndInput, 10) || maxRangeBound));
                      setRangeStartInput(String(s));
                      setRangeEndInput(String(e));
                      setLocalSettings(prev => ({ ...prev, rangeStart: s, rangeEnd: e }));
                      setContradictionAlert(null);
                    }}
                    className="w-full py-2.5 px-4 rounded-lg bg-[#1F1B18] text-[#FCF9F2] font-bold text-xs cursor-pointer"
                  >
                    有効な範囲（1〜{maxRangeBound}）に調整する
                  </button>
                )}

                <button
                  onClick={() => setContradictionAlert(null)}
                  className="w-full py-2.5 px-4 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0] text-[#1F1B18] font-medium text-xs cursor-pointer"
                >
                  入力欄に戻る
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
