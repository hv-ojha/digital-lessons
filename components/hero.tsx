'use client';

import { useEffect, useState } from 'react';
import { useTheme } from 'next-themes';
import { Landscape } from './journey/landscape';
import { SiteHeader } from './site-header';

/** The home page's world: morning in the light theme, night in the dark one. The train pulls in once, on arrival. */
export function Hero({ children }: { children: React.ReactNode }) {
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [travelling, setTravelling] = useState(false);

  useEffect(() => {
    setMounted(true);
    setTravelling(true);
    const timer = setTimeout(() => setTravelling(false), 3200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <section className="hero">
      <div className="hero-scene">
        <Landscape progress={mounted ? 0.4 : 0.12} time={mounted && resolvedTheme === 'dark' ? 1 : 0.34} travelling={travelling} />
      </div>
      <SiteHeader />
      <div className="wrap relative grid items-start gap-x-12 gap-y-8 pb-[calc(var(--land)*0.5)] pt-8 lg:grid-cols-[6fr_7fr] lg:pb-16 lg:pt-12">
        <div className="rise">
          <h1 className="text-[3rem] leading-[0.98] sm:text-7xl xl:text-[5.6rem]">Every lesson is a journey</h1>
          <p className="mt-5 max-w-md text-lg font-medium sm:text-xl">
            Write a topic and pick a stamp. Spark turns it into a train ride across India, one idea at every stop.
          </p>
        </div>
        <div className="rise min-w-0 [--delay:70ms]">{children}</div>
      </div>
    </section>
  );
}
