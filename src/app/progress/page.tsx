import { AuthPage } from '@/components/AuthPage';
import { ProgressTrends } from '@/components/ProgressTrends';
import { SpeakingView } from '@/components/SpeakingView';
import { TalkWeekCard } from '@/components/talk/TalkWeekCard';

export default function ProgressPage() {
  return (
    <AuthPage title="Progress" back>
      <div className="mt-6 space-y-8">
        <SpeakingView />
        <TalkWeekCard />
        <ProgressTrends />
      </div>
    </AuthPage>
  );
}
