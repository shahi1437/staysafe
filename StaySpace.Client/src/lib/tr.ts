import { useCallback } from 'react';
import { useI18nStore } from '../store/i18nStore';
import { BN_TEXT } from './bnText';

/** Shows the Bangla text when Bangla is chosen. A text without a translation stays readable in English. */
export function useTr(): (text: string) => string {
  const isBn = useI18nStore((s) => s.lang) === 'bn';
  return useCallback((text: string) => (isBn ? BN_TEXT[text] ?? text : text), [isBn]);
}
