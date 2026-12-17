import React from 'react';
import { MeaningEntry } from '../types';
import { getCircledNumber, parseMeaningEntries, stripMeaningMarkers } from '../utils/meaning';

interface MeaningDisplayProps {
  meaning: string;
  meanings?: MeaningEntry[];
  compact?: boolean;
  centered?: boolean;
  inline?: boolean;
  boldOnly?: boolean;
}

export const MeaningDisplay: React.FC<MeaningDisplayProps> = ({
  meaning,
  meanings,
  compact = false,
  centered = false,
  inline = false,
  boldOnly = false,
}) => {
  const rawList =
    meanings && meanings.length > 0 ? meanings : parseMeaningEntries(meaning);

  const cleanedList = rawList
    .map(entry => ({
      ...entry,
      text: stripMeaningMarkers(entry.text || ''),
    }))
    .filter(entry => entry.text.length > 0)
    .map((entry, idx) => ({ entry, originalIndex: idx }));

  const boldFiltered = boldOnly
    ? cleanedList.filter(item => Boolean(item.entry.isBold))
    : cleanedList;
  const displayList = boldFiltered.length > 0 ? boldFiltered : cleanedList;

  if (displayList.length === 0) {
    return (
      <span className="text-[#5C544B]">{stripMeaningMarkers(meaning || '')}</span>
    );
  }

  if (inline) {
    return (
      <span className={compact ? 'text-xs leading-snug' : 'text-xs sm:text-sm leading-snug'}>
        {displayList.map(({ entry, originalIndex }, idx) => (
          <span
            key={`${originalIndex}-${idx}`}
            className={`${idx > 0 ? 'ml-2' : ''} ${
              entry.isBold ? 'font-bold text-[#1F1B18]' : 'font-normal text-[#3B332C]'
            }`}
          >
            <span className="text-[#B83B2A] font-semibold mr-0.5">
              {getCircledNumber(originalIndex)}
            </span>
            <span>{entry.text}</span>
          </span>
        ))}
      </span>
    );
  }

  return (
    <div
      className={`flex flex-wrap gap-x-3 gap-y-1 ${
        centered ? 'justify-center text-center' : 'justify-start text-left'
      } ${compact ? 'text-xs sm:text-sm' : 'text-xs sm:text-sm'}`}
    >
      {displayList.map(({ entry, originalIndex }, idx) => (
        <span
          key={`${originalIndex}-${idx}`}
          className={`inline-flex items-baseline gap-1 leading-snug ${
            entry.isBold
              ? 'font-bold text-[#1F1B18]'
              : 'font-normal text-[#3B332C]'
          }`}
        >
          <span className="text-[#B83B2A] font-semibold shrink-0">
            {getCircledNumber(originalIndex)}
          </span>
          <span>{entry.text}</span>
        </span>
      ))}
    </div>
  );
};
