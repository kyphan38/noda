'use client';

import { useEffect, useRef, useState } from 'react';

import { EMPTY_DRAFT, NewTopicForm, type TopicDraft } from '@/components/talk/NewTopicForm';
import { TalkCaptureBox } from '@/components/talk/TalkCaptureBox';
import { TalkTopicView } from '@/components/talk/TalkTopicView';
import { TalkDrills } from '@/components/talk/drills/TalkDrills';
import { Notice } from '@/components/ui/notice';
import { Button } from '@/components/ui/button';
import { Focus, Heading, HeadWord, PageHead } from '@/components/ui/heading';
import { Row, RowList, RowNote, RowText } from '@/components/ui/row';
import { Sheet } from '@/components/ui/sheet';
import { TALK_CATEGORIES, TALK_PRESETS, presetTopicId, randomPreset, type TalkPreset } from '@/lib/talk/presets';
import { PREFILL_EVENT, pendingStore, takePrefill } from '@/lib/talk/prefill';
import { LEVEL_KEY, readTalkLevel } from '@/lib/talk/prefs';
import { useKept } from '@/hooks/useKept';
import { warmUpVoices } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import { pickTalk } from '@/lib/today';
import { TALK_LEVELS, type TalkLevel, type TalkTopic } from '@/lib/talk/types';
import type { TopicRequest } from '@/lib/db';
import { userMessage } from '@/shared/errors/networkError';
import { cn } from '@/lib/utils';

const TAB_KEY = 'noda.talk.tab';
/** The same look back as Today, so both pages suggest the same topic. */
const LOOK_BACK_MS = 120 * 86_400_000;

type Next = ReturnType<typeof pickTalk>;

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

/** The Speak page: one topic to talk about now, then all topics at your level and the drills. */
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
  // Kept, so a sheet closed by accident still has the typed text.
  const [draft, setDraft] = useKept<TopicDraft>('talk.new', EMPTY_DRAFT);
  const [next, setNext] = useKept<Next | null>('talk.next', null);
  /** Bumped when the sheet closes, so a topic still being made does not take over the page later. */
  const asked = useRef(0);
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
        setDraft({ title: pre.title, description: '', notes: pre.notes });
        setShowNew(true);
      }
    };
    if (wanted && store) takePrefill(store);
    else applyPrefill();
    window.addEventListener(PREFILL_EVENT, applyPrefill);
    const now = Date.now();
    void Promise.all([getTalkStore().listTopics().catch(() => null), getTalkStore().listSessions(now - LOOK_BACK_MS).catch(() => [])])
      .then(([list, sessions]) => {
        setNext(pickTalk(list ?? [], sessions, now));
        if (!list) return setSaved((prev) => prev ?? []);
        setSaved(list);
        const t = wanted ? list.find((x) => x.id === wanted) : undefined;
        if (t) setOpenState(t);
        else if (wanted) window.history.replaceState(null, '', window.location.pathname);
      });
    return () => window.removeEventListener(PREFILL_EVENT, applyPrefill);
  }, [setDraft, setLevel, setNext, setSaved, setTab]);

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
    const mine = ++asked.current;
    try {
      const topic = await getTalkStore().ensureTopic(req);
      setSaved((prev) => [...(prev ?? []).filter((t) => t.id !== topic.id), topic]);
      if (mine === asked.current) {
        setShowNew(false);
        setOpen(topic);
      }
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
          setNext((n) => (n && 'topic' in n && n.topic.id === open.id ? { preset: randomPreset() } : n));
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

  const closeNew = () => {
    asked.current++;
    setShowNew(false);
  };
  const anotherTopic = () => {
    const now = next && ('preset' in next ? next.preset.title : next.topic.title);
    let preset = randomPreset();
    while (preset.title === now) preset = randomPreset();
    setNext({ preset });
  };

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16">
      {!drilling && (
        <>
          <PageHead
            title="Speak"
            action={
              <HeadWord disabled={making !== null} onClick={() => setShowNew(true)}>
                New
              </HeadWord>
            }
          />
          <div className="mt-6 mb-8 space-y-8">
            {next ? (
              <NextTopic
                next={next}
                busy={making !== null}
                onStart={() => {
                  if ('preset' in next) void openPreset(next.preset);
                  else setOpen(saved?.find((t) => t.id === next.topic.id) ?? next.topic);
                }}
                onOther={anotherTopic}
              />
            ) : (
              <p className="breathe text-sm text-gray-500">Loading…</p>
            )}
            {/* The sheet was closed while its topic is being made: say why the buttons wait. */}
            {making !== null && !showNew && !TALK_PRESETS.some((p) => presetTopicId(p.id, level) === making) && <p className="breathe text-sm text-gray-400">Making your topic…</p>}
            {error && !showNew && <Notice className="text-sm">{error}</Notice>}

            <section className="space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Heading>Topics</Heading>
                <div className="flex min-w-0 gap-2">
                  <Select label="Category" value={current} onChange={pickTab} items={categories} />
                  <Select label="Level" value={level} onChange={(l) => pickLevel(l as TalkLevel)} items={TALK_LEVELS.map((l) => ({ id: l, label: l }))} />
                </div>
              </div>
              <RowList>
                {current === 'yours'
                  ? custom.map((t) => <TopicRow key={t.id} title={t.title} hint={t.description} busy={false} onOpen={() => setOpen(t)} />)
                  : TALK_PRESETS.filter((p) => p.category === current).map((p) => {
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
            </section>
          </div>
        </>
      )}

      <section className="space-y-2">
        {!drilling && <Heading>Drills</Heading>}
        <TalkDrills onOpenChange={setDrilling} />
      </section>

      {showNew && (
        <Sheet title="New topic" onClose={closeNew}>
          <NewTopicForm
            busy={making !== null}
            draft={draft}
            onDraft={setDraft}
            problem={error}
            onCreate={async ({ title, description, notes }) => {
              const made = await openTopic({ topicId: newCustomId(), kind: 'custom', title, description, level, ...(notes ? { notes, notesKind: 'context' as const } : {}) });
              // A failed call keeps what was typed.
              if (made) setDraft(EMPTY_DRAFT);
            }}
          />
          <TalkCaptureBox
            busy={making !== null}
            onPractice={async (notes) =>
              (await openTopic({ topicId: newCustomId(), kind: 'custom', title: 'Things I got stuck on', description: '', level, notes, notesKind: 'stuck' }))?.id ?? null
            }
          />
        </Sheet>
      )}
    </div>
  );
}

function NextTopic({ next, busy, onStart, onOther }: { next: Next; busy: boolean; onStart: () => void; onOther: () => void }) {
  const { title, description } = 'preset' in next ? next.preset : next.topic;
  const going = 'going' in next && next.going;
  return (
    <Focus title={title} after={description}>
      <Button size="main" disabled={busy} onClick={onStart}>
        {going ? 'Continue speaking' : 'Start speaking'}
      </Button>
      <button type="button" disabled={busy} onClick={onOther} className="mx-auto block min-h-11 px-4 text-sm text-gray-400 hover:text-gray-100">
        Another topic
      </button>
    </Focus>
  );
}

function Select({ label, value, onChange, items }: { label: string; value: string; onChange: (id: string) => void; items: { id: string; label: string }[] }) {
  return (
    <select
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="min-h-9 min-w-0 rounded-lg border border-gray-800 bg-transparent pl-2.5 pr-1 text-sm text-gray-300 hover:text-gray-100 focus:border-gray-500 focus:outline-none max-md:min-h-11"
    >
      {items.map((i) => (
        <option key={i.id} value={i.id}>
          {i.label}
        </option>
      ))}
    </select>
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
        <RowText name={props.title} sub={props.hint} />
        {(props.busy || props.ready) && <RowNote className={props.busy ? 'breathe' : undefined}>{props.busy ? 'Making…' : 'Opened'}</RowNote>}
      </Row>
    </li>
  );
}
