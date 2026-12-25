import { AuthPage } from '@/components/AuthPage';
import { TodayView } from '@/components/TodayView';

export default function TodayPage() {
  return (
    <AuthPage title="Today">
      <TodayView />
    </AuthPage>
  );
}
