/** Background jobs everywhere except local development; USE_INNGEST overrides. */
export function shouldUseInngest(): boolean {
  if (process.env.USE_INNGEST !== undefined) return process.env.USE_INNGEST === 'true';
  return !!process.env.VERCEL_ENV || process.env.NODE_ENV !== 'development';
}
