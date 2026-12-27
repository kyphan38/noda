import { AuthPage } from '@/components/AuthPage';
import { TalkStarredList } from '@/components/talk/TalkStarredList';
import { WordsView } from '@/components/words/WordsView';

export default function WordsPage() {
  return (
    <AuthPage title="Words" back>
      <div className="mt-6 space-y-8">
        <WordsView />
        <TalkStarredList />
      </div>
    </AuthPage>
  );
}
