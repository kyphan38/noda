import { AuthPage } from '@/components/AuthPage';
import { AllMistakesView } from '@/components/AllMistakesView';

export default function MistakesPage() {
  return (
    <AuthPage title="Mistakes" back>
      <AllMistakesView />
    </AuthPage>
  );
}
