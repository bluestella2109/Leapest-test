import React from 'react';

/**
 * 四隅装飾（シンプル設計のため無表示）
 */
export const RpgCornerOrnaments: React.FC<{
  colorClass?: string;
  sizeClass?: string;
}> = () => null;

/**
 * 金箔と細線による見出し区切りライン
 */
export const RpgCrestDivider: React.FC<{
  label?: string;
  className?: string;
}> = ({ label, className = '' }) => (
  <div className={`flex items-center gap-3 ${className}`} aria-hidden={!label}>
    <div className="h-[1px] flex-1 bg-gradient-to-r from-transparent via-[#C6A463]/55 to-[#C6A463]/80" />
    {label && (
      <span className="font-mincho text-[11px] font-bold tracking-[0.2em] text-[#8C2A1C] dark:text-[#E5B85C] shrink-0">
        {label}
      </span>
    )}
    <div className="h-[1px] flex-1 bg-gradient-to-l from-transparent via-[#C6A463]/55 to-[#C6A463]/80" />
  </div>
);

/**
 * RPG家紋風シールド紋章（段位や図鑑ランクなどに使用）
 */
export const RpgMonSeal: React.FC<{
  kanji: string;
  tier?: 'gold' | 'crimson' | 'emerald' | 'indigo';
  size?: 'sm' | 'md' | 'lg';
}> = ({ kanji, tier = 'crimson', size = 'md' }) => {
  const sizeMap = {
    sm: 'w-9 h-9 text-base rounded-lg',
    md: 'w-12 h-12 text-xl rounded-xl',
    lg: 'w-16 h-16 text-2xl rounded-2xl',
  };
  const styleMap = {
    gold: 'bg-gradient-to-br from-[#F5E6B8] via-[#C6A463] to-[#92621A] text-[#1F150B] border border-[#FEF3C7] shadow-sm',
    crimson:
      'bg-gradient-to-br from-[#D04533] via-[#B83B2A] to-[#7F1D1D] text-[#FCF9F2] border border-[#E5B85C]/70 shadow-sm',
    emerald:
      'bg-gradient-to-br from-[#3D7A5B] via-[#2F5D46] to-[#1A3B2B] text-[#FCF9F2] border border-[#A7F3D0]/45 shadow-sm',
    indigo:
      'bg-gradient-to-br from-[#2B587D] via-[#1E3F5A] to-[#102536] text-[#FCF9F2] border border-[#93C5FD]/45 shadow-sm',
  };

  return (
    <div
      className={`relative font-mincho font-bold flex items-center justify-center shrink-0 select-none ${sizeMap[size]} ${styleMap[tier]}`}
    >
      <span className="relative z-10">{kanji}</span>
    </div>
  );
};
