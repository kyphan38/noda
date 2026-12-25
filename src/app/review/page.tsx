import { RedirectTo } from '@/components/RedirectTo';

/** Review is part of Today now; old links with ?tab= go to the page that took its place. */
export default function ReviewPage() {
  return <RedirectTo review />;
}
