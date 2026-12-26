export interface MemoryVideo {
  id: string;
  title: string;
  category: string;
  date: string;
  duration: number;
  src: string;
  thumbnail?: string;
  description: string;
  mock?: boolean;
}

export const MOCK_VIDEOS: MemoryVideo[] = [
  { id: 'garden', title: 'A tiny garden visitor', category: 'Everyday', date: '2024-11-12', duration: 5, description: 'A quiet moment among the flowers.', src: '/tigertube-sample.mp4', mock: true },
  { id: 'travel', title: 'Flowers from a little day trip', category: 'Travel', date: '2024-10-08', duration: 5, description: 'A short sample for the travel collection.', src: '/tigertube-sample.mp4', mock: true },
  { id: 'tiger', title: 'Tiger’s imaginary garden', category: 'Tiger', date: '2024-12-01', duration: 5, description: 'A flower clip as a placeholder for Tiger’s own videos.', src: '/tigertube-sample.mp4', mock: true },
  { id: 'vlog', title: 'A slow afternoon', category: 'Vlogs', date: '2024-09-23', duration: 5, description: 'A sample memory from a peaceful afternoon.', src: '/tigertube-sample.mp4', mock: true },
];

export async function loadVideoLibrary(signal?: AbortSignal, refresh = false): Promise<MemoryVideo[]> {
  const response = await fetch('/api/media'+(refresh?'?refresh=1':''), { signal, cache: 'no-store' });
  if (response.status === 401) throw new Error('Sign in to your private library via the library access link, then retry.');
  if (!response.ok) throw new Error((await response.json().catch(() => null))?.error || 'The video library could not be loaded.');
  return response.json();
}
