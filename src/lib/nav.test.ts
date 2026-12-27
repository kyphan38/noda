import { describe, expect, it, vi } from 'vitest';

import { navFocusStore, reviewRedirect, spaceForPath } from './nav';
import { wantsToday } from './open-today';

describe('spaceForPath', () => {
  it('maps paths to spaces', () => {
    expect(spaceForPath('/')).toBe('listen');
    expect(spaceForPath('')).toBe('listen');
    expect(spaceForPath(null)).toBe('listen');
    expect(spaceForPath('/talk/')).toBe('talk');
    expect(spaceForPath('/talk')).toBe('talk');
    expect(spaceForPath('/write/')).toBe('write');
    expect(spaceForPath('/today/')).toBe('today');
  });

  it('keeps the pages under Review in Review', () => {
    for (const p of ['/mistakes/', '/phrases/', '/words/', '/progress/', '/review/', '/speaking']) expect(spaceForPath(p)).toBe('review');
  });

  it('returns null for other pages', () => {
    expect(spaceForPath('/guide/')).toBeNull();
  });
});

describe('reviewRedirect', () => {
  it('sends each old tab to its page', () => {
    expect(reviewRedirect('?tab=mistakes')).toBe('/mistakes/');
    expect(reviewRedirect('?tab=speaking')).toBe('/progress/');
    expect(reviewRedirect('?tab=starred')).toBe('/words/');
  });
  it('leaves Review itself alone', () => {
    expect(reviewRedirect('')).toBeNull();
    expect(reviewRedirect('?tab=nope')).toBeNull();
    expect(reviewRedirect('?start=1')).toBeNull();
  });
});

describe('wantsToday', () => {
  it('is true for the bare address only', () => {
    expect(wantsToday('')).toBe(true);
    expect(wantsToday('?utm=x')).toBe(true);
    for (const q of ['?view=listen', '?lesson=a&id=1', '?open=latest', '?item=1']) expect(wantsToday(q)).toBe(false);
  });
});

describe('navFocusStore', () => {
  it('stays focused until every screen leaves', () => {
    const fn = vi.fn();
    const off = navFocusStore.subscribe(fn);
    expect(navFocusStore.get()).toBe(false);
    const a = navFocusStore.enter();
    const b = navFocusStore.enter();
    a();
    expect(navFocusStore.get()).toBe(true);
    b();
    b();
    expect(navFocusStore.get()).toBe(false);
    expect(fn).toHaveBeenCalledTimes(4);
    off();
  });
});
