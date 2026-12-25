import { AuthPage } from '@/components/AuthPage';
import { TalkPrefillCatcher } from '@/components/talk/TalkPrefillCatcher';
import { TalkView } from '@/components/talk/TalkView';

export default function TalkPage() {
  return (
    <>
      <TalkPrefillCatcher />
      <AuthPage title="Speak" wide>
        <TalkView />
      </AuthPage>
    </>
  );
}
