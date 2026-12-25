'use client';

import { useState } from 'react';

import { Drill432 } from '@/components/talk/drills/Drill432';
import { DrillCapsule } from '@/components/talk/drills/DrillCapsule';
import { DrillRetell } from '@/components/talk/drills/DrillRetell';
import { Row, RowList } from '@/components/ui/row';

const DRILLS = [
  { id: '432', title: '60 · 45 · 30', hint: 'Give the same answer 3 times: in 60, 45, then 30 seconds' },
  { id: 'retell', title: 'Read and retell', hint: 'Paste a text, read it, then tell it from memory' },
  { id: 'capsule', title: 'Time Capsule', hint: 'Record one minute each month and hear your progress' },
] as const;
type DrillId = (typeof DRILLS)[number]['id'];

/** Extra speaking drills beside the topic talks. */
export function TalkDrills({ onOpenChange }: { onOpenChange?: (open: boolean) => void }) {
  const [open, setOpenState] = useState<DrillId | null>(null);
  const setOpen = (id: DrillId | null) => {
    setOpenState(id);
    onOpenChange?.(id !== null);
  };

  if (open) {
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setOpen(null)} className="text-sm text-gray-400 hover:text-gray-100">
          ← {DRILLS.find((d) => d.id === open)?.title}
        </button>
        {open === '432' && <Drill432 />}
        {open === 'retell' && <DrillRetell />}
        {open === 'capsule' && <DrillCapsule />}
      </div>
    );
  }
  return (
    <section>
      <RowList>
        {DRILLS.map((d) => (
          <li key={d.id}>
            <Row onClick={() => setOpen(d.id)} className="block">
              <span className="block text-sm text-gray-100">{d.title}</span>
              <span className="block text-xs text-gray-500">{d.hint}</span>
            </Row>
          </li>
        ))}
      </RowList>
    </section>
  );
}
