'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';

import { reviewRedirect } from '@/lib/nav';

/** Static export has no server redirects, so old pages forward on the client. */
export function RedirectTo(to: { href: string; review?: never } | { review: true; href?: never }) {
  const router = useRouter();
  const { href } = to;
  useEffect(() => router.replace(href ?? reviewRedirect(window.location.search)), [router, href]);
  return null;
}
