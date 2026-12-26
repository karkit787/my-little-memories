import { Preset } from './atmosphere';

/** Only explicitly supplied local-file tags are accepted by this controller. */
export type LocalMoodTags = { albums:Record<string,Preset>; playlist?:Preset };
export function resolveLocalMood(track:{album:string;mood?:Preset},tags:LocalMoodTags):Preset|undefined {
  return track.mood || tags.albums[track.album] || tags.playlist;
}
