import React, { useEffect, useState } from 'react';
import { Play, Pause, Volume2, VolumeX, ChevronDown, Music2, Waves } from 'lucide-react';
import {
  AMBIENT_TRACKS,
  AmbientTrackId,
  getAmbientState,
  setAmbientTrack,
  setAmbientVolume,
  subscribeAmbientState,
  toggleAmbientBgm,
  startAmbientBgm,
} from '../utils/ambientAudio';

export const AmbientBgmPlayer: React.FC<{
  compactBottomOffset?: boolean;
  hasBottomNav?: boolean;
}> = ({ compactBottomOffset = false, hasBottomNav = false }) => {
  const [ambient, setAmbient] = useState(() => getAmbientState());
  const [isExpanded, setIsExpanded] = useState(false);
  const [prevNonZeroVol, setPrevNonZeroVol] = useState(0.45);

  useEffect(() => {
    return subscribeAmbientState(setAmbient);
  }, []);

  const activeTrack = AMBIENT_TRACKS.find(t => t.id === ambient.trackId) || AMBIENT_TRACKS[0];

  const handleSelectTrack = (id: AmbientTrackId) => {
    if (!ambient.isPlaying) {
      startAmbientBgm(id);
    } else {
      setAmbientTrack(id);
    }
  };

  const handleToggleMute = () => {
    if (ambient.volume > 0.01) {
      setPrevNonZeroVol(ambient.volume);
      setAmbientVolume(0);
    } else {
      setAmbientVolume(prevNonZeroVol > 0.05 ? prevNonZeroVol : 0.45);
    }
  };

  const bottomOffsetClass = compactBottomOffset
    ? 'bottom-3'
    : hasBottomNav
    ? 'bottom-[74px] md:bottom-4'
    : 'bottom-4';

  return (
    <div
      className={`fixed right-3 sm:right-5 z-40 flex flex-col items-end gap-2 select-none ${bottomOffsetClass}`}
      aria-label="和風アンビエントBGMプレイヤー"
    >
      {/* Expanded Soundscape Drawer */}
      {isExpanded && (
        <div className="w-[296px] sm:w-[324px] rounded-2xl border-2 border-[#C6A463]/80 bg-[#1B1613]/96 text-[#FCF9F2] shadow-[0_18px_42px_-10px_rgba(0,0,0,0.65)] backdrop-blur-md p-3.5 space-y-3 animate-wa-rise">
          {/* Header */}
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C6A463]/30">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#B83B2A] border border-[#E5B85C]/65 flex items-center justify-center shrink-0">
                <Music2 className="w-3.5 h-3.5 text-[#FCF9F2]" />
              </span>
              <div className="min-w-0">
                <div className="text-[10px] font-mono tracking-wider text-[#E5B85C]">
                  和風環境音・癒しの調べ
                </div>
                <div className="font-mincho text-xs font-bold text-[#FCF9F2] truncate">
                  ミニBGMプレイヤー
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setIsExpanded(false)}
              className="min-h-[32px] min-w-[32px] rounded-lg bg-[#2A221D] hover:bg-[#3A2F28] border border-[#C6A463]/30 text-[#D4CBB8] flex items-center justify-center cursor-pointer"
              aria-label="プレイヤーを折りたたむ"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>

          {ambient.pausedForSushi && (
            <div className="px-2.5 py-1.5 rounded-lg bg-[#3A2B14] border border-[#E5B85C]/40 text-[10px] text-[#FDE68A]">
              寿司打BGM再生中のため一時待機中（終了後に自動復帰します）
            </div>
          )}

          {/* 4 Track Selector Cards */}
          <div className="grid grid-cols-1 gap-1.5">
            {AMBIENT_TRACKS.map(track => {
              const active = ambient.trackId === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(track.id)}
                  className={`w-full text-left px-2.5 py-2 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                    active
                      ? 'bg-gradient-to-r from-[#36281E] to-[#292019] border-[#E5B85C] shadow-xs'
                      : 'bg-[#241D18]/80 border-[#4A3D31] hover:border-[#C6A463]/60 hover:bg-[#2C231D]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold shrink-0 ${
                          active
                            ? 'bg-[#E5B85C] text-[#1A1512]'
                            : 'bg-[#382E25] text-[#D4CBB8]'
                        }`}
                      >
                        {track.badge}
                      </span>
                      <span className="font-mincho text-xs font-bold text-[#FCF9F2] truncate">
                        {track.title}
                      </span>
                    </div>
                    <p className="text-[10px] text-[#C2B8AA] mt-0.5 truncate">{track.subtitle}</p>
                  </div>

                  {active && ambient.isPlaying && (
                    <span className="flex items-end gap-0.5 h-3.5 shrink-0" aria-hidden="true">
                      <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_0.9s_ease-in-out_infinite] h-2" />
                      <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_0.7s_ease-in-out_infinite] h-3.5" />
                      <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_1.1s_ease-in-out_infinite] h-2.5" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Playback + Volume Controls */}
          <div className="pt-1 border-t border-[#C6A463]/25 flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleAmbientBgm}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer shrink-0 transition-transform active:scale-95 ${
                ambient.isPlaying
                  ? 'bg-[#B83B2A] hover:bg-[#9E3021] text-[#FCF9F2] border border-[#E5B85C]/60'
                  : 'bg-[#E5B85C] hover:bg-[#D4A74B] text-[#1A1512]'
              }`}
            >
              {ambient.isPlaying ? (
                <>
                  <Pause className="w-3.5 h-3.5 fill-current" />
                  <span>停止</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>奏でる</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleToggleMute}
              className="min-h-[34px] min-w-[34px] rounded-lg bg-[#2A221D] hover:bg-[#3A2F28] border border-[#4A3D31] text-[#D4CBB8] flex items-center justify-center cursor-pointer shrink-0"
              aria-label={ambient.volume <= 0.01 ? '消音解除' : '消音'}
            >
              {ambient.volume <= 0.01 ? (
                <VolumeX className="w-4 h-4 text-[#FCA5A5]" />
              ) : (
                <Volume2 className="w-4 h-4 text-[#E5B85C]" />
              )}
            </button>

            <div className="flex-1 flex items-center gap-2 min-w-0">
              <input
                type="range"
                min={0}
                max={100}
                value={Math.round(ambient.volume * 100)}
                onChange={e => setAmbientVolume(Number(e.target.value) / 100)}
                aria-label="環境音BGMの音量"
                className="w-full accent-[#E5B85C] cursor-pointer h-1.5"
              />
              <span className="font-mono text-[10px] text-[#D4CBB8] tabular-nums w-8 text-right shrink-0">
                {Math.round(ambient.volume * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Compact Floating Dock Plaque */}
      <div className="inline-flex items-center rounded-full border border-[#C6A463]/85 bg-[#1B1613]/94 text-[#FCF9F2] shadow-[0_8px_24px_-6px_rgba(0,0,0,0.55)] backdrop-blur-md p-1 gap-1">
        <button
          type="button"
          onClick={toggleAmbientBgm}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shrink-0 ${
            ambient.isPlaying
              ? 'bg-[#B83B2A] text-[#FCF9F2] shadow-inner'
              : 'bg-[#2E251F] hover:bg-[#3C3028] text-[#E5B85C]'
          }`}
          aria-label={ambient.isPlaying ? '和風BGMを停止' : '和風BGMを再生'}
          title={ambient.isPlaying ? '停止' : '再生'}
        >
          {ambient.isPlaying ? (
            <Pause className="w-3.5 h-3.5 fill-current" />
          ) : (
            <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setIsExpanded(prev => !prev)}
          className="px-2.5 py-1 rounded-full hover:bg-[#2C231D] flex items-center gap-1.5 text-left cursor-pointer transition-colors"
          aria-expanded={isExpanded}
          title="音色・音量を設定"
        >
          <Waves className={`w-3.5 h-3.5 shrink-0 ${ambient.isPlaying ? 'text-[#E5B85C]' : 'text-[#A89F91]'}`} />
          <span className="font-mincho text-xs font-bold text-[#FCF9F2] whitespace-nowrap">
            {activeTrack.title}
          </span>
          {ambient.isPlaying ? (
            <span className="flex items-end gap-0.5 h-3 shrink-0" aria-hidden="true">
              <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_0.85s_ease-in-out_infinite] h-1.5" />
              <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_0.65s_ease-in-out_infinite] h-3" />
              <span className="w-0.5 bg-[#E5B85C] rounded-full animate-[pulse_1.05s_ease-in-out_infinite] h-2" />
            </span>
          ) : (
            <span className="text-[10px] text-[#A89F91] hidden sm:inline whitespace-nowrap">
              環境音
            </span>
          )}
        </button>
      </div>
    </div>
  );
};
