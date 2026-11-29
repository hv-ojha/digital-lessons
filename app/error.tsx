'use client';

import { startTransition, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Notice } from '@/components/notice';

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();

  // reset() alone shows the same failed server result again; refresh() fetches a new one.
  const retry = () => startTransition(() => {
    router.refresh();
    reset();
  });

  useEffect(() => {
    console.error('Page error:', error);
  }, [error]);

  return (
    <Notice
      mood="sad"
      title="This page got lost in the post"
      text="Something went wrong while opening it. Your lessons are safe."
      detail={process.env.NODE_ENV === 'development' ? error.message : null}
      action={<button onClick={retry} className="btn btn-primary">Try again</button>}
    />
  );
}
