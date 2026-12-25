import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { wantsToday } from '@/lib/open-today';

/** Sends a visit to the bare `/` on to Today. True while it does, so nothing flashes. */
export function useOpenToday(): boolean {
  const router = useRouter();
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    // The E2E tests put their lesson in localStorage and open `/`.
    const e2e = process.env.NODE_ENV !== 'production' && process.env.NEXT_PUBLIC_E2E_MODE === 'true' && localStorage.getItem('__e2e_lesson__');
    if (e2e || !wantsToday(window.location.search)) return;
    setLeaving(true);
    router.replace('/today/');
  }, [router]);
  return leaving;
}
