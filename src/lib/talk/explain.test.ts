import { describe, expect, it } from 'vitest';

import { EXPLAIN_LISTENERS, buildTopicPrompt, checkTopicRequest } from '../../../functions/src/lib/talkTopic';
import { buildTurnPrompt, checkTurnRequest, frameFor, type TurnContext } from '../../../functions/src/lib/talkTurn';
import { PENDING_KEY, parsePrefill, stashPrefill, takePrefill } from './prefill';
import { TALK_PRESETS, isExplainPreset } from './presets';

// navi links to these.
const LINKED = ['explain-dev-qe', 'explain-pm', 'explain-business', 'explain-exec-audit'];

function memoryStore() {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
}

describe('explain presets', () => {
  it('have unique ids, their own category, and each has a listener and a BLUF frame', () => {
    const ids = TALK_PRESETS.map((p) => p.id);
    expect(new Set(ids).size).toBe(ids.length);
    const explain = TALK_PRESETS.filter((p) => isExplainPreset(p.id));
    const own = explain.map((p) => p.id);
    expect(own).toEqual(expect.arrayContaining(LINKED));
    expect(TALK_PRESETS.filter((p) => p.category === 'Explain it simply').map((p) => p.id)).toEqual(own);
    expect(Object.keys(EXPLAIN_LISTENERS)).toEqual(own);
    for (const id of own) expect(frameFor(id)).toBe('bluf');
  });
});

describe('talkTopic for explain presets', () => {
  const req = (presetId: string) =>
    checkTopicRequest({ topicId: `${presetId}-b2`, kind: 'preset', presetId, title: 'T', description: 'D', level: 'B2' });

  it('adds the listener and raw technical facts only for explain presets', () => {
    const p = buildTopicPrompt(req('explain-business'));
    expect(p).toContain(EXPLAIN_LISTENERS['explain-business']);
    expect(p).toContain('DB pool hit 100/100');
    expect(p).toContain('in plain English');
    expect(buildTopicPrompt(req('incident'))).not.toContain('outside DevOps');
    expect(p).not.toContain(String.fromCharCode(0x2014));
  });

  it('refuses bank data in title, details or notes, but not in a lesson transcript', () => {
    const base = { topicId: 'custom-abc', kind: 'custom', title: 'Outage', description: '', level: 'B2' };
    expect(() => checkTopicRequest({ ...base, notes: 'host 10.20.3.4 is down' })).toThrow('Remove an IP address first.');
    expect(() => checkTopicRequest({ ...base, title: 'card 4111 1111 1111 1111' })).toThrow('a card number');
    expect(() => checkTopicRequest({ ...base, description: 'call pay-core.svc.internal' })).toThrow('internal host');
    expect(checkTopicRequest({ ...base, notes: 'DB pool hit 100/100 after deploy v42' }).notes).toContain('v42');
    const lesson = checkTopicRequest({ ...base, notesKind: 'lesson', notes: 'The server at 10.0.0.1 failed.', lessonId: 'a' });
    expect(lesson.notesKind).toBe('lesson');
  });
});

describe('talkTurn for explain presets', () => {
  const req = checkTurnRequest({ topicId: 'explain-pm-b2', scenarioId: 's0', aiLine: 'What happened?' });
  const ctx: TurnContext = {
    level: 'B2',
    frame: 'bluf',
    topicTitle: 'Explain risks and delays to PM',
    persona: { name: 'Lan', role: 'Project Manager', style: 'Direct.' },
    targets: [],
    facts: ['Rollback takes 4 min'],
  };

  it('checks impact first and jargon for the persona only when explain is on', () => {
    const p = buildTurnPrompt(req, { ...ctx, explain: true });
    expect(p).toContain('impact or the answer for Project Manager');
    expect(p).toContain('kind word');
    expect(buildTurnPrompt(req, ctx)).not.toContain('outside DevOps');
  });
});

describe('navi prefill', () => {
  it('reads a known preset or a draft, nothing else', () => {
    expect(parsePrefill('#preset=explain-pm')).toEqual({ kind: 'preset', presetId: 'explain-pm' });
    expect(parsePrefill('#preset=nope')).toBeNull();
    expect(parsePrefill('#draftTitle=Payment%20delay&draftNotes=a%0Ab')).toEqual({ kind: 'draft', title: 'Payment delay', notes: 'a\nb' });
    expect(parsePrefill('#draftNotes=' + 'x'.repeat(3000))).toMatchObject({ notes: 'x'.repeat(2000) });
    expect(parsePrefill('')).toBeNull();
    expect(parsePrefill('#other=1')).toBeNull();
  });

  it('keeps the prefill through sign-in, once', () => {
    const s = memoryStore();
    expect(stashPrefill(s, '#unrelated')).toBe(false);
    expect(stashPrefill(s, '#draftTitle=Card%204111%201111%201111%201111')).toBe(true);
    expect(s.getItem(PENDING_KEY)).not.toBeNull();
    // The guard runs on use (NewTopicForm), so a crafted link is kept but blocked there.
    expect(takePrefill(s)).toEqual({ kind: 'draft', title: 'Card 4111 1111 1111 1111', notes: '' });
    expect(takePrefill(s)).toBeNull();
    s.setItem(PENDING_KEY, '{bad');
    expect(takePrefill(s)).toBeNull();
  });
});
