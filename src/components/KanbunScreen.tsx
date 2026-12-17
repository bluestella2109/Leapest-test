import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Grid2x2,
  Maximize2,
  Minimize2,
  RotateCw,
  ScrollText,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {
  KANBUN_CATEGORIES,
  KanbunCategory,
  KanbunPatternEntry,
  OkijiEntry,
} from '../data/kanbunData';
import { KanbunGlyphText } from './KanbunGlyphText';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';
import { SiteLogo } from './SiteLogo';

interface KanbunScreenProps {
  patterns: KanbunPatternEntry[];
  okijiList: OkijiEntry[];
  onSyncKanbun?: () => Promise<void> | void;
  isSyncingKanbun?: boolean;
  onBackToHome: () => void;
  onOpenWordbook: () => void;
  onOpenHyakunin?: () => void;
}

type KanbunTab = 'patterns' | 'okiji';

function computeCategorySpans(entries: KanbunPatternEntry[]) {
  const spans: Array<{ key: string; label: string; span: number }> = [];
  for (const item of entries) {
    const prev = spans[spans.length - 1];
    if (prev && prev.key === item.category) {
      prev.span += 1;
    } else {
      spans.push({ key: item.category, label: item.category, span: 1 });
    }
  }
  return spans;
}

function splitVerticalChunks(text: string, maxChars: number): string[] {
  const clean = (text || '')
    .replace(/\(/g, '（')
    .replace(/\)/g, '）')
    .replace(/\//g, '・')
    .trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let cursor = 0;
  while (cursor < clean.length) {
    if (clean.length - cursor <= maxChars) {
      chunks.push(clean.slice(cursor));
      break;
    }
    const win = clean.slice(cursor, cursor + maxChars);
    let cut = -1;
    for (let i = win.length - 1; i >= Math.floor(maxChars * 0.45); i--) {
      const ch = win[i];
      if (ch === '。' || ch === '、' || ch === '・' || ch === '）' || ch === ' ') {
        cut = i + 1;
        break;
      }
    }
    if (cut <= 0) cut = maxChars;
    chunks.push(clean.slice(cursor, cursor + cut));
    cursor += cut;
  }
  return chunks;
}

export const KanbunScreen: React.FC<KanbunScreenProps> = ({
  patterns,
  okijiList,
  onSyncKanbun,
  isSyncingKanbun = false,
  onBackToHome,
  onOpenWordbook,
  onOpenHyakunin,
}) => {
  const [activeTab, setActiveTab] = useState<KanbunTab>('patterns');
  const [selectedCategory, setSelectedCategory] = useState<'all' | KanbunCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [redSheetMode, setRedSheetMode] = useState(false);
  const [revealedCells, setRevealedCells] = useState<Set<string>>(new Set());
  const [isChartFullscreen, setIsChartFullscreen] = useState(false);
  const [selectedPattern, setSelectedPattern] = useState<KanbunPatternEntry | null>(null);
  const [selectedOkiji, setSelectedOkiji] = useState<OkijiEntry | null>(null);

  const chartScrollRef = useRef<HTMLDivElement>(null);
  const fullscreenChartScrollRef = useRef<HTMLDivElement>(null);

  const filteredPatterns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return patterns.filter(p => {
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        p.titlePlain.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.reading.toLowerCase().includes(q) ||
        p.meanings.some(m => m.toLowerCase().includes(q)) ||
        (p.altNote || '').toLowerCase().includes(q)
      );
    });
  }, [patterns, selectedCategory, searchQuery]);

  // Reverse order inside LTR table so column #1 sits immediately to the left of the RIGHT-side sticky header (matching JodoshiScreen)
  const displayPatterns = useMemo(() => [...filteredPatterns].reverse(), [filteredPatterns]);
  const displayOkiji = useMemo(() => [...okijiList].reverse(), [okijiList]);

  const categorySpans = useMemo(() => computeCategorySpans(displayPatterns), [displayPatterns]);

  const categoryCounts = useMemo(() => {
    const map: Record<string, number> = { all: patterns.length };
    for (const c of KANBUN_CATEGORIES) {
      map[c] = patterns.filter(p => p.category === c).length;
    }
    return map;
  }, [patterns]);

  const scrollToRightEdge = useCallback(() => {
    [chartScrollRef.current, fullscreenChartScrollRef.current].forEach(el => {
      if (el) el.scrollLeft = el.scrollWidth;
    });
  }, []);

  useEffect(() => {
    const id = requestAnimationFrame(() => {
      scrollToRightEdge();
    });
    return () => cancelAnimationFrame(id);
  }, [activeTab, isChartFullscreen, selectedCategory, searchQuery, scrollToRightEdge]);

  useEffect(() => {
    if (!isChartFullscreen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsChartFullscreen(false);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isChartFullscreen]);

  const panChart = (deltaPx: number) => {
    const el = isChartFullscreen ? fullscreenChartScrollRef.current : chartScrollRef.current;
    if (!el) return;
    el.scrollBy({ left: deltaPx, behavior: 'smooth' });
  };

  const toggleRevealCell = (key: string) => {
    if (!redSheetMode) return;
    setRevealedCells(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  /* ================= 1. 句法一覧 縦書きテーブル（助動詞表と同系統・iPad一画面フィット） ================= */
  const renderPatternsTable = (fullscreen = false) => {
    if (filteredPatterns.length === 0) {
      return (
        <div className="wa-card rounded-2xl p-8 text-center space-y-2">
          <p className="font-mincho text-sm font-bold text-[#1F1B18]">
            一致する句法が見つかりませんでした
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedCategory('all');
              setSearchQuery('');
            }}
            className="px-4 py-1.5 rounded-lg bg-[#B83B2A] text-[#FCF9F2] text-xs font-bold cursor-pointer"
          >
            絞り込みをリセット
          </button>
        </div>
      );
    }

    return (
      <div
        ref={fullscreen ? fullscreenChartScrollRef : chartScrollRef}
        className={`w-full overflow-x-auto rounded-2xl border-2 border-[#B8AFA0] dark:border-[#4A3F37] wa-jodoshi-cell-bg shadow-sm ${
          fullscreen ? 'flex-1 min-h-0 overflow-y-auto' : 'max-h-[calc(100dvh-11.5rem)] overflow-y-auto'
        }`}
      >
        <table
          className="border-collapse text-[#1F1B18] dark:text-[#F2ECE1] min-w-full w-max"
          style={{ direction: 'ltr' }}
        >
          <thead>
            {/* Row 1: 分類マージヘッダー */}
            <tr className="border-b border-[#9E9382] dark:border-[#5C4E42]">
              {categorySpans.map((grp, idx) => (
                <th
                  key={`${grp.key}-${idx}`}
                  colSpan={grp.span}
                  className="border border-[#BFB5A2] dark:border-[#4A3F37] wa-jodoshi-head-bg px-2 py-1 text-center font-sans font-bold text-[11px] sm:text-xs tracking-[0.14em] whitespace-nowrap"
                >
                  {grp.label}
                </th>
              ))}
              <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-1 text-center align-middle">
                <span className="font-mincho font-bold text-[10px]">分類</span>
              </th>
            </tr>
          </thead>

          <tbody>
            {/* Row 2: 句法（漢文訓点：途中改行なし・単語間隔調整済み） */}
            <tr className="border-b-2 border-[#9E9382] dark:border-[#5C4E42]">
              {displayPatterns.map((item, idx) => {
                const nextItem =
                  idx < displayPatterns.length - 1 ? displayPatterns[idx + 1] : null;
                const isGroupEdge = nextItem && nextItem.category !== item.category;
                const hidden = redSheetMode && !revealedCells.has(`p-glyph-${item.id}`);
                return (
                  <td
                    key={item.id}
                    onClick={() => {
                      if (redSheetMode) toggleRevealCell(`p-glyph-${item.id}`);
                      else setSelectedPattern(item);
                    }}
                    className={`border border-[#BFB5A2] dark:border-[#4A3F37] ${
                      isGroupEdge ? 'border-r-2 border-r-[#8C2A1C]/50' : ''
                    } wa-jodoshi-cell-bg hover:bg-[#FAF4E8] dark:hover:bg-[#29221D] px-1.5 py-2 text-center align-top cursor-pointer transition-colors min-w-[78px] sm:min-w-[88px]`}
                    title="タップして例文・解説を表示"
                  >
                    <div className="flex flex-row-reverse items-start justify-center gap-0.5 mx-auto">
                      <KanbunGlyphText
                        markup={item.patternMarkup}
                        size={fullscreen ? 'sm' : 'xs'}
                        hideOkurigana={hidden}
                        allowWrap={false}
                      />
                      {item.altNote && (
                        <span
                          className="wa-vertical-nowrap text-[9.5px] font-mincho text-[#6B635B] dark:text-[#C2B8AA] pt-0.5 shrink-0"
                          title="別字"
                        >
                          {item.altNote}
                        </span>
                      )}
                    </div>
                  </td>
                );
              })}
              <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-subhead-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
                <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px] tracking-[0.25em]">
                  句法
                </span>
              </th>
            </tr>

            {/* Row 3: 読み方（Rose band matching JodoshiScreen） */}
            <tr className="border-b-2 border-[#9E9382] dark:border-[#5C4E42]">
              {displayPatterns.map((item, idx) => {
                const nextItem =
                  idx < displayPatterns.length - 1 ? displayPatterns[idx + 1] : null;
                const isGroupEdge = nextItem && nextItem.category !== item.category;
                const hidden = redSheetMode && !revealedCells.has(`p-read-${item.id}`);
                const readChunks = splitVerticalChunks(item.reading, fullscreen ? 12 : 10);
                return (
                  <td
                    key={item.id}
                    onClick={() => {
                      if (redSheetMode) toggleRevealCell(`p-read-${item.id}`);
                      else setSelectedPattern(item);
                    }}
                    className={`border border-[#BFB5A2] dark:border-[#4A3F37] ${
                      isGroupEdge ? 'border-r-2 border-r-[#8C2A1C]/50' : ''
                    } px-1 py-1.5 text-center align-top cursor-pointer transition-colors ${
                      hidden ? 'bg-[#FDF2F0] dark:bg-[#3A201E]' : 'wa-jodoshi-rose'
                    }`}
                  >
                    {hidden ? (
                      <div className="py-5 text-center">
                        <span className="wa-vertical-nowrap inline-block text-[9.5px] font-bold text-[#B83B2A]">
                          タップ表示
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex flex-row-reverse items-start justify-center gap-[2px] mx-auto px-0.5 font-mincho text-[10px] sm:text-[10.5px] font-bold leading-[1.24] text-[#8C2A1C] dark:text-[#FCA5A5]">
                        {readChunks.map((chunk, ci) => (
                          <div key={ci} className="w-[13px] sm:w-[14px] shrink-0 flex flex-col items-center">
                            <span className="wa-vertical-nowrap inline-block text-left">{chunk}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
              <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-rose-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-1.5 text-center align-middle">
                <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                  読み方
                </span>
              </th>
            </tr>

            {/* Row 4: 意味 */}
            <tr className="border-b border-[#9E9382] dark:border-[#5C4E42]">
              {displayPatterns.map((item, idx) => {
                const nextItem =
                  idx < displayPatterns.length - 1 ? displayPatterns[idx + 1] : null;
                const isGroupEdge = nextItem && nextItem.category !== item.category;
                const hidden = redSheetMode && !revealedCells.has(`p-mean-${item.id}`);
                const meaningChunks = item.meanings.flatMap(m =>
                  splitVerticalChunks(m, fullscreen ? 13 : 11)
                );
                return (
                  <td
                    key={item.id}
                    onClick={() => {
                      if (redSheetMode) toggleRevealCell(`p-mean-${item.id}`);
                      else setSelectedPattern(item);
                    }}
                    className={`border border-[#BFB5A2] dark:border-[#4A3F37] ${
                      isGroupEdge ? 'border-r-2 border-r-[#8C2A1C]/50' : ''
                    } px-1 py-1.5 text-center align-top cursor-pointer transition-colors ${
                      hidden
                        ? 'bg-[#FDF2F0] dark:bg-[#3A201E]'
                        : 'wa-jodoshi-cell-bg hover:bg-[#FAF4E8] dark:hover:bg-[#29221D]'
                    }`}
                  >
                    {hidden ? (
                      <div className="py-5 text-center">
                        <span className="wa-vertical-nowrap inline-block text-[9.5px] font-bold text-[#B83B2A]">
                          タップ表示
                        </span>
                      </div>
                    ) : (
                      <div className="inline-flex flex-row-reverse items-start justify-center gap-[2px] mx-auto px-0.5 text-[9.5px] sm:text-[10px] leading-[1.24] text-[#1F1B18] dark:text-[#F4EFE6]">
                        {meaningChunks.map((chunk, ci) => (
                          <div key={ci} className="w-[13px] sm:w-[14px] shrink-0 flex flex-col items-center">
                            <span className="wa-vertical-nowrap inline-block text-left">{chunk}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </td>
                );
              })}
              <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-subhead-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-1.5 text-center align-middle">
                <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px] tracking-[0.25em]">
                  意味
                </span>
              </th>
            </tr>

            {/* Row 5: 例文ボタン */}
            <tr>
              {displayPatterns.map((item, idx) => {
                const nextItem =
                  idx < displayPatterns.length - 1 ? displayPatterns[idx + 1] : null;
                const isGroupEdge = nextItem && nextItem.category !== item.category;
                return (
                  <td
                    key={item.id}
                    className={`border border-[#BFB5A2] dark:border-[#4A3F37] ${
                      isGroupEdge ? 'border-r-2 border-r-[#8C2A1C]/50' : ''
                    } wa-jodoshi-subhead-bg px-1 py-1 text-center align-middle`}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedPattern(item)}
                      className="w-full py-0.5 rounded border border-[#C6A463]/65 bg-[#FCF9F2] hover:bg-[#EFE8D8] text-[10px] font-bold text-[#1E3F5A] cursor-pointer whitespace-nowrap"
                    >
                      #{item.id} 例文
                    </button>
                  </td>
                );
              })}
              <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-1 text-center align-middle">
                <span className="font-mincho font-bold text-[9px]">例文</span>
              </th>
            </tr>
          </tbody>
        </table>
      </div>
    );
  };

  /* ================= 2. 置き字一覧 縦書きテーブル（助動詞表と同系統・iPad一画面フィット） ================= */
  const renderOkijiTable = (fullscreen = false) => (
    <div
      ref={fullscreen ? fullscreenChartScrollRef : chartScrollRef}
      className={`w-full overflow-x-auto rounded-2xl border-2 border-[#B8AFA0] dark:border-[#4A3F37] wa-jodoshi-cell-bg shadow-sm ${
        fullscreen ? 'flex-1 min-h-0 overflow-y-auto' : 'max-h-[calc(100dvh-11.5rem)] overflow-y-auto'
      }`}
    >
      <table
        className="border-collapse text-[#1F1B18] dark:text-[#F2ECE1] min-w-full w-max"
        style={{ direction: 'ltr' }}
      >
        <thead>
          <tr className="border-b-2 border-[#9E9382] dark:border-[#5C4E42]">
            {displayOkiji.map(entry => (
              <th
                key={entry.id}
                onClick={() => setSelectedOkiji(entry)}
                className="border border-[#BFB5A2] dark:border-[#4A3F37] wa-jodoshi-head-bg px-2 py-2 text-center align-middle min-w-[116px] sm:min-w-[132px] cursor-pointer hover:brightness-95"
              >
                <div className="flex flex-col items-center gap-0.5">
                  <span className="font-mincho text-2xl font-bold text-[#B83B2A] dark:text-[#FCA5A5] leading-none">
                    {entry.kanji.replace('（参考）', '')}
                  </span>
                  <span className="text-[10px] font-medium text-[#5C544B] leading-tight">
                    {entry.roleBadge}
                  </span>
                </div>
              </th>
            ))}
            <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
              <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                置き字
              </span>
            </th>
          </tr>
        </thead>

        <tbody>
          {/* 訓読ルール */}
          <tr className="border-b border-[#9E9382] dark:border-[#5C4E42]">
            {displayOkiji.map(entry => {
              const hidden = redSheetMode && !revealedCells.has(`o-rule-${entry.id}`);
              const chunks = splitVerticalChunks(entry.readingRule, 10);
              return (
                <td
                  key={entry.id}
                  onClick={() => {
                    if (redSheetMode) toggleRevealCell(`o-rule-${entry.id}`);
                    else setSelectedOkiji(entry);
                  }}
                  className={`border border-[#BFB5A2] dark:border-[#4A3F37] px-1.5 py-2 text-center align-top cursor-pointer ${
                    hidden ? 'bg-[#FDF2F0] dark:bg-[#3A201E]' : 'wa-jodoshi-subhead-bg'
                  }`}
                >
                  {hidden ? (
                    <span className="wa-vertical-nowrap inline-block text-[9.5px] font-bold text-[#B83B2A] py-4">
                      タップ表示
                    </span>
                  ) : (
                    <div className="inline-flex flex-row-reverse items-start justify-center gap-[2px] mx-auto text-[10px] font-bold leading-[1.24] text-[#8C2A1C] dark:text-[#FCA5A5]">
                      {chunks.map((c, ci) => (
                        <div key={ci} className="w-[14px] shrink-0 flex flex-col items-center">
                          <span className="wa-vertical-nowrap inline-block text-left">{c}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
              );
            })}
            <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-subhead-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
              <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                ルール
              </span>
            </th>
          </tr>

          {/* 縦書き例文 */}
          <tr className="border-b-2 border-[#9E9382] dark:border-[#5C4E42]">
            {displayOkiji.map(entry => {
              const hidden = redSheetMode && !revealedCells.has(`o-ex-${entry.id}`);
              return (
                <td
                  key={entry.id}
                  onClick={() => {
                    if (redSheetMode) toggleRevealCell(`o-ex-${entry.id}`);
                    else setSelectedOkiji(entry);
                  }}
                  className="border border-[#BFB5A2] dark:border-[#4A3F37] wa-jodoshi-cell-bg hover:bg-[#FAF4E8] px-1.5 py-2 text-center align-top cursor-pointer"
                >
                  <KanbunGlyphText
                    markup={entry.exampleMarkup}
                    size={fullscreen ? 'sm' : 'xs'}
                    hideOkurigana={hidden}
                    allowWrap={false}
                  />
                </td>
              );
            })}
            <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-cell-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
              <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                例文
              </span>
            </th>
          </tr>

          {/* 書き下し・訳 (Rose band matching JodoshiScreen) */}
          <tr className="border-b border-[#9E9382] dark:border-[#5C4E42]">
            {displayOkiji.map(entry => {
              const hidden = redSheetMode && !revealedCells.has(`o-read-${entry.id}`);
              const chunks = [
                ...splitVerticalChunks(entry.exampleReading, 10),
                ...splitVerticalChunks(entry.translation, 11),
              ];
              return (
                <td
                  key={entry.id}
                  onClick={() => {
                    if (redSheetMode) toggleRevealCell(`o-read-${entry.id}`);
                    else setSelectedOkiji(entry);
                  }}
                  className={`border border-[#BFB5A2] dark:border-[#4A3F37] px-1.5 py-2 text-center align-top cursor-pointer ${
                    hidden ? 'bg-[#FDF2F0] dark:bg-[#3A201E]' : 'wa-jodoshi-rose'
                  }`}
                >
                  {hidden ? (
                    <span className="wa-vertical-nowrap inline-block text-[9.5px] font-bold text-[#B83B2A] py-4">
                      タップ表示
                    </span>
                  ) : (
                    <div className="inline-flex flex-row-reverse items-start justify-center gap-[2px] mx-auto text-[10px] leading-[1.24] text-[#1E3F5A] dark:text-[#93C5FD]">
                      {chunks.map((c, ci) => (
                        <div key={ci} className="w-[14px] shrink-0 flex flex-col items-center">
                          <span className="wa-vertical-nowrap inline-block text-left">{c}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </td>
              );
            })}
            <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-rose-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
              <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                読・訳
              </span>
            </th>
          </tr>

          {/* 注意・識別 */}
          <tr>
            {displayOkiji.map(entry => {
              const chunks = splitVerticalChunks(entry.cautionNote, 11);
              return (
                <td
                  key={entry.id}
                  onClick={() => setSelectedOkiji(entry)}
                  className="border border-[#BFB5A2] dark:border-[#4A3F37] wa-jodoshi-subhead-bg px-1.5 py-2 text-center align-top cursor-pointer"
                >
                  <div className="inline-flex flex-row-reverse items-start justify-center gap-[2px] mx-auto text-[9.5px] leading-[1.24] text-[#1F1B18] dark:text-[#F4EFE6]">
                    {chunks.map((c, ci) => (
                      <div key={ci} className="w-[13px] shrink-0 flex flex-col items-center">
                        <span className="wa-vertical-nowrap inline-block text-left">{c}</span>
                      </div>
                    ))}
                  </div>
                </td>
              );
            })}
            <th className="sticky right-0 z-20 border border-[#A89E8B] dark:border-[#4A3F37] wa-jodoshi-head-bg wa-jodoshi-sticky-col w-9 min-w-[36px] px-1 py-2 text-center align-middle">
              <span className="wa-vertical-nowrap inline-block font-mincho font-bold text-[10px]">
                識別
              </span>
            </th>
          </tr>
        </tbody>
      </table>
    </div>
  );

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col select-none relative z-10 pb-20 md:pb-4">
      {/* Fullscreen Chart Overlay (matching JodoshiScreen) */}
      {isChartFullscreen && (
        <div className="fixed inset-0 z-50 h-[100dvh] w-screen bg-[#FCF9F2] dark:bg-[#1A1614] flex flex-col overflow-hidden animate-modal-slide">
          <div className="shrink-0 px-2.5 sm:px-4 py-1.5 border-b border-[#D4CBB8] bg-[#FCF9F2]/95 dark:bg-[#221D1A]/95 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1 flex-wrap text-[11px]">
              <button
                type="button"
                onClick={() => setActiveTab('patterns')}
                className={`px-2.5 py-1 rounded-md border font-bold cursor-pointer ${
                  activeTab === 'patterns'
                    ? 'bg-[#B83B2A] border-[#B83B2A] text-[#FCF9F2]'
                    : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                }`}
              >
                句法 ({patterns.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('okiji')}
                className={`px-2.5 py-1 rounded-md border font-bold cursor-pointer ${
                  activeTab === 'okiji'
                    ? 'bg-[#1E3F5A] border-[#1E3F5A] text-[#FCF9F2]'
                    : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                }`}
              >
                置き字 ({okijiList.length})
              </button>
            </div>

            <div className="flex items-center gap-1.5 text-[11px]">
              <button
                type="button"
                onClick={() => {
                  setRedSheetMode(r => !r);
                  setRevealedCells(new Set());
                }}
                className={`px-2.5 py-1 rounded-md border font-semibold flex items-center gap-1 cursor-pointer ${
                  redSheetMode
                    ? 'bg-[#FDF2F0] border-[#B83B2A] text-[#B83B2A]'
                    : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B]'
                }`}
              >
                {redSheetMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>赤シート</span>
              </button>
              <button
                type="button"
                onClick={() => panChart(-320)}
                className="px-2 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] font-semibold flex items-center gap-0.5 cursor-pointer"
                title="左へスクロール"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">左へ</span>
              </button>
              <button
                type="button"
                onClick={scrollToRightEdge}
                className="px-2 py-1 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] font-semibold flex items-center gap-0.5 cursor-pointer"
                title="右端へ戻る"
              >
                <span className="hidden sm:inline">右端</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setIsChartFullscreen(false)}
                className="px-3 py-1 rounded-md bg-[#1F1B18] text-[#FCF9F2] font-bold flex items-center gap-1 cursor-pointer"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>閉じる (Esc)</span>
              </button>
            </div>
          </div>

          <div key={activeTab} className="flex-1 min-h-0 flex flex-col p-1.5 sm:p-2 overflow-hidden animate-tab-slide">
            {activeTab === 'patterns' ? renderPatternsTable(true) : renderOkijiTable(true)}
          </div>
        </div>
      )}

      {/* Top Sticky Header (matching JodoshiScreen) */}
      <header className="sticky top-0 z-30 rpg-header-bar backdrop-blur-md px-3 sm:px-6 py-2">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ホーム</span>
            </button>
            <SiteLogo className="w-6 h-6 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-mincho text-sm sm:text-lg font-bold text-[#1F1B18] truncate">
                漢文 句法・置き字 縦書き一覧
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="hidden lg:block">
              <ThemeSwitcherBar compact />
            </div>

            {onSyncKanbun && (
              <button
                type="button"
                onClick={() => void onSyncKanbun()}
                disabled={isSyncingKanbun}
                className="rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold text-[#2F5D46] flex items-center gap-1 cursor-pointer disabled:opacity-50"
                title="スプレッドシート最新同期"
              >
                <RotateCw className={`w-3.5 h-3.5 ${isSyncingKanbun ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">{isSyncingKanbun ? '同期中' : '同期'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsChartFullscreen(true)}
              className="rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-[#1E3F5A] text-xs font-bold flex items-center gap-1 cursor-pointer"
              title="漢文の表だけを全画面表示"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>全画面</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setRedSheetMode(r => !r);
                setRevealedCells(new Set());
              }}
              className={`rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer ${
                redSheetMode ? '!bg-[#FDF2F0] !border-[#B83B2A] text-[#B83B2A]' : 'text-[#5C544B]'
              }`}
            >
              {redSheetMode ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>赤シート</span>
            </button>

            {onOpenHyakunin && (
              <button
                type="button"
                onClick={onOpenHyakunin}
                className="rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-medium hidden sm:flex items-center gap-1 cursor-pointer"
              >
                <ScrollText className="w-3.5 h-3.5 text-[#8C2A1C]" />
                <span>百人一首</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenWordbook}
              className="rpg-btn-wood min-h-[38px] px-2.5 py-1 rounded-lg text-xs font-medium text-[#1E3F5A] flex items-center gap-1 cursor-pointer"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">単語図鑑</span>
            </button>
          </div>
        </div>

        {/* Mode Tabs matching JodoshiScreen (Only 句法 & 置き字 — no spreadsheet UI) */}
        <div className="max-w-7xl mx-auto mt-2 flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-0.5 rounded-xl bg-[#EFE8D8] border border-[#DDD4C0]">
            <button
              type="button"
              onClick={() => setActiveTab('patterns')}
              className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'patterns'
                  ? 'bg-[#B83B2A] text-[#FCF9F2] shadow-xs'
                  : 'text-[#5C544B] hover:text-[#1F1B18]'
              }`}
            >
              <Grid2x2 className="w-3.5 h-3.5" />
              <span>注意したい句法一覧（全{patterns.length}句法）</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('okiji')}
              className={`min-h-[34px] px-3.5 py-1 rounded-lg text-xs sm:text-sm font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === 'okiji'
                  ? 'bg-[#1E3F5A] text-[#FCF9F2] shadow-xs'
                  : 'text-[#5C544B] hover:text-[#1F1B18]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>置き字一覧（全{okijiList.length}種）</span>
            </button>
          </div>

          <div className="text-[11px] text-[#5C544B] font-mono tabular-nums">
            {activeTab === 'patterns'
              ? `表示 ${filteredPatterns.length}/${patterns.length}句法 ｜ ← 右から左へ読み進みます`
              : `全${okijiList.length}種 ｜ ← 右から左へ・タップで詳細`}
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-7xl mx-auto px-2.5 sm:px-5 py-2.5 pb-20 sm:py-3 md:pb-4 flex flex-col gap-2">
        {/* Compact Filter & Pan Bar matching JodoshiScreen */}
        <div className="rpg-frame rounded-xl px-2.5 py-1.5 flex flex-wrap items-center justify-between gap-1.5">
          {activeTab === 'patterns' ? (
            <div className="flex items-center gap-1 overflow-x-auto pb-0.5 text-[11px] flex-1 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedCategory('all')}
                className={`min-h-[28px] px-2 py-0.5 rounded-md border font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  selectedCategory === 'all'
                    ? 'bg-[#B83B2A] border-[#B83B2A] text-[#FCF9F2]'
                    : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                }`}
              >
                すべて ({categoryCounts.all})
              </button>
              {KANBUN_CATEGORIES.map(cat => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`min-h-[28px] px-2 py-0.5 rounded-md border font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategory === cat
                      ? 'bg-[#B83B2A] border-[#B83B2A] text-[#FCF9F2]'
                      : 'bg-[#F5F0E6] border-[#CFC5B0] text-[#5C544B] hover:text-[#1F1B18]'
                  }`}
                >
                  {cat} ({categoryCounts[cat] || 0})
                </button>
              ))}
            </div>
          ) : (
            <div className="text-[11px] font-mincho font-bold text-[#1F1B18] px-1">
              置き字 縦書き一覧（iPad一画面縦フィット・列タップで拡大解説）
            </div>
          )}

          <div className="flex items-center gap-1.5 shrink-0 text-[11px]">
            {activeTab === 'patterns' && (
              <>
                {showSearchInput ? (
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-[#6B635B] absolute left-2 pointer-events-none" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      placeholder="句法・読み・意味..."
                      autoFocus
                      className="h-[28px] w-36 sm:w-44 pl-7 pr-6 rounded-md bg-[#F5F0E6] border border-[#CFC5B0] text-[11px] text-[#1F1B18] focus:border-[#B83B2A] outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setShowSearchInput(false);
                      }}
                      className="absolute right-1.5 text-[#6B635B] cursor-pointer"
                      aria-label="検索を閉じる"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSearchInput(true)}
                    className="min-h-[28px] px-2 py-0.5 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <Search className="w-3 h-3" />
                    <span>検索</span>
                  </button>
                )}
              </>
            )}

            <button
              type="button"
              onClick={() => panChart(-320)}
              className="min-h-[28px] px-2 py-0.5 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] font-semibold flex items-center gap-0.5 cursor-pointer"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              <span>左へ</span>
            </button>
            <button
              type="button"
              onClick={scrollToRightEdge}
              className="min-h-[28px] px-2 py-0.5 rounded-md border border-[#CFC5B0] bg-[#F5F0E6] hover:bg-[#EFE8D8] font-semibold flex items-center gap-0.5 cursor-pointer"
            >
              <span>右端へ</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Main Vertical Chart Table */}
        <section key={activeTab} className="animate-tab-slide">
          {activeTab === 'patterns' ? renderPatternsTable(false) : renderOkijiTable(false)}
        </section>
      </main>

      {/* Detail Modal for Kanbun Pattern */}
      {selectedPattern && createPortal(
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade"
          onClick={() => setSelectedPattern(null)}
        >
          <div
            className="w-full max-w-2xl wa-card rounded-3xl p-5 sm:p-7 space-y-4 max-h-[88vh] overflow-y-auto animate-modal-slide"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5DEC9]">
              <div>
                <div className="text-xs font-mincho font-bold text-[#8C2A1C]">
                  {selectedPattern.category} · 句法 #{selectedPattern.id}
                </div>
                <h2 className="font-mincho text-xl sm:text-2xl font-bold text-[#1F1B18] mt-0.5">
                  {selectedPattern.reading}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPattern(null)}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-4 rounded-2xl bg-[#F5F0E6] border border-[#D4CBB8] flex flex-col items-center justify-center overflow-x-auto">
                <div className="text-[11px] font-bold text-[#6B635B] mb-2">句法（縦書き訓点）</div>
                <KanbunGlyphText markup={selectedPattern.patternMarkup} size="lg" />
                {selectedPattern.altNote && (
                  <div className="text-xs text-[#6B635B] mt-2 font-mincho">
                    {selectedPattern.altNote}
                  </div>
                )}
              </div>

              {selectedPattern.exampleMarkup && (
                <div className="p-4 rounded-2xl bg-[#FCF9F2] border border-[#D4CBB8] flex flex-col items-center justify-center overflow-x-auto">
                  <div className="text-[11px] font-bold text-[#1E3F5A] mb-2">例文（縦書き訓点）</div>
                  <KanbunGlyphText markup={selectedPattern.exampleMarkup} size="md" />
                </div>
              )}
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30">
                <div className="font-bold text-[#8C2A1C] text-xs mb-1">意味</div>
                <div className="space-y-0.5 text-[#1F1B18] font-medium">
                  {selectedPattern.meanings.map((m, idx) => (
                    <div key={idx}>{m}</div>
                  ))}
                </div>
              </div>

              {selectedPattern.exampleReading && (
                <div className="p-3 rounded-xl bg-[#F0F4F8] border border-[#1E3F5A]/25 space-y-1">
                  <div className="font-bold text-[#1E3F5A] text-xs">例文の書き下し・訳</div>
                  <div className="font-mincho font-bold text-[#1F1B18]">
                    {selectedPattern.exampleReading}
                  </div>
                  {selectedPattern.exampleTranslation && (
                    <div className="text-[#5C544B]">{selectedPattern.exampleTranslation}</div>
                  )}
                </div>
              )}

              {selectedPattern.tip && (
                <div className="p-3 rounded-xl bg-[#F5F0E6] border border-[#CFC5B0]">
                  <div className="font-bold text-[#5C544B] text-xs mb-0.5">学習ポイント</div>
                  <p className="text-[#1F1B18] leading-relaxed">{selectedPattern.tip}</p>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Detail Modal for Okiji */}
      {selectedOkiji && createPortal(
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-[#1A1614]/65 backdrop-blur-xs animate-backdrop-fade"
          onClick={() => setSelectedOkiji(null)}
        >
          <div
            className="w-full max-w-xl wa-card rounded-3xl p-5 sm:p-7 space-y-4 max-h-[88vh] overflow-y-auto animate-modal-slide"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#E5DEC9]">
              <div className="flex items-center gap-3">
                <span className="w-12 h-12 rounded-xl bg-[#B83B2A] text-[#FCF9F2] font-mincho text-2xl font-bold flex items-center justify-center shrink-0">
                  {selectedOkiji.kanji.replace('（参考）', '')}
                </span>
                <div>
                  <div className="text-xs font-bold text-[#8C2A1C]">{selectedOkiji.roleBadge}</div>
                  <h2 className="font-mincho text-xl font-bold text-[#1F1B18]">
                    置き字「{selectedOkiji.kanji}」
                  </h2>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOkiji(null)}
                className="min-h-[38px] min-w-[38px] rounded-lg hover:bg-[#EFE8D8] flex items-center justify-center cursor-pointer"
                aria-label="閉じる"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#F5F0E6] border border-[#D4CBB8] flex flex-col items-center overflow-x-auto">
              <div className="text-[11px] font-bold text-[#6B635B] mb-2">例文（縦書き訓点）</div>
              <KanbunGlyphText markup={selectedOkiji.exampleMarkup} size="md" />
            </div>

            <div className="space-y-2.5 text-xs sm:text-sm">
              <div className="p-3 rounded-xl bg-[#FDF2F0] border border-[#B83B2A]/30">
                <div className="font-bold text-[#8C2A1C] text-xs mb-0.5">訓読ルール</div>
                <p className="text-[#1F1B18] font-medium">{selectedOkiji.readingRule}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#F0F4F8] border border-[#1E3F5A]/25 space-y-1">
                <div className="font-bold text-[#1E3F5A] text-xs">書き下し文と現代語訳</div>
                <div className="font-mincho font-bold text-[#1F1B18]">
                  {selectedOkiji.exampleReading}
                </div>
                <div className="text-[#5C544B]">{selectedOkiji.translation}</div>
              </div>
              <div className="p-3 rounded-xl bg-[#FEF8EC] border border-[#B46914]/35">
                <div className="font-bold text-[#92400E] text-xs mb-0.5">読まれる場合との区別</div>
                <p className="text-[#1F1B18] leading-relaxed">{selectedOkiji.cautionNote}</p>
              </div>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
