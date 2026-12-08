import type {Metadata, Viewport} from 'next';
import './globals.css';
import './motion.css';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ConfirmProvider } from '@/components/ConfirmDialog';
import ServiceWorkerRegistrar from '@/components/ServiceWorkerRegistrar';
import { ErrorReporter } from '@/shared/errors/reportErrors';
import { BG_DARK, BG_LIGHT, THEME_SCRIPT } from '@/lib/theme';

export const metadata: Metadata = {
  title: 'noda',
  description: 'noda - audio dictation and listening app.',
  icons: {
    icon: '/favicon.svg',
    shortcut: '/favicon.svg',
    apple: '/icons/apple-touch-icon.png',
  },
  appleWebApp: { capable: true, title: 'noda', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  // Zoom locked: double-tap zoom on a phone only causes mistaps.
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: BG_LIGHT },
    { media: '(prefers-color-scheme: dark)', color: BG_DARK },
  ],
};

export default function RootLayout({children}: {children: React.ReactNode}) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* data-theme is set here, before React hydrates. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{window.addEventListener("unhandledrejection",function(e){var r=e.reason;if(r&&typeof r==="object"&&r.name==="AbortError")e.preventDefault();},{capture:true});}catch(_){}})();`,
          }}
        />
      </head>
      <body
        className="min-h-screen font-sans overscroll-none antialiased"
        style={{backgroundColor: 'var(--background)', color: 'var(--foreground)'}}
        suppressHydrationWarning
      >
        <ErrorReporter app="noda" />
        <ServiceWorkerRegistrar />
        <ErrorBoundary>
          <ConfirmProvider>{children}</ConfirmProvider>
        </ErrorBoundary>
      </body>
    </html>
  );
}
