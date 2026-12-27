'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Focus, Heading, HeadWord, PageHead } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';
import { Sheet } from '@/components/ui/sheet';
import type { Watch } from '@/components/write/WriteEditor';
import { WritePiece } from '@/components/write/WritePiece';
import { useKept } from '@/hooks/useKept';
import { listWritings } from '@/lib/db';
import { patternLabel, topPattern } from '@/lib/talk/mistake-bank';
import { readTalkLevel } from '@/lib/talk/prefs';
import { getTalkStore } from '@/lib/talk/store';
import { mergeLocal } from '@/lib/write/local';
import { finishedPieces, helpOffer, partAfter, sameText, waitingParts } from '@/lib/write/progress';
import { findPrompt, HELP_LEVELS, isLife, ownTask, promptTextOf, taskOf, WRITE_GROUPS, WRITE_PROMPTS, type WriteGroup, type WritePrompt } from '@/lib/write/prompts';
import { titleOf } from '@/lib/write/title';
import type { WriteHelp, Writing } from '@/lib/write/types';

const GROUP_KEY = 'noda.write.group';
const HELP_KEY = 'noda.write.help';
/** Finished pieces shown before "Show all". */
const RECENT = 5;

const read = (key: string) => {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
};
const save = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: kept for this visit only.
  }
};

function newPiece(over: Pick<Writing, 'kind' | 'promptText'> & Partial<Writing>): Writing {
  const now = Date.now();
  return { id: `w-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`, level: readTalkLevel(), text: '', status: 'draft', createdAt: now, updatedAt: now, ...over };
}

const fromPrompt = (p: WritePrompt, help: WriteHelp, part = { step: 0, prior: '' }) =>
  newPiece({
    kind: isLife(p.group) ? 'daily' : 'work',
    ...(p.channel ? { channel: p.channel } : {}),
    promptId: p.id,
    ...(p.form === 'own' ? { topic: p.title } : {}),
    help,
    ...(help === 1 ? { ...part, promptText: promptTextOf(p, part.step, part.prior) } : { promptText: promptTextOf(p) }),
  });

/** A task opens where you left it: its draft, its next small part, or a new piece. */
function openTask(p: WritePrompt, pieces: Writing[], help: WriteHelp): Writing {
  const draft = pieces.find((w) => w.promptId === p.id && w.status !== 'done');
  if (draft) return draft;
  const next = partAfter(waitingParts(pieces).find((w) => w.promptId === p.id));
  return next ? fromPrompt(p, 1, next) : fromPrompt(p, help);
}

const select = 'min-h-9 min-w-0 rounded-lg border border-gray-800 bg-transparent pl-2.5 pr-1 text-sm text-gray-300 hover:text-gray-100 focus:border-gray-500 focus:outline-none max-md:min-h-11';

/** The tasks, your own text, and what you wrote before. An open piece takes the whole page. */
export function WriteView() {
  const [pieces, setPieces] = useKept<Writing[] | null>('write.pieces', null);
  const loading = useRef<Promise<Writing[]> | null>(null);
  /** A link to one piece: wait for it instead of showing the list first. */
  const [linked, setLinked] = useState(false);
  const [open, setOpenState] = useState<Writing | null>(null);
  const [group, setGroup] = useKept<WriteGroup>('write.group', 'daily');
  const [help, setHelp] = useKept<WriteHelp>('write.help', 1);
  // Kept, so a sheet closed by accident still has the typed topic.
  const [topic, setTopic] = useKept('write.topic', '');
  const [showNew, setShowNew] = useState(false);
  const [all, setAll] = useState(false);
  const [watch, setWatch] = useKept<Watch | null>('write.watch', null);

  // The open piece lives in the URL (?id=), so a reload opens it again.
  const setOpen = useCallback((w: Writing | null) => {
    setOpenState(w);
    window.history.replaceState(null, '', window.location.pathname + (w ? `?id=${w.id}` : ''));
    document.querySelector('main')?.scrollTo(0, 0);
  }, []);

  const fetchAll = useCallback(async () => {
    const [saved, bank] = await Promise.all([listWritings().catch(() => []), getTalkStore().listMistakes().catch(() => [])]);
    const top = topPattern(bank);
    const last = bank.find((m) => m.pattern === top)?.examples[0];
    setWatch(top ? { pattern: top, label: patternLabel(top), wrong: last?.wrong, right: last?.right } : null);
    const rows = mergeLocal(saved);
    setPieces(rows);
    return rows;
  }, [setPieces, setWatch]);
  const load = useCallback(() => (loading.current = fetchAll()), [fetchAll]);

  useLayoutEffect(() => {
    const q = new URLSearchParams(window.location.search);
    setLinked(q.has('id') || q.has('prompt'));
  }, []);

  useEffect(() => {
    const g = WRITE_GROUPS.find((x) => x.id === read(GROUP_KEY))?.id;
    const h = HELP_LEVELS.find((x) => String(x.id) === read(HELP_KEY))?.id ?? 1;
    if (g) setGroup(g);
    setHelp(h);
    const q = new URLSearchParams(window.location.search);
    let alive = true;
    void load().then((rows) => {
      if (!alive) return;
      const id = q.get('prompt');
      const known = rows.find((w) => w.promptId === id);
      const prompt = findPrompt(id ?? undefined) ?? (id && known ? taskOf(known) : undefined);
      const wanted = rows.find((w) => w.id === q.get('id')) ?? (prompt && openTask(prompt, rows, h));
      if (wanted) setOpen(wanted);
      else if (q.size > 0) setOpen(null);
      setLinked(false);
    });
    return () => {
      alive = false;
    };
  }, [load, setOpen, setGroup, setHelp]);

  if (!pieces || linked)
    return (
      <>
        <PageHead title="Write" />
        <p className="breathe mt-6 text-sm text-gray-500">Loading…</p>
      </>
    );

  if (open) {
    const parts = sameText(open, pieces);
    const forget = () => setPieces(pieces.filter((w) => !parts.some((p) => p.id === w.id)));
    /** The same piece from an empty box. */
    const again = (w: Writing, over: Partial<Writing>) =>
      newPiece({ kind: w.kind, channel: w.channel, promptId: w.promptId, topic: w.topic, promptText: w.promptText, help: w.help, step: w.step, prior: w.prior, ...over });
    return (
      <WritePiece
        key={open.id}
        initial={open}
        watch={watch}
        before={pieces.find((w) => w.id === open.redoOf)}
        parts={parts}
        onAgain={(w, part) => setOpen(again(w, { redoOf: w.id, part }))}
        onRestart={(w) => {
          const p = taskOf(w);
          forget();
          setOpen(p && w.step !== undefined ? fromPrompt(p, 1) : again(w, { redoOf: w.redoOf, part: w.part }));
        }}
        onNext={(w) => {
          const p = taskOf(w);
          const next = partAfter(w);
          if (p && next) setOpen(fromPrompt(p, 1, next));
        }}
        onPieces={load}
        onBack={(deleted) => {
          if (deleted) forget();
          setOpen(null);
          void load();
        }}
      />
    );
  }

  // The list may be the kept one: open from the fresh rows, so an old copy never comes back.
  const start = (p: WritePrompt) => void loading.current?.then((rows) => setOpen(openTask(p, rows, help)));
  const openPiece = (w: Writing) => void loading.current?.then((rows) => setOpen(rows.find((x) => x.id === w.id) ?? w));
  const pickHelp = (h: WriteHelp) => {
    setHelp(h);
    save(HELP_KEY, String(h));
  };
  const drafts = pieces.filter((w) => w.status !== 'done');
  const waiting = waitingParts(pieces);
  const finished = finishedPieces(pieces);
  const written = new Set(finished.map((w) => w.promptId));
  const offer = helpOffer(pieces, help);
  /** What is left halfway: the last one is the thing to do now, the rest are rows under it. */
  const going = [...drafts, ...waiting];
  const now = going[0];
  const goOn = (w: Writing) => {
    const p = taskOf(w);
    if (w.status !== 'done') openPiece(w);
    else if (p) start(p);
  };
  const tasks = WRITE_PROMPTS.filter((p) => p.group === group);
  const fresh = tasks.find((p) => !written.has(p.id)) ?? tasks[0];

  return (
    <>
      <PageHead title="Write" action={<HeadWord onClick={() => setShowNew(true)}>New</HeadWord>} />
      <div className="mt-6 space-y-8">
        {now ? (
          <Focus title={titleOf(now)} after={stateOf(now)}>
            <Button size="main" onClick={() => goOn(now)}>
              Continue writing
            </Button>
          </Focus>
        ) : (
          <Focus title={fresh.title} after={fresh.situation}>
            <Button size="main" onClick={() => start(fresh)}>
              Start writing
            </Button>
          </Focus>
        )}

        {going.length > 1 && <PieceList title="Not finished" pieces={going.slice(1)} onOpen={goOn} />}

        <section className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Heading>Tasks</Heading>
            <div className="flex min-w-0 gap-2">
              <select
                aria-label="Category"
                value={group}
                onChange={(e) => {
                  setGroup(e.target.value as WriteGroup);
                  save(GROUP_KEY, e.target.value);
                }}
                className={select}
              >
                {(['Life', 'Work'] as const).map((side) => (
                  <optgroup key={side} label={side}>
                    {WRITE_GROUPS.filter((g) => g.side === side).map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.label}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <select aria-label="How much at once" value={help} onChange={(e) => pickHelp(Number(e.target.value) as WriteHelp)} className={select}>
                {HELP_LEVELS.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {offer && (
            <p className="flex items-center justify-between gap-3 text-sm text-gray-400">
              {offer > help ? 'You fix most of it alone now.' : 'The last ones were hard.'}
              <Button variant="quiet" size="sm" className="max-md:h-11" onClick={() => pickHelp(offer)}>
                Try {HELP_LEVELS.find((h) => h.id === offer)?.label}
              </Button>
            </p>
          )}
          <RowList aria-label="Tasks">
            {tasks.map((p) => (
              <li key={p.id}>
                <Row onClick={() => start(p)}>
                  <RowText name={p.title} sub={p.situation} />
                  {written.has(p.id) && <RowNote>Done</RowNote>}
                </Row>
              </li>
            ))}
          </RowList>
        </section>

        {finished.length > 0 && (
          <div>
            <PieceList title="Done" pieces={all ? finished : finished.slice(0, RECENT)} onOpen={openPiece} />
            {!all && finished.length > RECENT && (
              <Button variant="word" size="sm" className="-ml-2.5 max-md:h-11" onClick={() => setAll(true)}>
                Show all {finished.length}
              </Button>
            )}
          </div>
        )}

        {showNew && (
          <Sheet title="New text" onClose={() => setShowNew(false)}>
            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                const line = topic.trim().replace(/\s+/g, ' ');
                if (!line) return;
                setTopic('');
                setShowNew(false);
                setOpen(fromPrompt(ownTask(line, `my-${Date.now().toString(36)}`, group), help));
              }}
            >
              <input
                aria-label="Your topic"
                placeholder="Your topic, like: ask for Monday off"
                value={topic}
                maxLength={120}
                onChange={(e) => setTopic(e.target.value)}
                className="h-12 w-full rounded-lg border border-gray-800 bg-transparent px-3 text-base text-gray-100 placeholder:text-gray-600 focus:border-gray-500 focus:outline-none"
              />
              <Button type="submit" size="main" disabled={!topic.trim()}>
                Start
              </Button>
              <Button
                variant="quiet"
                size="second"
                onClick={() => {
                  setShowNew(false);
                  setOpen(newPiece({ kind: 'own', promptText: '' }));
                }}
              >
                Check my own text
              </Button>
            </form>
          </Sheet>
        )}
      </div>
    </>
  );
}

/** "Draft · 26 Dec": what a piece waits for, and the day you last wrote in it. */
function stateOf(w: Writing): string {
  const part = partAfter(w);
  const what = part ? `Part ${part.step + 1}` : w.status === 'checked' ? 'To fix' : w.status === 'done' ? '' : 'Draft';
  const day = new Date(w.updatedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  return what ? `${what} · ${day}` : day;
}

function PieceList({ title, pieces, onOpen }: { title: string; pieces: Writing[]; onOpen: (w: Writing) => void }) {
  return (
    <section className="space-y-2">
      <Heading>{title}</Heading>
      <RowList>
        {pieces.map((w) => (
          <li key={w.id}>
            <Row onClick={() => onOpen(w)}>
              <RowText name={titleOf(w)} />
              <RowNote>{stateOf(w)}</RowNote>
            </Row>
          </li>
        ))}
      </RowList>
    </section>
  );
}
