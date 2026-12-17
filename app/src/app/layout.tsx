import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/commissioner';
import './globals.css';
import { LangSync } from '@/components/lang';

export const metadata: Metadata = {
  title: 'Chess Club',
  description: 'Μέλη, οικονομικά, εξοπλισμός και παρτίδες σκακιστικού συλλόγου.',
  manifest: '/manifest.webmanifest',
  icons: { icon: '/icon.svg', apple: '/icon-192.png' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#1f4435' };

export default function Root({ children }: { children: React.ReactNode }) {
  // Browser extensions (ColorZilla, Grammarly) put attributes of their own on body before React starts.
  return <html lang="el"><body suppressHydrationWarning><LangSync />{children}</body></html>;
}
