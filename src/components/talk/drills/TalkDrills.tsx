'use client';

import { useState } from 'react';

import { Drill432 } from '@/components/talk/drills/Drill432';
import { DrillCapsule } from '@/components/talk/drills/DrillCapsule';
import { DrillRetell } from '@/components/talk/drills/DrillRetell';
import { Back, PageHead } from '@/components/ui/heading';
import { Row, RowList, RowText } from '@/components/ui/row';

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
        <PageHead title={DRILLS.find((d) => d.id === open)!.title} back={<Back to="Speak" onClick={() => setOpen(null)} />} />
        {open === '432' && <Drill432 />}
        {open === 'retell' && <DrillRetell />}
        {open === 'capsule' && <DrillCapsule />}
      </div>
    );
  }
  return (
    <RowList>
        {DRILLS.map((d) => (
          <li key={d.id}>
            <Row onClick={() => setOpen(d.id)}>
              <RowText name={d.title} sub={d.hint} />
            </Row>
          </li>
        ))}
    </RowList>
  );
}
