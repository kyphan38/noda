import { AuthPage } from '@/components/AuthPage';
import { TalkStarredList } from '@/components/talk/TalkStarredList';

export default function PhrasesPage() {
  return (
    <AuthPage title="Phrases" back>
      <TalkStarredList open />
    </AuthPage>
  );
}
