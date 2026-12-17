import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, Clock, Compass, Flower2, Home, ScrollText } from 'lucide-react';

export type MobileNavTarget =
  | 'home'
  | 'console'
  | 'wordbook'
  | 'hyakunin'
  | 'jodoshi'
  | 'kanbun';

interface MobileBottomNavProps {
  activeView: string;
  onNavigate: (target: MobileNavTarget) => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeView,
  onNavigate,
}) => {
  const [isGrammarSheetOpen, setIsGrammarSheetOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setIsGrammarSheetOpen(false);
  }, [activeView]);

  useEffect(() => {
    if (!isGrammarSheetOpen) return;
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsGrammarSheetOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
    };
  }, [isGrammarSheetOpen]);

  const isGrammarActive = activeView === 'jodoshi' || activeView === 'kanbun';

  const handleSelectGrammar = (target: 'jodoshi' | 'kanbun') => {
    setIsGrammarSheetOpen(false);
    onNavigate(target);
  };

  return (
    <div
      ref={containerRef}
      className="md:hidden fixed bottom-0 inset-x-0 z-40 select-none"
      role="navigation"
      aria-label="モバイル下部ナビゲーション"
    >
      {/* Compact Popover for 文法・漢文 switcher (smooth slow slide) */}
      <div
        aria-hidden={!isGrammarSheetOpen}
        className={`mx-3 mb-2 rounded-2xl border border-[#C6A463]/85 bg-[#1B1613]/96 text-[#FCF9F2] shadow-[0_14px_34px_rgba(0,0,0,0.55)] backdrop-blur-md p-2.5 space-y-1.5 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isGrammarSheetOpen
            ? 'opacity-100 translate-y-0 pointer-events-auto visible'
            : 'opacity-0 translate-y-4 pointer-events-none invisible'
        }`}
      >
        <div className="px-2 py-0.5 text-[10px] font-mincho tracking-wider text-[#E5B85C] flex items-center justify-between">
            <span>古典文法・漢文の書庫</span>
            <button
              type="button"
              onClick={() => setIsGrammarSheetOpen(false)}
              className="text-[10px] text-[#C2B8AA] px-1.5 py-0.5 rounded hover:bg-white/10 cursor-pointer"
            >
              閉じる
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => handleSelectGrammar('jodoshi')}
              className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                activeView === 'jodoshi'
                  ? 'bg-[#B83B2A] border-[#E5B85C] text-[#FCF9F2]'
                  : 'bg-[#29211C] border-[#4A3D31] text-[#FCF9F2] hover:border-[#C6A463]'
              }`}
            >
              <ScrollText className="w-4 h-4 text-[#FDE68A] shrink-0" />
              <div className="min-w-0">
                <div className="font-mincho text-xs font-bold truncate">助動詞</div>
                <div className="text-[10px] text-[#D8CFC0] truncate">縦書き活用表・道場</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleSelectGrammar('kanbun')}
              className={`min-h-[48px] px-3 py-2 rounded-xl border text-left flex items-center gap-2 cursor-pointer transition-colors ${
                activeView === 'kanbun'
                  ? 'bg-[#B83B2A] border-[#E5B85C] text-[#FCF9F2]'
                  : 'bg-[#29211C] border-[#4A3D31] text-[#FCF9F2] hover:border-[#C6A463]'
              }`}
            >
              <Compass className="w-4 h-4 text-[#FDE68A] shrink-0" />
              <div className="min-w-0">
                <div className="font-mincho text-xs font-bold truncate">漢文句法</div>
                <div className="text-[10px] text-[#D8CFC0] truncate">句法・置き字 縦表</div>
              </div>
            </button>
          </div>
        </div>

      {/* Main Sticky Bottom Bar */}
      <div className="bg-[#1B1613]/95 border-t-2 border-[#C6A463]/80 backdrop-blur-md shadow-[0_-6px_24px_rgba(0,0,0,0.32)] pb-safe">
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5 max-w-lg mx-auto">
          {[
            { id: 'home' as const, label: 'ホーム', icon: Home },
            { id: 'console' as const, label: '稽古台', icon: Clock },
            { id: 'wordbook' as const, label: '単語図鑑', icon: BookOpen },
            { id: 'hyakunin' as const, label: '百人一首', icon: Flower2 },
          ].map(item => {
            const Icon = item.icon;
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setIsGrammarSheetOpen(false);
                  onNavigate(item.id);
                }}
                className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 py-1 transition-all cursor-pointer ${
                  active
                    ? 'bg-[#B83B2A] text-[#FCF9F2] ring-1 ring-[#E5B85C]/80 shadow-xs'
                    : 'text-[#D8CFC0] hover:bg-white/10 active:scale-95'
                }`}
                aria-current={active ? 'page' : undefined}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#FDE68A]' : 'text-[#C2B8AA]'}`} />
                <span className="text-[10px] font-bold leading-none whitespace-nowrap">
                  {item.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setIsGrammarSheetOpen(prev => !prev)}
            aria-expanded={isGrammarSheetOpen}
            className={`min-h-[48px] rounded-xl flex flex-col items-center justify-center gap-0.5 px-1 py-1 transition-all cursor-pointer ${
              isGrammarActive || isGrammarSheetOpen
                ? 'bg-[#B83B2A] text-[#FCF9F2] ring-1 ring-[#E5B85C]/80 shadow-xs'
                : 'text-[#D8CFC0] hover:bg-white/10 active:scale-95'
            }`}
          >
            <ScrollText
              className={`w-4 h-4 ${
                isGrammarActive || isGrammarSheetOpen ? 'text-[#FDE68A]' : 'text-[#C2B8AA]'
              }`}
            />
            <span className="text-[10px] font-bold leading-none whitespace-nowrap">
              文法・漢文
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
