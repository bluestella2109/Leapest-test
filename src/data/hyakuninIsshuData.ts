import { HYAKUNIN_ISSHU_PART1 } from './hyakuninIsshuPart1';
import { HYAKUNIN_ISSHU_PART2 } from './hyakuninIsshuPart2';
import { HYAKUNIN_ISSHU_PART3 } from './hyakuninIsshuPart3';
import { HYAKUNIN_ISSHU_PART4 } from './hyakuninIsshuPart4';
import { HyakuninPoem } from './hyakuninIsshuTypes';

export * from './hyakuninIsshuTypes';

export const HYAKUNIN_ISSHU_POEMS: HyakuninPoem[] = [
  ...HYAKUNIN_ISSHU_PART1,
  ...HYAKUNIN_ISSHU_PART2,
  ...HYAKUNIN_ISSHU_PART3,
  ...HYAKUNIN_ISSHU_PART4,
];
