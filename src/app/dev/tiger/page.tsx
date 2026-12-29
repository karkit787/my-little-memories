import { notFound } from 'next/navigation';
import TigerReview from './TigerReview';
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound();
  return <TigerReview />;
}
