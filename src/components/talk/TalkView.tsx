'use client';

import { useEffect, useRef, useState } from 'react';

import { NewTopicForm } from '@/components/talk/NewTopicForm';
import { TalkCaptureBox } from '@/components/talk/TalkCaptureBox';
import { TalkTopicView } from '@/components/talk/TalkTopicView';
import { TalkDrills } from '@/components/talk/drills/TalkDrills';
import { Notice } from '@/components/ui/notice';
import { Button } from '@/components/ui/button';
import { Row, RowList } from '@/components/ui/row';
import { TALK_CATEGORIES, TALK_PRESETS, presetTopicId, randomPreset, type TalkPreset } from '@/lib/talk/presets';
import { PREFILL_EVENT, pendingStore, takePrefill } from '@/lib/talk/prefill';
import { LEVEL_KEY, readTalkLevel } from '@/lib/talk/prefs';
import { useKept } from '@/hooks/useKept';
import { warmUpVoices } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import { TALK_LEVELS, type TalkLevel, type TalkTopic } from '@/lib/talk/types';
import type { TopicRequest } from '@/lib/db';
import { userMessage } from '@/shared/errors/networkError';
import { cn } from '@/lib/utils';

const TAB_KEY = 'noda.talk.tab';

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private mode: kept for this visit only.
  }
}

function newCustomId(): string {
  return `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Topic list: built-in topics at your level, your own topics, and a form to add one. */
export function TalkView() {
  const [level, setLevel] = useKept<TalkLevel>('talk.level', 'B2');
  const [saved, setSaved] = useKept<TalkTopic[] | null>('talk.topics', null);
  const [open, setOpenState] = useState<TalkTopic | null>(null);
  // The open topic lives in the URL (?topic=<id>), so a reload or Back opens it again.
  const setOpen = (t: TalkTopic | null) => {
    setOpenState(t);
    const url = t ? `${window.location.pathname}?topic=${encodeURIComponent(t.id)}` : window.location.pathname;
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
  };
  const [making, setMaking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useKept('talk.tab', 'Work');
  const [drilling, setDrilling] = useState(false);
  const [showNew, setShowNew] = useState(false);
  // From a navi link: a preset row to point at, or a draft for the new topic form.
  const [mark, setMark] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; notes: string; n: number } | null>(null);
  const markRef = useRef<HTMLLIElement>(null);
  const openRef = useRef(false);
  // A linked topic keeps its own category open, not the one from last time.
  const linked = useRef(false);

  useEffect(() => {
    setLevel(readTalkLevel());
    try {
      const t = localStorage.getItem(TAB_KEY) ?? 'Work';
      // Drills used to be a tab next to the categories.
      if (!linked.current) setTab(t === 'drills' || t === 'starred' ? 'Work' : t);
    } catch {
      // Private mode: start on Work.
    }
    warmUpVoices();
    // /talk/?topic=<id> opens that topic (a lesson's Talk button links here). It wins over a navi prefill.
    const wanted = new URLSearchParams(window.location.search).get('topic');
    const store = pendingStore();
    const applyPrefill = () => {
      // Kept for later while a topic is open, so a pasted link never breaks a talk.
      if (openRef.current || !store) return;
      const pre = takePrefill(store);
      if (pre?.kind === 'preset') {
        linked.current = true;
        setTab(TALK_PRESETS.find((p) => p.id === pre.presetId)?.category ?? 'Work');
        setMark(pre.presetId);
      } else if (pre?.kind === 'draft') {
        setDraft({ title: pre.title, notes: pre.notes, n: Date.now() });
        setShowNew(true);
      }
    };
    if (wanted && store) takePrefill(store);
    else applyPrefill();
    window.addEventListener(PREFILL_EVENT, applyPrefill);
    getTalkStore()
      .listTopics()
      .then((list) => {
        setSaved(list);
        const t = wanted ? list.find((x) => x.id === wanted) : undefined;
        if (t) setOpenState(t);
        else if (wanted) window.history.replaceState(null, '', window.location.pathname);
      })
      .catch(() => setSaved((prev) => prev ?? []));
    return () => window.removeEventListener(PREFILL_EVENT, applyPrefill);
  }, [setLevel, setSaved, setTab]);

  useEffect(() => {
    openRef.current = open !== null;
  }, [open]);

  useEffect(() => {
    if (mark) markRef.current?.scrollIntoView({ block: 'center' });
  }, [mark]);

  const pickLevel = (l: TalkLevel) => {
    setLevel(l);
    save(LEVEL_KEY, l);
  };

  const pickTab = (id: string) => {
    setTab(id);
    save(TAB_KEY, id);
  };

  const openTopic = async (req: TopicRequest): Promise<TalkTopic | null> => {
    setError(null);
    setMaking(req.topicId);
    try {
      const topic = await getTalkStore().ensureTopic(req);
      setSaved((prev) => [...(prev ?? []).filter((t) => t.id !== topic.id), topic]);
      setOpen(topic);
      return topic;
    } catch (e) {
      setError(userMessage(e, 'Could not open the topic.'));
      return null;
    } finally {
      setMaking(null);
    }
  };

  const openPreset = (p: TalkPreset) =>
    openTopic({ topicId: presetTopicId(p.id, level), kind: 'preset', presetId: p.id, title: p.title, description: p.description, level });

  if (open) {
    return (
      <TalkTopicView
        topic={open}
        onBack={() => setOpen(null)}
        onChange={(t) => {
          setOpenState(t);
          setSaved((prev) => (prev ?? []).map((x) => (x.id === t.id ? t : x)));
        }}
        onDelete={() => {
          setSaved((prev) => (prev ?? []).filter((x) => x.id !== open.id));
          setOpen(null);
        }}
      />
    );
  }

  const savedIds = new Set((saved ?? []).map((t) => t.id));
  const custom = (saved ?? []).filter((t) => t.kind === 'custom' && t.level === level);

  const categories: { id: string; label: string }[] = [
    ...(custom.length > 0 ? [{ id: 'yours', label: 'Yours' }] : []),
    ...TALK_CATEGORIES.map((c) => ({ id: c, label: c })),
  ];
  const current = categories.find((t) => t.id === tab)?.id ?? categories[0].id;
  const select =
    'rounded-lg border border-gray-800 bg-transparent py-1 pl-2.5 pr-1 text-sm text-gray-300 hover:text-gray-100 focus:border-gray-500 focus:outline-none';

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16 space-y-5">
      {!drilling && (
        <div className="flex items-center gap-2">
          <select aria-label="Category" value={current} onChange={(e) => pickTab(e.target.value)} className={`${select} min-w-0`}>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
          <select aria-label="Level" value={level} onChange={(e) => pickLevel(e.target.value as TalkLevel)} className={`${select} min-w-0`}>
            {TALK_LEVELS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>
          <div className="ml-auto flex shrink-0 gap-1">
            <Button variant="quiet" size="sm" title="Open any topic" disabled={making !== null} onClick={() => void openPreset(randomPreset())} className="max-md:h-9">
              Random
            </Button>
            <Button
              variant="quiet"
              size="sm"
              aria-expanded={showNew}
              onClick={() => {
                if (showNew) setDraft(null);
                setShowNew(!showNew);
              }}
              className="max-md:h-9"
            >
              New topic
            </Button>
          </div>
        </div>
      )}

      {!drilling && showNew && (
        <div className="space-y-3">
          <NewTopicForm
            key={draft?.n ?? 'empty'}
            busy={making !== null}
            initial={draft ?? undefined}
            onCreate={(title, description, notes) =>
              openTopic({ topicId: newCustomId(), kind: 'custom', title, description, level, ...(notes ? { notes, notesKind: 'context' as const } : {}) }).then((made) => {
                if (made) setDraft(null);
                return made;
              })
            }
          />
          <TalkCaptureBox
            busy={making !== null}
            onPractice={async (notes) =>
              (await openTopic({ topicId: newCustomId(), kind: 'custom', title: 'Things I got stuck on', description: '', level, notes, notesKind: 'stuck' }))?.id ?? null
            }
          />
        </div>
      )}

      {error && <Notice className="text-sm">{error}</Notice>}

      {!drilling && (
        <>
          {current === 'yours' ? (
            <RowList>
              {custom.map((t) => (
                <TopicRow key={t.id} title={t.title} hint={t.description} busy={making === t.id} onOpen={() => setOpen(t)} />
              ))}
            </RowList>
          ) : (
            <RowList>
              {TALK_PRESETS.filter((p) => p.category === current).map((p) => {
                const id = presetTopicId(p.id, level);
                return (
                  <TopicRow
                    key={id}
                    ref={mark === p.id ? markRef : undefined}
                    marked={mark === p.id}
                    title={p.title}
                    hint={p.description}
                    ready={savedIds.has(id)}
                    busy={making === id}
                    disabled={making !== null}
                    onOpen={() => {
                      setMark(null);
                      void openPreset(p);
                    }}
                  />
                );
              })}
            </RowList>
          )}
        </>
      )}

      <section className="space-y-2 pt-3">
        {!drilling && <h2 className="text-xs font-semibold uppercase tracking-wider text-gray-500">Drills</h2>}
        <TalkDrills onOpenChange={setDrilling} />
      </section>
    </div>
  );
}

function TopicRow({
  ref,
  ...props
}: {
  ref?: React.Ref<HTMLLIElement>;
  marked?: boolean;
  title: string;
  hint: string;
  /** Made before, so it opens at once. */
  ready?: boolean;
  busy: boolean;
  disabled?: boolean;
  onOpen: () => void;
}) {
  return (
    <li ref={ref}>
      <Row
        disabled={props.disabled}
        aria-current={props.marked || undefined}
        onClick={props.onOpen}
        className={cn('disabled:cursor-wait', props.marked && 'bg-gray-800/60 ring-1 ring-inset ring-gray-500')}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-gray-100">{props.title}</span>
          <span className="block truncate text-xs text-gray-500">{props.hint}</span>
        </span>
        <span className="shrink-0 text-xs text-gray-500">{props.busy ? <span className="breathe">Making…</span> : props.ready ? 'Opened' : ''}</span>
      </Row>
    </li>
  );
}
