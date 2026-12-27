import { notFound } from 'next/navigation';
import { ArtworkShowcase } from './ArtworkShowcase';

export default function ArtworkPage(){
  if(process.env.NODE_ENV==='production')notFound();
  return <ArtworkShowcase/>;
}
