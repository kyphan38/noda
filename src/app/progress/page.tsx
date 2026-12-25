import { AuthPage } from '@/components/AuthPage';
import { SpeakingView } from '@/components/SpeakingView';
import { TalkWeekCard } from '@/components/talk/TalkWeekCard';

export default function ProgressPage() {
  return (
    <AuthPage title="Progress" back>
      <TalkWeekCard />
      <SpeakingView />
    </AuthPage>
  );
}
