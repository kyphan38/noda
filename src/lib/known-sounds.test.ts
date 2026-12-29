import { describe, expect, it } from 'vitest';
import { checkKnownSounds, isKnown, soundKey } from './known-sounds';
import type { SpeakingCheckItem } from '@/types';

const sound = (type: string, text: string, sounds: string, via = '') => ({ type, text, sounds, via });

describe('soundKey', () => {
  it('covers one small word wherever its weak form is said', () => {
    expect(soundKey(sound('reduction', 'to work', 'tuh-WERK'))).toBe('weak:to');
    expect(soundKey(sound('reduction', 'going to', 'GOH-ing-tuh'))).toBe('weak:to');
    expect(soundKey(sound('reduction', 'go to work', 'goh-tuh-WERK'))).toBe('weak:to');
    expect(soundKey(sound('reduction', 'for dinner', 'fer-DIH-ner'))).toBe('weak:for');
  });

  it('keeps harder changes of the same word apart', () => {
    const harder = [
      sound('reduction', 'want to', 'WAH-nuh'),
      sound('reduction', 'want to', 'WAH-nuh', 'wanna'),
      sound('reduction', 'going to work', 'GUH-nuh-WERK', 'gonna'),
      sound('assimilation', 'did you', 'DIH-juh'),
      sound('linking', 'to eat', 'tuh-WEET'),
      sound('reduction', 'had to', 'HAD-tuh'),
    ];
    for (const s of harder) expect(soundKey(s)).not.toMatch(/^weak:/);
  });

  it('wants the weak form where the word is, not in its neighbour', () => {
    expect(soundKey(sound('reduction', 'to Atlanta', 'too-uht-LAN-tuh'))).not.toBe('weak:to');
  });

  it('is the same for the same words, whatever the capitals and marks', () => {
    expect(soundKey(sound('linking', 'Pick it up,', 'PIH-kih-DUP'))).toBe(soundKey(sound('linking', 'pick it up', 'pih-kih-dup')));
    expect(soundKey(sound('linking', 'pick it up', 'PIH-kih-DUP'))).not.toBe(soundKey(sound('elision', 'pick it up', 'PIH-kih-DUP')));
  });

  it('has nothing to know in a rhythm note', () => {
    expect(soundKey(sound('rhythm', '', ''))).toBeNull();
    expect(isKnown({}, sound('rhythm', '', ''))).toBe(false);
  });
});

describe('checkKnownSounds', () => {
  const to = (result: SpeakingCheckItem['result'], text = 'to work'): SpeakingCheckItem => ({ id: 0, result, ...sound('reduction', text, 'tuh-WERK') });

  it('brings a sound back after two misses in a row', () => {
    expect(checkKnownSounds({ 'weak:to': 0 }, [to('no')])).toEqual({ 'weak:to': 1 });
    expect(checkKnownSounds({ 'weak:to': 1 }, [to('no')])).toEqual({ 'weak:to': null });
  });

  it('starts again after a right one, and "partly" changes nothing', () => {
    expect(checkKnownSounds({ 'weak:to': 1 }, [to('yes')])).toEqual({ 'weak:to': 0 });
    expect(checkKnownSounds({ 'weak:to': 1 }, [to('partly')])).toEqual({});
    expect(checkKnownSounds({ 'weak:to': 0 }, [to('yes')])).toEqual({});
  });

  it('counts one recording once, and one "no" in it is a miss', () => {
    expect(checkKnownSounds({ 'weak:to': 0 }, [to('no'), to('yes', 'to walk'), to('no', 'to win')])).toEqual({ 'weak:to': 1 });
  });

  it('leaves sounds alone that are not marked', () => {
    expect(checkKnownSounds({}, [to('no')])).toEqual({});
  });
});
