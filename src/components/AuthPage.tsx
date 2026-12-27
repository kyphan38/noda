'use client';

import type { ReactNode } from 'react';

import { LoginView } from '@/components/auth/LoginView';
import { AppShell } from '@/components/nav/AppNav';
import { SettingsSheet } from '@/components/nav/SettingsSheet';
import { Back, PageHead } from '@/components/ui/heading';
import { useMobileViewport } from '@/hooks/use-mobile';
import { useAuthGate } from '@/hooks/useAuthGate';

/**
 * Shell for a page beside the main lesson screen: sign-in gate, title, and the app's nav.
 * No `title` when the view writes its own (Speak, Write: the title changes inside them).
 * `back` adds a link to Review above the title. `settings` puts Settings at the right of the title on a phone.
 * `wide` gives a computer screen room for two columns; phones are the same.
 */
export function AuthPage({ title, wide = false, back = false, settings = false, children }: { title?: string; wide?: boolean; back?: boolean; settings?: boolean; children: ReactNode }) {
  const { isMounted, authState, logout } = useAuthGate();
  // Measured here already, so a tap on Listen does not start with an empty frame.
  useMobileViewport();
  if (!isMounted || authState === 'loading') return null;
  if (authState !== 'authenticated') return <LoginView appName="noda" subtitle="Listen, write, then speak." />;
  return (
    <AppShell onLogout={() => void logout()}>
      <main className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-x-none">
        {/* The top padding clears the iPhone status bar when noda runs from the home screen. */}
        {/* Wide pages fill exactly the screen height, so a talk can keep its bar at the bottom without any extra scroll. */}
        {/* Every page title sits in the same 36rem column at the same height (see LibraryView). */}
        <div className={`mx-auto w-full ${wide ? 'flex min-h-full max-w-[38.5rem] flex-col md:max-w-5xl' : 'max-w-[38.5rem] pb-10 sm:pb-16'} px-5 pt-[max(1.25rem,env(safe-area-inset-top))] md:pt-12`}>
          {title && <PageHead title={title} back={back && <Back to="Review" href="/review/" />} action={settings && <SettingsSheet onLogout={() => void logout()} />} />}
          {wide ? <div className="flex flex-1 flex-col">{children}</div> : children}
        </div>
      </main>
    </AppShell>
  );
}
