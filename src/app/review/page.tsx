import { AuthPage } from '@/components/AuthPage';
import { ReviewView } from '@/components/ReviewView';

/** Old links with ?tab= go on to the page they meant (ReviewView). */
export default function ReviewPage() {
  return (
    <AuthPage>
      <ReviewView />
    </AuthPage>
  );
}
