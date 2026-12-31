import { listPieces } from './closet';
import { addToGallery, namesInGallery } from './gallery';

type Answer = { done: boolean; /** What to tell her. */ said: string };
const GIVE_UP_AFTER = 3; // failures in a row: by then it is the connection, not one bad photo

let running: { answer: Promise<Answer>; stopped: boolean } | null = null;

/** Puts every closet photo in the phone's gallery once. A second tap joins a save that is still running. */
export function savePhotos() {
  if (!running) {
    const mine = { stopped: false, answer: Promise.resolve({ done: false, said: '' }) };
    running = mine;
    mine.answer = saveMissing(() => mine.stopped).finally(() => {
      if (running === mine) running = null;
    });
  }
  return running.answer;
}

/** For signing out: the rest of her photos stay out of the gallery, and the next person starts afresh. */
export function stopSavingPhotos() {
  if (running) running.stopped = true;
  running = null;
}

async function saveMissing(stopped: () => boolean): Promise<Answer> {
  const pieces = await listPieces().catch(() => null); // fresh, because photo addresses work for only an hour
  if (!pieces) return { done: false, said: "Your photos can't be reached. Check your internet and try again." };
  const photos = pieces.flatMap(({ photoPath, photo }) => (photoPath ? { name: photoPath.split('/')[1], photo } : []));
  if (!photos.length) return { done: false, said: 'There are no photos to save yet.' };
  const there = await namesInGallery().catch(() => undefined);
  if (there === null) return { done: false, said: "Your phone doesn't let Wardrobe AI save photos. Allow it in the phone's settings, then try again." };
  if (!there) return { done: false, said: "Your gallery didn't open, so no photos were saved. Please try again." };

  let saved = 0;
  let failures = 0;
  for (const { name, photo } of photos) {
    if (stopped()) break;
    if (there.includes(name)) saved++;
    else if (failures < GIVE_UP_AFTER) {
      try {
        if (!photo) throw new Error('No address for this photo');
        await addToGallery(photo, name);
        saved++;
        failures = 0;
      } catch {
        failures++;
      }
    }
  }
  if (saved === photos.length) return { done: true, said: 'Your photos are in the gallery, in the Wardrobe AI album.' };
  return { done: false, said: `${saved} of ${photos.length} photos are in your gallery. Check your internet and tap again for the rest.` };
}
