import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  ArrowRight,
  Search,
  Star,
  CheckCircle,
  Eye,
  EyeOff,
  Play,
  BookOpen,
  RotateCw,
  CheckSquare,
  Square,
  X,
  SlidersHorizontal,
  Filter,
  LayoutGrid,
  Grid3x3,
  List,
  CalendarCheck,
  ScrollText,
  Sparkles,
  Crown,
  Lock,
  Compass,
  Layers,
  Shuffle,
  StickyNote,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  Utensils,
  HelpCircle,
  Check,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { WordItem, TimerSettings, KOBUN_CHAPTERS, getKobunPart } from '../types';
import {
  getWordBookmarks,
  toggleWordBookmark,
  getMasteredWords,
  toggleWordMastered,
  setWordsMasteredBulk,
  setWordsBookmarkedBulk,
  getWordPersonalMemos,
  saveWordPersonalMemo,
} from '../utils/wordbook';
import { getGamificationStats } from '../utils/gamification';
import { getForgettingCurveSummary } from '../utils/forgettingCurve';
import {
  CODEX_UPDATED_EVENT,
  getCodexCollectionSummary,
  getDiscoveredWordIds,
  getWordElementInfo,
  getWordRarityInfo,
  isWordDiscoveredInCodex,
  markWordDiscovered,
} from '../utils/codex';
import { POS_LEGEND_ITEMS, PosCategory, getPartOfSpeechInfo } from '../utils/pos';
import { PartOfSpeechBadge } from './PartOfSpeechBadge';
import { MeaningDisplay } from './MeaningDisplay';
import { WordKnowledgeCard } from './WordKnowledgeCard';
import { WordWithRelatedDisplay } from './WordWithRelatedDisplay';
import { getWordKnowledge } from '../utils/wordKnowledge';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { WordSetQuickBar } from './WordSetQuickBar';
import { RpgCrestDivider, RpgMonSeal } from './RpgDecorations';
import { SavedWordSet, resolveWordSetWords } from '../utils/wordSets';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';
import { playCardFlipSound, playDojoFanfareSound } from '../utils/audio';
import { formatMeaningsPlain, parseMeaningEntries, stripMeaningMarkers, hasBoldMeaning } from '../utils/meaning';
import { DojoMode } from './PracticeDojoScreen';

type WordbookDensityMode = 'detailed' | 'compact' | 'list';
type WordbookSortMode = 'id' | 'kana' | 'miss' | 'due' | 'unmastered';
type RedSheetTarget = 'meaning' | 'word';
type DrillDirection = 'word_to_meaning' | 'meaning_to_word';

const DENSITY_STORAGE_KEY = 'kobuntimer_wordbook_density_v1';

interface WordbookScreenProps {
  words: WordItem[];
  settings: TimerSettings;
  activeWordSetId?: string | null;
  onApplyWordSet?: (set: SavedWordSet, target?: 'apply_only' | 'timer' | 'test' | 'dojo') => void;
  onBackToHome: () => void;
  onStartWithRange: (start: number, end: number) => void;
  onStartSelectedWords: (wordIds: number[]) => void;
  onStartDojoWithWords?: (wordIds: number[], mode: DojoMode) => void;
  onStartTodayReview10?: () => void;
  onOpenJodoshi?: () => void;
  isSyncingSheet?: boolean;
  hasCustomSheetUrl?: boolean;
  onSyncSheet?: () => void;
}

function getPrimaryMeaningSummary(item: WordItem): string {
  const entries =
    item.meanings && item.meanings.length > 0
      ? item.meanings
      : parseMeaningEntries(item.meaning || '');
  const plain = formatMeaningsPlain(entries);
  return plain || stripMeaningMarkers(item.meaning || '') || '（意味未入力）';
}

export const WordbookScreen: React.FC<WordbookScreenProps> = ({
  words,
  settings,
  activeWordSetId = null,
  onApplyWordSet,
  onBackToHome,
  onStartWithRange,
  onStartSelectedWords,
  onStartDojoWithWords,
  onStartTodayReview10,
  onOpenJodoshi,
  isSyncingSheet,
  hasCustomSheetUrl,
  onSyncSheet,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPart, setSelectedPart] = useState<string>('all');
  const [appliedWordSet, setAppliedWordSet] = useState<SavedWordSet | null>(null);
  const [selectedPos, setSelectedPos] = useState<'all' | PosCategory>('all');
  const [showPosBar, setShowPosBar] = useState(false);
  const [showMobileFilter, setShowMobileFilter] = useState(false);
  const [showCodexPanel, setShowCodexPanel] = useState(false);
  const [showWordSetPanel, setShowWordSetPanel] = useState(false);

  const [sortMode, setSortMode] = useState<WordbookSortMode>('id');
  const [isRedSheetMode, setIsRedSheetMode] = useState(false);
  const [redSheetTarget, setRedSheetTarget] = useState<RedSheetTarget>('meaning');
  const [revealedWordIds, setRevealedWordIds] = useState<Set<number>>(new Set());

  const [detailWord, setDetailWord] = useState<WordItem | null>(null);
  const [memoDraft, setMemoDraft] = useState('');
  const [memoSavedToast, setMemoSavedToast] = useState(false);

  // Quick Flash Drill Modal state
  const [showFlashDrill, setShowFlashDrill] = useState(false);
  const [drillWords, setDrillWords] = useState<WordItem[]>([]);
  const [drillIndex, setDrillIndex] = useState(0);
  const [drillFlipped, setDrillFlipped] = useState(false);
  const [drillDirection, setDrillDirection] = useState<DrillDirection>('word_to_meaning');
  const [drillDoneCount, setDrillDoneCount] = useState(0);

  const [densityMode, setDensityMode] = useState<WordbookDensityMode>(() => {
    try {
      const saved = localStorage.getItem(DENSITY_STORAGE_KEY);
      if (saved === 'detailed' || saved === 'compact' || saved === 'list') return saved;
    } catch {
      // ignore
    }
    return 'detailed';
  });

  const handleChangeDensity = (next: WordbookDensityMode) => {
    setDensityMode(next);
    try {
      localStorage.setItem(DENSITY_STORAGE_KEY, next);
    } catch {
      // ignore
    }
  };

  const [bookmarks, setBookmarks] = useState<Set<number>>(() => getWordBookmarks());
  const [mastered, setMastered] = useState<Set<number>>(() => getMasteredWords());
  const [personalMemos, setPersonalMemos] = useState<Record<number, string>>(() => getWordPersonalMemos());
  const [discoveredIds, setDiscoveredIds] = useState<Set<number>>(() => getDiscoveredWordIds());
  const [codexMysteryVeil, setCodexMysteryVeil] = useState(false);
  const [codexFilter, setCodexFilter] = useState<'all' | 'undiscovered' | 'discovered' | 'mythic'>('all');
  const [discoveryToast, setDiscoveryToast] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());

  const gameStats = useMemo(() => getGamificationStats(), [words, bookmarks, mastered]);
  const memorySummary = useMemo(
    () =>
      getForgettingCurveSummary({
        words,
        bookmarks,
        mastered,
        missCounts: gameStats.wordMissCounts,
      }),
    [words, bookmarks, mastered, gameStats.wordMissCounts]
  );
  const boldWordCount = useMemo(() => words.filter(hasBoldMeaning).length, [words]);

  const codexSummary = useMemo(
    () =>
      getCodexCollectionSummary({
        words,
        discoveredIds,
        mastered,
        bookmarks,
        memoryMap: memorySummary.memoryMap,
        missCounts: gameStats.wordMissCounts,
      }),
    [words, discoveredIds, mastered, bookmarks, memorySummary.memoryMap, gameStats.wordMissCounts]
  );

  useEffect(() => {
    const syncCodex = () => setDiscoveredIds(getDiscoveredWordIds());
    window.addEventListener(CODEX_UPDATED_EVENT, syncCodex);
    return () => window.removeEventListener(CODEX_UPDATED_EVENT, syncCodex);
  }, []);

  useEffect(() => {
    const updateLogo = () => setLogoSrc(getSiteLogoSrc());
    window.addEventListener('kobuntimer:logo-updated', updateLogo);
    return () => window.removeEventListener('kobuntimer:logo-updated', updateLogo);
  }, []);

  useEffect(() => {
    if (detailWord) {
      setMemoDraft(personalMemos[detailWord.id] || '');
      setMemoSavedToast(false);
    }
  }, [detailWord, personalMemos]);

  useEffect(() => {
    if (!detailWord && !showFlashDrill) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (detailWord) setDetailWord(null);
        else if (showFlashDrill) setShowFlashDrill(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [detailWord, showFlashDrill]);

  const maxWordId = words.length > 0 ? Math.max(...words.map(w => w.id)) : 0;

  const checkWordDiscovered = (wordId: number) =>
    isWordDiscoveredInCodex({
      wordId,
      discoveredIds,
      mastered,
      bookmarks,
      memoryMap: memorySummary.memoryMap,
      missCounts: gameStats.wordMissCounts,
    });

  const showToastMessage = (msg: string) => {
    setDiscoveryToast(msg);
    window.setTimeout(() => setDiscoveryToast(null), 3000);
  };

  const openWordCodexEntry = (item: WordItem) => {
    const wasNew = !checkWordDiscovered(item.id);
    markWordDiscovered(item.id);
    setDiscoveredIds(getDiscoveredWordIds());
    if (settings.soundEnabled) {
      playCardFlipSound(Math.min(0.7, settings.soundVolume));
    }
    if (wasNew) {
      const rarity = getWordRarityInfo(item);
      showToastMessage(`図鑑登録！ No.${item.id}「${item.word}」（${rarity.label}）を発見`);
      if (rarity.id === 'mythic') {
        try {
          confetti({ particleCount: 36, spread: 55, origin: { y: 0.6 }, colors: ['#C6A463', '#B83B2A', '#FEF3C7'] });
        } catch {
          // ignore
        }
      }
    }
    setDetailWord(item);
  };

  const handleDiscoverRandomEntry = () => {
    const pool = words.filter(w => {
      if (checkWordDiscovered(w.id)) return false;
      const matchedChapter = KOBUN_CHAPTERS.find(ch => ch.id === selectedPart);
      if (matchedChapter) return w.id >= matchedChapter.start && w.id <= matchedChapter.end;
      return true;
    });
    const fallbackPool = pool.length > 0 ? pool : words.filter(w => !checkWordDiscovered(w.id));
    if (fallbackPool.length === 0) {
      showToastMessage('すべての古文秘録を発見済みです！');
      return;
    }
    const picked = fallbackPool[Math.floor(Math.random() * fallbackPool.length)];
    if (settings.soundEnabled) {
      playDojoFanfareSound(Math.min(0.6, settings.soundVolume));
    }
    openWordCodexEntry(picked);
  };

  const handleToggleBookmark = (id: number) => {
    toggleWordBookmark(id);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
    setDiscoveredIds(getDiscoveredWordIds());
  };

  const handleToggleMastered = (id: number) => {
    toggleWordMastered(id);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
    setDiscoveredIds(getDiscoveredWordIds());
  };

  const handleBulkMastered = () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    setWordsMasteredBulk(ids, true);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
    setDiscoveredIds(getDiscoveredWordIds());
    showToastMessage(`${ids.length}語を一括で「習得済」にしました`);
  };

  const handleBulkBookmarked = () => {
    if (selectedIds.size === 0) return;
    const ids = Array.from(selectedIds);
    setWordsBookmarkedBulk(ids, true);
    setBookmarks(new Set(getWordBookmarks()));
    setMastered(new Set(getMasteredWords()));
    setDiscoveredIds(getDiscoveredWordIds());
    showToastMessage(`${ids.length}語を一括で「要復習」にしました`);
  };

  const handleSaveMemo = () => {
    if (!detailWord) return;
    const updated = saveWordPersonalMemo(detailWord.id, memoDraft);
    setPersonalMemos(updated);
    setMemoSavedToast(true);
    window.setTimeout(() => setMemoSavedToast(false), 2000);
  };

  const handleToggleSelect = (id: number) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleReveal = (id: number) => {
    setRevealedWordIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const filteredWords = useMemo(() => {
    const filtered = words.filter(item => {
      const matchedChapter = KOBUN_CHAPTERS.find(ch => ch.id === selectedPart);
      if (matchedChapter && (item.id < matchedChapter.start || item.id > matchedChapter.end)) {
        return false;
      }
      if (selectedPart === 'due' && !memorySummary.prioritiesById[item.id]?.isDue) return false;
      if (selectedPart === 'bold' && !hasBoldMeaning(item)) return false;
      if (selectedPart === 'bookmarked' && !bookmarks.has(item.id)) return false;
      if (selectedPart === 'mastered' && !mastered.has(item.id)) return false;
      if (selectedPart === 'memo' && !personalMemos[item.id]) return false;
      if (selectedPart === 'selected' && !selectedIds.has(item.id)) return false;
      if (selectedPart === 'wordset' && appliedWordSet) {
        if (appliedWordSet.kind === 'ids' && appliedWordSet.wordIds) {
          if (!appliedWordSet.wordIds.includes(item.id)) return false;
        } else if (item.id < appliedWordSet.rangeStart || item.id > appliedWordSet.rangeEnd) {
          return false;
        }
      }

      if (codexFilter !== 'all') {
        const discovered = isWordDiscoveredInCodex({
          wordId: item.id,
          discoveredIds,
          mastered,
          bookmarks,
          memoryMap: memorySummary.memoryMap,
          missCounts: gameStats.wordMissCounts,
        });
        if (codexFilter === 'undiscovered' && discovered) return false;
        if (codexFilter === 'discovered' && !discovered) return false;
        if (codexFilter === 'mythic' && getWordRarityInfo(item).id !== 'mythic') return false;
      }

      if (selectedPos !== 'all') {
        const pos = getPartOfSpeechInfo(item.partOfSpeech, item.conjugation);
        if (pos.id !== selectedPos) return false;
      }

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const idMatch = String(item.id) === q || `no.${item.id}` === q;
        const wordMatch = item.word.toLowerCase().includes(q);
        const kanjiMatch = (item.kanji || '').toLowerCase().includes(q);
        const posMatch = (item.partOfSpeech || '').toLowerCase().includes(q);
        const conjMatch = (item.conjugation || '').toLowerCase().includes(q);
        const meaningMatch = item.meaning.toLowerCase().includes(q);
        const notesMatch = (item.notes || '').toLowerCase().includes(q);
        const memoMatch = (personalMemos[item.id] || '').toLowerCase().includes(q);
        const relatedMatch = (item.relatedForms || []).some(
          rf =>
            rf.word.toLowerCase().includes(q) ||
            rf.kanji.toLowerCase().includes(q) ||
            rf.relationType.toLowerCase().includes(q) ||
            rf.meanings.some(m => m.text.toLowerCase().includes(q))
        );
        return (
          idMatch ||
          wordMatch ||
          kanjiMatch ||
          posMatch ||
          conjMatch ||
          meaningMatch ||
          notesMatch ||
          memoMatch ||
          relatedMatch
        );
      }

      return true;
    });

    if (sortMode === 'id') return filtered;

    const sorted = [...filtered];
    if (sortMode === 'kana') {
      sorted.sort((a, b) => a.word.localeCompare(b.word, 'ja'));
    } else if (sortMode === 'miss') {
      sorted.sort((a, b) => {
        const ma = gameStats.wordMissCounts[a.id] || 0;
        const mb = gameStats.wordMissCounts[b.id] || 0;
        if (mb !== ma) return mb - ma;
        const ba = bookmarks.has(a.id) ? 1 : 0;
        const bb = bookmarks.has(b.id) ? 1 : 0;
        if (bb !== ba) return bb - ba;
        return a.id - b.id;
      });
    } else if (sortMode === 'due') {
      sorted.sort((a, b) => {
        const pa = memorySummary.prioritiesById[a.id]?.urgencyScore ?? -1;
        const pb = memorySummary.prioritiesById[b.id]?.urgencyScore ?? -1;
        if (pb !== pa) return pb - pa;
        return a.id - b.id;
      });
    } else if (sortMode === 'unmastered') {
      sorted.sort((a, b) => {
        const ua = mastered.has(a.id) ? 1 : 0;
        const ub = mastered.has(b.id) ? 1 : 0;
        if (ua !== ub) return ua - ub;
        return a.id - b.id;
      });
    }
    return sorted;
  }, [
    words,
    selectedPart,
    appliedWordSet,
    selectedPos,
    searchQuery,
    bookmarks,
    mastered,
    personalMemos,
    selectedIds,
    memorySummary,
    codexFilter,
    discoveredIds,
    gameStats.wordMissCounts,
    sortMode,
  ]);

  const masteredPercentage = words.length > 0 ? Math.round((mastered.size / words.length) * 100) : 0;
  const memoCount = useMemo(() => Object.keys(personalMemos).length, [personalMemos]);

  const handleSelectAllFiltered = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      filteredWords.forEach(w => next.add(w.id));
      return next;
    });
  };

  const handleClearSelection = () => {
    setSelectedIds(new Set());
    if (selectedPart === 'selected') {
      setSelectedPart('all');
    }
  };

  const getTargetWordIds = (): number[] => {
    if (selectedIds.size > 0) {
      return words.filter(w => selectedIds.has(w.id)).map(w => w.id);
    }
    return filteredWords.map(w => w.id);
  };

  const handleStartSelectedOnly = () => {
    if (selectedIds.size === 0) return;
    const orderedIds = words.filter(w => selectedIds.has(w.id)).map(w => w.id);
    if (orderedIds.length > 0) {
      onStartSelectedWords(orderedIds);
    }
  };

  const handleStartCurrentSlice = () => {
    if (filteredWords.length === 0) return;
    if (
      selectedPart === 'due' ||
      selectedPart === 'bold' ||
      selectedPart === 'bookmarked' ||
      selectedPart === 'mastered' ||
      selectedPart === 'memo' ||
      selectedPart === 'selected' ||
      selectedPart === 'wordset' ||
      selectedPos !== 'all' ||
      codexFilter !== 'all' ||
      sortMode !== 'id' ||
      searchQuery.trim()
    ) {
      onStartSelectedWords(filteredWords.map(w => w.id));
    } else {
      const matchedChapter = KOBUN_CHAPTERS.find(ch => ch.id === selectedPart);
      if (matchedChapter) {
        onStartWithRange(matchedChapter.start, matchedChapter.end);
      } else {
        const minId = Math.min(...filteredWords.map(w => w.id));
        const maxId = Math.max(...filteredWords.map(w => w.id));
        onStartWithRange(minId, maxId);
      }
    }
  };

  const handleOpenFlashDrill = (shuffle = false) => {
    const source =
      selectedIds.size > 0
        ? words.filter(w => selectedIds.has(w.id))
        : filteredWords;
    if (source.length === 0) return;
    const list = shuffle
      ? [...source].sort(() => Math.random() - 0.5)
      : [...source];
    setDrillWords(list);
    setDrillIndex(0);
    setDrillFlipped(false);
    setDrillDoneCount(0);
    setShowFlashDrill(true);
  };

  const handleShuffleDrill = () => {
    if (drillWords.length <= 1) return;
    setDrillWords(prev => [...prev].sort(() => Math.random() - 0.5));
    setDrillIndex(0);
    setDrillFlipped(false);
  };

  const handleDrillStep = (delta: 1 | -1) => {
    if (drillWords.length === 0) return;
    if (delta === 1 && drillFlipped) {
      setDrillDoneCount(c => Math.min(drillWords.length, c + 1));
    }
    setDrillIndex(idx => (idx + delta + drillWords.length) % drillWords.length);
    setDrillFlipped(false);
  };

  const detailWordIndex = useMemo(() => {
    if (!detailWord) return -1;
    return filteredWords.findIndex(w => w.id === detailWord.id);
  }, [detailWord, filteredWords]);

  const handleStepDetail = (delta: -1 | 1) => {
    if (detailWordIndex === -1 || filteredWords.length === 0) return;
    const nextIdx = (detailWordIndex + delta + filteredWords.length) % filteredWords.length;
    openWordCodexEntry(filteredWords[nextIdx]);
  };

  const hideMeanings = isRedSheetMode && redSheetTarget === 'meaning';
  const hideWords = isRedSheetMode && redSheetTarget === 'word';

  const densityOptions: Array<{
    id: WordbookDensityMode;
    label: string;
    hint: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    { id: 'detailed', label: '詳細', hint: '漢字・備考・派生語まで表示', icon: LayoutGrid },
    { id: 'compact', label: '標準', hint: '単語・品詞・主意味のみ', icon: Grid3x3 },
    { id: 'list', label: '一覧', hint: '1行形式で一覧表示', icon: List },
  ];

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    selectedPart !== 'all' ||
    selectedPos !== 'all' ||
    codexFilter !== 'all' ||
    sortMode !== 'id';

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col select-none relative z-10">
      {/* Compact Sticky Header */}
      <header className="sticky top-0 z-30 rpg-header-bar backdrop-blur-md px-3 sm:px-6 py-2.5">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              onClick={onBackToHome}
              className="min-h-[38px] px-2.5 sm:px-3 py-1.5 rounded-lg rpg-btn-wood flex items-center gap-1.5 text-xs font-medium whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">ホーム</span>
            </button>
            <img
              src={logoSrc || DEFAULT_LOGO_PATH}
              alt="ことのは時計ロゴ"
              className="w-7 h-7 object-contain bg-transparent shrink-0 drop-shadow-xs hidden xs:block"
            />
            <div className="min-w-0 flex items-baseline gap-2">
              <h1 className="font-mincho text-base sm:text-xl font-bold text-[#1F1B18] truncate">
                古文単語帳
              </h1>
              <span className="text-[11px] font-mono tabular-nums text-[#6B635B] shrink-0">
                発見 {codexSummary.discoveredCount}/{words.length}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:block">
              <ThemeSwitcherBar compact />
            </div>
            {onOpenJodoshi && (
              <button
                type="button"
                onClick={onOpenJodoshi}
                className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#9E5B63]/50 bg-[#FDF2F0] hover:bg-[#FCE6E2] text-xs font-bold text-[#7A3540] flex items-center gap-1 cursor-pointer whitespace-nowrap"
                title="助動詞専用ページへ"
              >
                <ScrollText className="w-3.5 h-3.5 text-[#9E5B63]" />
                <span className="hidden md:inline">助動詞</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowMobileFilter(s => !s)}
              className={`min-h-[38px] min-w-[38px] sm:min-w-0 p-2 sm:px-2.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                showMobileFilter || searchQuery || selectedPart !== 'all'
                  ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
              title="検索・章で絞り込む"
              aria-expanded={showMobileFilter}
            >
              <Filter className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">絞り込み</span>
            </button>

            <button
              type="button"
              onClick={() => setShowPosBar(s => !s)}
              className={`min-h-[38px] min-w-[38px] sm:min-w-0 p-2 sm:px-2.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                showPosBar || selectedPos !== 'all'
                  ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
              title="品詞フィルタ"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span className="hidden md:inline">品詞</span>
            </button>

            {hasCustomSheetUrl && onSyncSheet && (
              <button
                onClick={onSyncSheet}
                disabled={isSyncingSheet}
                className="min-h-[38px] min-w-[38px] sm:min-w-0 p-2 sm:px-2.5 rounded-lg text-xs font-medium bg-[#F5F0E6] border border-[#CFC5B0] hover:bg-[#EFE8D8] text-[#1F1B18] transition-colors disabled:opacity-50 cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap"
                title="スプレッドシート再読込"
              >
                <RotateCw className={`w-3.5 h-3.5 text-[#2F5D46] ${isSyncingSheet ? 'animate-spin' : ''}`} />
                <span className="hidden xl:inline">{isSyncingSheet ? '同期中' : '同期'}</span>
              </button>
            )}

            <button
              onClick={() => {
                setIsRedSheetMode(r => !r);
                setRevealedWordIds(new Set());
              }}
              className={`min-h-[38px] min-w-[38px] sm:min-w-0 flex items-center justify-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors border cursor-pointer whitespace-nowrap ${
                isRedSheetMode
                  ? 'bg-[#FDF2F0] border-[#B83B2A] text-[#B83B2A]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
              title="赤シート暗記モード"
            >
              {isRedSheetMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">赤シート</span>
            </button>

            <button
              type="button"
              onClick={() => handleOpenFlashDrill(false)}
              disabled={filteredWords.length === 0}
              className="min-h-[38px] px-2.5 py-1.5 rounded-lg border border-[#1E3F5A]/45 bg-[#F0F4F8] hover:bg-[#E2EAF2] disabled:opacity-40 text-[#1E3F5A] text-xs font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
              title="表示中または選択中の単語をその場でフラッシュカード確認"
            >
              <Layers className="w-3.5 h-3.5" />
              <span className="hidden md:inline">ミニテスト</span>
            </button>

            {selectedIds.size > 0 ? (
              <button
                onClick={handleStartSelectedOnly}
                className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{selectedIds.size}語稽古</span>
              </button>
            ) : (
              <button
                onClick={handleStartCurrentSlice}
                disabled={filteredWords.length === 0}
                className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] disabled:opacity-40 text-[#FCF9F2] text-xs font-bold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span className="hidden sm:inline">稽古 ({filteredWords.length}語)</span>
                <span className="sm:hidden">{filteredWords.length}語</span>
              </button>
            )}
          </div>
        </div>

        {/* Collapsible Search & Chapter/Status Filter Bar */}
        {showMobileFilter && (
          <div className="max-w-6xl mx-auto mt-2.5 pt-2.5 border-t border-[#E5DEC9] flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2 animate-tab-slide">
            <div className="relative w-full lg:w-80 shrink-0">
              <Search className="w-4 h-4 text-[#6B635B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="単語・漢字・品詞・意味・メモ・番号..."
                className="w-full h-9 bg-[#F5F0E6] border border-[#CFC5B0] rounded-lg pl-9 pr-8 text-xs sm:text-sm text-[#1F1B18] placeholder-[#8C8378] focus:outline-none focus:border-[#1E3F5A] transition-colors"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B635B] hover:text-[#1F1B18] cursor-pointer"
                  aria-label="検索語を消去"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 p-1 bg-[#EFE8D8] rounded-lg border border-[#DDD4C0] overflow-x-auto max-w-full text-xs">
              {[
                { id: 'all', label: 'すべて' },
                { id: 'due', label: `復習期日(${memorySummary.dueWords.length})` },
                { id: 'bold', label: `太字意味(${boldWordCount})` },
                ...KOBUN_CHAPTERS.map(ch => ({
                  id: ch.id,
                  label: `${ch.shortName}(${ch.start}〜${ch.end})`,
                })),
                { id: 'bookmarked', label: `要復習(${bookmarks.size})` },
                { id: 'mastered', label: `習得済(${mastered.size})` },
                ...(memoCount > 0 ? [{ id: 'memo', label: `メモ有(${memoCount})` }] : []),
                ...(appliedWordSet
                  ? [{ id: 'wordset', label: `セット:${appliedWordSet.name}` }]
                  : []),
                ...(selectedIds.size > 0
                  ? [{ id: 'selected', label: `選択中(${selectedIds.size})` }]
                  : []),
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedPart(tab.id)}
                  className={`min-h-[30px] px-2.5 py-1 rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedPart === tab.id
                      ? 'bg-[#FCF9F2] text-[#1F1B18] font-semibold shadow-xs'
                      : 'text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Collapsible Part-of-Speech Filter Strip */}
        {(showPosBar || selectedPos !== 'all') && (
          <div className="max-w-6xl mx-auto mt-2.5 pt-2.5 border-t border-[#E5DEC9] flex items-center gap-2 flex-wrap text-xs animate-tab-slide">
            <span className="text-[11px] font-medium text-[#6B635B] shrink-0">品詞:</span>
            <button
              type="button"
              onClick={() => setSelectedPos('all')}
              className={`px-2.5 py-1 rounded-sm border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedPos === 'all'
                  ? 'bg-[#1F1B18] text-[#FCF9F2] border-[#1F1B18]'
                  : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
              }`}
            >
              全品詞
            </button>
            {POS_LEGEND_ITEMS.map(pos => {
              const active = selectedPos === pos.id;
              return (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => setSelectedPos(active ? 'all' : pos.id)}
                  className={`inline-flex items-center rounded-sm border text-[11px] font-mincho transition-all cursor-pointer whitespace-nowrap ${
                    pos.containerClass
                  } ${active ? 'ring-2 ring-[#1F1B18]/40 font-bold' : 'opacity-85 hover:opacity-100'}`}
                >
                  <span className={`px-1.5 py-0.5 text-[10px] font-bold ${pos.sealClass}`}>
                    {pos.shortLabel}
                  </span>
                  <span className={`px-1.5 py-0.5 font-medium ${pos.detailTextClass}`}>
                    {pos.fullLabel}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Toolbar Strip: Density, Sort, RedSheet Target, Select, Review, Mastery */}
        <div className="max-w-6xl mx-auto mt-2 pt-2 border-t border-[#E5DEC9] flex flex-wrap items-center justify-between text-xs text-[#5C544B] gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
            {/* Density Switcher */}
            <div
              className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0]"
              role="group"
              aria-label="表示密度切り替え"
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
                    className={`min-h-[28px] px-2 py-0.5 rounded-md text-[11px] font-medium flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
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

            {/* Sort Select */}
            <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0]">
              <ArrowUpDown className="w-3 h-3 text-[#6B635B] shrink-0" />
              <select
                value={sortMode}
                onChange={e => setSortMode(e.target.value as WordbookSortMode)}
                aria-label="並び替え"
                className="bg-transparent text-[11px] font-semibold text-[#1F1B18] focus:outline-none cursor-pointer"
              >
                <option value="id">番号順</option>
                <option value="kana">五十音順</option>
                <option value="miss">苦手・誤答順</option>
                <option value="due">復習優先順</option>
                <option value="unmastered">未習得順</option>
              </select>
            </div>

            {/* Red-Sheet Target Toggle when Red-Sheet Active */}
            {isRedSheetMode && (
              <div className="inline-flex p-0.5 rounded-lg bg-[#FDF2F0] border border-[#B83B2A]/40">
                <button
                  type="button"
                  onClick={() => {
                    setRedSheetTarget('meaning');
                    setRevealedWordIds(new Set());
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    redSheetTarget === 'meaning'
                      ? 'bg-[#B83B2A] text-[#FCF9F2]'
                      : 'text-[#B83B2A]'
                  }`}
                >
                  意味隠し
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRedSheetTarget('word');
                    setRevealedWordIds(new Set());
                  }}
                  className={`px-2 py-0.5 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    redSheetTarget === 'word'
                      ? 'bg-[#B83B2A] text-[#FCF9F2]'
                      : 'text-[#B83B2A]'
                  }`}
                >
                  古語隠し
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleSelectAllFiltered}
              disabled={filteredWords.length === 0}
              className="min-h-[30px] px-2 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] text-[#1F1B18] font-medium flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-40 text-[11px]"
            >
              <CheckSquare className="w-3.5 h-3.5 text-[#1E3F5A]" />
              <span className="hidden sm:inline">表示中を選択</span>
              <span className="sm:hidden">全選択</span>
            </button>

            {onStartTodayReview10 && words.length > 0 && (
              <button
                type="button"
                onClick={onStartTodayReview10}
                className="min-h-[30px] px-2 py-1 rounded-md border border-[#1E3F5A]/45 bg-[#F0F4F8] hover:bg-[#E2EAF2] text-[#1E3F5A] font-semibold flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap text-[11px]"
              >
                <CalendarCheck className="w-3.5 h-3.5" />
                <span>復習10語</span>
                {memorySummary.dueWords.length > 0 && (
                  <span className="font-mono text-[10px]">({memorySummary.dueWords.length})</span>
                )}
              </button>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setSelectedPart('all');
                  setSelectedPos('all');
                  setCodexFilter('all');
                  setSortMode('id');
                }}
                className="min-h-[30px] px-2 py-1 rounded-md border border-[#CFC5B0] bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[#B83B2A] font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap text-[11px]"
              >
                <X className="w-3 h-3" />
                <span>解除</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-[11px]">
            <div className="flex items-center gap-1.5">
              <span className="hidden sm:inline">習得率</span>
              <div className="w-14 sm:w-20 h-1.5 bg-[#EFE8D8] rounded-full overflow-hidden">
                <div
                  style={{ width: `${masteredPercentage}%` }}
                  className="h-full bg-[#2F5D46] transition-all duration-300"
                />
              </div>
              <span className="font-mono tabular-nums text-[#2F5D46] font-semibold">
                {masteredPercentage}%
              </span>
            </div>
            <span className="text-[#B8AFA0]" aria-hidden="true">｜</span>
            <span className="font-mono tabular-nums text-[#6B635B]">
              {filteredWords.length}件
            </span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-3.5 pb-28 sm:p-5 sm:pb-24 space-y-3">
        {discoveryToast && (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl rpg-status-hud text-xs font-bold flex items-center gap-2 shadow-xl animate-wa-rise max-w-[92vw]">
            <Sparkles className="w-4 h-4 text-[#E5B85C] shrink-0" />
            <span>{discoveryToast}</span>
          </div>
        )}

        {/* Slim 1-Row Codex & Quick Tools Bar (Expands cleanly on demand) */}
        <section
          aria-label="図鑑進捗と単語セット操作"
          className="rpg-status-hud rounded-xl px-3.5 py-2.5 space-y-2.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <RpgMonSeal kanji={codexSummary.codexRankSeal} tier="gold" size="sm" />
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mincho text-sm font-bold text-[#FEF3C7]">
                    {codexSummary.codexTitle}
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-[#D4CBB8]">
                    図鑑 {codexSummary.completionPct}% ({codexSummary.discoveredCount}/{codexSummary.totalWords}) · 習得 {codexSummary.masteredCount}
                  </span>
                </div>
                <div className="w-44 sm:w-56 h-1.5 rounded-full rpg-exp-track overflow-hidden mt-1">
                  <div
                    style={{ width: `${Math.max(2, codexSummary.completionPct)}%` }}
                    className="h-full rpg-exp-fill transition-all duration-500"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleDiscoverRandomEntry}
                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-gradient-to-r from-[#D97706] to-[#B46914] hover:brightness-110 text-[#1F150B] font-bold text-[11px] flex items-center gap-1 cursor-pointer whitespace-nowrap"
              >
                <Compass className="w-3.5 h-3.5" />
                <span>未発見をめくる</span>
              </button>

              <button
                type="button"
                onClick={() => setCodexMysteryVeil(v => !v)}
                aria-pressed={codexMysteryVeil}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  codexMysteryVeil
                    ? 'bg-[#B83B2A] border-[#E5B85C] text-[#FCF9F2]'
                    : 'bg-[#2A211C] border-[#C6A463]/45 text-[#E5DEC9] hover:border-[#E5B85C]'
                }`}
              >
                <Lock className="w-3 h-3" />
                <span>{codexMysteryVeil ? '伏字中' : '伏字'}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCodexPanel(v => !v)}
                aria-expanded={showCodexPanel}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  showCodexPanel
                    ? 'bg-[#E5B85C] border-[#FEF3C7] text-[#1A1411]'
                    : 'bg-[#2A211C] border-[#C6A463]/45 text-[#E5DEC9] hover:border-[#E5B85C]'
                }`}
              >
                <span>章・図鑑</span>
                {showCodexPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setShowWordSetPanel(v => !v)}
                aria-expanded={showWordSetPanel}
                className={`min-h-[32px] px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 cursor-pointer transition-colors whitespace-nowrap ${
                  showWordSetPanel || appliedWordSet
                    ? 'bg-[#E5B85C] border-[#FEF3C7] text-[#1A1411]'
                    : 'bg-[#2A211C] border-[#C6A463]/45 text-[#E5DEC9] hover:border-[#E5B85C]'
                }`}
              >
                <span>マイセット</span>
                {showWordSetPanel ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>

          {showCodexPanel && (
            <div className="pt-2.5 border-t border-[#C6A463]/25 flex flex-col md:flex-row md:items-center justify-between gap-2 animate-tab-slide">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                {codexSummary.chapters.map(ch => {
                  const active = selectedPart === ch.chapterId;
                  return (
                    <button
                      key={ch.chapterId}
                      type="button"
                      onClick={() => setSelectedPart(active ? 'all' : ch.chapterId)}
                      className={`px-2 py-1 rounded-lg border text-[10px] font-mono whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer transition-all ${
                        active
                          ? 'bg-[#E5B85C] text-[#1A1411] border-[#FEF3C7] font-bold'
                          : ch.isComplete
                          ? 'bg-[#1D3B2B] text-[#86EFAC] border-[#4ADE80]/45'
                          : 'bg-[#281F1A] text-[#D4CBB8] border-[#C6A463]/30 hover:border-[#E5B85C]/70'
                      }`}
                    >
                      {ch.isComplete && <Crown className="w-3 h-3 text-[#FDE68A]" />}
                      <span className="font-mincho font-bold">{ch.shortName}</span>
                      <span>{ch.discovered}/{ch.total}</span>
                    </button>
                  );
                })}
              </div>

              <div className="inline-flex p-0.5 rounded-lg bg-[#14100D] border border-[#C6A463]/35 text-[11px] shrink-0 self-start md:self-auto">
                {[
                  { id: 'all' as const, label: '全図鑑' },
                  { id: 'discovered' as const, label: '発見済' },
                  { id: 'undiscovered' as const, label: '未発見' },
                  { id: 'mythic' as const, label: '秘伝・4級' },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCodexFilter(tab.id)}
                    className={`px-2 py-1 rounded-md cursor-pointer transition-colors whitespace-nowrap ${
                      codexFilter === tab.id
                        ? 'bg-[#E5B85C] text-[#1A1411] font-bold'
                        : 'text-[#C2B8AA] hover:text-[#FCF9F2]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>

        {showWordSetPanel && (
          <WordSetQuickBar
            allWords={words}
            currentRangeStart={
              filteredWords.length > 0
                ? Math.min(...filteredWords.map(w => w.id))
                : settings.rangeStart
            }
            currentRangeEnd={
              filteredWords.length > 0
                ? Math.max(...filteredWords.map(w => w.id))
                : settings.rangeEnd
            }
            selectedWordIds={Array.from(selectedIds)}
            activeWordSetId={appliedWordSet?.id ?? activeWordSetId}
            onApplyWordSet={(set, target) => {
              if (target === 'apply_only' || !target) {
                setAppliedWordSet(set);
                setSelectedPart('wordset');
                const resolved = resolveWordSetWords(set, words);
                if (set.kind === 'ids' && resolved.length > 0) {
                  setSelectedIds(new Set(resolved.map(w => w.id)));
                }
              }
              onApplyWordSet?.(set, target);
            }}
            allowCreate
            showLaunchActions
            title="マイ単語セット（範囲・選択語を保存＆1タップ適用）"
          />
        )}

        {filteredWords.length === 0 ? (
          <div className="text-center py-20 px-4 rounded-xl border border-dashed border-[#CFC5B0] bg-[#FCF9F2]">
            <BookOpen className="w-10 h-10 text-[#9E9382] mx-auto mb-3" />
            <h3 className="font-mincho text-lg font-bold text-[#1F1B18]">
              条件に一致する古文単語が見つかりませんでした
            </h3>
            <p className="text-xs text-[#5C544B] mt-1">
              検索キーワードを変更するか、絞り込みを初期化してください。
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedPart('all');
                setSelectedPos('all');
                setCodexFilter('all');
              }}
              className="mt-4 px-4 py-2 rounded-lg bg-[#1F1B18] text-[#FCF9F2] text-xs font-semibold hover:bg-[#322C27] transition-colors cursor-pointer"
            >
              絞り込みを初期化
            </button>
          </div>
        ) : (
          <div key={densityMode} className="animate-tab-slide">
          {densityMode === 'list' ? (
          /* ================= 3. LIST LEDGER VIEW ================= */
          <div className="bg-[#FCF9F2] border border-[#D4CBB8] rounded-2xl overflow-hidden shadow-xs">
            <div className="px-4 py-2 bg-[#F5F0E6] border-b border-[#E5DEC9] text-[11px] font-mincho text-[#6B635B] flex items-center justify-between">
              <span>一覧モード（単語タップで詳細・メモ編集）</span>
              <span className="font-mono">{filteredWords.length}語</span>
            </div>
            <div className="divide-y divide-[#EFE8D8]">
              {filteredWords.map(item => {
                const isBookmarked = bookmarks.has(item.id);
                const isMastered = mastered.has(item.id);
                const isSelected = selectedIds.has(item.id);
                const isRevealed = revealedWordIds.has(item.id);
                const isMeaningHidden = hideMeanings && !isRevealed;
                const isWordHidden = hideWords && !isRevealed;
                const summary = getPrimaryMeaningSummary(item);
                const memo = personalMemos[item.id];

                return (
                  <div
                    key={item.id}
                    onClick={() => openWordCodexEntry(item)}
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-[#FDF8F6]'
                        : isMastered
                        ? 'bg-[#F8FBF9]'
                        : 'hover:bg-[#F7F3EA]'
                    }`}
                  >
                    <div className="px-3 sm:px-4 py-2.5 flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2 sm:gap-3 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleSelect(item.id);
                          }}
                          className={`p-1 mt-0.5 rounded cursor-pointer shrink-0 ${
                            isSelected ? 'text-[#B83B2A]' : 'text-[#9E9382] hover:text-[#1F1B18]'
                          }`}
                          aria-label={`No.${item.id}を選択`}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>

                        <span className="font-mono text-xs text-[#6B635B] w-9 pt-1 shrink-0 tabular-nums">
                          {item.id}
                        </span>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 min-w-0">
                            {isWordHidden ? (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  handleToggleReveal(item.id);
                                }}
                                className="px-2 py-0.5 rounded bg-[#FDF2F0] text-[#B83B2A] text-xs font-semibold cursor-pointer min-w-[72px] sm:min-w-[100px] text-left"
                              >
                                タップで古語
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  openWordCodexEntry(item);
                                }}
                                className="font-mincho text-sm sm:text-base font-bold text-[#1F1B18] hover:text-[#B83B2A] cursor-pointer text-left truncate min-w-[72px] sm:min-w-[100px]"
                                title="詳細を見る"
                              >
                                {item.word}
                              </button>
                            )}

                            {item.partOfSpeech && (
                              <div className="hidden sm:block shrink-0">
                                <PartOfSpeechBadge partOfSpeech={item.partOfSpeech} size="sm" showDetail={false} />
                              </div>
                            )}

                            <div
                              onClick={e => {
                                if (hideMeanings) {
                                  e.stopPropagation();
                                  handleToggleReveal(item.id);
                                }
                              }}
                              className={`flex-1 min-w-0 text-xs sm:text-sm truncate cursor-pointer ${
                                isMeaningHidden
                                  ? 'px-2 py-0.5 rounded bg-[#FDF2F0] text-[#B83B2A] font-medium'
                                  : 'text-[#4A423A]'
                              }`}
                            >
                              {isMeaningHidden ? (
                                'タップで意味表示'
                              ) : item.meanings?.length || item.meaning ? (
                                <MeaningDisplay meaning={item.meaning} meanings={item.meanings} inline compact />
                              ) : (
                                summary
                              )}
                            </div>
                          </div>

                          {memo && (
                            <div className="text-[11px] text-[#6B4A12] dark:text-[#EBB862] flex items-center gap-1 truncate">
                              <StickyNote className="w-3 h-3 shrink-0" />
                              <span className="truncate">{memo}</span>
                            </div>
                          )}

                          {item.relatedForms && item.relatedForms.length > 0 && (
                            <div className="pt-1 border-t border-dashed border-[#E5DEC9] space-y-1">
                              {item.relatedForms.map((rel, rIdx) => (
                                <div key={rIdx} className="flex items-center gap-2 min-w-0 pl-1">
                                  <span className="text-[10px] font-semibold text-[#1E3F5A] shrink-0 whitespace-nowrap">
                                    [{rel.relationType || '関連語'}]
                                  </span>
                                  {isWordHidden ? (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleToggleReveal(item.id);
                                      }}
                                      className="px-2 py-0.5 rounded bg-[#FDF2F0] text-[#B83B2A] text-xs font-semibold cursor-pointer shrink-0"
                                    >
                                      タップで表示
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        openWordCodexEntry(item);
                                      }}
                                      className="font-mincho text-sm font-bold text-[#1F1B18] hover:text-[#B83B2A] cursor-pointer text-left truncate shrink-0"
                                    >
                                      {rel.word}
                                    </button>
                                  )}
                                  {rel.partOfSpeech && (
                                    <div className="hidden sm:block shrink-0">
                                      <PartOfSpeechBadge partOfSpeech={rel.partOfSpeech} size="sm" showDetail={false} />
                                    </div>
                                  )}
                                  <div
                                    onClick={e => {
                                      if (hideMeanings) {
                                        e.stopPropagation();
                                        handleToggleReveal(item.id);
                                      }
                                    }}
                                    className={`flex-1 min-w-0 text-xs sm:text-sm truncate cursor-pointer ${
                                      isMeaningHidden
                                        ? 'px-2 py-0.5 rounded bg-[#FDF2F0] text-[#B83B2A] font-medium'
                                        : 'text-[#4A423A]'
                                    }`}
                                  >
                                    {isMeaningHidden ? (
                                      'タップで意味表示'
                                    ) : (
                                      <MeaningDisplay meaning="" meanings={rel.meanings} inline compact />
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleBookmark(item.id);
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            isBookmarked ? 'text-[#B46914]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="要復習"
                        >
                          <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#B46914]' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleMastered(item.id);
                          }}
                          className={`p-1.5 rounded-lg cursor-pointer ${
                            isMastered ? 'text-[#2F5D46]' : 'text-[#9E9382] hover:text-[#5C544B]'
                          }`}
                          title="習得済み"
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : densityMode === 'compact' ? (
          /* ================= 2. COMPACT CARD GRID ================= */
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
            {filteredWords.map(item => {
              const isBookmarked = bookmarks.has(item.id);
              const isMastered = mastered.has(item.id);
              const isSelected = selectedIds.has(item.id);
              const isRevealed = revealedWordIds.has(item.id);
              const isMeaningHidden = hideMeanings && !isRevealed;
              const isWordHidden = hideWords && !isRevealed;
              const isDiscovered = checkWordDiscovered(item.id);
              const isVeiled = codexMysteryVeil && !isDiscovered;
              const rarity = getWordRarityInfo(item);
              const element = getWordElementInfo(item);
              const summary = getPrimaryMeaningSummary(item);
              const hasRelated = Boolean(item.relatedForms && item.relatedForms.length > 0);
              const compactKnowledge = getWordKnowledge(item, words);
              const memo = personalMemos[item.id];

              return (
                <div
                  key={item.id}
                  onClick={() => openWordCodexEntry(item)}
                  className={`p-3.5 rounded-xl border transition-all flex flex-col justify-between gap-2 min-w-0 relative cursor-pointer ${
                    item.relatedForms && item.relatedForms.length >= 2
                      ? 'sm:col-span-2 lg:col-span-3'
                      : hasRelated
                      ? 'sm:col-span-2'
                      : ''
                  } ${
                    isVeiled
                      ? 'bg-[#211A16] border-[#C6A463]/45 text-[#E5DEC9] hover:border-[#E5B85C]'
                      : isSelected
                      ? 'bg-[#FDF8F6] border-[#B83B2A] shadow-sm'
                      : isMastered
                      ? 'bg-[#FCF9F2] border-[#2F5D46]/65 hover:border-[#2F5D46]'
                      : 'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B83B2A]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 text-[11px] font-mono tabular-nums">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleToggleSelect(item.id);
                        }}
                        className={`cursor-pointer ${
                          isSelected ? 'text-[#B83B2A]' : 'text-[#9E9382] hover:text-[#1F1B18]'
                        }`}
                        aria-label={`No.${item.id}を選択`}
                      >
                        {isSelected ? (
                          <CheckSquare className="w-3.5 h-3.5" />
                        ) : (
                          <Square className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <span className={`font-semibold ${isVeiled ? 'text-[#FDE68A]' : 'text-[#1F1B18]'}`}>
                        #{String(item.id).padStart(3, '0')}
                      </span>
                      <span className={`text-[10px] font-semibold ${isVeiled ? 'text-[#E5B85C]' : 'text-[#8C2A1C]'}`}>
                        · {rarity.stars === 4 ? '秘伝' : `${rarity.stars}級`} · {element.kanji}
                      </span>
                    </div>

                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleToggleBookmark(item.id);
                        }}
                        className={`p-1 rounded cursor-pointer ${
                          isBookmarked ? 'text-[#B46914]' : 'text-[#9E9382] hover:text-[#5C544B]'
                        }`}
                        title="要復習"
                      >
                        <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#B46914]' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          handleToggleMastered(item.id);
                        }}
                        className={`p-1 rounded cursor-pointer ${
                          isMastered ? 'text-[#2F5D46]' : 'text-[#9E9382] hover:text-[#5C544B]'
                        }`}
                        title="習得済み"
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {isVeiled ? (
                    <div className="py-5 text-center space-y-1.5">
                      <Lock className="w-5 h-5 text-[#E5B85C] mx-auto opacity-85" />
                      <div className="font-mincho text-base font-bold tracking-widest text-[#FDE68A]">
                        ？？？
                      </div>
                      <div className="text-[10px] text-[#C2B8AA]">
                        タップで秘録を開封
                      </div>
                    </div>
                  ) : (
                    <div className="flex-1 flex flex-col justify-between gap-2">
                      {hasRelated ? (
                        <div className="w-full overflow-x-auto">
                          <div
                            className="grid divide-x divide-[#D4CBB8] items-stretch"
                            style={{
                              gridTemplateColumns: `repeat(${
                                1 + item.relatedForms!.length
                              }, minmax(120px, 1fr))`,
                            }}
                          >
                            <div className="pr-2.5 flex flex-col justify-between gap-2 min-w-0">
                              <div>
                                <div className="text-[10px] font-semibold text-[#6B635B] mb-0.5">見出し語</div>
                                <div className="flex items-baseline justify-between gap-1.5">
                                  {isWordHidden ? (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        handleToggleReveal(item.id);
                                      }}
                                      className="px-2 py-1 rounded bg-[#FDF2F0] text-[#B83B2A] text-xs font-semibold cursor-pointer"
                                    >
                                      タップで古語
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={e => {
                                        e.stopPropagation();
                                        openWordCodexEntry(item);
                                      }}
                                      className="font-mincho text-lg font-bold text-[#1F1B18] hover:text-[#B83B2A] text-left cursor-pointer truncate"
                                    >
                                      {item.word}
                                    </button>
                                  )}
                                  {item.partOfSpeech && (
                                    <PartOfSpeechBadge partOfSpeech={item.partOfSpeech} size="sm" showDetail={false} />
                                  )}
                                </div>
                              </div>
                              <div
                                onClick={e => {
                                  if (hideMeanings) {
                                    e.stopPropagation();
                                    handleToggleReveal(item.id);
                                  }
                                }}
                                className={`px-2.5 py-2 rounded-lg text-xs leading-snug cursor-pointer ${
                                  isMeaningHidden
                                    ? 'bg-[#FDF2F0] border border-[#B83B2A]/30 text-[#B83B2A] text-center font-medium'
                                    : 'bg-[#F5F0E6] border border-[#E5DEC9] text-[#2F2824]'
                                }`}
                              >
                                {isMeaningHidden ? (
                                  <span>タップで表示</span>
                                ) : (
                                  <span className="line-clamp-2">
                                    {item.meanings?.length || item.meaning ? (
                                      <MeaningDisplay meaning={item.meaning} meanings={item.meanings} inline compact />
                                    ) : (
                                      summary
                                    )}
                                  </span>
                                )}
                              </div>
                            </div>

                            {item.relatedForms!.map((rel, rIdx) => (
                              <div key={rIdx} className="pl-2.5 pr-1 flex flex-col justify-between gap-2 min-w-0">
                                <div>
                                  <div className="text-[10px] font-semibold text-[#1E3F5A] mb-0.5">
                                    {rel.relationType || '関連語'}
                                  </div>
                                  <div className="flex items-baseline justify-between gap-1.5">
                                    {isWordHidden ? (
                                      <button
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          handleToggleReveal(item.id);
                                        }}
                                        className="px-2 py-1 rounded bg-[#FDF2F0] text-[#B83B2A] text-xs font-semibold cursor-pointer"
                                      >
                                        タップで古語
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={e => {
                                          e.stopPropagation();
                                          openWordCodexEntry(item);
                                        }}
                                        className="font-mincho text-lg font-bold text-[#1F1B18] hover:text-[#B83B2A] text-left cursor-pointer truncate"
                                      >
                                        {rel.word}
                                      </button>
                                    )}
                                    {rel.partOfSpeech && (
                                      <PartOfSpeechBadge partOfSpeech={rel.partOfSpeech} size="sm" showDetail={false} />
                                    )}
                                  </div>
                                </div>
                                <div
                                  onClick={e => {
                                    if (hideMeanings) {
                                      e.stopPropagation();
                                      handleToggleReveal(item.id);
                                    }
                                  }}
                                  className={`px-2.5 py-2 rounded-lg text-xs leading-snug cursor-pointer ${
                                    isMeaningHidden
                                      ? 'bg-[#FDF2F0] border border-[#B83B2A]/30 text-[#B83B2A] text-center font-medium'
                                      : 'bg-[#F5F0E6] border border-[#E5DEC9] text-[#2F2824]'
                                  }`}
                                >
                                  {isMeaningHidden ? (
                                    <span>タップで表示</span>
                                  ) : (
                                    <span className="line-clamp-2">
                                      <MeaningDisplay meaning="" meanings={rel.meanings} inline compact />
                                    </span>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex items-baseline justify-between gap-2">
                            {isWordHidden ? (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  handleToggleReveal(item.id);
                                }}
                                className="px-2.5 py-1 rounded bg-[#FDF2F0] border border-[#B83B2A]/35 text-[#B83B2A] text-xs font-semibold cursor-pointer"
                              >
                                タップで古語
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={e => {
                                  e.stopPropagation();
                                  openWordCodexEntry(item);
                                }}
                                className="font-mincho text-lg font-bold text-[#1F1B18] hover:text-[#B83B2A] text-left cursor-pointer truncate"
                              >
                                {item.word}
                              </button>
                            )}
                            {item.partOfSpeech && (
                              <PartOfSpeechBadge partOfSpeech={item.partOfSpeech} size="sm" showDetail={false} />
                            )}
                          </div>

                          <div
                            onClick={e => {
                              if (hideMeanings) {
                                e.stopPropagation();
                                handleToggleReveal(item.id);
                              }
                            }}
                            className={`px-2.5 py-2 rounded-lg text-xs leading-snug cursor-pointer ${
                              isMeaningHidden
                                ? 'bg-[#FDF2F0] border border-[#B83B2A]/30 text-[#B83B2A] text-center font-medium'
                                : 'bg-[#F5F0E6] border border-[#E5DEC9] text-[#2F2824]'
                            }`}
                          >
                            {isMeaningHidden ? (
                              <span>タップで表示</span>
                            ) : (
                              <span className="line-clamp-2">
                                {item.meanings?.length || item.meaning ? (
                                  <MeaningDisplay meaning={item.meaning} meanings={item.meanings} inline compact />
                                ) : (
                                  summary
                                )}
                              </span>
                            )}
                          </div>
                        </div>
                      )}

                      {!isMeaningHidden && (memo || compactKnowledge.mnemonic) && (
                        <div className="text-[10px] text-[#6B4A12] dark:text-[#EBB862] bg-[#FEF8EC] dark:bg-[#2B2418] border border-[#E5DEC9] dark:border-[#4B3E2B] rounded px-2 py-1 line-clamp-1">
                          {memo ? `メモ：${memo}` : `覚え方：${compactKnowledge.mnemonic}`}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          /* ================= 1. DETAILED CARD GRID (Clean & Structured) ================= */
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredWords.map(item => {
              const isBookmarked = bookmarks.has(item.id);
              const isMastered = mastered.has(item.id);
              const isSelected = selectedIds.has(item.id);
              const isRevealed = revealedWordIds.has(item.id);
              const isMeaningHidden = hideMeanings && !isRevealed;
              const isWordHidden = hideWords && !isRevealed;
              const isDiscovered = checkWordDiscovered(item.id);
              const isVeiled = codexMysteryVeil && !isDiscovered;
              const rarity = getWordRarityInfo(item);
              const element = getWordElementInfo(item);
              const partInfo = getKobunPart(item.id);
              const hasRelated = Boolean(item.relatedForms && item.relatedForms.length > 0);
              const memo = personalMemos[item.id];
              const missCount = gameStats.wordMissCounts[item.id] || 0;

              return (
                <div
                  key={item.id}
                  onClick={() => openWordCodexEntry(item)}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between cursor-pointer relative overflow-hidden ${
                    hasRelated ? 'md:col-span-2' : ''
                  } ${
                    isVeiled
                      ? 'bg-gradient-to-br from-[#231B16] to-[#17120F] border-[#C6A463]/55 text-[#E5DEC9] hover:border-[#E5B85C]'
                      : isSelected
                      ? 'bg-[#FDF8F6] border-[#B83B2A] shadow-sm'
                      : isMastered
                      ? 'bg-[#FCF9F2] border-[#2F5D46]/65'
                      : 'bg-[#FCF9F2] border-[#D4CBB8] hover:border-[#B8AFA0]'
                  }`}
                >
                  <div>
                    {/* Clean Typographic Metadata Header (No Pill Clutter) */}
                    <div className={`flex items-center justify-between gap-2 pb-2.5 border-b ${isVeiled ? 'border-[#C6A463]/25' : 'border-[#E5DEC9]'}`}>
                      <div className={`flex items-center gap-1.5 text-[11px] font-mono tabular-nums min-w-0 flex-wrap ${isVeiled ? 'text-[#D4CBB8]' : 'text-[#6B635B]'}`}>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleSelect(item.id);
                          }}
                          className={`p-0.5 rounded transition-colors cursor-pointer flex items-center justify-center ${
                            isSelected ? 'text-[#B83B2A]' : 'text-[#9E9382] hover:text-[#1F1B18]'
                          }`}
                          title={isSelected ? '選択を解除' : 'この単語を学習リストに選択'}
                          aria-pressed={isSelected}
                        >
                          {isSelected ? (
                            <CheckSquare className="w-4 h-4" />
                          ) : (
                            <Square className="w-4 h-4" />
                          )}
                        </button>
                        <span className={`font-bold ${isVeiled ? 'text-[#FDE68A]' : 'text-[#1F1B18]'}`}>
                          #{String(item.id).padStart(3, '0')}
                        </span>
                        {partInfo && (
                          <span className="font-mincho">· {partInfo.shortName}</span>
                        )}
                        <span className={rarity.stars === 4 ? 'text-[#B83B2A] font-bold' : ''}>
                          · {rarity.badgeText}
                        </span>
                        <span>· {element.kanji}印</span>
                        {missCount > 0 && (
                          <span className="text-[#B83B2A] font-bold">· 誤{missCount}</span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[10px] font-bold mr-1 ${
                            isMastered
                              ? 'text-[#2F5D46]'
                              : isDiscovered
                              ? 'text-[#6B635B]'
                              : 'text-[#B46914]'
                          }`}
                        >
                          {isMastered ? '極印' : isDiscovered ? '登録' : '未発見'}
                        </span>
                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleBookmark(item.id);
                          }}
                          className={`p-1 rounded-lg transition-colors cursor-pointer ${
                            isBookmarked
                              ? 'text-[#B46914]'
                              : 'text-[#9E9382] hover:text-[#5C544B] hover:bg-[#EFE8D8]'
                          }`}
                          title={isBookmarked ? '要復習を解除' : '要復習に追加'}
                        >
                          <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#B46914]' : ''}`} />
                        </button>

                        <button
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            handleToggleMastered(item.id);
                          }}
                          className={`p-1 rounded-lg transition-colors cursor-pointer ${
                            isMastered
                              ? 'text-[#2F5D46]'
                              : 'text-[#9E9382] hover:text-[#5C544B] hover:bg-[#EFE8D8]'
                          }`}
                          title={isMastered ? '習得済みを解除' : '習得済みにする'}
                        >
                          <CheckCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {isVeiled ? (
                      <div className="py-10 text-center space-y-2.5">
                        <div className="w-12 h-12 rounded-2xl mx-auto bg-[#2D231C] border border-[#C6A463]/50 flex items-center justify-center">
                          <Lock className="w-6 h-6 text-[#E5B85C]" />
                        </div>
                        <div className="font-mincho text-2xl font-bold tracking-[0.25em] text-[#FDE68A]">
                          ？？？
                        </div>
                        <p className="text-xs text-[#C2B8AA]">
                          タップして図鑑に登録
                        </p>
                      </div>
                    ) : (
                      <div className="pt-3 space-y-2">
                        <WordWithRelatedDisplay
                          word={item}
                          showWordHeading={!isWordHidden}
                          onRevealWordHeading={() => handleToggleReveal(item.id)}
                          showMeanings={!isMeaningHidden}
                          includeMeaningArea
                          showNotes
                          centered={false}
                          size="md"
                          onWordClick={() => openWordCodexEntry(item)}
                          onRevealMeanings={
                            hideMeanings ? () => handleToggleReveal(item.id) : undefined
                          }
                          revealPromptText="タップして意味を表示"
                          mainExtraSlot={
                            <div onClick={e => e.stopPropagation()} className="space-y-1.5">
                              {memo && (
                                <div className="px-2.5 py-1.5 rounded-lg bg-[#FBF4E4] border border-[#C6A463]/45 text-[11px] text-[#6B4A12] flex items-start gap-1.5">
                                  <StickyNote className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#B46914]" />
                                  <span className="leading-snug">{memo}</span>
                                </div>
                              )}
                              <WordKnowledgeCard
                                word={item}
                                allWords={words}
                                compact
                                onJumpToWord={target => openWordCodexEntry(target)}
                              />
                            </div>
                          }
                        />
                      </div>
                    )}
                  </div>

                  <div className={`pt-2.5 mt-3 flex items-center justify-between border-t text-xs ${isVeiled ? 'border-[#C6A463]/25 text-[#C2B8AA]' : 'border-[#EFE8D8] text-[#6B635B]'}`}>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleToggleSelect(item.id);
                      }}
                      className={`font-medium cursor-pointer transition-colors inline-flex items-center gap-1 ${
                        isSelected ? 'text-[#B83B2A] font-semibold' : 'hover:text-[#1F1B18]'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>選択中</span>
                        </>
                      ) : (
                        '選択して個別学習'
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        onStartWithRange(item.id, Math.max(item.id, Math.min(maxWordId, item.id + 9)));
                      }}
                      className="text-[#1E3F5A] hover:text-[#B83B2A] transition-colors flex items-center gap-0.5 font-semibold cursor-pointer"
                    >
                      <span>ここから10語</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
        </div>
        )}
      </main>

      {/* Sticky Bulk Action Bar when Words Are Selected */}
      {selectedIds.size > 0 && createPortal(
        <div className="fixed bottom-20 md:bottom-5 left-1/2 -translate-x-1/2 z-[65] w-[94vw] max-w-4xl rpg-frame rounded-2xl px-3.5 py-2.5 shadow-2xl flex flex-wrap items-center justify-between gap-2 animate-wa-rise">
          <div className="flex items-center gap-2 text-xs font-bold text-[#1F1B18]">
            <CheckSquare className="w-4 h-4 text-[#B83B2A]" />
            <span>{selectedIds.size}語を選択中</span>
            <button
              type="button"
              onClick={handleClearSelection}
              className="text-[11px] font-medium text-[#6B635B] hover:text-[#1F1B18] underline cursor-pointer ml-1"
            >
              解除
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleBulkMastered}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#2F5D46] hover:bg-[#234836] text-[#FCF9F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>一括習得済</span>
            </button>
            <button
              type="button"
              onClick={handleBulkBookmarked}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#FEF3C7] border border-[#D97706]/50 hover:bg-[#FDE68A] text-[#92400E] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Star className="w-3.5 h-3.5" />
              <span>一括要復習</span>
            </button>
            <button
              type="button"
              onClick={() => handleOpenFlashDrill(true)}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#F0F4F8] border border-[#1E3F5A]/45 hover:bg-[#E2EAF2] text-[#1E3F5A] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>ミニテスト</span>
            </button>
            {onStartDojoWithWords && (
              <>
                <button
                  type="button"
                  onClick={() => onStartDojoWithWords(getTargetWordIds(), 'quiz')}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1E3F5A] hover:bg-[#163046] text-[#FCF9F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>四択</span>
                </button>
                <button
                  type="button"
                  onClick={() => onStartDojoWithWords(getTargetWordIds(), 'sushida')}
                  className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
                >
                  <Utensils className="w-3.5 h-3.5" />
                  <span>寿司打</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleStartSelectedOnly}
              className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#1F1B18] hover:bg-[#322C27] text-[#FCF9F2] text-[11px] font-bold flex items-center gap-1 cursor-pointer whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>タイマー</span>
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* Quick In-Page Flash Drill Modal */}
      {showFlashDrill && drillWords.length > 0 && (() => {
        const current = drillWords[drillIndex];
        const isMastered = mastered.has(current.id);
        const isBookmarked = bookmarks.has(current.id);
        const memo = personalMemos[current.id];

        return createPortal(
          <div
            className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#1A1614]/70 backdrop-blur-xs animate-backdrop-fade"
            onClick={() => setShowFlashDrill(false)}
          >
            <div
              className="w-full max-w-xl rpg-frame rounded-3xl p-5 sm:p-7 space-y-4 animate-modal-slide relative"
              onClick={e => e.stopPropagation()}
            >

              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#D4CBB8] dark:border-[#352E27] relative z-10">
                <div className="flex items-center gap-2">
                  <Layers className="w-4 h-4 text-[#B83B2A]" />
                  <span className="font-mincho text-sm font-bold text-[#1F1B18] dark:text-[#F4EFE6]">
                    単語帳ミニテスト
                  </span>
                  <span className="font-mono text-xs text-[#6B635B] dark:text-[#B5AAA0] tabular-nums">
                    {drillIndex + 1} / {drillWords.length}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <div className="inline-flex p-0.5 rounded-lg bg-[#EFE8D8] border border-[#DDD4C0] text-[11px]">
                    <button
                      type="button"
                      onClick={() => {
                        setDrillDirection('word_to_meaning');
                        setDrillFlipped(false);
                      }}
                      className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                        drillDirection === 'word_to_meaning'
                          ? 'bg-[#FCF9F2] text-[#1F1B18] font-bold'
                          : 'text-[#5C544B]'
                      }`}
                    >
                      古語→意味
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setDrillDirection('meaning_to_word');
                        setDrillFlipped(false);
                      }}
                      className={`px-2 py-0.5 rounded cursor-pointer whitespace-nowrap ${
                        drillDirection === 'meaning_to_word'
                          ? 'bg-[#FCF9F2] text-[#1F1B18] font-bold'
                          : 'text-[#5C544B]'
                      }`}
                    >
                      意味→古語
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={handleShuffleDrill}
                    className="min-h-[32px] px-2 py-1 rounded-lg bg-[#F5F0E6] border border-[#CFC5B0] text-xs text-[#1F1B18] hover:bg-[#EFE8D8] cursor-pointer"
                    title="シャッフル"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowFlashDrill(false)}
                    className="min-h-[32px] min-w-[32px] p-1 rounded-lg hover:bg-[#EFE8D8] text-[#5C544B] cursor-pointer flex items-center justify-center"
                    aria-label="閉じる"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Card Body */}
              <div
                onClick={() => setDrillFlipped(f => !f)}
                className="min-h-[210px] rounded-2xl bg-[#FCF9F2] border border-[#D4CBB8] p-5 flex flex-col items-center justify-center text-center gap-3 cursor-pointer relative z-10 hover:border-[#B83B2A]/45 transition-colors"
              >
                <div className="text-[11px] font-mono text-[#6B635B]">
                  #{String(current.id).padStart(3, '0')} · タップで{drillFlipped ? '裏面を閉じる' : '答えを確認'}
                </div>

                {drillDirection === 'word_to_meaning' ? (
                  <WordWithRelatedDisplay
                    word={current}
                    showWordHeading
                    showMeanings={drillFlipped}
                    includeMeaningArea
                    showNotes={drillFlipped}
                    centered
                    size="lg"
                    onRevealMeanings={() => setDrillFlipped(true)}
                  />
                ) : (
                  <WordWithRelatedDisplay
                    word={current}
                    showWordHeading={drillFlipped}
                    onRevealWordHeading={() => setDrillFlipped(true)}
                    showMeanings
                    includeMeaningArea
                    showNotes={drillFlipped}
                    centered
                    size="lg"
                  />
                )}

                {drillFlipped && memo && (
                  <div className="w-full max-w-md px-3 py-1.5 rounded-lg bg-[#FBF4E4] border border-[#C6A463]/45 text-xs text-[#6B4A12]">
                    メモ：{memo}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 relative z-10">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleToggleBookmark(current.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      isBookmarked
                        ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                        : 'rpg-btn-wood text-[#5C544B]'
                    }`}
                  >
                    <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#B46914]' : ''}`} />
                    <span>要復習</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleMastered(current.id)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                      isMastered
                        ? 'bg-[#2F5D46] border-[#1D402E] text-[#FCF9F2]'
                        : 'rpg-btn-wood text-[#5C544B]'
                    }`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" />
                    <span>習得済</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-mono text-[#6B635B] hidden sm:inline">
                    確認 {drillDoneCount}語
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDrillStep(-1)}
                    className="min-h-[36px] px-3 py-1.5 rounded-xl rpg-btn-wood text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>前へ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDrillStep(1)}
                    className="min-h-[36px] px-4 py-1.5 rounded-xl rpg-btn-primary text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <span>次へ</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}

      {/* Word Detail Fullscreen Window with Prev/Next & Personal Memo */}
      {detailWord && (() => {
        const rarity = getWordRarityInfo(detailWord);
        const element = getWordElementInfo(detailWord);
        const isMastered = mastered.has(detailWord.id);
        const isBookmarked = bookmarks.has(detailWord.id);
        const memState = memorySummary.memoryMap[detailWord.id];
        const masteryRankLabel = isMastered
          ? '習得済み'
          : memState
          ? `定着 Lv.${Math.min(5, memState.hitStreak + 1)}`
          : '未定着';

        return createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`No.${detailWord.id} ${detailWord.word} の詳細`}
            className="fixed inset-0 z-[75] h-[100dvh] w-screen bg-[#F5F0E6] dark:bg-[#141210] washi-canvas flex flex-col overflow-hidden animate-modal-slide"
          >
            {/* Fullscreen Sticky Window Bar */}
            <header className="shrink-0 h-14 sm:h-16 px-4 sm:px-8 border-b border-[#D4CBB8] dark:border-[#352E27] bg-[#FCF9F2]/95 dark:bg-[#1B1714]/95 backdrop-blur-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setDetailWord(null)}
                  className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#F5F0E6] dark:bg-[#26201B] border border-[#D4CBB8] dark:border-[#3A322A] hover:bg-[#EFE8D8] text-xs font-bold text-[#1F1B18] dark:text-[#F4EFE6] flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>一覧へ戻る</span>
                </button>
                <div className="flex items-center gap-1.5 text-xs font-mono truncate">
                  <span className="font-bold text-[#1F1B18] dark:text-[#F4EFE6] tabular-nums">
                    #{String(detailWord.id).padStart(3, '0')}
                  </span>
                  <span className="text-[#9E9382]">·</span>
                  <span className="font-bold text-[#8C2A1C] dark:text-[#F38E98] truncate">
                    {rarity.badgeText}
                  </span>
                  <span className="hidden md:inline text-[#9E9382]">·</span>
                  <span className="hidden md:inline font-mincho text-[#5C544B] dark:text-[#C2B8AA] truncate">
                    {element.label} · {getKobunPart(detailWord.id)?.shortName}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleBookmark(detailWord.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    isBookmarked
                      ? 'bg-[#FEF3C7] border-[#D97706] text-[#92400E]'
                      : 'bg-[#F5F0E6] dark:bg-[#26201B] border-[#D4CBB8] dark:border-[#3A322A] text-[#5C544B] dark:text-[#C2B8AA]'
                  }`}
                  title={isBookmarked ? '要復習中' : '要復習へ'}
                >
                  <Star className={`w-3.5 h-3.5 ${isBookmarked ? 'fill-[#B46914]' : ''}`} />
                  <span className="hidden sm:inline">{isBookmarked ? '要復習中' : '要復習'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleMastered(detailWord.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl border text-xs font-bold flex items-center gap-1 cursor-pointer ${
                    isMastered
                      ? 'bg-[#2F5D46] border-[#1D402E] text-[#FCF9F2]'
                      : 'bg-[#F5F0E6] dark:bg-[#26201B] border-[#D4CBB8] dark:border-[#3A322A] text-[#5C544B] dark:text-[#C2B8AA]'
                  }`}
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isMastered ? '習得済' : '習得にする'}</span>
                </button>

                {filteredWords.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStepDetail(-1)}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#F5F0E6] dark:bg-[#26201B] border border-[#D4CBB8] dark:border-[#3A322A] hover:bg-[#EFE8D8] text-[#1F1B18] dark:text-[#F4EFE6] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="前の単語"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span className="hidden md:inline">前</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStepDetail(1)}
                      className="min-h-[36px] px-2.5 py-1 rounded-xl bg-[#F5F0E6] dark:bg-[#26201B] border border-[#D4CBB8] dark:border-[#3A322A] hover:bg-[#EFE8D8] text-[#1F1B18] dark:text-[#F4EFE6] text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      title="次の単語"
                    >
                      <span className="hidden md:inline">次</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() => setDetailWord(null)}
                  className="min-h-[36px] min-w-[36px] p-1.5 rounded-xl hover:bg-[#EFE8D8] dark:hover:bg-[#2A231E] text-[#5C544B] dark:text-[#C2B8AA] cursor-pointer flex items-center justify-center"
                  aria-label="閉じる"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </header>

            {/* Fullscreen Scrollable Content */}
            <div className="flex-1 min-h-0 overflow-y-auto">
              <div className="max-w-4xl mx-auto px-4 sm:px-8 py-6 sm:py-8 space-y-6 select-text">
                {/* Status Strip */}
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27]">
                    <div className="text-[11px] text-[#6B635B] dark:text-[#B5AAA0]">習得状態</div>
                    <div className="font-mincho text-sm font-bold text-[#2F5D46] dark:text-[#86EFAC] mt-0.5">
                      {masteryRankLabel}
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27]">
                    <div className="text-[11px] text-[#6B635B] dark:text-[#B5AAA0]">語義数</div>
                    <div className="font-mono text-sm font-bold text-[#1E3F5A] dark:text-[#93C5FD] mt-0.5 tabular-nums">
                      {(detailWord.meanings?.length || 1)}義
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27]">
                    <div className="text-[11px] text-[#6B635B] dark:text-[#B5AAA0]">誤答回数</div>
                    <div className="font-mono text-sm font-bold text-[#8C2A1C] dark:text-[#FCA5A5] mt-0.5 tabular-nums">
                      {gameStats.wordMissCounts[detailWord.id] || 0}回
                    </div>
                  </div>
                </div>

                {/* Main Word & Meanings Card */}
                <div className="wa-card rounded-2xl p-5 sm:p-7">
                  <WordWithRelatedDisplay
                    word={detailWord}
                    showMeanings
                    includeMeaningArea
                    showNotes
                    centered={false}
                    size="lg"
                  />
                </div>

                {/* Word Knowledge / Etymology / Related */}
                <WordKnowledgeCard
                  word={detailWord}
                  allWords={words}
                  onJumpToWord={target => openWordCodexEntry(target)}
                />

                {/* Personal Study Memo Editor */}
                <div className="p-4 sm:p-5 rounded-2xl bg-[#FCF9F2] dark:bg-[#1E1A17] border border-[#D4CBB8] dark:border-[#352E27] space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#1F1B18] dark:text-[#F4EFE6] flex items-center gap-1.5">
                      <StickyNote className="w-4 h-4 text-[#B46914]" />
                      自分用メモ・ゴロ合わせ
                    </span>
                    {memoSavedToast && (
                      <span className="text-[11px] font-bold text-[#2F5D46] dark:text-[#86EFAC]">
                        保存しました
                      </span>
                    )}
                  </div>
                  <textarea
                    value={memoDraft}
                    onChange={e => setMemoDraft(e.target.value)}
                    rows={3}
                    placeholder="覚え方や例文のメモを残せます..."
                    className="w-full rounded-xl bg-[#F5F0E6] dark:bg-[#141210] border border-[#CFC5B0] dark:border-[#3A322A] px-3 py-2 text-sm text-[#1F1B18] dark:text-[#F4EFE6] placeholder-[#8C8378] focus:outline-none focus:border-[#1E3F5A] resize-y"
                  />
                  <div className="flex items-center justify-end gap-2">
                    {memoDraft && (
                      <button
                        type="button"
                        onClick={() => {
                          setMemoDraft('');
                          const updated = saveWordPersonalMemo(detailWord.id, '');
                          setPersonalMemos(updated);
                          setMemoSavedToast(true);
                          window.setTimeout(() => setMemoSavedToast(false), 1800);
                        }}
                        className="px-3 py-1.5 rounded-lg text-xs text-[#6B635B] hover:text-[#1F1B18] cursor-pointer"
                      >
                        消去
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleSaveMemo}
                      className="px-4 py-1.5 rounded-xl bg-[#1E3F5A] hover:bg-[#163046] text-[#FCF9F2] text-xs font-bold cursor-pointer"
                    >
                      メモを保存
                    </button>
                  </div>
                </div>

                {/* Bottom Action Footer */}
                <div className="pt-2 pb-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#D4CBB8] dark:border-[#352E27]">
                  <button
                    type="button"
                    onClick={() => setDetailWord(null)}
                    className="rpg-btn-wood min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    <span>一覧へ戻る</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const id = detailWord.id;
                      setDetailWord(null);
                      onStartWithRange(id, Math.max(id, Math.min(maxWordId, id + 9)));
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-xl rpg-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>この単語から10語稽古</span>
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        );
      })()}
    </div>
  );
};
