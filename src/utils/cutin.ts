export type WaCutinTone = 'crimson' | 'gold' | 'emerald' | 'indigo';

export interface WaCutinPayload {
  id?: number;
  sealText: string;
  title: string;
  subtitle?: string;
  tone?: WaCutinTone;
  playSound?: boolean;
}

export const WA_CUTIN_EVENT = 'kobuntimer:wa-cutin';

let cutinSeq = 1;

export function triggerWaCutin(payload: WaCutinPayload): void {
  if (typeof window === 'undefined') return;
  cutinSeq += 1;
  window.dispatchEvent(
    new CustomEvent<WaCutinPayload>(WA_CUTIN_EVENT, {
      detail: {
        ...payload,
        id: payload.id ?? cutinSeq,
      },
    })
  );
}
