import React, { useEffect, useState } from 'react';
import { SeasonThemeId, useAppTheme } from '../utils/theme';

/**
 * 伝統的な「梅の花（五弁梅花）」SVGモチーフ
 */
export const UmeBlossomSvg: React.FC<{
  className?: string;
  petalColor?: string;
  centerColor?: string;
}> = ({
  className = 'w-6 h-6',
  petalColor = '#D96B78',
  centerColor = '#F5E6B8',
}) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <g transform="translate(32,32)">
      {[0, 72, 144, 216, 288].map(deg => (
        <circle
          key={deg}
          cx="0"
          cy="-15"
          r="11.5"
          fill={petalColor}
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="6.5" fill="#B83B2A" />
      {[0, 45, 90, 135, 180, 225, 270, 315].map(deg => (
        <g key={deg} transform={`rotate(${deg})`}>
          <line x1="0" y1="0" x2="0" y2="-9" stroke={centerColor} strokeWidth="1.2" />
          <circle cx="0" cy="-9.5" r="1.4" fill={centerColor} />
        </g>
      ))}
    </g>
  </svg>
);

/**
 * 舞い散る「梅の花びら（一弁）」SVGモチーフ
 */
export const UmePetalSvg: React.FC<{
  className?: string;
  petalColor?: string;
}> = ({ className = 'w-4 h-4', petalColor = '#E38D98' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M16 3 C23 6, 27 14, 24 22 C21 28, 13 30, 9 25 C5 20, 7 10, 16 3 Z"
      fill={petalColor}
    />
    <path
      d="M16 7 C17 13, 16 19, 13 24"
      stroke="#FCF9F2"
      strokeOpacity="0.45"
      strokeWidth="1.2"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

/**
 * 春：桜の花びら（切れ込み入り）SVGモチーフ
 */
export const SakuraPetalSvg: React.FC<{
  className?: string;
  petalColor?: string;
}> = ({ className = 'w-4 h-4', petalColor = '#F4A7B9' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M16 3 L18.5 8.5 L22.5 5 C27 11, 26 22, 16 29 C6 22, 5 11, 9.5 5 L13.5 8.5 Z"
      fill={petalColor}
    />
    <path
      d="M16 10 L16 24"
      stroke="#FCF9F2"
      strokeOpacity="0.42"
      strokeWidth="1.1"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

/**
 * 春：桜の五弁花 SVGモチーフ
 */
export const SakuraBlossomSvg: React.FC<{
  className?: string;
  petalColor?: string;
}> = ({ className = 'w-6 h-6', petalColor = '#E87A90' }) => (
  <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
    <g transform="translate(32,32)">
      {[0, 72, 144, 216, 288].map(deg => (
        <path
          key={deg}
          d="M0 -4 C-8 -12, -11 -22, -4 -27 L0 -23 L4 -27 C11 -22, 8 -12, 0 -4 Z"
          fill={petalColor}
          transform={`rotate(${deg})`}
        />
      ))}
      <circle cx="0" cy="0" r="4.5" fill="#C93B5B" />
      <circle cx="0" cy="0" r="2.2" fill="#FDE68A" />
    </g>
  </svg>
);

/**
 * 夏：青葉（新緑の若葉）SVGモチーフ
 */
export const AobaLeafSvg: React.FC<{
  className?: string;
  leafColor?: string;
}> = ({ className = 'w-5 h-5', leafColor = '#2E8B6E' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M27 5 C16 5, 7 12, 5 26 C18 25, 26 17, 27 5 Z"
      fill={leafColor}
    />
    <path
      d="M6 25 C12 19, 18 13, 24 8"
      stroke="#FCF9F2"
      strokeOpacity="0.48"
      strokeWidth="1.3"
      strokeLinecap="round"
      fill="none"
    />
  </svg>
);

/**
 * 秋：紅葉（もみじ）SVGモチーフ
 */
export const MomijiLeafSvg: React.FC<{
  className?: string;
  leafColor?: string;
}> = ({ className = 'w-5 h-5', leafColor = '#B83823' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <path
      d="M16 2 L18.2 10.5 L25.5 6.5 L20.8 13.5 L28.5 14.8 L21.4 18.5 L24.8 24.5 L17.4 21.6 L16.2 29.5 L14.8 29.5 L14.6 21.6 L7.2 24.5 L10.6 18.5 L3.5 14.8 L11.2 13.5 L6.5 6.5 L13.8 10.5 Z"
      fill={leafColor}
    />
  </svg>
);

/**
 * 冬：六花（和風の雪結晶）SVGモチーフ
 */
export const SnowflakeWaSvg: React.FC<{
  className?: string;
  color?: string;
}> = ({ className = 'w-4 h-4', color = '#A7C7E0' }) => (
  <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
    <g stroke={color} strokeWidth="2" strokeLinecap="round">
      {[0, 60, 120].map(deg => (
        <g key={deg} transform={`rotate(${deg} 16 16)`}>
          <line x1="16" y1="3" x2="16" y2="29" />
          <line x1="12.5" y1="7" x2="16" y2="10" />
          <line x1="19.5" y1="7" x2="16" y2="10" />
          <line x1="12.5" y1="25" x2="16" y2="22" />
          <line x1="19.5" y1="25" x2="16" y2="22" />
        </g>
      ))}
    </g>
    <circle cx="16" cy="16" r="2.2" fill={color} />
  </svg>
);

/**
 * 季節に応じたモチーフ自動選択ラッパー
 */
export const SeasonalMotifSvg: React.FC<{
  season: SeasonThemeId;
  className?: string;
  color?: string;
  kind?: 'blossom' | 'petal';
}> = ({ season, className = 'w-5 h-5', color, kind = 'blossom' }) => {
  if (season === 'sakura') {
    return kind === 'blossom' ? (
      <SakuraBlossomSvg className={className} petalColor={color || '#E87A90'} />
    ) : (
      <SakuraPetalSvg className={className} petalColor={color || '#F4A7B9'} />
    );
  }
  if (season === 'aoba') {
    return <AobaLeafSvg className={className} leafColor={color || '#2E8B6E'} />;
  }
  if (season === 'momiji') {
    return <MomijiLeafSvg className={className} leafColor={color || '#B83823'} />;
  }
  // yukiume
  if (kind === 'petal' && color && (color.startsWith('#D') || color.startsWith('#E5') || color.startsWith('#C8E'))) {
    return <SnowflakeWaSvg className={className} color={color} />;
  }
  return kind === 'blossom' ? (
    <UmeBlossomSvg className={className} petalColor={color || '#D96B78'} />
  ) : (
    <UmePetalSvg className={className} petalColor={color || '#E38D98'} />
  );
};

/**
 * 伝統的な「和雲・瑞雲（雲文様）」SVGモチーフ
 */
export const KumoCloudSvg: React.FC<{
  className?: string;
  color?: string;
}> = ({ className = 'w-32 h-12', color = '#8C7B65' }) => (
  <svg viewBox="0 0 180 64" className={className} fill="none" aria-hidden="true">
    <path
      d="M12 44 H146 C158 44 166 37 166 28 C166 19 158 13 148 13 C143 13 139 15 136 18 C132 10 123 5 113 5 C99 5 88 14 86 26 C81 22 75 20 68 20 C56 20 46 28 45 38 H18 C11 38 7 41 12 44 Z"
      fill={color}
      fillOpacity="0.11"
      stroke={color}
      strokeOpacity="0.26"
      strokeWidth="1.4"
      strokeLinecap="round"
    />
    <path
      d="M36 53 H164"
      stroke={color}
      strokeOpacity="0.2"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
    <path
      d="M62 29 C67 25 76 26 79 32"
      stroke={color}
      strokeOpacity="0.24"
      strokeWidth="1.2"
      strokeLinecap="round"
    />
  </svg>
);

interface FallingParticleSpec {
  id: number;
  leftPct: number;
  sizeClass: string;
  durationSec: number;
  delaySec: number;
  opacity: number;
  kind: 'blossom' | 'petal';
  variant: 'a' | 'b';
}

const FALLING_SPECS: FallingParticleSpec[] = [
  { id: 1, leftPct: 4, sizeClass: 'w-4 h-4', durationSec: 13, delaySec: -2, opacity: 0.48, kind: 'petal', variant: 'a' },
  { id: 2, leftPct: 11, sizeClass: 'w-5 h-5', durationSec: 17, delaySec: -9, opacity: 0.38, kind: 'blossom', variant: 'b' },
  { id: 3, leftPct: 18, sizeClass: 'w-3.5 h-3.5', durationSec: 12, delaySec: -5, opacity: 0.52, kind: 'petal', variant: 'a' },
  { id: 4, leftPct: 26, sizeClass: 'w-4 h-4', durationSec: 16, delaySec: -12, opacity: 0.4, kind: 'petal', variant: 'b' },
  { id: 5, leftPct: 33, sizeClass: 'w-6 h-6', durationSec: 19, delaySec: -7, opacity: 0.32, kind: 'blossom', variant: 'a' },
  { id: 6, leftPct: 42, sizeClass: 'w-3.5 h-3.5', durationSec: 14, delaySec: -11, opacity: 0.48, kind: 'petal', variant: 'b' },
  { id: 7, leftPct: 50, sizeClass: 'w-4 h-4', durationSec: 15, delaySec: -3, opacity: 0.42, kind: 'petal', variant: 'a' },
  { id: 8, leftPct: 58, sizeClass: 'w-5 h-5', durationSec: 20, delaySec: -14, opacity: 0.34, kind: 'blossom', variant: 'b' },
  { id: 9, leftPct: 65, sizeClass: 'w-3.5 h-3.5', durationSec: 12.5, delaySec: -6, opacity: 0.5, kind: 'petal', variant: 'a' },
  { id: 10, leftPct: 73, sizeClass: 'w-4.5 h-4.5', durationSec: 16.5, delaySec: -1, opacity: 0.38, kind: 'petal', variant: 'b' },
  { id: 11, leftPct: 81, sizeClass: 'w-6 h-6', durationSec: 18.5, delaySec: -10, opacity: 0.34, kind: 'blossom', variant: 'a' },
  { id: 12, leftPct: 88, sizeClass: 'w-4 h-4', durationSec: 13.5, delaySec: -8, opacity: 0.5, kind: 'petal', variant: 'b' },
  { id: 13, leftPct: 94, sizeClass: 'w-3.5 h-3.5', durationSec: 15, delaySec: -4, opacity: 0.45, kind: 'petal', variant: 'a' },
  { id: 14, leftPct: 22, sizeClass: 'w-4 h-4', durationSec: 21, delaySec: -16, opacity: 0.32, kind: 'petal', variant: 'b' },
  { id: 15, leftPct: 77, sizeClass: 'w-3.5 h-3.5', durationSec: 14.5, delaySec: -13, opacity: 0.45, kind: 'petal', variant: 'a' },
];

interface TapBurst {
  id: number;
  x: number;
  y: number;
  colorIdx: number;
}

/**
 * タップ波紋レイヤー（シンプルで学習に集中しやすい設計のため無表示）
 */
export const WaTouchRippleLayer: React.FC = () => null;

/**
 * 時間帯の天体（朝陽・太陽・夕日・三日月と星）SVG
 */
export const DynamicSkyAccentSvg: React.FC<{
  timeMood: 'morning' | 'day' | 'evening' | 'night';
  streakDays: number;
  className?: string;
}> = ({ timeMood, className = 'w-24 h-16' }) => {
  return (
    <svg viewBox="0 0 100 64" className={className} fill="none" aria-hidden="true">
      {timeMood === 'night' ? (
        <g transform="translate(64, 30)">
          <circle cx="0" cy="0" r="20" fill="#FDE68A" fillOpacity="0.14" />
          <path
            d="M4 -13 A13 13 0 1 0 13 5 A10 10 0 1 1 4 -13 Z"
            fill="#FDE68A"
            fillOpacity="0.88"
          />
        </g>
      ) : (
        <g transform="translate(64, 30)">
          <circle
            cx="0"
            cy="0"
            r="22"
            fill={
              timeMood === 'evening'
                ? '#EA580C'
                : timeMood === 'morning'
                  ? '#F59E0B'
                  : '#FACC15'
            }
            fillOpacity="0.14"
          />
          <circle
            cx="0"
            cy="0"
            r="11"
            fill={
              timeMood === 'evening'
                ? '#EA580C'
                : timeMood === 'morning'
                  ? '#FB923C'
                  : '#F59E0B'
            }
            fillOpacity="0.6"
          />
        </g>
      )}
    </svg>
  );
};

/**
 * 季節（桜・青葉・紅葉・雪梅）の控えめな背景花びらレイヤー
 */
export const WaAmbientBackdrop: React.FC = () => {
  const { theme, seasonMeta, isDark } = useAppTheme();
  const [viewportHeight, setViewportHeight] = useState<number>(() =>
    typeof window !== 'undefined' ? Math.max(768, window.innerHeight || 1024) : 1024
  );

  useEffect(() => {
    const updateHeight = () => {
      const h = window.innerHeight || document.documentElement?.clientHeight || 1024;
      setViewportHeight(Math.max(640, h));
    };
    updateHeight();
    window.addEventListener('resize', updateHeight, { passive: true });
    return () => window.removeEventListener('resize', updateHeight);
  }, []);

  if (theme.effectsIntensity === 'calm') {
    return null;
  }

  const fallDistancePx = viewportHeight + 120;
  const palette = isDark ? seasonMeta.darkPetalColors : seasonMeta.petalColors;
  const activeSpecs = FALLING_SPECS.slice(0, 4);

  return (
    <div
      className="pointer-events-none fixed inset-0 z-[1] overflow-hidden select-none"
      style={{
        height: '100dvh',
        ['--ume-fall-distance' as string]: `${fallDistancePx}px`,
      }}
      aria-hidden="true"
    >
      {activeSpecs.map((spec, idx) => {
        const color = palette[idx % palette.length];
        return (
          <div
            key={spec.id}
            style={{
              left: `${spec.leftPct}%`,
              top: '-42px',
              animationDuration: `${spec.durationSec + 6}s`,
              animationDelay: `${spec.delaySec}s`,
            }}
            className={`hidden sm:block absolute ${
              spec.variant === 'a' ? 'animate-ume-fall-a' : 'animate-ume-fall-b'
            }`}
          >
            <div style={{ opacity: isDark ? 0.2 : 0.26 }}>
              <SeasonalMotifSvg
                season={theme.season}
                kind="petal"
                className="w-3.5 h-3.5"
                color={color}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

/**
 * カード等のスクロール表示アニメーション用ラッパー
 */
export const WaScrollReveal: React.FC<{
  children: React.ReactNode;
  className?: string;
  delayMs?: number;
}> = ({ children, className = '', delayMs = 0 }) => {
  return (
    <div
      className={`animate-wa-rise ${className}`}
      style={{ animationDelay: `${delayMs}ms` }}
    >
      {children}
    </div>
  );
};
