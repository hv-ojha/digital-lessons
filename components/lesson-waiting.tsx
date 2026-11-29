'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Notice } from './notice';

/** Rechecks every five seconds, so the lesson opens by itself once written. */
export function LessonWaiting() {
  const router = useRouter();

  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 5000);
    return () => clearInterval(timer);
  }, [router]);

  return <Notice mood="thinking" title="In the post" text="Spark is still writing this lesson. It usually takes 30 to 60 seconds and will open here when it is ready." />;
}
