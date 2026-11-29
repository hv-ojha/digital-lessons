'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Not in this TypeScript version's DOM types yet.
type HistoryEntries = { entries(): { url: string | null }[]; currentEntry: { index: number } | null };

/** Leads to the collection. Coming from there, it goes back instead, so people land where they left off. */
export function HomeLink(props: Omit<React.ComponentProps<typeof Link>, 'href' | 'onClick'>) {
  const router = useRouter();

  const goBack = (e: React.MouseEvent) => {
    // Not in every browser; without it this is a plain link.
    const history = (window as { navigation?: HistoryEntries }).navigation;
    const before = history?.entries()[(history.currentEntry?.index ?? 0) - 1]?.url;
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !before || new URL(before).pathname !== '/') return;
    e.preventDefault();
    router.back();
  };

  return <Link href="/" onClick={goBack} {...props} />;
}
