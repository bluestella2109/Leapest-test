import React, { useEffect } from 'react';
import confetti from 'canvas-confetti';
import { SEASON_THEMES, useAppTheme } from '../utils/theme';

export interface StampCelebrationData {
  id: number;
  sealText: string;
  label: string;
  subLabel?: string;
  tone?: 'crimson' | 'gold' | 'emerald';
}

interface StampCelebrationOverlayProps {
  stamp: StampCelebrationData | null;
  onDone?: () => void;
}

export const StampCelebrationOverlay: React.FC<StampCelebrationOverlayProps> = ({
  stamp,
  onDone,
}) => {
  const { theme } = useAppTheme();

  useEffect(() => {
    if (!stamp) return;
    if (theme.effectsIntensity === 'lively') {
      try {
        confetti({
          particleCount: stamp.tone === 'gold' ? 68 : 34,
          spread: stamp.tone === 'gold' ? 80 : 58,
          origin: { y: 0.56 },
          colors: SEASON_THEMES[theme.season].petalColors.concat(['#F5E6B8']),
        });
      } catch {
        // ignore if reduced motion or canvas unavailable
      }
    }
    const timer = window.setTimeout(() => {
      onDone?.();
    }, 1150);
    return () => window.clearTimeout(timer);
  }, [stamp, theme.effectsIntensity, theme.season, onDone]);

  if (!stamp) return null;

  const badgeGradient =
    stamp.tone === 'gold'
      ? 'from-[#C89B3C] via-[#B46914] to-[#8C4D0E] border-[#FDE68A]'
      : stamp.tone === 'emerald'
      ? 'from-[#2F5D46] to-[#1D402E] border-[#A7F3D0]'
      : 'from-[#C83D2D] to-[#8C2A1C] border-[#FDE68A]';

  return (
    <div
      key={stamp.id}
      className="pointer-events-none fixed inset-0 z-[96] flex items-center justify-center p-4"
      aria-live="polite"
    >
      <div
        className={`animate-stamp-big px-6 py-4 rounded-2xl bg-gradient-to-br ${badgeGradient} border-4 text-[#FCF9F2] shadow-[0_18px_45px_rgba(26,22,20,0.45)] flex flex-col items-center justify-center text-center min-w-[148px]`}
      >
        <div className="font-mincho text-2xl sm:text-3xl font-bold tracking-[0.2em] drop-shadow-xs">
          {stamp.sealText}
        </div>
        <div className="mt-1 px-2.5 py-0.5 rounded bg-[#1A1614]/35 text-[11px] font-bold tracking-wider">
          {stamp.label}
        </div>
        {stamp.subLabel && (
          <div className="mt-0.5 text-[10px] opacity-90 font-medium">{stamp.subLabel}</div>
        )}
      </div>
    </div>
  );
};
