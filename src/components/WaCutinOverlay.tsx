import React, { useEffect, useState } from 'react';
import { Sparkles } from 'lucide-react';
import { WA_CUTIN_EVENT, WaCutinPayload, WaCutinTone } from '../utils/cutin';
import { useAppTheme } from '../utils/theme';
import { playHyoshigiSound } from '../utils/audio';

interface WaCutinOverlayProps {
  soundEnabled?: boolean;
  soundVolume?: number;
}

const TONE_STYLES: Record<
  WaCutinTone,
  { band: string; seal: string; accent: string }
> = {
  crimson: {
    band: 'from-[#1F1B18]/92 via-[#8C2A1C]/96 to-[#1F1B18]/92 border-[#FDE68A]',
    seal: 'bg-[#B83B2A] border-[#FDE68A] text-[#FCF9F2]',
    accent: 'text-[#FDE68A]',
  },
  gold: {
    band: 'from-[#2B1D0A]/94 via-[#92400E]/96 to-[#2B1D0A]/94 border-[#FEF08A]',
    seal: 'bg-[#D97706] border-[#FEF9C3] text-[#FFFDF5]',
    accent: 'text-[#FEF08A]',
  },
  emerald: {
    band: 'from-[#10261C]/94 via-[#1F6F5B]/96 to-[#10261C]/94 border-[#A7F3D0]',
    seal: 'bg-[#2F5D46] border-[#D1FAE5] text-[#FCF9F2]',
    accent: 'text-[#A7F3D0]',
  },
  indigo: {
    band: 'from-[#111E2B]/94 via-[#1E3F5A]/96 to-[#111E2B]/94 border-[#BAE6FD]',
    seal: 'bg-[#1E3F5A] border-[#E0F2FE] text-[#FCF9F2]',
    accent: 'text-[#BAE6FD]',
  },
};

export const WaCutinOverlay: React.FC<WaCutinOverlayProps> = ({
  soundEnabled = true,
  soundVolume = 0.7,
}) => {
  const { theme } = useAppTheme();
  const [activeCutin, setActiveCutin] = useState<WaCutinPayload | null>(null);

  useEffect(() => {
    let hideTimer: number | undefined;

    const handleCutin = (ev: Event) => {
      const detail = (ev as CustomEvent<WaCutinPayload>).detail;
      if (!detail) return;

      setActiveCutin(detail);
      if (detail.playSound !== false && soundEnabled) {
        playHyoshigiSound(Math.min(0.65, soundVolume));
      }

      if (hideTimer) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        setActiveCutin(null);
      }, 1600);
    };

    window.addEventListener(WA_CUTIN_EVENT, handleCutin);
    return () => {
      window.removeEventListener(WA_CUTIN_EVENT, handleCutin);
      if (hideTimer) window.clearTimeout(hideTimer);
    };
  }, [soundEnabled, soundVolume]);

  if (!activeCutin) return null;

  const tone: WaCutinTone = activeCutin.tone || 'crimson';
  const style = TONE_STYLES[tone];
  const isCalm = theme.effectsIntensity === 'calm';

  return (
    <div
      key={activeCutin.id}
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-1/4 sm:top-[22%] z-[97] flex justify-center px-3 overflow-hidden"
    >
      <div
        className={`w-full max-w-2xl rounded-2xl border-y-2 border-x bg-gradient-to-r px-5 py-3.5 shadow-2xl flex items-center justify-center gap-4 ${
          style.band
        } ${isCalm ? 'animate-wa-rise' : 'animate-wa-cutin-band'}`}
      >
        <div
          className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl border-2 font-mincho text-2xl sm:text-3xl font-black flex items-center justify-center shrink-0 shadow-lg ${
            style.seal
          } ${isCalm ? '' : 'animate-wa-cutin-seal'}`}
        >
          {activeCutin.sealText}
        </div>

        <div className="min-w-0 text-left">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 shrink-0 text-[#FDE68A]" />
            <span className={`font-mincho text-lg sm:text-2xl font-black tracking-wider text-[#FCF9F2]`}>
              {activeCutin.title}
            </span>
          </div>
          {activeCutin.subtitle && (
            <p className={`text-xs sm:text-sm font-semibold mt-0.5 ${style.accent}`}>
              {activeCutin.subtitle}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
