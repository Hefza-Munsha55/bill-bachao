import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Navbar } from './Navbar';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-7 sm:py-9">
        {children}
      </main>
      <footer className="border-t border-[var(--border)] py-6 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[var(--text-subtle)]">
          <p>
            ⚡ <strong className="text-[var(--text-muted)]">Bill Bachao</strong> — Made in Gujranwala for Pakistan. Smart WAPDA slab &amp; solar sizing.
          </p>
          <div className="flex items-center gap-4">
            <Link to="/plates" className="hover:text-amber-400">Plates Price</Link>
            <Link to="/calculator" className="hover:text-amber-400">Solar Calculator</Link>
            <Link to="/contact" className="hover:text-amber-400">Contact</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
