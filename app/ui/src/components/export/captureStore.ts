import { create } from 'zustand';
import { maskIdentifiers } from './mask';

/**
 * Whether a screenshot is being taken with addresses hidden. Charts read it and give ECharts
 * masked names (a canvas cannot be masked afterwards); text in the page is masked directly
 * (`capture.ts`).
 */
export interface CaptureState {
  masking: boolean;
  setMasking(masking: boolean): void;
}

export const useCaptureStore = create<CaptureState>()((set) => ({
  masking: false,
  setMasking: (masking) => set({ masking }),
}));

/** A function that masks text while a screenshot hides addresses, and leaves it otherwise. */
export function useMaskText(): (text: string) => string {
  const masking = useCaptureStore((s) => s.masking);
  return masking ? maskIdentifiers : identity;
}

function identity(text: string): string {
  return text;
}
