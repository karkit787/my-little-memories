import { notFound } from 'next/navigation';
import { AvatarAnimationReview } from './AvatarAnimationReview';

export default function AvatarAnimationPage() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <AvatarAnimationReview />;
}
