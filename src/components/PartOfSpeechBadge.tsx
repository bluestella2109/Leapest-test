import React from 'react';
import { getPartOfSpeechInfo } from '../utils/pos';

interface PartOfSpeechBadgeProps {
  partOfSpeech?: string;
  conjugation?: string;
  size?: 'sm' | 'md';
  showDetail?: boolean;
}

export const PartOfSpeechBadge: React.FC<PartOfSpeechBadgeProps> = ({
  partOfSpeech,
  conjugation,
  size = 'sm',
  showDetail = true,
}) => {
  const posText = (partOfSpeech || '').trim();
  const conjText = (conjugation || '').trim();
  if (!posText && !conjText) return null;

  const pos = getPartOfSpeechInfo(posText, conjText);
  const sealLabel = posText || pos.shortLabel;
  const detailText = conjText || pos.fullLabel;

  return (
    <span
      className={`inline-flex items-center rounded-sm border font-mincho leading-none shrink-0 overflow-hidden ${pos.containerClass} ${
        size === 'md' ? 'text-xs' : 'text-[11px]'
      }`}
      title={`品詞: ${pos.fullLabel}${conjText ? ` / 活用: ${conjText}` : ''}`}
    >
      <span
        className={`font-bold tracking-wider ${pos.sealClass} ${
          size === 'md' ? 'px-2 py-1 text-[11px]' : 'px-1.5 py-0.5 text-[10px]'
        }`}
      >
        {sealLabel}
      </span>
      {showDetail && detailText && (
        <span
          className={`font-semibold tracking-wide ${pos.detailTextClass} ${
            size === 'md' ? 'px-2.5 py-1' : 'px-1.5 py-0.5'
          }`}
        >
          {detailText}
        </span>
      )}
    </span>
  );
};
