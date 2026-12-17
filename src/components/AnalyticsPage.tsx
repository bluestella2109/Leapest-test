import React, { useState, useEffect } from 'react';
import { ArrowLeft, Award, BookOpen, Clock } from 'lucide-react';
import { WordItem } from '../types';
import { getSiteLogoSrc, DEFAULT_LOGO_PATH } from '../utils/logo';
import { LearningDashboard } from './LearningDashboard';
import { DojoMode } from './PracticeDojoScreen';
import { ThemeSwitcherBar } from './ThemeSwitcherBar';

interface AnalyticsPageProps {
  words: WordItem[];
  onBackToHome: () => void;
  onStartFocusWords: (wordIds: number[]) => void;
  onStartTodayReview10: (target?: 'timer' | DojoMode) => void;
  onStartDojo: (mode: DojoMode) => void;
  onOpenConsole: () => void;
  onOpenHistory: () => void;
  onOpenWordbook: () => void;
}

export const AnalyticsPage: React.FC<AnalyticsPageProps> = ({
  words,
  onBackToHome,
  onStartFocusWords,
  onStartTodayReview10,
  onStartDojo,
  onOpenConsole,
  onOpenHistory,
  onOpenWordbook,
}) => {
  const [logoSrc, setLogoSrc] = useState<string>(() => getSiteLogoSrc());

  useEffect(() => {
    const updateLogo = () => setLogoSrc(getSiteLogoSrc());
    window.addEventListener('kobuntimer:logo-updated', updateLogo);
    return () => window.removeEventListener('kobuntimer:logo-updated', updateLogo);
  }, []);

  return (
    <div className="min-h-screen washi-canvas text-[#1F1B18] flex flex-col select-none relative z-10">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 rpg-header-bar backdrop-blur-md px-3 sm:px-6 py-2.5 sm:py-3">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={onBackToHome}
              className="min-h-[40px] px-2.5 sm:px-3 py-1.5 rounded-lg rpg-btn-wood text-xs font-medium flex items-center gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>ホーム</span>
            </button>
            <img
              src={logoSrc || DEFAULT_LOGO_PATH}
              alt="ことのは時計ロゴ"
              className="w-7 h-7 sm:w-8 sm:h-8 object-contain bg-transparent shrink-0 drop-shadow-xs"
            />
            <div className="min-w-0">
              <div className="text-[9px] font-mincho tracking-[0.2em] text-[#8C2A1C] hidden sm:block">
                賢者の記録室
              </div>
              <h1 className="font-mincho text-base sm:text-xl font-bold text-[#1F1B18] truncate">
                学習分析・和風格子暦
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="hidden lg:block">
              <ThemeSwitcherBar compact />
            </div>
            <button
              type="button"
              onClick={onOpenHistory}
              className="min-h-[40px] px-3 py-1.5 rounded-lg rpg-btn-wood text-xs font-semibold text-[#8C2A1C] flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Award className="w-4 h-4 text-[#B83B2A]" />
              <span className="hidden sm:inline">朱印帳・履歴</span>
            </button>
            <button
              type="button"
              onClick={onOpenWordbook}
              className="min-h-[40px] px-3 py-1.5 rounded-lg rpg-btn-wood text-xs font-medium flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4 text-[#1E3F5A]" />
              <span className="hidden sm:inline">秘録図鑑</span>
            </button>
            <button
              type="button"
              onClick={onOpenConsole}
              className="min-h-[40px] px-3 py-1.5 rounded-lg rpg-btn-primary text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Clock className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">稽古台へ</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-3.5 sm:px-6 lg:px-8 py-5 pb-24 md:py-8 md:pb-8">
        <LearningDashboard
          words={words}
          onStartFocusWords={onStartFocusWords}
          onStartTodayReview10={onStartTodayReview10}
          onStartDojo={onStartDojo}
        />
      </main>
    </div>
  );
};
