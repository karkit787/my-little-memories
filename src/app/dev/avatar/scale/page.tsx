import { notFound } from 'next/navigation';
import { ScaleReview } from './ScaleReview';
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <ScaleReview />;
}
