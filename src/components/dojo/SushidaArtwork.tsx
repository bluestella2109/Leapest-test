import React, { useId } from 'react';

export type SushiPlateTier = 'regular' | 'premium' | 'gold';

export interface SushiVariety {
  id: string;
  netaName: string;
  plateColor: string;
  plateRimColor: string;
  plateInnerColor: string;
  plateTextColor: string;
  isPremium?: boolean;
  tier?: SushiPlateTier;
  badgeLabel?: string;
}

export const SUSHI_VARIETIES: SushiVariety[] = [
  {
    id: 'tamago',
    netaName: '玉子',
    plateColor: '#E5B822',
    plateRimColor: '#FEF9C3',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    tier: 'regular',
  },
  {
    id: 'maguro',
    netaName: 'まぐろ',
    plateColor: '#D6382E',
    plateRimColor: '#FDE8E6',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    tier: 'regular',
  },
  {
    id: 'salmon',
    netaName: 'サーモン',
    plateColor: '#EB6D36',
    plateRimColor: '#FFF0E8',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    tier: 'regular',
  },
  {
    id: 'ebi',
    netaName: 'えび',
    plateColor: '#DF587A',
    plateRimColor: '#FCE7F3',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    tier: 'regular',
  },
  {
    id: 'hamachi',
    netaName: 'はまち',
    plateColor: '#67A843',
    plateRimColor: '#ECFCCB',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    tier: 'regular',
  },
  {
    id: 'ikura',
    netaName: 'いくら',
    plateColor: '#245885',
    plateRimColor: '#E0EEF8',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    isPremium: true,
    tier: 'premium',
    badgeLabel: '特選',
  },
  {
    id: 'uni',
    netaName: 'うに',
    plateColor: '#C48F14',
    plateRimColor: '#FEF3C7',
    plateInnerColor: '#FFFDF8',
    plateTextColor: '#FFFFFF',
    isPremium: true,
    tier: 'premium',
    badgeLabel: '特選',
  },
  {
    id: 'ootoro',
    netaName: '大トロ',
    plateColor: '#2A221F',
    plateRimColor: '#E5B85C',
    plateInnerColor: '#FFF9EE',
    plateTextColor: '#F6DCA2',
    isPremium: true,
    tier: 'premium',
    badgeLabel: '特選',
  },
];

export const LUXURY_GOLD_VARIETIES: SushiVariety[] = [
  {
    id: 'gold_ootoro',
    netaName: '金箔大トロ',
    plateColor: '#D97706',
    plateRimColor: '#FEF08A',
    plateInnerColor: '#FFFBEB',
    plateTextColor: '#78350F',
    isPremium: true,
    tier: 'gold',
    badgeLabel: '極上金皿',
  },
  {
    id: 'gold_uni',
    netaName: '特上生うに',
    plateColor: '#CA8A04',
    plateRimColor: '#FEF08A',
    plateInnerColor: '#FFFBEB',
    plateTextColor: '#78350F',
    isPremium: true,
    tier: 'gold',
    badgeLabel: '極上金皿',
  },
  {
    id: 'gold_ikura',
    netaName: 'こぼれイクラ',
    plateColor: '#B45309',
    plateRimColor: '#FEF08A',
    plateInnerColor: '#FFFBEB',
    plateTextColor: '#78350F',
    isPremium: true,
    tier: 'gold',
    badgeLabel: '極上金皿',
  },
];

/**
 * コンボ数・獲得スコアに応じてお皿ランク（並→特選→金皿）を動的に演出昇格
 */
export function selectDynamicSushiVariety(
  baseVariety: SushiVariety,
  combo: number,
  earnedYen: number,
  plateIndex: number
): SushiVariety {
  if (combo >= 8 || earnedYen >= 3500) {
    return LUXURY_GOLD_VARIETIES[plateIndex % LUXURY_GOLD_VARIETIES.length];
  }
  if (combo >= 5 || earnedYen >= 3000) {
    if (plateIndex % 4 !== 3) {
      return LUXURY_GOLD_VARIETIES[plateIndex % LUXURY_GOLD_VARIETIES.length];
    }
    return SUSHI_VARIETIES[5 + (plateIndex % 3)];
  }
  if (combo >= 3 || earnedYen >= 1500) {
    return SUSHI_VARIETIES[5 + (plateIndex % 3)];
  }
  return baseVariety;
}

function renderSingleSushiPiece(id: string) {
  switch (id) {
    case 'tamago':
      return (
        <g>
          {/* Shari */}
          <rect x="-19" y="1" width="38" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          {/* Tamagoyaki */}
          <path d="M-21 -7 C-21 -12, 21 -12, 21 -7 L22 4 C22 8, -22 8, -22 4 Z" fill="#F6D13B" stroke="#CA9810" strokeWidth="1" />
          <rect x="-18" y="-9" width="36" height="4" rx="2" fill="#FEF08A" opacity="0.7" />
          {/* Black Nori Belt */}
          <rect x="-5" y="-12" width="10" height="27" rx="1.5" fill="#1C221E" />
          <rect x="-3" y="-10" width="2.5" height="23" rx="1" fill="#37423B" opacity="0.55" />
        </g>
      );
    case 'maguro':
      return (
        <g>
          <rect x="-19" y="1" width="38" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          <path d="M-24 4 C-23 -8, -6 -13, 12 -11 C23 -9, 27 -2, 24 5 C20 9, 4 9, -10 9 C-19 9, -24 8, -24 4 Z" fill="#C92E28" />
          <path d="M-18 -2 C-8 -7, 7 -8, 18 -5" stroke="#EF736E" strokeWidth="2" strokeLinecap="round" opacity="0.65" />
          <ellipse cx="-2" cy="-6" rx="8" ry="1.8" fill="#FFFFFF" opacity="0.35" />
        </g>
      );
    case 'salmon':
      return (
        <g>
          <rect x="-19" y="1" width="38" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          <path d="M-24 4 C-23 -8, -6 -13, 12 -11 C23 -9, 27 -2, 24 5 C20 9, 4 9, -10 9 C-19 9, -24 8, -24 4 Z" fill="#F26B36" />
          <path d="M-16 -5 L-9 5 M-5 -7 L2 5 M6 -7 L13 5 M16 -5 L21 3" stroke="#FFE4D6" strokeWidth="2.1" strokeLinecap="round" />
          <ellipse cx="-3" cy="-7" rx="7" ry="1.8" fill="#FFFFFF" opacity="0.32" />
        </g>
      );
    case 'ebi':
      return (
        <g>
          <rect x="-19" y="1" width="37" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          <path d="M-23 4 C-21 -8, -5 -12, 14 -8 C23 -6, 25 4, 18 7 C5 10, -14 9, -23 4 Z" fill="#FB7185" />
          <path d="M-13 -5 C-11 0, -11 4, -13 7 M-2 -7 C0 -1, 0 4, -2 7 M9 -6 C11 -1, 11 3, 9 6" stroke="#FFF1F2" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M19 -1 L31 -8 C33 -4, 30 1, 24 2 Z" fill="#F43F5E" />
          <path d="M19 2 L31 5 C30 9, 25 10, 20 6 Z" fill="#E11D48" />
        </g>
      );
    case 'hamachi':
      return (
        <g>
          <rect x="-19" y="1" width="38" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          <path d="M-24 4 C-23 -8, -5 -13, 14 -10 C24 -8, 27 -1, 23 5 C19 9, 2 9, -12 8 C-20 8, -24 7, -24 4 Z" fill="#FBE5DA" />
          <path d="M-20 3 C-12 -5, 7 -7, 21 -3 C23 1, 20 5, 13 6 C-2 7, -14 6, -20 3 Z" fill="#E39EA5" opacity="0.6" />
          <ellipse cx="0" cy="-6" rx="4" ry="2.2" fill="#4ADE80" />
        </g>
      );
    case 'ikura':
    case 'gold_ikura':
      return (
        <g>
          <path d="M-20 -7 C-20 -11, 20 -11, 20 -7 L19 14 C19 17, -19 17, -19 14 Z" fill="#1B241E" stroke="#0F1410" strokeWidth="1" />
          <ellipse cx="0" cy="-7" rx="19" ry="5" fill="#2A362E" />
          {[
            [-12, -9], [-4, -10], [4, -10], [12, -8],
            [-14, -5], [-6, -6], [2, -6], [10, -5],
            [-9, -2], [0, -2], [8, -2],
          ].map(([cx, cy], idx) => (
            <g key={idx}>
              <circle cx={cx} cy={cy} r="4.2" fill="#EA580C" />
              <circle cx={cx} cy={cy} r="3.4" fill="#FB923C" />
              <circle cx={cx - 1.2} cy={cy - 1.2} r="1.2" fill="#FFF7ED" opacity="0.9" />
            </g>
          ))}
          {id === 'gold_ikura' && (
            <>
              <circle cx="-11" cy="-12" r="2.6" fill="#FACC15" />
              <circle cx="9" cy="-11" r="2.2" fill="#FDE047" />
            </>
          )}
        </g>
      );
    case 'uni':
    case 'gold_uni':
      return (
        <g>
          <path d="M-20 -7 C-20 -11, 20 -11, 20 -7 L19 14 C19 17, -19 17, -19 14 Z" fill="#1B241E" stroke="#0F1410" strokeWidth="1" />
          <path d="M-19 -7 C-18 -17, -6 -20, 0 -17 C6 -20, 18 -17, 19 -7 C15 -2, -15 -2, -19 -7 Z" fill="#F59E0B" />
          <path d="M-15 -10 C-10 -15, -3 -16, 0 -13 C4 -16, 11 -15, 15 -10" fill="#FBBF24" />
          <ellipse cx="-4" cy="-12" rx="6.5" ry="2.6" fill="#FEF08A" opacity="0.78" />
          {id === 'gold_uni' && (
            <path d="M-1 -17 L4 -15 L1 -12 L-3 -14 Z" fill="#FEF9C3" stroke="#CA8A04" strokeWidth="0.6" />
          )}
        </g>
      );
    case 'ootoro':
    case 'gold_ootoro':
    default:
      return (
        <g>
          <rect x="-19" y="1" width="38" height="14" rx="7" fill="#FAF7EE" stroke="#DDD6C3" strokeWidth="1" />
          <path d="M-24 4 C-23 -9, -5 -14, 14 -11 C24 -9, 28 -1, 24 5 C19 9, 3 9, -11 9 C-20 9, -24 8, -24 4 Z" fill="#F47296" />
          <path d="M-19 0 C-9 -6, 7 -7, 21 -3 M-14 4 C-4 -1, 10 -2, 19 1" stroke="#FCE7F3" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M0 -9 L5 -6 L2 -3 L-3 -6 Z" fill="#FACC15" />
          {id === 'gold_ootoro' && (
            <>
              <path d="M-10 -6 L-6 -8 L-5 -4 Z" fill="#FEF08A" />
              <path d="M11 -5 L15 -6 L13 -2 Z" fill="#FDE047" />
            </>
          )}
        </g>
      );
  }
}

interface SushiPlateIllustrationProps {
  variety: SushiVariety;
  className?: string;
}

/**
 * 本家寿司打風の「2貫盛り＋色縁皿（金皿・特選皿対応）」イラストSVG
 */
export const SushiPlateIllustration: React.FC<SushiPlateIllustrationProps> = ({
  variety,
  className = 'w-40 h-28',
}) => {
  const uid = useId().replace(/:/g, '');
  const isGold = variety.tier === 'gold';
  const isPremium = variety.tier === 'premium' || variety.isPremium;

  return (
    <svg
      viewBox="0 0 180 120"
      className={`${className} ${isGold ? 'animate-sushi-gold-aura' : ''}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`gold-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#FFF7B2" />
          <stop offset="28%" stopColor="#F59E0B" />
          <stop offset="52%" stopColor="#FEF08A" />
          <stop offset="78%" stopColor="#B45309" />
          <stop offset="100%" stopColor="#FDE047" />
        </linearGradient>
        <radialGradient id={`gold-well-${uid}`} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FFFDF2" />
          <stop offset="68%" stopColor="#FEF3C7" />
          <stop offset="100%" stopColor="#FDE68A" />
        </radialGradient>
      </defs>

      {/* Plate Drop Shadow */}
      <ellipse
        cx="90"
        cy="96"
        rx="76"
        ry="19"
        fill={isGold ? 'rgba(180, 83, 9, 0.34)' : 'rgba(22, 14, 8, 0.24)'}
      />

      {/* Outer Ceramic Rim + Gold / Colored Ring */}
      <ellipse
        cx="90"
        cy="84"
        rx="76"
        ry="25"
        fill={isGold ? '#B45309' : '#E6DFD1'}
      />
      <ellipse
        cx="90"
        cy="80"
        rx="76"
        ry="24"
        fill={isGold ? `url(#gold-rim-${uid})` : '#FFFFFF'}
        stroke={isGold ? '#FEF08A' : '#D5CCB8'}
        strokeWidth={isGold ? '1.8' : '1.5'}
      />

      {/* Colored Plate Ring */}
      <ellipse
        cx="90"
        cy="79"
        rx="66"
        ry="19.5"
        stroke={isGold ? '#92400E' : variety.plateColor}
        strokeWidth={isGold ? '3.5' : '5'}
        opacity="0.92"
      />
      <ellipse
        cx="90"
        cy="79"
        rx="58"
        ry="16.5"
        fill={isGold ? `url(#gold-well-${uid})` : '#FFFDF8'}
        stroke={isGold ? 'rgba(217,119,6,0.55)' : 'rgba(180,165,140,0.32)'}
        strokeWidth="1"
      />

      {/* Sasa Leaf & Gari Garnish */}
      <path d="M36 74 C29 67, 34 57, 50 59 C58 60, 61 69, 53 75 Z" fill="#3B8C52" />
      <path d="M132 76 C136 70, 145 71, 147 77 C144 81, 136 81, 132 76 Z" fill="#FDA4AF" opacity="0.88" />
      <circle cx="40" cy="79" r="3.6" fill="#84CC16" />

      {/* 2 Side-by-side Angled Sushi Pieces */}
      <g transform="translate(106, 54) rotate(-6) scale(1.05)">
        {renderSingleSushiPiece(variety.id)}
      </g>
      <g transform="translate(74, 65) rotate(-6) scale(1.1)">
        {renderSingleSushiPiece(variety.id)}
      </g>

      {/* Gold & Premium Twinkling Star Sparkles */}
      {isGold && (
        <>
          <path
            d="M32 34 L34.5 41.5 L42 44 L34.5 46.5 L32 54 L29.5 46.5 L22 44 L29.5 41.5 Z"
            fill="#FEF08A"
            stroke="#D97706"
            strokeWidth="0.9"
            className="animate-sushi-gold-twinkle"
          />
          <path
            d="M148 30 L150 36 L156 38 L150 40 L148 46 L146 40 L140 38 L146 36 Z"
            fill="#FFFFFF"
            stroke="#F59E0B"
            strokeWidth="0.9"
            className="animate-sushi-gold-twinkle-delay"
          />
          <path
            d="M90 14 L92 19 L97 21 L92 23 L90 28 L88 23 L83 21 L88 19 Z"
            fill="#FDE047"
            className="animate-sushi-gold-twinkle"
          />
        </>
      )}
      {!isGold && isPremium && (
        <path
          d="M146 34 L147.8 39 L153 40.8 L147.8 42.5 L146 47.5 L144.2 42.5 L139 40.8 L144.2 39 Z"
          fill="#FEF08A"
          stroke="#D97706"
          strokeWidth="0.7"
          className="animate-sushi-gold-twinkle"
        />
      )}
    </svg>
  );
};

/**
 * 醤油皿SVG（本家画面左下アクセント）
 */
export const SoySauceDishSvg: React.FC<{ className?: string }> = ({ className = 'w-14 h-9' }) => (
  <svg viewBox="0 0 80 46" className={className} fill="none" aria-hidden="true">
    <ellipse cx="40" cy="27" rx="34" ry="13" fill="rgba(0,0,0,0.16)" />
    <ellipse cx="40" cy="24" rx="34" ry="12.5" fill="#FFFFFF" stroke="#D4CBB8" strokeWidth="1.4" />
    <ellipse cx="40" cy="23.5" rx="26" ry="8.5" fill="#F7F4EC" stroke="#E5DEC9" strokeWidth="1" />
    <ellipse cx="40" cy="24" rx="22" ry="6.8" fill="#431407" />
    <ellipse cx="34" cy="22" rx="8" ry="1.8" fill="#9A3412" opacity="0.55" />
  </svg>
);

/**
 * 湯気が出る湯呑み茶碗SVG（本家画面右下アクセント）
 */
export const YunomiTeaCupSvg: React.FC<{ className?: string }> = ({ className = 'w-14 h-16' }) => (
  <svg viewBox="0 0 80 96" className={className} fill="none" aria-hidden="true">
    {/* Rising Steam */}
    <path
      d="M28 24 C24 17, 33 12, 28 5"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.7"
      className="animate-sushi-steam-a"
    />
    <path
      d="M46 22 C50 15, 41 10, 46 3"
      stroke="#FFFFFF"
      strokeWidth="2.4"
      strokeLinecap="round"
      opacity="0.65"
      className="animate-sushi-steam-b"
    />
    {/* Shadow */}
    <ellipse cx="40" cy="84" rx="24" ry="7" fill="rgba(0,0,0,0.2)" />
    {/* Cup Body */}
    <path d="M16 32 L20 79 C21 85, 59 85, 60 79 L64 32 Z" fill="#F4F2F7" stroke="#CBC7D4" strokeWidth="1.5" />
    {/* Blue rim stripe */}
    <path d="M16.5 36 Q40 43 63.5 36" stroke="#3B6E9C" strokeWidth="2.2" fill="none" />
    {/* Rim & Green Tea */}
    <ellipse cx="40" cy="32" rx="24" ry="8.5" fill="#FFFFFF" stroke="#CBC7D4" strokeWidth="1.5" />
    <ellipse cx="40" cy="33" rx="20" ry="6.2" fill="#7D9E3A" />
    <ellipse cx="34" cy="31.5" rx="7" ry="1.8" fill="#B7D271" opacity="0.6" />
  </svg>
);

interface SushiChefIllustrationProps {
  mood: 'idle' | 'happy' | 'miss' | 'celebrate';
  className?: string;
}

export const SushiChefIllustration: React.FC<SushiChefIllustrationProps> = ({
  mood,
  className = 'w-16 h-16',
}) => {
  return (
    <svg
      viewBox="0 0 110 110"
      className={`${className} ${mood === 'happy' || mood === 'celebrate' ? 'animate-sushi-chef' : ''}`}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="55" cy="58" r="46" fill="#FDE68A" opacity="0.32" />
      <path d="M22 104 C23 80, 35 72, 55 72 C75 72, 87 80, 88 104 Z" fill="#FCF9F2" stroke="#C5B9A5" strokeWidth="2" />
      <path d="M40 73 L55 92 L70 73" stroke="#1E3F5A" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M45 73 L55 86 L65 73" fill="#B83B2A" />
      <rect x="47" y="61" width="16" height="14" rx="5" fill="#F8D2B4" />
      <circle cx="55" cy="45" r="22" fill="#FBDCC2" stroke="#D9A882" strokeWidth="1.5" />
      <circle cx="32" cy="47" r="4.5" fill="#F8D2B4" stroke="#D9A882" strokeWidth="1.2" />
      <circle cx="78" cy="47" r="4.5" fill="#F8D2B4" stroke="#D9A882" strokeWidth="1.2" />
      <path d="M33 39 C33 23, 77 23, 77 39 C70 34, 40 34, 33 39 Z" fill="#27221F" />
      <rect x="31" y="29" width="48" height="9" rx="4.5" fill="#FCF9F2" stroke="#B83B2A" strokeWidth="1.5" />
      <path d="M35 33.5 L75 33.5" stroke="#1E3F5A" strokeWidth="1.8" strokeDasharray="5 3" />
      <circle cx="79" cy="33" r="4.5" fill="#FCF9F2" stroke="#B83B2A" strokeWidth="1.4" />
      <path d="M81 35 L90 42" stroke="#FCF9F2" strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="40" cy="52" rx="4.5" ry="2.5" fill="#F472B6" opacity="0.35" />
      <ellipse cx="70" cy="52" rx="4.5" ry="2.5" fill="#F472B6" opacity="0.35" />

      {mood === 'miss' ? (
        <>
          <path d="M40 43 L47 46 L40 49" stroke="#27221F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M70 43 L63 46 L70 49" stroke="#27221F" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M73 38 C76 42, 76 46, 73 46 C70 46, 70 42, 73 38 Z" fill="#60A5FA" />
          <path d="M48 58 Q51.5 54 55 58 Q58.5 62 62 58" stroke="#27221F" strokeWidth="2.2" strokeLinecap="round" />
        </>
      ) : mood === 'happy' || mood === 'celebrate' ? (
        <>
          <path d="M39 47 Q44 41 49 47" stroke="#27221F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M61 47 Q66 41 71 47" stroke="#27221F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M38 40 Q44 37 49 40" stroke="#27221F" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M61 40 Q66 37 72 40" stroke="#27221F" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M46 55 Q55 65 64 55 Z" fill="#B83B2A" stroke="#27221F" strokeWidth="1.6" />
          <path d="M50 58 Q55 61 60 58" fill="#F48FB1" />
        </>
      ) : (
        <>
          <circle cx="44" cy="46" r="2.7" fill="#27221F" />
          <circle cx="66" cy="46" r="2.7" fill="#27221F" />
          <circle cx="45" cy="45" r="0.9" fill="#FFFFFF" />
          <circle cx="67" cy="45" r="0.9" fill="#FFFFFF" />
          <path d="M39 40 L49 41.5" stroke="#27221F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M71 40 L61 41.5" stroke="#27221F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M47 56 Q55 62 63 56" stroke="#27221F" strokeWidth="2.4" strokeLinecap="round" />
        </>
      )}

      {mood === 'celebrate' && (
        <>
          <circle cx="19" cy="68" r="6" fill="#FBDCC2" stroke="#D9A882" strokeWidth="1.5" />
          <circle cx="91" cy="68" r="6" fill="#FBDCC2" stroke="#D9A882" strokeWidth="1.5" />
        </>
      )}
    </svg>
  );
};

interface FeverParticle {
  id: number;
  kind: 'petal' | 'gold';
  leftPct: number;
  sizePx: number;
  durationSec: number;
  delaySec: number;
  color: string;
  altAnim: boolean;
  superOnly?: boolean;
}

const FEVER_PARTICLES: FeverParticle[] = [
  { id: 1, kind: 'petal', leftPct: 4, sizePx: 18, durationSec: 6.2, delaySec: -1.1, color: '#F9A8D4', altAnim: false },
  { id: 2, kind: 'gold', leftPct: 9, sizePx: 14, durationSec: 5.4, delaySec: -3.2, color: '#FDE047', altAnim: true },
  { id: 3, kind: 'petal', leftPct: 14, sizePx: 15, durationSec: 7.1, delaySec: -0.5, color: '#FB7185', altAnim: true },
  { id: 4, kind: 'gold', leftPct: 19, sizePx: 12, durationSec: 4.9, delaySec: -2.4, color: '#F59E0B', altAnim: false },
  { id: 5, kind: 'petal', leftPct: 24, sizePx: 20, durationSec: 6.6, delaySec: -4.1, color: '#FDA4AF', altAnim: false },
  { id: 6, kind: 'gold', leftPct: 29, sizePx: 15, durationSec: 5.8, delaySec: -1.6, color: '#FEF08A', altAnim: true },
  { id: 7, kind: 'petal', leftPct: 35, sizePx: 16, durationSec: 6.9, delaySec: -2.9, color: '#F472B6', altAnim: true },
  { id: 8, kind: 'gold', leftPct: 41, sizePx: 11, durationSec: 5.1, delaySec: -0.8, color: '#FDE047', altAnim: false },
  { id: 9, kind: 'petal', leftPct: 47, sizePx: 19, durationSec: 7.4, delaySec: -3.8, color: '#FECDD3', altAnim: false },
  { id: 10, kind: 'gold', leftPct: 53, sizePx: 14, durationSec: 5.3, delaySec: -2.1, color: '#FBBF24', altAnim: true },
  { id: 11, kind: 'petal', leftPct: 59, sizePx: 17, durationSec: 6.4, delaySec: -1.3, color: '#F9A8D4', altAnim: true },
  { id: 12, kind: 'gold', leftPct: 65, sizePx: 13, durationSec: 4.8, delaySec: -3.5, color: '#FEF08A', altAnim: false },
  { id: 13, kind: 'petal', leftPct: 71, sizePx: 18, durationSec: 6.8, delaySec: -0.3, color: '#FDA4AF', altAnim: false },
  { id: 14, kind: 'gold', leftPct: 76, sizePx: 16, durationSec: 5.6, delaySec: -2.7, color: '#F59E0B', altAnim: true },
  { id: 15, kind: 'petal', leftPct: 82, sizePx: 15, durationSec: 7.0, delaySec: -4.4, color: '#FB7185', altAnim: true },
  { id: 16, kind: 'gold', leftPct: 87, sizePx: 12, durationSec: 5.2, delaySec: -1.9, color: '#FDE047', altAnim: false },
  { id: 17, kind: 'petal', leftPct: 92, sizePx: 19, durationSec: 6.5, delaySec: -3.1, color: '#F472B6', altAnim: false },
  { id: 18, kind: 'gold', leftPct: 96, sizePx: 15, durationSec: 5.0, delaySec: -0.9, color: '#FBBF24', altAnim: true },
  { id: 19, kind: 'petal', leftPct: 7, sizePx: 16, durationSec: 5.9, delaySec: -5.2, color: '#FECDD3', altAnim: true },
  { id: 20, kind: 'gold', leftPct: 44, sizePx: 15, durationSec: 4.7, delaySec: -4.6, color: '#FEF08A', altAnim: false },
  { id: 21, kind: 'petal', leftPct: 68, sizePx: 17, durationSec: 6.1, delaySec: -5.0, color: '#F9A8D4', altAnim: false },
  { id: 22, kind: 'gold', leftPct: 90, sizePx: 14, durationSec: 4.9, delaySec: -4.2, color: '#F59E0B', altAnim: true },
  // 10+コンボ 神業フィーバー用追加パーティクル
  { id: 23, kind: 'gold', leftPct: 11, sizePx: 17, durationSec: 4.4, delaySec: -1.5, color: '#FDE047', altAnim: false, superOnly: true },
  { id: 24, kind: 'petal', leftPct: 22, sizePx: 21, durationSec: 5.5, delaySec: -2.2, color: '#FB7185', altAnim: true, superOnly: true },
  { id: 25, kind: 'gold', leftPct: 33, sizePx: 16, durationSec: 4.6, delaySec: -3.4, color: '#FEF08A', altAnim: true, superOnly: true },
  { id: 26, kind: 'petal', leftPct: 49, sizePx: 19, durationSec: 5.3, delaySec: -0.7, color: '#F472B6', altAnim: false, superOnly: true },
  { id: 27, kind: 'gold', leftPct: 61, sizePx: 18, durationSec: 4.5, delaySec: -2.8, color: '#FBBF24', altAnim: false, superOnly: true },
  { id: 28, kind: 'petal', leftPct: 74, sizePx: 20, durationSec: 5.7, delaySec: -1.2, color: '#FDA4AF', altAnim: true, superOnly: true },
  { id: 29, kind: 'gold', leftPct: 84, sizePx: 16, durationSec: 4.3, delaySec: -3.9, color: '#FDE047', altAnim: true, superOnly: true },
  { id: 30, kind: 'petal', leftPct: 94, sizePx: 18, durationSec: 5.6, delaySec: -2.5, color: '#FECDD3', altAnim: false, superOnly: true },
];

/**
 * 連続正解コンボ（5連以上）で画面全体に花びらと金箔が舞う豪華フィーバーオーバーレイ
 */
export const SushidaFeverBackdrop: React.FC<{ active: boolean; combo: number }> = ({
  active,
  combo,
}) => {
  if (!active || combo < 5) return null;

  const isSuperFever = combo >= 10;
  const visibleParticles = isSuperFever
    ? FEVER_PARTICLES
    : FEVER_PARTICLES.filter(p => !p.superOnly);

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-40 pointer-events-none overflow-hidden select-none"
    >
      {/* Warm Golden-Sakura Edge Vignette Glow (never dulls central gameplay) */}
      <div
        className="absolute inset-0 animate-sushi-fever-vignette"
        style={{
          background: isSuperFever
            ? 'radial-gradient(ellipse at center, transparent 54%, rgba(250, 204, 21, 0.24) 84%, rgba(225, 29, 72, 0.28) 100%)'
            : 'radial-gradient(ellipse at center, transparent 60%, rgba(245, 158, 11, 0.16) 86%, rgba(244, 114, 182, 0.22) 100%)',
        }}
      />

      {/* Top/Bottom Soft Corner Gold Wash */}
      <div
        className="absolute inset-x-0 top-0 h-24 opacity-60"
        style={{
          background:
            'linear-gradient(180deg, rgba(253, 224, 71, 0.22) 0%, rgba(249, 168, 212, 0.1) 45%, transparent 100%)',
        }}
      />

      {/* Falling Sakura Petals & Glittering Gold Leaf Flakes */}
      {visibleParticles.map(p => {
        const animClass =
          p.kind === 'gold'
            ? 'animate-sushi-fever-gold'
            : p.altAnim
              ? 'animate-sushi-fever-petal-b'
              : 'animate-sushi-fever-petal-a';

        return (
          <div
            key={p.id}
            className={`absolute top-0 ${animClass}`}
            style={{
              left: `${p.leftPct}%`,
              width: `${p.sizePx}px`,
              height: `${p.sizePx}px`,
              animationDuration: `${isSuperFever ? (p.durationSec * 0.85).toFixed(2) : p.durationSec}s`,
              animationDelay: `${p.delaySec}s`,
            }}
          >
            {p.kind === 'petal' ? (
              <svg viewBox="0 0 24 24" className="w-full h-full drop-shadow-xs" fill="none">
                <path
                  d="M12 2 C17 5, 21 11, 18 18 C16 21, 13.5 22, 12 19 C10.5 22, 8 21, 6 18 C3 11, 7 5, 12 2 Z"
                  fill={p.color}
                  opacity="0.92"
                />
                <path
                  d="M12 5 C14.5 8, 15.5 12, 14 16"
                  stroke="#FFF1F2"
                  strokeWidth="1.2"
                  strokeLinecap="round"
                  opacity="0.65"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 20 20" className="w-full h-full" fill="none">
                <path
                  d="M3 4 L15 2 L18 14 L5 17 Z"
                  fill={p.color}
                  stroke="#FFFBEB"
                  strokeWidth="0.9"
                  opacity="0.95"
                />
                <path d="M5 7 L13 5" stroke="#FFFFFF" strokeWidth="1.3" opacity="0.7" />
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
};

