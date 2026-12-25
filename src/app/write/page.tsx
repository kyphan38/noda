import { AuthPage } from '@/components/AuthPage';
import { WriteView } from '@/components/write/WriteView';

export default function WritePage() {
  return (
    <AuthPage title="Write">
      <WriteView />
    </AuthPage>
  );
}
