import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Filter,
  Grid3x3,
  HelpCircle,
  LayoutGrid,
  List,
  RefreshCw,
  Search,
  Sparkles,
  Star,
  Swords,
  UserCheck,
  X,
} from 'lucide-react';
import {
  HYAKUNIN_ISSHU_POEMS,
  HyakuninMorpheme,
  HyakuninPoem,
  HyakuninProgress,
  HyakuninSeasonTag,
  loadHyakuninProgress,
  toggleHyakuninFavorite,
  toggleHyakuninMastered,
} from '../data/hyakuninIsshuData';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { SiteLogo } from './SiteLogo';
import { HyakuninKarutaGame } from './HyakuninKarutaGame';
import { playCardFlipSound, playQuizBubuuSound, playQuizPinponSound } from '../utils/audio';

interface HyakuninIsshuScreenProps {
  poems?: HyakuninPoem[];
  isSyncingHyakunin?: boolean;
  onSyncHyakunin?: () => void;
  onBackToHome: () => void;
  onOpenWordbook: () => void;
  onOpenKanbun?: () => void;
  soundEnabled?: boolean;
  soundVolume?: number;
}

type HyakuninTab = 'browse' | 'quiz' | 'karuta';
type HyakuninQuizMode = 'shimo' | 'author' | 'mixed';
type HyakuninDensityMode = 'detailed' | 'compact' | 'list';
type KimarijiLenFilter = 'all' | '1' | '2' | '3' | '4+';

const DENSITY_STORAGE_KEY = 'kobuntimer_hyakunin_density_v1';

function formatPosGrammar(tk: HyakuninMorpheme): string {
  const parts = [tk.pos];
  if (tk.conjType) parts.push(tk.conjType);
  if (tk.conjForm) parts.push(tk.conjForm);
  return parts.join('・');
}

interface TokenVisualStyle {
  groupLabel: string;
  cardClass: string;
  badgeClass: string;
  accentTextClass: string;
  dotClass: string;
}

const TOKEN_POS_LEGEND = [
  { label: '名詞・代名詞', dotClass: 'bg-[#1E3F5A]' },
  { label: '動詞・形容詞・形容動詞', dotClass: 'bg-[#B83B2A]' },
  { label: '助動詞', dotClass: 'bg-[#7A3540]' },
  { label: '助詞', dotClass: 'bg-[#B46914]' },
  { label: '副詞・連体詞・枕詞など', dotClass: 'bg-[#2F5D46]' },
] as const;

function getTokenVisualStyle(pos: string): TokenVisualStyle {
  if (pos.includes('助動詞')) {
    return {
      groupLabel: '助動詞',
      cardClass:
        'bg-[#FAF1F3] dark:bg-[#2B1A1F] border-[#7A3540]/35 dark:border-[#9E5B63]/45',
      badgeClass: 'bg-[#7A3540] text-[#FCF9F2]',
      accentTextClass: 'text-[#7A3540] dark:text-[#F5B0B8]',
      dotClass: 'bg-[#7A3540]',
    };
  }
  if (pos.includes('助詞')) {
    return {
      groupLabel: '助詞',
      cardClass:
        'bg-[#FEF8EC] dark:bg-[#2A2013] border-[#B46914]/35 dark:border-[#D97706]/45',
      badgeClass: 'bg-[#B46914] text-[#FCF9F2]',
      accentTextClass: 'text-[#92400E] dark:text-[#FDE68A]',
      dotClass: 'bg-[#B46914]',
    };
  }
  if (pos.includes('動詞') || pos.includes('形容')) {
    return {
      groupLabel: '用言',
      cardClass:
        'bg-[#FDF2F0] dark:bg-[#2E1917] border-[#B83B2A]/35 dark:border-[#E06C5D]/45',
      badgeClass: 'bg-[#B83B2A] text-[#FCF9F2]',
      accentTextClass: 'text-[#B83B2A] dark:text-[#FCA5A5]',
      dotClass: 'bg-[#B83B2A]',
    };
  }
  if (pos.includes('名詞') || pos.includes('代名詞') || pos.includes('固有名')) {
    return {
      groupLabel: '体言',
      cardClass:
        'bg-[#F0F4F8] dark:bg-[#17232E] border-[#1E3F5A]/35 dark:border-[#60A5FA]/35',
      badgeClass: 'bg-[#1E3F5A] text-[#FCF9F2]',
      accentTextClass: 'text-[#1E3F5A] dark:text-[#93C5FD]',
      dotClass: 'bg-[#1E3F5A]',
    };
  }
  return {
    groupLabel: '修飾・他',
    cardClass:
      'bg-[#EEF6F1] dark:bg-[#15281F] border-[#2F5D46]/35 dark:border-[#4ADE80]/35',
    badgeClass: 'bg-[#2F5D46] text-[#FCF9F2]',
    accentTextClass: 'text-[#2F5D46] dark:text-[#86EFAC]',
    dotClass: 'bg-[#2F5D46]',
  };
}

function computeKamiSplitIndex(kamiNoKu: string, tokens: HyakuninMorpheme[]): number {
  const kamiNormalized = kamiNoKu.replace(/\s+/g, '');
  let acc = '';
  for (let i = 0; i < tokens.length; i++) {
    acc += tokens[i].surface.replace(/\s+/g, '');
    if (acc.length >= kamiNormalized.length) {
      return i + 1;
    }
  }
  return Math.ceil(tokens.length * 0.6);
}

export const HyakuninIsshuScreen: React.FC<HyakuninIsshuScreenProps> = ({
  poems,
  isSyncingHyakunin = false,
  onSyncHyakunin,
  onBackToHome,
  onOpenWordbook,
  onOpenKanbun,
  soundEnabled = true,
  soundVolume = 0.7,
}) => {
  const activePoems = poems && poems.length > 0 ? poems : HYAKUNIN_ISSHU_POEMS;
  const [activeTab, setActiveTab] = useState<HyakuninTab>('browse');
  const [densityMode, setDensityMode] = useState<HyakuninDensityMode>(() => {
    try {
      const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
      if (saved === 'detailed' || saved === 'compact' || saved === 'list') return saved;
    } catch {
      // ignore
    }
    return 'detailed';
  });
  const [showFilterBar, setShowFilterBar] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [seasonFilter, setSeasonFilter] = useState<'all' | HyakuninSeasonTag>('all');
  const [kimarijiFilter, setKimarijiFilter] = useState<KimarijiLenFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'mastered' | 'unmastered' | 'favorite'>(
    'all'
  );
  const [redSheetMode, setRedSheetMode] = useState(false);
  const [revealedCardIds, setRevealedCardIds] = useState<Set<number>>(new Set());
  const [revealedTokens, setRevealedTokens] = useState<Set<number>>(new Set());
  const [selectedTokenIdx, setSelectedTokenIdx] = useState<number | null>(null);
  const [detailPoemId, setDetailPoemId] = useState<number | null>(null);
  const [progress, setProgress] = useState<HyakuninProgress>(() => loadHyakuninProgress());

  // Quiz state (下の句 / 作者 / ミックス)
  const [quizMode, setQuizMode] = useState<HyakuninQuizMode>('shimo');
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [quizAnswered, setQuizAnswered] = useState<number | null>(null);
  const [quizSeed, setQuizSeed] = useState(1);

  const handleChangeDensity = (next: HyakuninDensityMode) => {
    setDensityMode(next);
    try {
      localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const filteredPoems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activePoems.filter(p => {
      if (seasonFilter !== 'all' && p.seasonTag !== seasonFilter) return false;
      if (kimarijiFilter === '1' && p.kimariji.length !== 1) return false;
      if (kimarijiFilter === '2' && p.kimariji.length !== 2) return false;
      if (kimarijiFilter === '3' && p.kimariji.length !== 3) return false;
      if (kimarijiFilter === '4+' && p.kimariji.length < 4) return false;
      if (statusFilter === 'mastered' && !progress.masteredIds.includes(p.id)) return false;
      if (statusFilter === 'unmastered' && progress.masteredIds.includes(p.id)) return false;
      if (statusFilter === 'favorite' && !progress.favoriteIds.includes(p.id)) return false;

      if (!q) return true;
      return (
        String(p.id) === q ||
        p.kamiNoKu.toLowerCase().includes(q) ||
        p.shimoNoKu.toLowerCase().includes(q) ||
        p.reading.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.kimariji.toLowerCase().includes(q) ||
        p.modernTranslation.toLowerCase().includes(q)
      );
    });
  }, [activePoems, searchQuery, seasonFilter, kimarijiFilter, statusFilter, progress]);

  const detailPoem: HyakuninPoem | null = useMemo(() => {
    if (detailPoemId === null) return null;
    return activePoems.find(p => p.id === detailPoemId) || null;
  }, [activePoems, detailPoemId]);

  const openDetailPoem = (id: number) => {
    setDetailPoemId(id);
    setRevealedTokens(new Set());
    setSelectedTokenIdx(null);
    if (soundEnabled) {
      playCardFlipSound(Math.min(0.6, soundVolume));
    }
  };

  const handlePrevModalPoem = () => {
    if (!detailPoem || filteredPoems.length === 0) return;
    const idx = filteredPoems.findIndex(p => p.id === detailPoem.id);
    const prevIdx = idx > 0 ? idx - 1 : filteredPoems.length - 1;
    openDetailPoem(filteredPoems[prevIdx].id);
  };

  const handleNextModalPoem = () => {
    if (!detailPoem || filteredPoems.length === 0) return;
    const idx = filteredPoems.findIndex(p => p.id === detailPoem.id);
    const nextIdx = idx >= 0 && idx < filteredPoems.length - 1 ? idx + 1 : 0;
    openDetailPoem(filteredPoems[nextIdx].id);
  };

  useEffect(() => {
    if (detailPoemId === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setDetailPoemId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailPoemId]);

  const toggleCardReveal = (id: number) => {
    setRevealedCardIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleTokenPeek = (idx: number) => {
    setSelectedTokenIdx(prev => (prev === idx ? null : idx));
    if (!redSheetMode) return;
    setRevealedTokens(prev => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleToggleMastered = (id: number) => {
    setProgress(toggleHyakuninMastered(id));
  };

  const handleToggleFavorite = (id: number) => {
    setProgress(toggleHyakuninFavorite(id));
  };

  // Quiz pool (10 shuffled questions supporting 下の句, 作者, or ミックス)
  const quizQuestions = useMemo(() => {
    const source = filteredPoems.length >= 4 ? filteredPoems : activePoems;
    const shuffled = [...source].sort((a, b) => {
      const ha = ((a.id * 37 + quizSeed * 13) % 101) - ((b.id * 37 + quizSeed * 13) % 101);
      return ha;
    });
    const picks = shuffled.slice(0, Math.min(10, shuffled.length));
    return picks.map((target, idx) => {
      const questionType: 'shimo' | 'author' =
        quizMode === 'mixed' ? (idx % 2 === 0 ? 'shimo' : 'author') : quizMode;

      const candidatePool = activePoems
        .filter(p =>
          questionType === 'author'
            ? p.id !== target.id && p.author.trim() !== target.author.trim()
            : p.id !== target.id
        )
        .sort(
          (a, b) =>
            ((a.id * 19 + target.id + quizSeed) % 97) - ((b.id * 19 + target.id + quizSeed) % 97)
        );

      const others: HyakuninPoem[] = [];
      const seenAuthors = new Set<string>([target.author.trim()]);
      for (const cand of candidatePool) {
        if (questionType === 'author') {
          const authKey = cand.author.trim();
          if (seenAuthors.has(authKey)) continue;
          seenAuthors.add(authKey);
        }
        others.push(cand);
        if (others.length >= 3) break;
      }

      const options = [target, ...others].sort(
        (a, b) => ((a.id * 29 + quizSeed) % 17) - ((b.id * 29 + quizSeed) % 17)
      );
      return { target, options, questionType };
    });
  }, [activePoems, filteredPoems, quizSeed, quizMode]);

  const currentQuiz = quizQuestions[quizIndex] || quizQuestions[0];

  const handleChangeQuizMode = (nextMode: HyakuninQuizMode) => {
    setQuizMode(nextMode);
    setQuizIndex(0);
    setQuizScore(0);
    setQuizAnswered(null);
    setQuizSeed(s => s + 1);
  };

  const handleAnswerQuiz = (chosenId: number) => {
    if (quizAnswered !== null || !currentQuiz) return;
    setQuizAnswered(chosenId);
    if (chosenId === currentQuiz.target.id) {
      setQuizScore(s => s + 1);
      if (soundEnabled) playQuizPinponSound(soundVolume);
    } else {
      if (soundEnabled) playQuizBubuuSound(soundVolume);
    }
  };

  const handleNextQuiz = () => {
    if (quizIndex + 1 < quizQuestions.length) {
      setQuizIndex(i => i + 1);
      setQuizAnswered(null);
    } else {
      setQuizSeed(s => s + 1);
      setQuizIndex(0);
      setQuizScore(0);
      setQuizAnswered(null);
    }
  };

  const masteredPercentage = Math.round(
    (progress.masteredIds.length / Math.max(1, activePoems.length)) * 100
  );
  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    seasonFilter !== 'all' ||
    kimarijiFilter !== 'all' ||
    statusFilter !== 'all';

  const densityOptions: Array<{
    id: HyakuninDensityMode;
    label: string;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'detailed', label: '詳細', hint: '歌・決まり字・修辞・現代語訳を表示', icon: LayoutGrid },
    { id: 'compact', label: '標準', hint: '歌・作者・決まり字のみ簡潔表示', icon: Grid3x3 },
    { id: 'list', label: '一覧', hint: '1行形式で100首を一覧表示', icon: List },
  ];

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col select-none relative z-10 pb-20 md:pb-6">
      {/* Header matching WordbookScreen */}
      <header className="sticky top-0 z-30 rpg-header-bar backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg rpg-btn-wood flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">ホーム</span>
            </button>
            <SiteLogo className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h1 className="font-mincho text-base sm:text-xl font-bold text-[#1F1B18] truncate">
                  小倉百人一首
                </h1>
                <span className="text-[11px] font-mono tabular-nums text-[#6B635B] shrink-0">
                  {progress.masteredIds.length}/{activePoems.length}習得
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:block">
              <ThemeSwitcherBar compact />
            </div>

            {onSyncHyakunin && (
              <button
                type="button"
                onClick={onSyncHyakunin}
                disabled={isSyncingHyakunin}
                className="min-h-[40px] min-w-[40px] sm:min-w-0 px-2.5 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#2F5D46] flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap disabled:opacity-50"
                title="スプレッドシートから百人一首を最新化"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingHyakunin ? 'animate-spin' : ''}`} />
                <span className="hidden xl:inline">同期</span>
              </button>
            )}

            {onOpenKanbun && (
              <button
                type="button"
                onClick={onOpenKanbun}
                className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#5C544B] hidden sm:flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <span>漢文へ</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenWordbook}
              className="min-h-[40px] px-2.5 py-1.5 rounded-lg border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-xs font-semibold text-[#1E3F5A] hidden sm:flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              <span>単語図鑑</span>
            </button>

            <button
              type="button"
              onClick={() => setShowFilterBar(s => !s)}
              className={`min-h-[40px] min-w-[40px] sm:min-w-0 p-2 sm:px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                showFilterBar || hasActiveFilters
                  ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
              title="検索・主題・決まり字で絞り込む"
              aria-expanded={showFilterBar}
            >
              <Filter className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">絞り込み</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRedSheetMode(r => !r);
                setRevealedCardIds(new Set());
                setRevealedTokens(new Set());
              }}
              className={`min-h-[40px] min-w-[40px] sm:min-w-0 flex items-center justify-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-lg text-xs font-semibold transition-colors border cursor-pointer whitespace-nowrap ${
                redSheetMode
                  ? 'bg-[#FDF2F0] border-[#B83B2A] text-[#B83B2A]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
              title="赤シート（現代語訳・下の句・品詞解説を隠す）"
            >
              {redSheetMode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              <span className="hidden sm:inline">赤シート</span>
            </button>
          </div>
        </div>

        {/* Collapsible Search & Filter Panel (matching WordbookScreen) */}
        {showFilterBar && (
          <div className="max-w-6xl mx-auto mt-2.5 pt-2.5 border-t border-[#E5DEC9] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2">
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="歌番号・歌詞・作者・決まり字・訳で検索..."
                className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg pl-9 pr-8 text-xs sm:text-sm text-[#1F1B18] placeholder-[#8C8378] focus:outline-none focus:border-[#1E3F5A]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B635B] hover:text-[#1F1B18] cursor-pointer"
                  aria-label="検索をクリア"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <select
                aria-label="主題・季節"
                value={seasonFilter}
                onChange={e => setSeasonFilter(e.target.value as 'all' | HyakuninSeasonTag)}
                className="h-9 px-2.5 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0] font-semibold text-[#1F1B18]"
              >
                <option value="all">全主題（{activePoems.length}首）</option>
                <option value="春">春</option>
                <option value="夏">夏</option>
                <option value="秋">秋</option>
                <option value="冬">冬</option>
                <option value="恋">恋</option>
                <option value="雑">雑・羈旅</option>
              </select>

              <select
                aria-label="決まり字の文字数"
                value={kimarijiFilter}
                onChange={e => setKimarijiFilter(e.target.value as KimarijiLenFilter)}
                className="h-9 px-2.5 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0] font-semibold text-[#1F1B18]"
              >
                <option value="all">決まり字：すべて</option>
                <option value="1">1字決まり（むすめふさほせ）</option>
                <option value="2">2字決まり</option>
                <option value="3">3字決まり</option>
                <option value="4+">4字〜6字決まり</option>
              </select>

              <select
                aria-label="習得状況"
                value={statusFilter}
                onChange={e =>
                  setStatusFilter(
                    e.target.value as 'all' | 'mastered' | 'unmastered' | 'favorite'
                  )
                }
                className="h-9 px-2.5 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0] font-semibold text-[#1F1B18]"
              >
                <option value="all">すべて表示</option>
                <option value="unmastered">未習得のみ</option>
                <option value="mastered">習得済みのみ</option>
                <option value="favorite">お気に入り ({progress.favoriteIds.length})</option>
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSeasonFilter('all');
                    setKimarijiFilter('all');
                    setStatusFilter('all');
                  }}
                  className="h-9 px-2.5 rounded-lg border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#5C544B] font-medium cursor-pointer"
                >
                  解除
                </button>
              )}
            </div>
          </div>
        )}

        {/* Toolbar Strip matching WordbookScreen (Mode Switch + Density Switcher + Mastery) */}
        <div className="max-w-6xl mx-auto mt-2.5 pt-2.5 border-t border-[#E5DEC9] flex flex-wrap items-center justify-between text-xs text-[#5C544B] gap-2.5">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Tab Switcher: Browse Grid / Quiz / Karuta Match */}
            <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0]">
              <button
                type="button"
                onClick={() => setActiveTab('browse')}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'browse'
                    ? 'bg-[#FCF9F2] text-[#1F1B18] shadow-xs'
                    : 'text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                全{activePoems.length}首・品詞分解
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('quiz')}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'quiz'
                    ? 'bg-[#B83B2A] text-[#FCF9F2] shadow-xs'
                    : 'text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                <span>下の句・作者クイズ</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('karuta')}
                className={`min-h-[30px] px-2.5 py-1 rounded-md text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  activeTab === 'karuta'
                    ? 'bg-[#2F5D46] text-[#FCF9F2] shadow-xs'
                    : 'text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                <Swords className="w-3 h-3" />
                <span>かるた対局</span>
              </button>
            </div>

            {activeTab === 'browse' && (
              <div
                className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0]"
                role="group"
                aria-label="表示密度の切り替え"
              >
                {densityOptions.map(opt => {
                  const Icon = opt.icon;
                  const active = densityMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChangeDensity(opt.id)}
                      title={opt.hint}
                      className={`min-h-[30px] px-2 sm:px-2.5 py-1 rounded-md text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#FCF9F2] text-[#1F1B18] font-bold shadow-xs'
                          : 'text-[#5C544B] hover:text-[#1F1B18]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5 shrink-0" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline">習得率</span>
              <div className="w-16 sm:w-20 h-1.5 bg-[#EFE8D8] rounded-full overflow-hidden">
                <div
                  style={{ width: `${masteredPercentage}%` }}
                  className="h-full bg-[#2F5D46] transition-all duration-300"
                />
              </div>
              <span className="font-mono tabular-nums text-[#2F5D46] font-semibold">
                {masteredPercentage}%
              </span>
            </div>
            <span className="text-[#B8AFA0]" aria-hidden="true">
              ｜
            </span>
            <span className="font-mono tabular-nums text-[#6B635B]">{filteredPoems.length}首</span>
          </div>
        </div>
      </header>

      {/* Main Content Area (Full-width Grid matching WordbookScreen!) */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-3.5 pb-24 sm:p-6 sm:pb-24 md:pb-8 lg:p-8 space-y-4">
        <div key={activeTab} className="animate-tab-slide">
        {activeTab === 'karuta' ? (
          <HyakuninKarutaGame
            poems={activePoems}
            filteredPoems={filteredPoems}
            onOpenPoemDetail={openDetailPoem}
            soundEnabled={soundEnabled}
            soundVolume={soundVolume}
          />
        ) : activeTab === 'browse' ? (
          filteredPoems.length === 0 ? (
            <div className="text-center py-20 px-4 rounded-xl border border-dashed border-[#CFC5B0] bg-[#FCF9F2]">
              <h3 className="font-mincho text-lg font-bold text-[#1F1B18]">
                条件に一致する歌が見つかりませんでした
              </h3>
              <p className="text-xs text-[#5C544B] mt-1">
                検索語句や主題・決まり字の絞り込みを解除してください。
              </p>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSeasonFilter('all');
                  setKimarijiFilter('all');
                  setStatusFilter('all');
                }}
                className="mt-4 px-4 py-2 rounded-lg bg-[#1F1B18] text-[#FCF9F2] text-xs font-semibold cursor-pointer"
              >
                絞り込みを初期化
              </button>
            </div>
          ) : densityMode === 'list' ? (
            /* ================= 3. LIST LEDGER VIEW (一覧モード) ================= */
            <div className="bg-[#FCF9F2] border border-[#D4CBB8] rounded-2xl overflow-hidden shadow-xs">
              <div className="px-4 py-2 bg-[#F5F0E6] border-b border-[#E5DEC9] text-[11px] font-mincho text-[#6B635B] flex items-center justify-between">
                <span>一覧モード（歌をタップすると縦書き品詞分解・活用・解説が開きます）</span>
                <span className="font-mono tabular-nums">{filteredPoems.length}首</span>
              </div>
              <div className="divide-y divide-[#EFE8D8]">
                {filteredPoems.map(poem => {
                  const isMastered = progress.masteredIds.includes(poem.id);
                  const isFav = progress.favoriteIds.includes(poem.id);
                  const isHidden = redSheetMode && !revealedCardIds.has(poem.id);

                  return (
                    <div
                      key={poem.id}
                      onClick={() => openDetailPoem(poem.id)}
                      className={`px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2.5 cursor-pointer transition-colors ${
                        isMastered ? 'bg-[#F8FBF9] hover:bg-[#EFF7F2]' : 'hover:bg-[#F7F3EA]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                        <span className="font-mono text-xs text-[#8C2A1C] font-bold w-8 shrink-0 tabular-nums">
                          {String(poem.id).padStart(3, '0')}
                        </span>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-baseline gap-2 flex-wrap">
                            <span className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18]">
                              <span className="text-[#B83B2A]">
                                {poem.kamiNoKu.slice(0, poem.kimariji.length)}
                              </span>
                              {poem.kamiNoKu.slice(poem.kimariji.length)}{' '}
                              <span
                                className={
                                  isHidden
                                    ? 'text-transparent bg-[#B83B2A]/20 rounded px-1 select-none'
                                    : ''
                                }
                                onClick={e => {
                                  if (redSheetMode) {
                                    e.stopPropagation();
                                    toggleCardReveal(poem.id);
                                  }
                                }}
                              >
                                {poem.shimoNoKu}
                              </span>
                            </span>
                            <span className="text-[11px] text-[#6B635B] shrink-0">
                              {poem.author} · {poem.seasonTag}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#5C544B] truncate">
                            {isHidden ? '（赤シート：タップで下の句・現代語訳を表示）' : poem.modernTranslation}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleFavorite(poem.id);
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            isFav ? 'text-[#B46914]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="お気に入り"
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-[#B46914]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleMastered(poem.id);
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            isMastered ? 'text-[#2F5D46]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="習得済み"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : densityMode === 'compact' ? (
            /* ================= 2. COMPACT CARD GRID (標準カード) ================= */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              {filteredPoems.map(poem => {
                const isMastered = progress.masteredIds.includes(poem.id);
                const isFav = progress.favoriteIds.includes(poem.id);
                const isHidden = redSheetMode && !revealedCardIds.has(poem.id);

                return (
                  <div
                    key={poem.id}
                    onClick={() => openDetailPoem(poem.id)}
                    className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 cursor-pointer ${
                      isMastered
                        ? 'bg-[#FCF9F2] border-[#2F5D46]/65 hover:border-[#2F5D46]'
                        : 'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B83B2A]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums text-[#6B635B]">
                      <div className="truncate">
                        <span className="font-bold text-[#8C2A1C]">
                          #{String(poem.id).padStart(3, '0')}
                        </span>
                        <span className="mx-1">·</span>
                        <span>{poem.seasonTag}</span>
                        <span className="mx-1">·</span>
                        <span className="text-[#1E3F5A] font-semibold">「{poem.kimariji}」</span>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleFavorite(poem.id);
                          }}
                          className={`p-1 rounded cursor-pointer ${
                            isFav ? 'text-[#B46914]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="お気に入り"
                        >
                          <Star className={`w-3.5 h-3.5 ${isFav ? 'fill-[#B46914]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleMastered(poem.id);
                          }}
                          className={`p-1 rounded cursor-pointer ${
                            isMastered ? 'text-[#2F5D46]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="習得済み"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="font-mincho text-base font-bold text-[#1F1B18] leading-snug">
                        <div>
                          <span className="text-[#B83B2A]">
                            {poem.kamiNoKu.slice(0, poem.kimariji.length)}
                          </span>
                          {poem.kamiNoKu.slice(poem.kimariji.length)}
                        </div>
                        <div
                          onClick={e => {
                            if (redSheetMode) {
                              e.stopPropagation();
                              toggleCardReveal(poem.id);
                            }
                          }}
                          className={`mt-0.5 ${
                            isHidden
                              ? 'text-transparent bg-[#FDF2F0] border border-[#B83B2A]/25 rounded select-none'
                              : 'text-[#1F1B18]'
                          }`}
                        >
                          {poem.shimoNoKu}
                        </div>
                      </div>
                      <div className="text-[11px] font-mincho text-[#6B635B] truncate">
                        {poem.author}
                      </div>
                    </div>

                    <div className="pt-1.5 border-t border-[#EFE8D8] flex items-center justify-between text-[10.5px] text-[#1E3F5A] font-semibold">
                      <span>{poem.tokens.length}語 品詞分解</span>
                      <span className="inline-flex items-center gap-0.5">
                        <span>詳細</span>
                        <ChevronRight className="w-3 h-3" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            /* ================= 1. DETAILED CARD GRID (詳細カード: WordbookScreen配置準拠) ================= */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredPoems.map(poem => {
                const isMastered = progress.masteredIds.includes(poem.id);
                const isFav = progress.favoriteIds.includes(poem.id);
                const isHidden = redSheetMode && !revealedCardIds.has(poem.id);

                return (
                  <div
                    key={poem.id}
                    onClick={() => openDetailPoem(poem.id)}
                    className={`p-5 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer ${
                      isMastered
                        ? 'bg-[#FCF9F2] border-[#2F5D46]/70 shadow-xs'
                        : 'rpg-quest-card'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Clean Metadata Header (zero-pill discipline) */}
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#C6A463]/35 text-xs">
                        <div className="flex items-center gap-1.5 font-mono tabular-nums min-w-0 truncate">
                          <span className="font-bold text-[#8C2A1C]">
                            #{String(poem.id).padStart(3, '0')}
                          </span>
                          <span className="text-[#9E9382]">·</span>
                          <span className="font-mincho text-[#5C544B]">{poem.seasonTag}</span>
                          <span className="text-[#9E9382]">·</span>
                          <span className="font-sans font-semibold text-[#1E3F5A] truncate">
                            決まり字「{poem.kimariji}」
                          </span>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleToggleFavorite(poem.id);
                            }}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              isFav
                                ? 'text-[#B46914]'
                                : 'text-[#9E9382] hover:text-[#5C544B] hover:bg-[#EFE8D8]'
                            }`}
                            title="お気に入り"
                          >
                            <Star className={`w-4 h-4 ${isFav ? 'fill-[#B46914]' : ''}`} />
                          </button>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              handleToggleMastered(poem.id);
                            }}
                            className={`p-1 rounded-lg transition-colors cursor-pointer ${
                              isMastered
                                ? 'text-[#2F5D46]'
                                : 'text-[#9E9382] hover:text-[#5C544B] hover:bg-[#EFE8D8]'
                            }`}
                            title={isMastered ? '習得済みを解除' : '習得済みにする'}
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Poem Verse */}
                      <div className="space-y-1">
                        <div className="font-mincho text-lg sm:text-xl font-bold text-[#1F1B18] leading-relaxed">
                          <span className="text-[#B83B2A] underline decoration-[#B83B2A]/35 underline-offset-4">
                            {poem.kamiNoKu.slice(0, poem.kimariji.length)}
                          </span>
                          <span>{poem.kamiNoKu.slice(poem.kimariji.length)}</span>
                          <div
                            onClick={e => {
                              if (redSheetMode) {
                                e.stopPropagation();
                                toggleCardReveal(poem.id);
                              }
                            }}
                            className={`mt-0.5 ${
                              isHidden
                                ? 'px-2 py-0.5 rounded bg-[#FDF2F0] text-[#B83B2A] text-xs font-sans font-medium'
                                : ''
                            }`}
                          >
                            {isHidden ? 'タップで下の句を表示' : poem.shimoNoKu}
                          </div>
                        </div>

                        <div className="text-xs font-mincho text-[#6B635B]">{poem.author}</div>
                      </div>

                      {/* Translation & Rhetorical Note */}
                      <div
                        onClick={e => {
                          if (redSheetMode) {
                            e.stopPropagation();
                            toggleCardReveal(poem.id);
                          }
                        }}
                        className={`pt-2 border-t border-[#E5DEC9] text-xs leading-relaxed ${
                          isHidden
                            ? 'text-[#B83B2A] font-medium'
                            : 'text-[#4A423A] dark:text-[#D4CBB8]'
                        }`}
                      >
                        {isHidden ? (
                          <span>タップして現代語訳を表示</span>
                        ) : (
                          <p className="line-clamp-2">{poem.modernTranslation}</p>
                        )}
                      </div>
                    </div>

                    <div className="pt-3 mt-3 border-t border-[#EFE8D8] flex items-center justify-between text-xs text-[#6B635B]">
                      <span>全{poem.tokens.length}語 品詞・活用分解</span>
                      <span className="text-[#1E3F5A] font-semibold inline-flex items-center gap-0.5">
                        <span>開く</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* ==================== QUIZ TAB: 下の句・作者クイズ ==================== */
          currentQuiz && (
            <section
              key={`quiz-${quizSeed}-${quizIndex}-${quizMode}`}
              className="max-w-3xl mx-auto wa-card rounded-3xl p-5 sm:p-7 space-y-5 animate-tab-slide"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DEC9]">
                <div className="flex items-center gap-2 text-xs font-bold text-[#8C2A1C]">
                  {currentQuiz.questionType === 'author' ? (
                    <UserCheck className="w-4 h-4" />
                  ) : (
                    <HelpCircle className="w-4 h-4" />
                  )}
                  <span>
                    {quizMode === 'author'
                      ? '作者を当てる問題'
                      : quizMode === 'mixed'
                        ? '下の句・作者ミックス出題'
                        : '上の句・決まり字 かるた練習'}
                  </span>
                </div>
                <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                  <span>
                    第 {quizIndex + 1} / {quizQuestions.length} 問
                  </span>
                  <span className="font-bold text-[#2F5D46]">正解 {quizScore}問</span>
                </div>
              </div>

              {/* Quiz Sub-mode Selector */}
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'shimo', label: '下の句を当てる' },
                    { id: 'author', label: '作者を当てる' },
                    { id: 'mixed', label: '両方ミックス' },
                  ] as const
                ).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleChangeQuizMode(item.id)}
                    className={`min-h-[34px] px-3 py-1 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                      quizMode === item.id
                        ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                        : 'bg-[#F5F0E6] border-[#D4CBB8] text-[#5C544B] hover:text-[#1F1B18]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {currentQuiz.questionType === 'author' ? (
                <>
                  <div className="p-5 rounded-2xl bg-[#F5F0E6] border border-[#D4CBB8] text-center space-y-2.5">
                    <div className="text-[11px] text-[#6B635B]">
                      第{currentQuiz.target.id}首 · 主題「{currentQuiz.target.seasonTag}」
                    </div>
                    <div className="font-mincho text-lg sm:text-2xl font-bold text-[#1F1B18] leading-relaxed">
                      <div>{currentQuiz.target.kamiNoKu}</div>
                      <div className="mt-1">{currentQuiz.target.shimoNoKu}</div>
                    </div>
                    <div className="text-xs text-[#1E3F5A] font-bold">
                      この歌を詠んだ「作者」を選んでください
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuiz.options.map(opt => {
                      const chosen = quizAnswered === opt.id;
                      const isCorrect = opt.id === currentQuiz.target.id;
                      let style =
                        'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B83B2A] text-[#1F1B18]';
                      if (quizAnswered !== null) {
                        if (isCorrect) {
                          style = 'bg-[#EEF6F1] border-[#2F5D46] text-[#1F1B18] ring-2 ring-[#2F5D46]/30';
                        } else if (chosen) {
                          style = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                        } else {
                          style = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                        }
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={quizAnswered !== null}
                          onClick={() => handleAnswerQuiz(opt.id)}
                          className={`min-h-[64px] p-4 rounded-xl border-2 text-center font-mincho text-base sm:text-lg font-bold transition-all cursor-pointer ${style}`}
                        >
                          {opt.author}
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <>
                  <div className="p-5 rounded-2xl bg-[#F5F0E6] border border-[#D4CBB8] text-center space-y-2">
                    <div className="text-[11px] text-[#6B635B]">
                      第{currentQuiz.target.id}首 · {currentQuiz.target.author}
                    </div>
                    <div className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18]">
                      <span className="text-[#B83B2A]">
                        {currentQuiz.target.kamiNoKu.slice(0, currentQuiz.target.kimariji.length)}
                      </span>
                      {currentQuiz.target.kamiNoKu.slice(currentQuiz.target.kimariji.length)}
                    </div>
                    <div className="text-xs text-[#1E3F5A] font-bold">
                      この歌に続く「下の句」を選んでください
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentQuiz.options.map(opt => {
                      const chosen = quizAnswered === opt.id;
                      const isCorrect = opt.id === currentQuiz.target.id;
                      let style =
                        'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B83B2A] text-[#1F1B18]';
                      if (quizAnswered !== null) {
                        if (isCorrect) {
                          style = 'bg-[#EEF6F1] border-[#2F5D46] text-[#1F1B18] ring-2 ring-[#2F5D46]/30';
                        } else if (chosen) {
                          style = 'bg-[#FDF2F0] border-[#B83B2A] text-[#8C2A1C]';
                        } else {
                          style = 'bg-[#F5F0E6]/60 border-[#E5DEC9] text-[#8C8378] opacity-70';
                        }
                      }
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={quizAnswered !== null}
                          onClick={() => handleAnswerQuiz(opt.id)}
                          className={`min-h-[68px] p-4 rounded-xl border-2 text-left font-mincho text-sm sm:text-base font-bold transition-all cursor-pointer ${style}`}
                        >
                          {opt.shimoNoKu}
                        </button>
                      );
                    })}
                  </div>
                </>
              )}

              {quizAnswered !== null && (
                <div className="p-4 rounded-2xl bg-[#F0F4F8] border border-[#1E3F5A]/30 space-y-3 animate-tab-slide">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#1E3F5A] flex items-center gap-1.5">
                      {quizAnswered === currentQuiz.target.id ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-[#2F5D46]" />
                          <span>正解！</span>
                        </>
                      ) : (
                        <span>
                          不正解… 正解は「
                          {currentQuiz.questionType === 'author'
                            ? currentQuiz.target.author
                            : currentQuiz.target.shimoNoKu}
                          」
                        </span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => openDetailPoem(currentQuiz.target.id)}
                      className="text-xs font-bold text-[#B83B2A] hover:underline cursor-pointer inline-flex items-center gap-0.5"
                    >
                      <span>この歌の品詞分解・解説を見る</span>
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs text-[#1F1B18] leading-relaxed">
                    作者：{currentQuiz.target.author} ／ 決まり字「{currentQuiz.target.kimariji}」 ／ 訳：{currentQuiz.target.modernTranslation}
                  </p>
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="w-full min-h-[44px] rounded-xl bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs sm:text-sm font-bold cursor-pointer"
                  >
                    {quizIndex + 1 < quizQuestions.length ? '次の問題へ' : '新しい10問を始める'}
                  </button>
                </div>
              )}
            </section>
          )
        )}
        </div>
      </main>

      {/* Full Poem Detail Fullscreen Window (視覚単語分解・縦書き・一覧表・解説) */}
      {detailPoem && (() => {
        const isMastered = progress.masteredIds.includes(detailPoem.id);
        const isFavorite = progress.favoriteIds.includes(detailPoem.id);
        const kamiSplitIdx = computeKamiSplitIndex(detailPoem.kamiNoKu, detailPoem.tokens);
        const kamiTokens = detailPoem.tokens.slice(0, kamiSplitIdx);
        const shimoTokens = detailPoem.tokens.slice(kamiSplitIdx);

        const renderTokenCard = (tk: HyakuninMorpheme, idx: number) => {
          const masked = redSheetMode && !revealedTokens.has(idx);
          const isSelected = selectedTokenIdx === idx;
          const style = getTokenVisualStyle(tk.pos);
          const conjText = [tk.conjType, tk.conjForm ? `${tk.conjForm}形` : '']
            .filter(Boolean)
            .join(' · ');

          return (
            <button
              key={`${detailPoem.id}-card-${idx}`}
              type="button"
              onClick={() => toggleTokenPeek(idx)}
              className={`min-w-[116px] max-w-[200px] rounded-xl border p-2.5 text-left flex flex-col justify-between gap-2 transition-all cursor-pointer ${
                style.cardClass
              } ${
                isSelected
                  ? 'ring-2 ring-[#B83B2A] shadow-sm -translate-y-0.5'
                  : 'hover:shadow-xs'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono text-[10px] font-bold text-[#6B635B] dark:text-[#B5AAA0] tabular-nums">
                  {idx + 1}
                </span>
                <span
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold leading-none transition-all ${
                    masked
                      ? 'bg-[#B83B2A]/20 text-transparent select-none'
                      : style.badgeClass
                  }`}
                >
                  {tk.pos}
                </span>
              </div>

              <div className="py-1 text-center">
                <div className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] dark:text-[#F4EFE6] tracking-wide leading-tight">
                  {tk.surface}
                </div>
                {conjText && (
                  <div
                    className={`mt-1 text-[10.5px] font-semibold transition-all ${
                      masked
                        ? 'text-transparent bg-[#8C2A1C]/15 rounded px-1 select-none'
                        : style.accentTextClass
                    }`}
                  >
                    {conjText}
                  </div>
                )}
              </div>

              <div
                className={`pt-1.5 border-t border-black/10 dark:border-white/10 text-[11px] leading-snug text-center font-medium transition-all ${
                  masked
                    ? 'text-transparent bg-[#1E3F5A]/15 rounded select-none'
                    : 'text-[#2F2824] dark:text-[#E5DEC9]'
                }`}
              >
                {tk.meaning}
              </div>
            </button>
          );
        };

        return createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`第${detailPoem.id}首の詳細と単語分解`}
            className="fixed inset-0 z-[75] h-[100dvh] w-screen bg-[#F5F0E6] dark:bg-[#141210] washi-canvas flex flex-col overflow-hidden animate-modal-slide"
          >
            {/* Fullscreen Sticky Window Header */}
            <header className="shrink-0 h-14 sm:h-16 px-4 sm:px-8 border-b border-[#D4CBB8] dark:border-[#352E27] bg-[#FCF9F2]/95 dark:bg-[#1B1714]/95 backdrop-blur-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDetailPoemId(null)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F0E6] dark:bg-[#26201B] border border-[#D4CBB8] dark:border-[#3A322A] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] dark:text-[#F4EFE6] flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>一覧へ戻る</span>
                </button>
                <div className="flex items-center gap-1.5 text-xs font-mono truncate">
                  <span className="font-bold text-[#8C2A1C] dark:text-[#F38E98] text-sm">
                    第{detailPoem.id}首
                  </span>
                  <span className="text-[#9E9382]">·</span>
                  <span className="font-sans font-bold text-[#1E3F5A] dark:text-[#93C5FD] truncate">
                    決まり字「{detailPoem.kimariji}」({detailPoem.kimariji.length}字)
                  </span>
                  <span className="hidden md:inline text-[#9E9382]">·</span>
                  <span className="hidden md:inline font-mincho text-[#5C544B] dark:text-[#C2B8AA]">
                    {detailPoem.seasonTag}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setRedSheetMode(r => !r);
                    setRevealedTokens(new Set());
                  }}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    redSheetMode
                      ? 'bg-[#FDF2F0] border-[#B83B2A] text-[#B83B2A]'
                      : 'bg-[#F5F0E6] dark:bg-[#26201B] border-[#D4CBB8] dark:border-[#3A322A] text-[#5C544B] dark:text-[#C2B8AA]'
                  }`}
                >
                  {redSheetMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">赤シート</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleFavorite(detailPoem.id)}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    isFavorite
                      ? 'bg-[#FEF8EC] border-[#D97706] text-[#B46914]'
                      : 'bg-[#F5F0E6] dark:bg-[#26201B] border-[#D4CBB8] dark:border-[#3A322A] text-[#5C544B] dark:text-[#C2B8AA]'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${isFavorite ? 'fill-current' : ''}`} />
                  <span className="hidden md:inline">お気に入り</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleMastered(detailPoem.id)}
                  className={`min-h-[36px] px-2.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    isMastered
                      ? 'bg-[#2F5D46] border-[#1D402E] text-[#FCF9F2]'
                      : 'bg-[#F5F0E6] dark:bg-[#26201B] border-[#D4CBB8] dark:border-[#3A322A] text-[#5C544B] dark:text-[#C2B8AA]'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isMastered ? '習得済' : '習得にする'}</span>
                </button>

                <button
                  type="button"
                  onClick={handlePrevModalPoem}
                  className="min-h-[36px] min-w-[36px] px-2 rounded-xl border border-[#D4CBB8] dark:border-[#3A322A] bg-[#F5F0E6] dark:bg-[#26201B] hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
                  aria-label="前の歌へ"
                  title="前の歌へ"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNextModalPoem}
                  className="min-h-[36px] min-w-[36px] px-2 rounded-xl border border-[#D4CBB8] dark:border-[#3A322A] bg-[#F5F0E6] dark:bg-[#26201B] hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
                  aria-label="次の歌へ"
                  title="次の歌へ"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDetailPoemId(null)}
                  className="min-h-[36px] min-w-[36px] rounded-xl hover:bg-[#EFE8D8] dark:hover:bg-[#2A231E] text-[#5C544B] dark:text-[#C2B8AA] flex items-center justify-center cursor-pointer"
                  aria-label="閉じる"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Fullscreen Scrollable Body */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="max-w-5xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 select-text">
                {/* Poem Display Banner */}
                <section className="p-5 sm:p-6 rounded-2xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27] space-y-2.5">
                  <div className="font-mincho text-xl sm:text-3xl font-bold text-[#1F1B18] dark:text-[#F4EFE6] leading-relaxed">
                    <span className="text-[#B83B2A] dark:text-[#F38E98] underline decoration-[#B83B2A]/45 decoration-2 underline-offset-4">
                      {detailPoem.kamiNoKu.slice(0, detailPoem.kimariji.length)}
                    </span>
                    <span>{detailPoem.kamiNoKu.slice(detailPoem.kimariji.length)}</span>
                    <span className="mx-2.5 text-[#C6A463]">／</span>
                    <span>{detailPoem.shimoNoKu}</span>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm text-[#5C544B] dark:text-[#C2B8AA]">
                    <span>よみ：{detailPoem.reading}</span>
                    <span className="font-mincho font-bold text-sm sm:text-base text-[#1F1B18] dark:text-[#F4EFE6]">
                      作者：{detailPoem.author}
                    </span>
                  </div>
                </section>

                {/* 1. 視覚カード単語分解（上の句・下の句 分離＋品詞色分け） */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-mincho text-base sm:text-lg font-bold text-[#8C2A1C] dark:text-[#F38E98]">
                      視覚カード単語分解（一語ずつの品詞・意味）
                    </h2>
                    <span className="text-xs text-[#6B635B] dark:text-[#B5AAA0]">
                      {redSheetMode
                        ? '赤シート有効：カードをタップすると答えが開きます'
                        : 'カードをタップすると下の縦書き・一覧表と連動して強調します'}
                    </span>
                  </div>

                  {/* Color-coded Part-of-Speech Key */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 px-3.5 py-2 rounded-xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#E5DEC9] dark:border-[#352E27] text-xs text-[#4A423A] dark:text-[#D4CBB8]">
                    <span className="font-bold text-[#1F1B18] dark:text-[#F4EFE6]">品詞の色分け：</span>
                    {TOKEN_POS_LEGEND.map(item => (
                      <span key={item.label} className="inline-flex items-center gap-1.5">
                        <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${item.dotClass}`} />
                        <span>{item.label}</span>
                      </span>
                    ))}
                  </div>

                  <div className="space-y-4 rounded-2xl border border-[#D4CBB8] dark:border-[#352E27] bg-[#FCF9F2] dark:bg-[#1A1613] p-4 sm:p-5">
                    {/* 上の句 Tokens */}
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2 text-xs font-mincho font-bold text-[#8C2A1C] dark:text-[#F38E98]">
                        <span>上の句（五・七・五）</span>
                        <span className="font-mono text-[11px] font-normal text-[#6B635B] dark:text-[#B5AAA0]">
                          {kamiTokens.length}語
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2.5">
                        {kamiTokens.map((tk, localIdx) => renderTokenCard(tk, localIdx))}
                      </div>
                    </div>

                    {/* 下の句 Tokens */}
                    {shimoTokens.length > 0 && (
                      <div className="space-y-2 pt-3 border-t border-dashed border-[#D4CBB8] dark:border-[#352E27]">
                        <div className="flex items-center justify-between gap-2 text-xs font-mincho font-bold text-[#1E3F5A] dark:text-[#93C5FD]">
                          <span>下の句（七・七）</span>
                          <span className="font-mono text-[11px] font-normal text-[#6B635B] dark:text-[#B5AAA0]">
                            {shimoTokens.length}語
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2.5">
                          {shimoTokens.map((tk, localIdx) =>
                            renderTokenCard(tk, kamiSplitIdx + localIdx)
                          )}
                        </div>
                      </div>
                    )}

                    {/* 修辞技法 */}
                    {detailPoem.rhetoricalDevices.length > 0 && (
                      <div className="pt-3 border-t border-[#E5DEC9] dark:border-[#352E27] space-y-1.5">
                        <div className="text-xs font-bold text-[#1E3F5A] dark:text-[#93C5FD]">
                          修辞技法（枕詞・掛詞・縁語など）
                        </div>
                        {detailPoem.rhetoricalDevices.map((dev, i) => (
                          <div
                            key={i}
                            className="text-xs sm:text-sm font-mincho font-semibold text-[#1F1B18] dark:text-[#F4EFE6] flex items-start gap-1.5"
                          >
                            <Bookmark className="w-3.5 h-3.5 text-[#1E3F5A] dark:text-[#93C5FD] shrink-0 mt-0.5" />
                            <span>{dev}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </section>

                {/* 2. 伝統縦書き・線区切りストリップ（右から左） */}
                <section className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <h3 className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
                      縦書き・一語区切り（右から左へ読む）
                    </h3>
                    <span className="text-[11px] text-[#6B635B] dark:text-[#B5AAA0]">
                      本文 ／ 品詞・活用 ／ 意味を縦並びに配置
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#D4CBB8] dark:border-[#352E27] bg-[#FCF9F2] dark:bg-[#1E1A17] overflow-hidden">
                    <div className="overflow-x-auto p-3.5 sm:p-5" style={{ direction: 'rtl' }}>
                      <div className="inline-flex items-stretch min-w-max border-y border-[#1F1B18]/25 dark:border-[#C6A463]/35">
                        {detailPoem.tokens.map((tk, idx) => {
                          const masked = redSheetMode && !revealedTokens.has(idx);
                          const isSelected = selectedTokenIdx === idx;
                          const isBoundary = idx === kamiSplitIdx;
                          const style = getTokenVisualStyle(tk.pos);

                          return (
                            <button
                              key={`${detailPoem.id}-v-${idx}`}
                              type="button"
                              onClick={() => toggleTokenPeek(idx)}
                              style={{ direction: 'ltr' }}
                              className={`flex flex-row items-stretch border-l border-[#D4CBB8] dark:border-[#352E27] last:border-l-0 transition-colors cursor-pointer ${
                                isSelected
                                  ? 'bg-[#FDF2F0] dark:bg-[#32211E]'
                                  : 'hover:bg-[#FAF4E8] dark:hover:bg-[#26201B]'
                              } ${isBoundary ? 'border-r-2 border-r-[#B83B2A]/60' : ''}`}
                            >
                              <div className="flex flex-row items-center px-2 py-2.5 gap-1.5 min-h-[180px]">
                                <div
                                  className={`wa-vertical-rl text-xs font-medium leading-tight max-h-[168px] transition-all ${
                                    masked
                                      ? 'text-transparent bg-[#1E3F5A]/15 rounded select-none'
                                      : 'text-[#1E3F5A] dark:text-[#93C5FD]'
                                  }`}
                                >
                                  {tk.meaning}
                                </div>
                                <div
                                  className={`wa-vertical-rl text-xs font-bold leading-tight max-h-[168px] transition-all ${
                                    masked
                                      ? 'text-transparent bg-[#B83B2A]/20 rounded select-none'
                                      : style.accentTextClass
                                  }`}
                                >
                                  {formatPosGrammar(tk)}
                                </div>
                              </div>

                              <div
                                className="w-[1.5px] bg-[#1F1B18]/45 dark:bg-[#C6A463]/45 my-1.5"
                                aria-hidden="true"
                              />

                              <div className="flex items-start justify-center px-2.5 py-3 min-w-[34px] bg-[#F5F0E6]/55 dark:bg-[#141210]/40">
                                <span className="wa-vertical-rl font-mincho text-lg sm:text-xl font-bold text-[#1F1B18] dark:text-[#F4EFE6] tracking-wider">
                                  {tk.surface}
                                </span>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </section>

                {/* 3. 全単語 品詞・活用・意味 一覧表 */}
                <section className="space-y-2">
                  <h3 className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
                    単語ごとの品詞・活用・意味（一覧表）
                  </h3>
                  <div className="overflow-x-auto rounded-2xl border border-[#D4CBB8] dark:border-[#352E27]">
                    <table className="w-full text-xs sm:text-sm text-left border-collapse">
                      <thead>
                        <tr className="bg-[#EAE2D0] dark:bg-[#2A231E] text-[#1F1B18] dark:text-[#F4EFE6] border-b border-[#CFC5B0] dark:border-[#3E362E]">
                          <th className="px-3 py-2.5 font-bold border-r border-[#D4CBB8] dark:border-[#3E362E] w-10 text-center">順</th>
                          <th className="px-3 py-2.5 font-bold border-r border-[#D4CBB8] dark:border-[#3E362E]">単語</th>
                          <th className="px-3 py-2.5 font-bold border-r border-[#D4CBB8] dark:border-[#3E362E]">品詞</th>
                          <th className="px-3 py-2.5 font-bold border-r border-[#D4CBB8] dark:border-[#3E362E]">活用の種類</th>
                          <th className="px-3 py-2.5 font-bold border-r border-[#D4CBB8] dark:border-[#3E362E]">活用形</th>
                          <th className="px-3 py-2.5 font-bold">意味・文法的な働き</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#D4CBB8] dark:divide-[#352E27]">
                        {detailPoem.tokens.map((tk, idx) => {
                          const masked = redSheetMode && !revealedTokens.has(idx);
                          const isSelected = selectedTokenIdx === idx;
                          const style = getTokenVisualStyle(tk.pos);
                          return (
                            <tr
                              key={`${detailPoem.id}-tbl-${idx}`}
                              onClick={() => toggleTokenPeek(idx)}
                              className={`cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-[#FDF2F0] dark:bg-[#32211E]'
                                  : 'bg-[#FCF9F2] dark:bg-[#1E1A17] hover:bg-[#FAF4E8] dark:hover:bg-[#26201B]'
                              }`}
                            >
                              <td className="px-2 py-2.5 font-mono text-xs text-center text-[#6B635B] dark:text-[#B5AAA0] border-r border-[#E5DEC9] dark:border-[#352E27] tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="px-3 py-2.5 font-mincho font-bold text-base text-[#1F1B18] dark:text-[#F4EFE6] border-r border-[#E5DEC9] dark:border-[#352E27] whitespace-nowrap">
                                {tk.surface}
                              </td>
                              <td className="px-3 py-2.5 font-bold border-r border-[#E5DEC9] dark:border-[#352E27] whitespace-nowrap">
                                <span
                                  className={
                                    masked
                                      ? 'text-transparent bg-[#B83B2A]/20 rounded px-1.5 py-0.5 select-none'
                                      : `px-2 py-0.5 rounded text-xs ${style.badgeClass}`
                                  }
                                >
                                  {tk.pos}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 border-r border-[#E5DEC9] dark:border-[#352E27] whitespace-nowrap">
                                <span
                                  className={
                                    masked
                                      ? 'text-transparent bg-[#5C544B]/20 rounded px-1 select-none'
                                      : 'text-[#5C544B] dark:text-[#C2B8AA]'
                                  }
                                >
                                  {tk.conjType || '―'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 border-r border-[#E5DEC9] dark:border-[#352E27] whitespace-nowrap font-semibold">
                                <span
                                  className={
                                    masked
                                      ? 'text-transparent bg-[#8C2A1C]/20 rounded px-1 select-none'
                                      : 'text-[#8C2A1C] dark:text-[#FCA5A5]'
                                  }
                                >
                                  {tk.conjForm ? `${tk.conjForm}形` : '―'}
                                </span>
                              </td>
                              <td className="px-3 py-2.5 font-medium">
                                <span
                                  className={
                                    masked
                                      ? 'text-transparent bg-[#1E3F5A]/15 rounded px-1 select-none'
                                      : 'text-[#1E3F5A] dark:text-[#93C5FD]'
                                  }
                                >
                                  {tk.meaning}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* 4. 現代語訳・解説 */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4 pb-6">
                  <div className="p-5 rounded-2xl bg-[#F0F4F8] dark:bg-[#17232E] border border-[#1E3F5A]/25 space-y-2">
                    <div className="text-xs font-bold text-[#1E3F5A] dark:text-[#93C5FD]">現代語訳</div>
                    <p
                      className={`text-sm leading-relaxed font-medium transition-all ${
                        redSheetMode
                          ? 'blur-[5px] hover:blur-none select-none text-[#1F1B18] dark:text-[#F4EFE6]'
                          : 'text-[#1F1B18] dark:text-[#F4EFE6]'
                      }`}
                    >
                      {detailPoem.modernTranslation}
                    </p>
                  </div>
                  <div className="p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27] space-y-2">
                    <div className="text-xs font-bold text-[#8C2A1C] dark:text-[#F38E98]">
                      歌の背景・鑑賞解説
                    </div>
                    <p className="text-sm text-[#1F1B18] dark:text-[#F4EFE6] leading-relaxed">
                      {detailPoem.commentary}
                    </p>
                  </div>
                </section>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};
