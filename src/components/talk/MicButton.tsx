import { Mic, Square } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** The big round button that records an answer. While it records it turns hollow, with a stop square. */
export function RecordButton({ recording, ...props }: { recording: boolean; 'aria-label': string; disabled?: boolean; onClick: () => void }) {
  return (
    <Button className={cn('size-14 rounded-full', recording && 'border-2 border-gray-100 bg-gray-800 text-gray-100 hover:bg-gray-700')} {...props}>
      {recording ? <Square className="size-5 fill-current" /> : <Mic className="size-6" />}
    </Button>
  );
}

/** The small mic beside a text field. */
export function MicButton({ status, label = 'Say it', onStart, onStop, className }: { status: 'idle' | 'listening' | 'checking'; label?: string; onStart: () => void; onStop: () => void; className?: string }) {
  const on = status === 'listening';
  return (
    <Button
      variant="quiet"
      aria-label={on ? 'Stop' : label}
      disabled={status === 'checking'}
      onClick={on ? onStop : onStart}
      className={cn('h-auto px-3', on && 'border-gray-100 text-gray-100', className)}
    >
      {on ? <Square className="fill-current" /> : <Mic />}
    </Button>
  );
}
