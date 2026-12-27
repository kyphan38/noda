import { Button } from '@/components/ui/button';

/** Again and Next, the same two words wherever the sound waits after a line. */
export function LineButtons({ onAgain, onNext, nextOff, nextTitle }: { onAgain: () => void; onNext: () => void; nextOff: boolean; nextTitle: string }) {
  return (
    <div
      role="group"
      aria-label="This line"
      className="flex items-center justify-center gap-2"
      // Keep the focus (and the phone keyboard) on the line being typed.
      onMouseDown={(e) => e.preventDefault()}
      onClick={(e) => e.stopPropagation()}
    >
      <Button variant="quiet" size="lg" className="min-w-24 max-md:h-11 max-md:min-w-28" data-line-again title="Play this line again (Control)" onClick={onAgain}>
        Again
      </Button>
      <Button variant="quiet" size="lg" className="min-w-24 max-md:h-11 max-md:min-w-28" data-line-next title={nextTitle} disabled={nextOff} onClick={onNext}>
        Next
      </Button>
    </div>
  );
}
