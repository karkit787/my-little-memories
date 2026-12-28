import { notFound } from 'next/navigation';
import { AvatarReview } from './AvatarReview';

export default function AvatarReviewPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <AvatarReview />;
}
