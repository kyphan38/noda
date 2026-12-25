'use client';

import { useEffect, useRef, useState } from 'react';
import { Plus, Shuffle } from 'lucide-react';

import { NewTopicForm } from '@/components/talk/NewTopicForm';
import { TalkCaptureBox } from '@/components/talk/TalkCaptureBox';
import { TalkTopicView } from '@/components/talk/TalkTopicView';
import { TalkDrills } from '@/components/talk/drills/TalkDrills';
import { TalkWeekCard } from '@/components/talk/TalkWeekCard';
import { TALK_CATEGORIES, TALK_PRESETS, presetTopicId, randomPreset, type TalkPreset } from '@/lib/talk/presets';
import { PREFILL_EVENT, pendingStore, takePrefill } from '@/lib/talk/prefill';
import { LEVEL_KEY, readTalkLevel } from '@/lib/talk/prefs';
import { warmUpVoices } from '@/lib/talk/speak';
import { getTalkStore } from '@/lib/talk/store';
import { TALK_LEVELS, type TalkLevel, type TalkTopic } from '@/lib/talk/types';
import type { TopicRequest } from '@/lib/db';
import { userMessage } from '@/shared/errors/networkError';

const TAB_KEY = 'noda.talk.tab';
const SECTION_KEY = 'noda.talk.section';
type Section = 'topics' | 'drills';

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
  const [level, setLevel] = useState<TalkLevel>('B2');
  const [saved, setSaved] = useState<TalkTopic[] | null>(null);
  const [open, setOpenState] = useState<TalkTopic | null>(null);
  // The open topic lives in the URL (?topic=<id>), so a reload or Back opens it again.
  const setOpen = (t: TalkTopic | null) => {
    setOpenState(t);
    const url = t ? `${window.location.pathname}?topic=${encodeURIComponent(t.id)}` : window.location.pathname;
    if (url !== window.location.pathname + window.location.search) window.history.replaceState(null, '', url);
  };
  const [making, setMaking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState('Work');
  const [section, setSection] = useState<Section>('topics');
  const [showNew, setShowNew] = useState(false);
  // From a navi link: a preset row to point at, or a draft for the new topic form.
  const [mark, setMark] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ title: string; notes: string; n: number } | null>(null);
  const markRef = useRef<HTMLLIElement>(null);
  const openRef = useRef(false);

  useEffect(() => {
    setLevel(readTalkLevel());
    try {
      const t = localStorage.getItem(TAB_KEY) ?? 'Work';
      // Drills used to be a tab next to the categories.
      setTab(t === 'drills' || t === 'starred' ? 'Work' : t);
      setSection(localStorage.getItem(SECTION_KEY) === 'drills' || t === 'drills' ? 'drills' : 'topics');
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
        setSection('topics');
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
      .catch(() => setSaved([]));
    return () => window.removeEventListener(PREFILL_EVENT, applyPrefill);
  }, []);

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

  const pickSection = (s: Section) => {
    setSection(s);
    save(SECTION_KEY, s);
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
  const chip = (on: boolean) =>
    `shrink-0 rounded-lg border px-2.5 py-1 text-xs transition-colors max-md:py-2.5 ${on ? 'border-gray-500 bg-gray-800 text-gray-100' : 'border-gray-800 text-gray-400 hover:text-gray-100'}`;
  const select =
    'rounded-lg border border-gray-800 bg-transparent py-1 pl-2.5 pr-1 text-sm text-gray-300 hover:text-gray-100 focus:border-gray-500 focus:outline-none';

  return (
    <div className="mx-auto w-full max-w-xl pb-10 sm:pb-16 space-y-5">
      <TalkWeekCard />

      <div className="flex items-center gap-2">
        <div className="flex gap-1" role="tablist">
          {(['topics', 'drills'] as const).map((id) => (
            <button key={id} type="button" role="tab" aria-selected={section === id} onClick={() => pickSection(id)} className={chip(section === id)}>
              {id === 'topics' ? 'Topics' : 'Drills'}
            </button>
          ))}
        </div>
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            title="Surprise me"
            aria-label="Surprise me"
            disabled={making !== null}
            onClick={() => void openPreset(randomPreset())}
            className={chip(false)}
          >
            <Shuffle className="h-3.5 w-3.5" aria-hidden />
          </button>
          <button type="button" aria-expanded={showNew} onClick={() => {
              if (showNew) setDraft(null);
              setShowNew(!showNew);
            }} className={`${chip(showNew)} inline-flex items-center gap-1`}>
            <Plus className="h-3.5 w-3.5" aria-hidden /> New
          </button>
        </div>
      </div>

      {showNew && (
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

      {error && <p className="text-sm text-red-400">{error}</p>}

      {section === 'drills' && <TalkDrills />}
      {section === 'topics' && (
        <div className="space-y-2">
          <div className="flex min-w-0 gap-2">
            <select aria-label="Category" value={current} onChange={(e) => pickTab(e.target.value)} className={`${select} min-w-0 max-w-[60%]`}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            <select aria-label="Level" value={level} onChange={(e) => pickLevel(e.target.value as TalkLevel)} className={`${select} min-w-0 max-w-full`}>
              {TALK_LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          {current === 'yours' ? (
            <TopicList>
              {custom.map((t) => (
                <TopicRow key={t.id} title={t.title} hint={t.description} ready busy={making === t.id} onOpen={() => setOpen(t)} />
              ))}
            </TopicList>
          ) : (
            <TopicList>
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
            </TopicList>
          )}
        </div>
      )}
    </div>
  );
}

function TopicList({ children }: { children: React.ReactNode }) {
  return <ul className="divide-y divide-gray-800 rounded-xl border border-gray-800 bg-gray-900/60">{children}</ul>;
}

function TopicRow({
  ref,
  ...props
}: {
  ref?: React.Ref<HTMLLIElement>;
  marked?: boolean;
  title: string;
  hint: string;
  ready: boolean;
  busy: boolean;
  disabled?: boolean;
  onOpen: () => void;
}) {
  return (
    <li ref={ref}>
      <button
        type="button"
        disabled={props.disabled}
        aria-current={props.marked || undefined}
        onClick={props.onOpen}
        className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-gray-800/60 disabled:cursor-wait ${props.marked ? 'bg-gray-800/60 ring-1 ring-inset ring-gray-500' : ''}`}
      >
        <span className="min-w-0 flex-1">
          <span className="block text-sm text-gray-100">{props.title}</span>
          <span className="block truncate text-xs text-gray-500">{props.hint}</span>
        </span>
        <span className="shrink-0 text-xs text-gray-500">{props.busy ? <span className="breathe">Making…</span> : props.ready ? '' : 'New'}</span>
      </button>
    </li>
  );
}
