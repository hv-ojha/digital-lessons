import Link from 'next/link';
import { Logo } from './sparky';
import { ThemeToggle } from './ui/theme-toggle';

export function SiteHeader() {
  return (
    <header className="relative z-10" style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}>
      <div className="wrap flex items-center justify-between gap-3 pt-4">
        <Link href="/" className="pill pl-2 pr-5 font-display text-xl tracking-tight">
          <Logo className="h-9 w-9" />
          Spark
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
