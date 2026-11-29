/** The `lang` for a piece of lesson text, so Hindi gets its own spacing and is read out correctly. */
export const langOf = (text: string) => (/[ऀ-ॿ]/.test(text) ? 'hi' : undefined);
