import React, { useMemo, useState, useEffect, useCallback } from 'react';
import confetti from 'canvas-confetti';
import {
  Play,
  Settings,
  Clock,
  RotateCw,
  Sparkles,
  User,
  Layers,
  Menu,
  X,
  BookOpen,
  Shield,
  Award,
  Zap,
  Grid2x2,
  BarChart3,
  ChevronRight,
  ChevronDown,
  Compass,
  Trophy,
  CalendarCheck,
  Target,
  ArrowLeftRight,
  ListChecks,
  Keyboard,
  Swords,
  ScrollText,
  FileCheck2,
  Utensils,
  Flower2,
} from 'lucide-react';
import { TimerSettings, WordItem } from '../types';
import { getUserProfile, getTodayWordsCount } from '../utils/history';
import { isAdminAuthenticated } from '../utils/admin';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';
import { getMasteredWords, getWordBookmarks } from '../utils/wordbook';
import {
  getGamificationStats,
  getJapaneseRank,
  getLastCelebratedRankLevel,
  setLastCelebratedRankLevel,
} from '../utils/gamification';
import { getForgettingCurveSummary, getWordMemoryMap } from '../utils/forgettingCurve';
import {
  CODEX_UPDATED_EVENT,
  getCodexCollectionSummary,
  getDiscoveredWordIds,
} from '../utils/codex';
import { buildChapterMasteryMap } from '../utils/masteryMap';
import { hasBoldMeaning } from '../utils/meaning';
import { SeasonThemeId, useAppTheme } from '../utils/theme';
import { playDojoFanfareSound } from '../utils/audio';
import { PWAInstallButton } from './PWAInstallButton';
import { SeasonalMotifSvg } from './JapaneseDecorations';
import { RpgCrestDivider, RpgMonSeal } from './RpgDecorations';
import { DojoMode } from './PracticeDojoScreen';
import { SiteLogo } from './SiteLogo';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { WordSetQuickBar } from './WordSetQuickBar';
import { MasteryHeatmapCard } from './MasteryHeatmapCard';
import { CastleGrowthScroll } from './CastleGrowthScroll';
import { SavedWordSet } from '../utils/wordSets';
import { JODOSHI_ENTRIES, JodoshiEntry } from '../data/jodoshiData';
import heroSakuraTreeImg from '../assets/images/sakura_hero_tree_1796640461580.jpg';
import heroAobaTreeImg from '../assets/images/aoba_hero_tree_1796640463903.jpg';
import heroMomijiTreeImg from '../assets/images/momiji_hero_tree_1796640461661.jpg';
import heroUmeTreeImg from '../assets/images/hero_ume_tree_1796548776759.jpg';

const SEASON_HERO_IMAGES: Record<SeasonThemeId, string> = {
  sakura: heroSakuraTreeImg,
  aoba: heroAobaTreeImg,
  momiji: heroMomijiTreeImg,
  yukiume: heroUmeTreeImg,
};

interface HomeScreenProps {
  settings: TimerSettings;
  words: WordItem[];
  activeWordSetId?: string | null;
  onApplyWordSet?: (set: SavedWordSet, target?: 'apply_only' | 'timer' | 'test' | 'dojo') => void;
  onOpenConsole: () => void;
  onOpenTest: () => void;
  onOpenAnalytics: () => void;
  onStartDojo: (mode: DojoMode) => void;
  onStartExamTimer: () => void;
  onStartTodayReview10: (target?: 'timer' | DojoMode) => void;
  onStartFocusWords?: (wordIds: number[]) => void;
  onStartDojoWithWords?: (wordIds: number[], mode: DojoMode) => void;
  onUpdateDailyGoal?: (goal: number) => void;
  onToggleReminderNotification?: () => Promise<void> | void;
  onOpenSettings: (tab?: 'display' | 'time' | 'range' | 'audio') => void;
  onOpenHistory: () => void;
  onOpenNickname: () => void;
  onOpenWordbook: () => void;
  onOpenJodoshi: () => void;
  onOpenHyakunin?: () => void;
  onOpenKanbun?: () => void;
  jodoshiEntries?: JodoshiEntry[];
  onStartJodoshiTimer?: (entries: JodoshiEntry[], label: string) => void;
  onOpenAdmin: () => void;
  isSyncingSheet?: boolean;
  hasCustomSheetUrl?: boolean;
  onSyncSheet?: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  settings,
  words,
  activeWordSetId = null,
  onApplyWordSet,
  onOpenConsole,
  onOpenTest,
  onOpenAnalytics,
  onStartDojo,
  onStartExamTimer,
  onStartTodayReview10,
  onStartFocusWords,
  onStartDojoWithWords,
  onUpdateDailyGoal,
  onToggleReminderNotification,
  onOpenSettings,
  onOpenHistory,
  onOpenNickname,
  onOpenWordbook,
  onOpenJodoshi,
  onOpenHyakunin,
  onOpenKanbun,
  jodoshiEntries = JODOSHI_ENTRIES,
  onStartJodoshiTimer,
  onOpenAdmin,
  isSyncingSheet,
  hasCustomSheetUrl,
  onSyncSheet,
}) => {
  const { theme, seasonMeta, activeTimeMood, timeMoodMeta, isDark } = useAppTheme();
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());
  const [logoError, setLogoError] = useState(false);
  const [heroImgError, setHeroImgError] = useState(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isKeikoMenuOpen, setIsKeikoMenuOpen] = useState(false);
  const [isDojoMenuOpen, setIsDojoMenuOpen] = useState(false);
  const [showRankUpCelebration, setShowRankUpCelebration] = useState(false);
  const [stampAnimSeed, setStampAnimSeed] = useState(1);
  const [sessionTick, setSessionTick] = useState(0);
  const [todayWordsCount, setTodayWordsCount] = useState<number>(() => getTodayWordsCount());

  useEffect(() => {
    setHeroImgError(false);
  }, [theme.season]);

  const closeMenuDrawer = useCallback(() => {
    setIsMenuOpen(false);
    setIsKeikoMenuOpen(false);
    setIsDojoMenuOpen(false);
  }, []);

  useEffect(() => {
    const handleLogoUpdated = () => {
      setLogoError(false);
      setLogoSrc(getSiteLogoSrc());
    };
    window.addEventListener('kobuntimer:logo-updated', handleLogoUpdated);
    return () => window.removeEventListener('kobuntimer:logo-updated', handleLogoUpdated);
  }, []);

  useEffect(() => {
    const syncDaily = () => {
      setTodayWordsCount(getTodayWordsCount());
      setSessionTick(t => t + 1);
    };
    window.addEventListener('kobuntimer:session-recorded', syncDaily);
    window.addEventListener(CODEX_UPDATED_EVENT, syncDaily);
    return () => {
      window.removeEventListener('kobuntimer:session-recorded', syncDaily);
      window.removeEventListener(CODEX_UPDATED_EVENT, syncDaily);
    };
  }, []);

  const totalWords = words.length;
  const profile = useMemo(() => getUserProfile(), [sessionTick]);
  const masteredSet = useMemo(() => getMasteredWords(), [words, sessionTick]);
  const masteredCount = masteredSet.size;
  const gameStats = useMemo(() => getGamificationStats(), [words, sessionTick]);
  const boldWordsCount = useMemo(() => words.filter(hasBoldMeaning).length, [words]);
  const memorySummary = useMemo(
    () =>
      getForgettingCurveSummary({
        words,
        bookmarks: getWordBookmarks(),
        mastered: masteredSet,
        missCounts: gameStats.wordMissCounts,
      }),
    [words, masteredSet, gameStats.wordMissCounts]
  );
  const chapterSummaries = useMemo(
    () =>
      buildChapterMasteryMap({
        words,
        bookmarks: getWordBookmarks(),
        mastered: masteredSet,
        missCounts: gameStats.wordMissCounts,
      }),
    [words, masteredSet, gameStats.wordMissCounts]
  );
  const codexSummary = useMemo(
    () =>
      getCodexCollectionSummary({
        words,
        discoveredIds: getDiscoveredWordIds(),
        mastered: masteredSet,
        bookmarks: getWordBookmarks(),
        memoryMap: getWordMemoryMap(),
        missCounts: gameStats.wordMissCounts,
      }),
    [words, masteredSet, gameStats.wordMissCounts, sessionTick]
  );
  const rankInfo = useMemo(
    () =>
      getJapaneseRank(
        masteredCount,
        profile.totalStudySeconds,
        profile.streakDays,
        gameStats.bestKarutaCombo,
        profile.totalWordsLearned
      ),
    [
      masteredCount,
      profile.totalStudySeconds,
      profile.streakDays,
      gameStats.bestKarutaCombo,
      profile.totalWordsLearned,
    ]
  );

  const fireCelebrationEffect = useCallback(() => {
    setStampAnimSeed(s => s + 1);
    setShowRankUpCelebration(true);
    if (settings.soundEnabled) {
      playDojoFanfareSound(settings.soundVolume);
    }
    try {
      confetti({
        particleCount: 70,
        spread: 75,
        origin: { y: 0.55 },
        colors: seasonMeta.petalColors.concat(['#F5E6B8', '#C6A463']),
      });
    } catch {
      // ignore if reduced motion or canvas unavailable
    }
  }, [settings.soundEnabled, settings.soundVolume, seasonMeta.petalColors]);

  useEffect(() => {
    const lastCelebrated = getLastCelebratedRankLevel();
    if (rankInfo.level > lastCelebrated) {
      setLastCelebratedRankLevel(rankInfo.level);
      const timer = window.setTimeout(() => {
        fireCelebrationEffect();
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, [rankInfo.level, fireCelebrationEffect]);

  const adminUnlocked = isAdminAuthenticated();

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col justify-between select-none relative z-10">
      {/* Top Bar — Lacquer & Gold RPG Header */}
      <header className="sticky top-0 z-30 w-full rpg-header-bar backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2">
          {/* Brand Logo & Wordmark */}
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            {!logoError ? (
              <img
                src={logoSrc || DEFAULT_LOGO_PATH}
                alt="ことのは時計ロゴ"
                onError={() => setLogoError(true)}
                className="w-9 h-9 sm:w-10 sm:h-10 object-contain bg-transparent shrink-0 drop-shadow-xs"
              />
            ) : (
              <span
                className="w-8 h-8 rounded-md bg-[#B83B2A] text-[#FCF9F2] font-mincho font-bold text-sm flex items-center justify-center border border-[#C6A463] shadow-xs"
                aria-hidden="true"
              >
                古
              </span>
            )}
            <span className="font-mincho text-base sm:text-xl font-bold tracking-wider text-[#1F1B18]">
              ことのは時計
            </span>
          </div>

          {/* Desktop Direct Navigation Links (Clear & Unmistakable) */}
          <nav className="hidden xl:flex items-center gap-1" aria-label="主要機能ショートカット">
            {[
              { label: '稽古台', icon: Clock, onClick: onOpenConsole },
              { label: '単語図鑑', icon: BookOpen, onClick: onOpenWordbook },
              ...(onOpenHyakunin ? [{ label: '百人一首', icon: Flower2, onClick: onOpenHyakunin }] : []),
              { label: '助動詞', icon: ScrollText, onClick: onOpenJodoshi },
              ...(onOpenKanbun ? [{ label: '漢文', icon: Compass, onClick: onOpenKanbun }] : []),
              { label: '分析', icon: BarChart3, onClick: onOpenAnalytics },
            ].map(nav => {
              const NavIcon = nav.icon;
              return (
                <button
                  key={nav.label}
                  type="button"
                  onClick={nav.onClick}
                  className="min-h-[36px] px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#3F3831] hover:bg-[#EFE8D8] hover:text-[#1F1B18] flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <NavIcon className="w-3.5 h-3.5 text-[#8C2A1C]" />
                  <span>{nav.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Right Controls: Theme + Nickname + Hamburger Menu Button */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <div className="hidden md:block">
              <ThemeSwitcherBar compact />
            </div>

            <button
              type="button"
              onClick={onOpenNickname}
              className="rpg-btn-wood min-h-[40px] px-2.5 sm:px-3.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="雅号の登録・変更 (N)"
            >
              <User className="w-3.5 h-3.5 text-[#8C2A1C] dark:text-[#E5B85C]" />
              <span className="max-w-[96px] truncate">
                {profile.nickname || '雅号登録'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              className="rpg-btn-wood min-h-[42px] min-w-[42px] px-2.5 sm:px-3 py-1.5 rounded-lg flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              aria-label="メニューを開く"
              aria-expanded={isMenuOpen}
              title="お品書き（メニュー）"
            >
              <Menu className="w-5 h-5" />
              <span className="hidden sm:inline text-xs font-semibold">メニュー</span>
            </button>
          </div>
        </div>
      </header>

      {/* Always-Mounted Smooth Slow Slide-Over Hamburger Menu Drawer */}
      <div
        className={`fixed inset-0 z-50 flex justify-end transition-opacity duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isMenuOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!isMenuOpen}
      >
        <div
          className="flex-1 bg-[#1A1614]/55 backdrop-blur-xs"
          onClick={closeMenuDrawer}
          aria-hidden="true"
        />
        <nav
          className={`w-80 max-w-[88vw] h-full bg-[#FCF9F2] border-l border-[#D4CBB8] shadow-2xl flex flex-col justify-between p-5 overflow-y-auto transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            isMenuOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
          aria-label="メインメニュー"
        >
          <div className="space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E5DEC9]">
              <div className="flex items-center gap-2">
                <SiteLogo className="w-7 h-7" />
                <span className="font-mincho font-bold text-base text-[#1F1B18]">お品書き</span>
              </div>
              <button
                type="button"
                onClick={closeMenuDrawer}
                className="min-h-[40px] min-w-[40px] rounded-lg hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
                aria-label="メニューを閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              {/* Level 1 Parent: 稽古 */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  aria-expanded={isKeikoMenuOpen}
                  onClick={() => {
                    setIsKeikoMenuOpen(prev => {
                      const next = !prev;
                      if (!next) setIsDojoMenuOpen(false);
                      return next;
                    });
                  }}
                  className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer border transition-colors ${
                    isKeikoMenuOpen
                      ? 'bg-[#FDF2F0] border-[#B83B2A]/45 text-[#8C2A1C]'
                      : 'bg-[#F5F0E6] border-[#E5DEC9] text-[#1F1B18] hover:bg-[#EFE8D8]'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Play className="w-4 h-4 shrink-0 text-[#B83B2A]" />
                    <span className="font-mincho text-sm">稽古</span>
                  </span>
                  {isKeikoMenuOpen ? (
                    <ChevronDown className="w-4 h-4 shrink-0 text-[#8C2A1C]" />
                  ) : (
                    <ChevronRight className="w-4 h-4 shrink-0 text-[#6B635B]" />
                  )}
                </button>

                <div className="wa-accordion" data-open={isKeikoMenuOpen ? 'true' : 'false'}>
                  <div className="wa-accordion-inner">
                    <div className="pl-2.5 pt-1 space-y-1.5">
                      {[
                        { label: 'タイマー稽古台へ', icon: Clock, onClick: onOpenConsole },
                        ...(onStartJodoshiTimer
                          ? [
                              {
                                label: `助動詞タイマー稽古（全${jodoshiEntries.length}語）`,
                                icon: ScrollText,
                                onClick: () =>
                                  onStartJodoshiTimer(
                                    jodoshiEntries,
                                    `全${jodoshiEntries.length}語（1〜${jodoshiEntries.length}）`
                                  ),
                              },
                            ]
                          : []),
                        { label: '本格確認テスト（古→現・現→古）', icon: FileCheck2, onClick: onOpenTest },
                        {
                          label: `今日の復習10語（要復習 ${memorySummary.dueWords.length}語）`,
                          icon: CalendarCheck,
                          onClick: () => onStartTodayReview10('timer'),
                        },
                        {
                          label: `試験直前モード（太字限定 ${boldWordsCount}語）`,
                          icon: Target,
                          onClick: onStartExamTimer,
                        },
                      ].map(sub => {
                        const SubIcon = sub.icon;
                        return (
                          <button
                            key={sub.label}
                            type="button"
                            onClick={() => {
                              closeMenuDrawer();
                              sub.onClick();
                            }}
                            className="w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-2.5 cursor-pointer border bg-[#FCF9F2] border-[#E5DEC9] text-[#1F1B18] hover:bg-[#EFE8D8] transition-colors"
                          >
                            <SubIcon className="w-4 h-4 shrink-0 text-[#5C544B]" />
                            <span>{sub.label}</span>
                          </button>
                        );
                      })}

                      {/* Level 2 Nested Parent: ゲーム道場 */}
                      <div className="space-y-1.5">
                        <button
                          type="button"
                          aria-expanded={isDojoMenuOpen}
                          onClick={() => setIsDojoMenuOpen(prev => !prev)}
                          className={`w-full min-h-[42px] px-3 py-2 rounded-xl text-left text-xs font-bold flex items-center justify-between gap-2 cursor-pointer border transition-colors ${
                            isDojoMenuOpen
                              ? 'bg-[#FEF8EC] border-[#B46914]/45 text-[#92400E]'
                              : 'bg-[#FCF9F2] border-[#E5DEC9] text-[#1F1B18] hover:bg-[#EFE8D8]'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Trophy className="w-4 h-4 shrink-0 text-[#B46914]" />
                            <span>ゲーム道場</span>
                          </span>
                          {isDojoMenuOpen ? (
                            <ChevronDown className="w-4 h-4 shrink-0 text-[#92400E]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 shrink-0 text-[#6B635B]" />
                          )}
                        </button>

                        <div className="wa-accordion" data-open={isDojoMenuOpen ? 'true' : 'false'}>
                          <div className="wa-accordion-inner">
                            <div className="pl-2.5 pt-1 space-y-1.5">
                              {[
                                { label: '道場トップ（種目選択）', icon: Trophy, mode: 'select' as DojoMode },
                                { label: '古文寿司打（回転寿司タイピング）', icon: Utensils, mode: 'sushida' as DojoMode },
                                { label: '道場バトル（ボス戦）', icon: Swords, mode: 'boss_battle' as DojoMode },
                                { label: '記述・タイピング道場', icon: Keyboard, mode: 'typing' as DojoMode },
                                { label: '古文一節・文脈クイズ', icon: ScrollText, mode: 'context_quiz' as DojoMode },
                                { label: 'かるた四択道場', icon: Sparkles, mode: 'quiz' as DojoMode },
                                { label: '太字意味限定かるた', icon: Target, mode: 'bold_quiz' as DojoMode },
                                { label: '現代語→古語 逆引き', icon: ArrowLeftRight, mode: 'reverse_quiz' as DojoMode },
                                { label: '多義語 全意味当て切り', icon: ListChecks, mode: 'polysemy_quiz' as DojoMode },
                                { label: '60秒疾風アタック', icon: Zap, mode: 'timeattack' as DojoMode },
                                { label: '古文神経衰弱（札合）', icon: Grid2x2, mode: 'memory' as DojoMode },
                                { label: 'めくり札暗記', icon: Layers, mode: 'flashcard' as DojoMode },
                              ].map(game => {
                                const GameIcon = game.icon;
                                return (
                                  <button
                                    key={game.mode}
                                    type="button"
                                    onClick={() => {
                                      closeMenuDrawer();
                                      onStartDojo(game.mode);
                                    }}
                                    className="w-full min-h-[40px] px-3 py-1.5 rounded-xl text-left text-xs font-medium flex items-center gap-2.5 cursor-pointer border bg-[#FCF9F2] border-[#E5DEC9] text-[#1F1B18] hover:bg-[#EFE8D8] transition-colors"
                                  >
                                    <GameIcon className="w-3.5 h-3.5 shrink-0 text-[#8C2A1C]" />
                                    <span>{game.label}</span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Other Top-Level Menu Items */}
              {[
                { label: '古文単語帳・秘録図鑑', icon: BookOpen, onClick: onOpenWordbook },
                ...(onOpenHyakunin
                  ? [
                      {
                        label: '百人一首（全100首・かるた・品詞分解）',
                        icon: Flower2,
                        onClick: onOpenHyakunin,
                      },
                    ]
                  : []),
                ...(onOpenKanbun
                  ? [
                      {
                        label: '漢文（句法・置き字 縦書き表）',
                        icon: Compass,
                        onClick: onOpenKanbun,
                      },
                    ]
                  : []),
                { label: '助動詞・縦書き活用表＆道場', icon: ScrollText, onClick: onOpenJodoshi },
                { label: '学習分析・忘却曲線', icon: BarChart3, onClick: onOpenAnalytics },
                { label: '学習履歴・朱印帳', icon: Award, onClick: onOpenHistory },
                { label: '詳細設定（時間・表示・効果音）', icon: Settings, onClick: () => onOpenSettings('display') },
                { label: '雅号（ユーザー名）変更', icon: User, onClick: onOpenNickname },
                {
                  label: adminUnlocked ? '編集者専用ページを開く' : '管理者・編集者ログイン',
                  icon: Shield,
                  highlight: true,
                  onClick: onOpenAdmin,
                },
              ].map(item => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.label}
                    type="button"
                    onClick={() => {
                      closeMenuDrawer();
                      item.onClick();
                    }}
                    className={`w-full min-h-[44px] px-3.5 py-2 rounded-xl text-left text-xs font-semibold flex items-center gap-3 cursor-pointer border transition-colors ${
                      item.highlight
                        ? 'bg-[#FDF2F0] border-[#B83B2A]/40 text-[#B83B2A]'
                        : 'bg-[#F5F0E6] border-[#E5DEC9] text-[#1F1B18] hover:bg-[#EFE8D8]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            <ThemeSwitcherBar showEffectsToggle />

            <div className="pt-2">
              <PWAInstallButton />
            </div>
          </div>

          <div className="pt-3 mt-4 border-t border-[#E5DEC9] flex items-center justify-between text-[11px] text-[#6B635B] font-mincho">
            <span>段位：{rankInfo.title}</span>
            <span>{totalWords}語収録</span>
          </div>
        </nav>
      </div>

      {/* Celebratory Rank-Up Modal */}
      {showRankUpCelebration && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade"
          onClick={() => setShowRankUpCelebration(false)}
        >
          <div
            className="w-full max-w-md wa-card rounded-3xl p-6 sm:p-8 text-center space-y-4 border-2 border-[#C6A463] shadow-2xl relative overflow-hidden animate-modal-slide"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex justify-center gap-2 items-center text-xs font-mincho font-bold tracking-[0.25em] text-[#B83B2A]">
              <Award className="w-4 h-4" />
              <span>昇段・称号授与</span>
            </div>

            <div className="flex justify-center py-2">
              <div
                key={stampAnimSeed}
                className="relative w-24 h-24 rounded-2xl bg-[#B83B2A] border-2 border-[#8C2A1C] text-[#FCF9F2] font-mincho font-bold text-4xl flex items-center justify-center shadow-xl animate-wa-stamp"
              >
                {rankInfo.sealText}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs text-[#6B635B] font-mincho">現在の段位（第{rankInfo.level}位）</div>
              <h2 className="font-mincho text-3xl font-bold text-[#1F1B18] tracking-wider">
                {rankInfo.title}
              </h2>
              <p className="text-xs sm:text-sm text-[#5C544B] leading-relaxed">
                {rankInfo.subtitle}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-2 text-xs">
              <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                <div className="text-[10px] text-[#6B635B]">累計学習</div>
                <div className="font-mono font-bold text-[#1E3F5A]">{profile.totalWordsLearned}語</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                <div className="text-[10px] text-[#6B635B]">習得済み</div>
                <div className="font-mono font-bold text-[#2F5D46]">{masteredCount}語</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#F5F0E6] border border-[#E5DEC9]">
                <div className="text-[10px] text-[#6B635B]">最高連勝</div>
                <div className="font-mono font-bold text-[#B83B2A]">{gameStats.bestKarutaCombo}連鎖</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowRankUpCelebration(false)}
              className="w-full min-h-[44px] py-2.5 rounded-xl bg-[#1F1B18] hover:bg-[#322C27] text-[#FCF9F2] text-xs font-bold cursor-pointer"
            >
              精進を続ける
            </button>
          </div>
        </div>
      )}

      {/* Main Home Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 sm:py-8 flex flex-col gap-6 sm:gap-7">
        {/* Optional System Notice Banner */}
        {settings.systemNotice && (
          <div className="w-full rpg-frame rounded-xl px-4 py-2.5 flex items-center justify-center gap-2 text-xs text-[#8C2A1C] animate-wa-rise">
            <Sparkles className="w-3.5 h-3.5 text-[#B83B2A] shrink-0" />
            <span className="font-medium">{settings.systemNotice}</span>
          </div>
        )}

        {/* ==================== 0. CALM JAPANESE LEARNER SUMMARY STRIP ==================== */}
        <section
          aria-label="学習状況サマリー"
          className="rpg-status-hud rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 relative overflow-hidden animate-wa-rise"
        >
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              <RpgMonSeal kanji={rankInfo.sealText} tier="crimson" size="md" />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono tabular-nums text-[#8C2A1C] dark:text-[#F38E98]">
                  <span className="font-mincho font-bold">
                    Lv.{rankInfo.level} {rankInfo.title}
                  </span>
                  <span aria-hidden="true" className="text-[#9E9382]">·</span>
                  <span className="text-[#5C544B] dark:text-[#C2B8AA]">連続 {profile.streakDays}日</span>
                  <span aria-hidden="true" className="text-[#9E9382]">·</span>
                  <span className="text-[#5C544B] dark:text-[#C2B8AA]">{codexSummary.codexTitle}</span>
                </div>
                <div className="flex items-baseline gap-2.5 flex-wrap">
                  <button
                    type="button"
                    onClick={onOpenNickname}
                    className="font-mincho text-lg sm:text-xl font-bold text-[#1F1B18] dark:text-[#F4EFE6] hover:text-[#B83B2A] dark:hover:text-[#F38E98] transition-colors cursor-pointer truncate"
                    title="雅号を変更"
                  >
                    {profile.nickname || '名もなき古文の旅人'}
                  </button>
                  <span className="text-xs text-[#5C544B] dark:text-[#C2B8AA] font-mono tabular-nums">
                    本日 {todayWordsCount}/{settings.dailyWordGoal || 20}語
                  </span>
                </div>
                <div className="flex items-center gap-2.5 pt-0.5">
                  <div className="w-32 sm:w-44 h-1.5 rounded-full rpg-exp-track overflow-hidden">
                    <div
                      className="h-full rpg-exp-fill transition-all duration-700"
                      style={{ width: `${rankInfo.progressPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono tabular-nums text-[#6B635B] dark:text-[#B5AAA0]">
                    次の段位まで {100 - rankInfo.progressPct}%
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3">
              <div className="flex items-center divide-x divide-[#E5DEC9] dark:divide-[#352E27] text-center">
                <div className="px-3 py-0.5">
                  <div className="text-[10px] text-[#6B635B] dark:text-[#B5AAA0]">秘録図鑑</div>
                  <div className="font-mono text-xs sm:text-sm font-bold text-[#1F1B18] dark:text-[#F4EFE6] tabular-nums">
                    {codexSummary.discoveredCount}/{codexSummary.totalWords}
                  </div>
                </div>
                <div className="px-3 py-0.5">
                  <div className="text-[10px] text-[#6B635B] dark:text-[#B5AAA0]">習得語数</div>
                  <div className="font-mono text-xs sm:text-sm font-bold text-[#2F5D46] dark:text-[#86EFAC] tabular-nums">
                    {masteredCount}語
                  </div>
                </div>
                <div className="px-3 py-0.5">
                  <div className="text-[10px] text-[#6B635B] dark:text-[#B5AAA0]">最高連鎖</div>
                  <div className="font-mono text-xs sm:text-sm font-bold text-[#B83B2A] dark:text-[#FCA5A5] tabular-nums">
                    {gameStats.bestKarutaCombo}連
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onOpenWordbook}
                className="rpg-btn-wood min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5 text-[#8C2A1C] dark:text-[#F38E98]" />
                <span>単語図鑑 ({codexSummary.completionPct}%)</span>
              </button>
            </div>
          </div>
        </section>

        {/* ==================== 1. CLEAN SEASONAL HERO ==================== */}
        <section
          aria-label="ことのは時計のご案内"
          className="relative rounded-3xl overflow-hidden rpg-frame wa-season-hero animate-wa-rise"
        >
          {!heroImgError && (
            <img
              key={theme.season}
              src={SEASON_HERO_IMAGES[theme.season]}
              alt={seasonMeta.heroAlt}
              referrerPolicy="no-referrer"
              onError={() => setHeroImgError(true)}
              className="absolute inset-0 w-full h-full object-cover object-right opacity-95 dark:opacity-38 select-none pointer-events-none transition-opacity duration-500"
            />
          )}

          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background: isDark
                ? 'linear-gradient(90deg, var(--wa-hero-from) 0%, color-mix(in srgb, var(--wa-hero-via) 88%, transparent) 55%, color-mix(in srgb, var(--wa-hero-to) 32%, transparent) 100%)'
                : 'linear-gradient(90deg, var(--wa-hero-from) 0%, color-mix(in srgb, var(--wa-hero-via) 86%, transparent) 52%, color-mix(in srgb, var(--wa-hero-to) 16%, transparent) 100%)',
            }}
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 sm:hidden pointer-events-none"
            style={{
              background:
                'linear-gradient(0deg, color-mix(in srgb, var(--wa-hero-from) 88%, transparent) 0%, transparent 65%)',
            }}
            aria-hidden="true"
          />

          <div className="relative z-10 px-6 py-8 sm:px-10 sm:py-12 lg:px-12 lg:py-14 max-w-2xl space-y-5">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2 text-xs font-mincho font-bold tracking-[0.22em] text-[#8C2A1C]">
                <SeasonalMotifSvg
                  season={theme.season}
                  kind="blossom"
                  className="w-5 h-5"
                  color={isDark ? seasonMeta.accentDark : seasonMeta.accentLight}
                />
                <span>{seasonMeta.heroBadge}</span>
              </div>
              <div className="md:hidden">
                <ThemeSwitcherBar compact />
              </div>
            </div>

            <div className="text-[11px] font-mincho text-[#5C544B] dark:text-[#C2B8AA]">
              {timeMoodMeta.poeticLabel} · {timeMoodMeta.greeting}
            </div>

            <h1 className="font-mincho text-[clamp(1.9rem,3.8vw,3.1rem)] font-bold text-[#1F1B18] leading-[1.18] tracking-tight [text-wrap:balance]">
              {seasonMeta.heroTitlePrefix}
              <br className="sm:hidden" />
              古文単語の稽古場。
            </h1>

            <p className="text-xs sm:text-sm lg:text-[15px] text-[#3F3831] dark:text-[#D4CBB8] leading-relaxed font-medium max-w-xl">
              リズムタイマー、道場・かるた、百人一首、漢文・助動詞まで。落ち着いた和紙の紙面で古文を身につける学習場です。
            </p>

            {/* Streamlined Primary Navigation CTAs */}
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onOpenConsole}
                className="rpg-btn-primary min-h-[44px] px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                <span className="font-mincho tracking-wider">タイマー稽古台へ</span>
              </button>

              <button
                type="button"
                onClick={() => onStartTodayReview10('timer')}
                disabled={totalWords === 0}
                className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1E3F5A] hover:bg-[#163046] disabled:opacity-45 text-[#FCF9F2] border border-[#142B3E] text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer shadow-xs whitespace-nowrap transition-colors"
              >
                <CalendarCheck className="w-4 h-4 shrink-0" />
                <span>今日の復習10語</span>
                {memorySummary.dueWords.length > 0 && (
                  <span className="text-[11px] font-mono text-[#BFDBFE]">
                    ({memorySummary.dueWords.length})
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => onStartDojo('select')}
                className="rpg-btn-wood min-h-[44px] px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Zap className="w-4 h-4 text-[#B46914]" />
                <span>ゲーム道場・寿司打</span>
              </button>
            </div>

            {onApplyWordSet && (
              <div className="pt-1">
                <WordSetQuickBar
                  allWords={words}
                  currentRangeStart={settings.rangeStart}
                  currentRangeEnd={settings.rangeEnd}
                  activeWordSetId={activeWordSetId}
                  onApplyWordSet={onApplyWordSet}
                  compact
                  allowCreate
                  showLaunchActions
                  title="マイ単語セット（ボタンひとつで開始）"
                />
              </div>
            )}
          </div>
        </section>

        {/* ==================== 2. TODAY REMINDER & MASTERY HEATMAP ==================== */}
        <MasteryHeatmapCard
          chapters={chapterSummaries}
          dueCount={memorySummary.dueWords.length}
          todayWordsCount={todayWordsCount}
          dailyGoal={settings.dailyWordGoal || 20}
          streakDays={profile.streakDays}
          reminderNotificationEnabled={Boolean(settings.reminderNotificationEnabled)}
          onChangeDailyGoal={goal => onUpdateDailyGoal?.(goal)}
          onToggleReminderNotification={() => onToggleReminderNotification?.()}
          onStartTodayReview10={onStartTodayReview10}
          onStartFocusWords={ids =>
            onStartFocusWords ? onStartFocusWords(ids) : onStartTodayReview10('timer')
          }
          onStartDojoWithWords={(ids, m) =>
            onStartDojoWithWords ? onStartDojoWithWords(ids, m) : onStartDojo(m)
          }
        />

        {/* ==================== 3. SEVEN-CHAPTER CASTLE SCROLL DIORAMA ==================== */}
        <CastleGrowthScroll
          chapters={chapterSummaries}
          streakDays={profile.streakDays}
          timeMood={activeTimeMood}
          onStartWordsTimer={ids =>
            onStartFocusWords ? onStartFocusWords(ids) : onStartTodayReview10('timer')
          }
          onStartWordsDojo={(ids, m) =>
            onStartDojoWithWords ? onStartDojoWithWords(ids, m) : onStartDojo(m)
          }
          onOpenWordbook={onOpenWordbook}
        />

        {/* ==================== 5. CLEAR DESTINATION DIRECTORY ==================== */}
        <section id="site-features" className="space-y-5 animate-wa-rise" style={{ animationDelay: '120ms' }}>
          <RpgCrestDivider label="学習案内 · 目的別の稽古場と書庫" />

          <div className="flex items-center justify-between gap-2 px-1 flex-wrap">
            <h2 className="font-mincho text-base sm:text-lg font-bold text-[#1F1B18]">
              どこで学ぶ？（目的別メニュー）
            </h2>
            <div className="flex items-center gap-3 text-xs">
              {hasCustomSheetUrl && onSyncSheet && (
                <button
                  type="button"
                  onClick={onSyncSheet}
                  disabled={isSyncingSheet}
                  className="flex items-center gap-1 text-[#2F5D46] hover:underline cursor-pointer"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${isSyncingSheet ? 'animate-spin' : ''}`} />
                  <span>{isSyncingSheet ? '同期中' : `最新同期（${totalWords}語）`}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onOpenSettings('display')}
                className="flex items-center gap-1 text-[#5C544B] hover:text-[#1F1B18] cursor-pointer"
              >
                <Settings className="w-3.5 h-3.5" />
                <span>詳細設定</span>
              </button>
            </div>
          </div>

          {/* Group 1: 古文単語の稽古・テスト */}
          <div className="space-y-2.5">
            <div className="text-xs font-mincho font-bold text-[#8C2A1C] px-1">
              古文単語を覚える・試す
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  id: 'timer',
                  icon: Clock,
                  title: '韻律タイマー稽古台',
                  desc: '範囲と持ち時間を決めて反復暗記。太字意味限定モードにも対応。',
                  action: '稽古台へ',
                  accent: 'text-[#B83B2A] dark:text-[#F38E98]',
                  onClick: onOpenConsole,
                },
                {
                  id: 'test',
                  icon: FileCheck2,
                  title: '本格確認テスト',
                  desc: '古→現／現→古・記述や四択で落ち着いて実力を測定。',
                  action: 'テストへ',
                  accent: 'text-[#1E3F5A] dark:text-[#93C5FD]',
                  onClick: onOpenTest,
                },
                {
                  id: 'dojo',
                  icon: Trophy,
                  title: 'ゲーム道場・寿司打',
                  desc: '古文寿司打・文脈クイズ・かるた等で楽しく定着。',
                  action: '道場へ',
                  accent: 'text-[#B46914] dark:text-[#FDE68A]',
                  onClick: () => onStartDojo('select'),
                },
                {
                  id: 'wordbook',
                  icon: BookOpen,
                  title: '古文単語図鑑',
                  desc: '全単語を一覧・カードで検索、タップで全画面の詳細解説へ。',
                  action: '単語帳へ',
                  accent: 'text-[#2F5D46] dark:text-[#86EFAC]',
                  onClick: onOpenWordbook,
                },
              ].map(card => {
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={card.onClick}
                    className="rpg-quest-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1.5 relative z-10">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-8 h-8 rounded-lg bg-[#F5F0E6] dark:bg-[#26201B] border border-[#E5DEC9] dark:border-[#3A322A] flex items-center justify-center shrink-0 ${card.accent}`}>
                          <CardIcon className="w-4 h-4" />
                        </span>
                        <h3 className="font-mincho font-bold text-sm text-[#1F1B18] dark:text-[#F4EFE6]">
                          {card.title}
                        </h3>
                      </div>
                      <p className="text-xs text-[#5C544B] dark:text-[#C2B8AA] leading-relaxed">{card.desc}</p>
                    </div>
                    <div className="flex items-center justify-end text-xs font-semibold text-[#8C2A1C] dark:text-[#F38E98] gap-0.5 pt-2 border-t border-[#EFE8D8] dark:border-[#332C26] relative z-10">
                      <span>{card.action}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Group 2: 百人一首・漢文・助動詞・学習分析 */}
          <div className="space-y-2.5">
            <div className="text-xs font-mincho font-bold text-[#1E3F5A] dark:text-[#93C5FD] px-1">
              百人一首・漢文・助動詞・学習記録
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                {
                  id: 'hyakunin',
                  icon: Flower2,
                  title: '百人一首（全100首）',
                  desc: '全首の単語分解・現代語訳に加え、作者クイズや競技かるたを搭載。',
                  action: '百人一首へ',
                  accent: 'text-[#B83B2A] dark:text-[#F38E98]',
                  onClick: onOpenHyakunin || onOpenWordbook,
                },
                {
                  id: 'kanbun',
                  icon: Compass,
                  title: '漢文（句法・置き字）',
                  desc: '縦書き訓点付きの句法一覧・置き字表とスプレッドシート連携。',
                  action: '漢文表へ',
                  accent: 'text-[#2F5D46] dark:text-[#86EFAC]',
                  onClick: onOpenKanbun || onOpenJodoshi,
                },
                {
                  id: 'jodoshi',
                  icon: ScrollText,
                  title: '助動詞（縦書き・道場）',
                  desc: '全28種の助動詞を赤シート対応の縦書き活用表と識別道場で整理。',
                  action: '助動詞へ',
                  accent: 'text-[#7A3540] dark:text-[#F5B0B8]',
                  onClick: onOpenJodoshi,
                },
                {
                  id: 'analytics',
                  icon: BarChart3,
                  title: '学習分析・7日記録',
                  desc: '学習時間と正答率の推移、忘却曲線の復習傾向を確認。',
                  action: '分析室へ',
                  accent: 'text-[#1E3F5A] dark:text-[#93C5FD]',
                  onClick: onOpenAnalytics,
                },
              ].map(card => {
                const CardIcon = card.icon;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={card.onClick}
                    className="rpg-quest-card rounded-2xl p-4 text-left flex flex-col justify-between gap-3 cursor-pointer"
                  >
                    <div className="space-y-1.5 relative z-10">
                      <div className="flex items-center gap-2.5">
                        <span className={`w-8 h-8 rounded-lg bg-[#F5F0E6] dark:bg-[#26201B] border border-[#E5DEC9] dark:border-[#3A322A] flex items-center justify-center shrink-0 ${card.accent}`}>
                          <CardIcon className="w-4 h-4" />
                        </span>
                        <h3 className="font-mincho font-bold text-sm text-[#1F1B18] dark:text-[#F4EFE6]">
                          {card.title}
                        </h3>
                      </div>
                      <p className="text-xs text-[#5C544B] dark:text-[#C2B8AA] leading-relaxed">{card.desc}</p>
                    </div>
                    <div className="flex items-center justify-end text-xs font-semibold text-[#8C2A1C] dark:text-[#F38E98] gap-0.5 pt-2 border-t border-[#EFE8D8] dark:border-[#332C26] relative z-10">
                      <span>{card.action}</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* Quick Secondary Action Links (Exam Mode, History, Settings, Admin Editor) */}
        <section className="flex flex-wrap items-center justify-center gap-2.5 pt-1 animate-wa-rise" style={{ animationDelay: '160ms' }}>
          <button
            type="button"
            onClick={onStartExamTimer}
            disabled={boldWordsCount === 0}
            className="rpg-btn-wood min-h-[42px] px-4 py-2 rounded-xl disabled:opacity-45 text-xs font-semibold text-[#8C2A1C] flex items-center gap-2 cursor-pointer"
          >
            <Target className="w-4 h-4 text-[#B83B2A]" />
            <span>試験直前（太字限定 {boldWordsCount}語）</span>
          </button>

          <button
            type="button"
            onClick={onOpenHistory}
            className="rpg-btn-wood min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Award className="w-4 h-4 text-[#B83B2A]" />
            <span>朱印帳・学習履歴を見る</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenSettings('display')}
            className="rpg-btn-wood min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer"
          >
            <Settings className="w-4 h-4 text-[#5C544B]" />
            <span>タイマー・表示設定</span>
          </button>

          <button
            type="button"
            onClick={onOpenAdmin}
            className={`rpg-btn-wood min-h-[42px] px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 cursor-pointer ${
              adminUnlocked ? 'text-[#B83B2A]' : 'text-[#5C544B]'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span>{adminUnlocked ? '編集者専用ページ' : '管理者・編集者'}</span>
          </button>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="w-full border-t border-[#D4CBB8] bg-[#FCF9F2]/80 mt-4 pb-20 md:pb-0">
        <div className="w-full wagara-divider" aria-hidden="true" />
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-3 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#6B635B]">
          <div className="hidden sm:flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EFE8D8] border border-[#CFC5B0] text-[#1F1B18] font-mono">Space</kbd>
              <span>タイマー開始</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EFE8D8] border border-[#CFC5B0] text-[#1F1B18] font-mono">W</kbd>
              <span>単語帳</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EFE8D8] border border-[#CFC5B0] text-[#1F1B18] font-mono">H</kbd>
              <span>履歴</span>
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 rounded bg-[#EFE8D8] border border-[#CFC5B0] text-[#1F1B18] font-mono">S</kbd>
              <span>設定</span>
            </span>
          </div>
          <div className="flex items-center gap-2">
            <SiteLogo className="w-5 h-5" />
            <span className="text-[11px]">第1〜7章（No.1〜380）｜ ことのは時計 古文単語学習</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
