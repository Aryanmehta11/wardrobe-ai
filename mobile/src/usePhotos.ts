import { randomUUID } from 'expo-crypto';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useCallback, useEffect, useRef, useState } from 'react';
import { savePiece, type Piece } from './closet';
import { onAppActive } from './platform';
import { startDraft, type Draft } from './scan/draft';
import type { Scan } from './scan/result';
import { dropPhoto, keepPhoto } from './scan/waiting';
import { phone } from './supabase';

/** One of many photos she picked, on its way to her closet. */
export interface AddedPhoto {
  id: string; // also the piece's id, so saving twice cannot add it twice
  /** This phone's copy of the photo, until it isn't needed any more. */
  photo: string | null;
  /** 'private': it may be swimwear, so it stays on this phone until she says what it is. */
  state: 'waiting' | 'saved' | 'failed' | 'private' | NonNullable<Scan['problem']>;
  /** Scans that were started and never ended. */
  tries: number;
  /** What the scanner guessed, once it is saved. */
  guesses?: Pick<Draft, 'kinds' | 'colours'>;
  /** From an earlier lot, and still here because she has something to do. */
  earlier?: boolean;
}

export const AT_ONCE = 10;
const GIVE_UP_AFTER = 3; // failed saves in a row: by then it is the connection, not one photo
const MOST_TRIES = 3; // a photo that closes the app each time must not do so forever

type Closet = {
  scan: (photo: string) => Promise<Scan>;
  /** A piece the server already has. */
  find: (id: string) => Piece | undefined;
  onSaved: (piece: Piece) => void;
  /** After the last photo, or when saving stopped working. */
  onDone: () => void;
};

/** Her waiting photos, kept on the phone and scanned one by one while the app is open. */
export function usePhotos(userId: string, closet: Closet) {
  const KEY = `photos-${userId}`;
  const [photos, setPhotos] = useState<AddedPhoto[]>([]);
  const [working, setWorking] = useState(false);
  /** One thing to tell her about her photos; empty when all is well. */
  const [said, setSaid] = useState('');
  const latest = useRef<AddedPhoto[]>([]); // what the work below reads, because it runs across many draws
  const use = useRef(closet);
  use.current = closet;
  const running = useRef<Promise<void> | null>(null);
  const stopped = useRef(false);

  const write = useCallback(async (next: AddedPhoto[]) => {
    if (stopped.current) return; // she left, and another run may be looking after the list by now
    latest.current = next;
    setPhotos(next);
    await phone.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, [KEY]);
  const change = useCallback((id: string, changes: Partial<AddedPhoto>) => write(latest.current.map((p) => (p.id === id ? { ...p, ...changes } : p))), [write]);

  /** Takes one photo as far as it can go. False when it couldn't be saved. */
  const addOne = useCallback(async ({ id, photo, tries }: AddedPhoto) => {
    const finish = async (guesses?: AddedPhoto['guesses']) => {
      if (stopped.current) return true;
      await change(id, { state: 'saved', photo: null, tries: 0, guesses });
      dropPhoto(photo!);
      return true;
    };
    if (tries >= MOST_TRIES) {
      await change(id, { state: 'failed', tries: 0 });
      return true;
    }
    await change(id, { tries: tries + 1 });
    const started = Date.now();
    const seen = await use.current.scan(photo!).catch(() => null);
    if (stopped.current) return true;
    if (!seen || seen.problem) {
      await change(id, { state: seen?.problem ?? 'failed', tries: 0 });
      return true;
    }
    // It was saved last time but the answer got lost, and she may have changed the piece since.
    if (use.current.find(id)) return finish();
    const { kinds, colours, cutout, sure } = seen;
    if (kinds.includes('swimwear')) {
      await change(id, { state: 'private', tries: 0 });
      return true;
    }
    try {
      const piece = await savePiece(userId, startDraft(id, { kinds, colours, cutout, seconds: (Date.now() - started) / 1000 }), !sure);
      use.current.onSaved(piece);
    } catch {
      // The photo is scanned again next time: cut-outs are too big for the phone's storage.
      await change(id, { tries: 0 });
      return false;
    }
    return finish({ kinds, colours });
  }, [userId, change]);

  const work = useCallback(() => {
    if (running.current || stopped.current || !latest.current.some(({ state }) => state === 'waiting')) return;
    setWorking(true);
    running.current = (async () => {
      const tried = new Set<string>();
      let failures = 0;
      while (failures < GIVE_UP_AFTER && !stopped.current) {
        const next = latest.current.find(({ id, state }) => state === 'waiting' && !tried.has(id));
        if (!next) break;
        tried.add(next.id);
        failures = (await addOne(next)) ? 0 : failures + 1;
      }
      running.current = null;
      setWorking(false);
      if (!stopped.current) use.current.onDone();
    })();
  }, [addOne]);

  useEffect(() => {
    stopped.current = false;
    phone.getItem(KEY)
      .then((copy) => (copy ? write([...JSON.parse(copy), ...latest.current]) : undefined))
      .catch(() => {})
      .then(work);
    const stopListening = onAppActive((active) => active && work());
    return () => {
      stopped.current = true;
      stopListening();
    };
  }, [KEY, write, work]);

  // A sleeping screen would pause the work.
  useEffect(() => {
    if (!working) return;
    const awake = activateKeepAwakeAsync('photos').catch(() => {});
    return () => void awake.then(() => deactivateKeepAwake('photos')).catch(() => {});
  }, [working]);

  const add = useCallback(async (picked: string[]) => {
    setSaid(picked.length > AT_ONCE ? `Only the first ${AT_ONCE} were added. Choose the rest next.` : '');
    // Finished ones make room. Those she still has to check stay.
    const stay = latest.current.filter(({ id, state }) => state !== 'saved' || use.current.find(id)?.needsCheck);
    await write(stay.map((p) => (p.state === 'waiting' ? p : { ...p, earlier: true })));
    picked.slice(AT_ONCE).forEach(dropPhoto);
    let lost = 0;
    for (const uri of picked.slice(0, AT_ONCE)) {
      const id = randomUUID();
      try {
        const photo = await keepPhoto(uri, userId, id);
        if (stopped.current) return dropPhoto(photo);
        await write([...latest.current, { id, photo, state: 'waiting', tries: 0 }]);
        work();
      } catch {
        dropPhoto(uri);
        lost++;
      }
    }
    if (lost) setSaid(`${lost === 1 ? "1 photo couldn't" : `${lost} photos couldn't`} be added. Your phone may be full. Please choose ${lost === 1 ? 'it' : 'them'} again.`);
  }, [userId, write, work]);

  /** Takes a photo off the list, once she is dealing with it herself. */
  const drop = useCallback(async (id: string) => {
    const gone = latest.current.find((p) => p.id === id);
    await write(latest.current.filter((p) => p.id !== id));
    if (gone?.photo) dropPhoto(gone.photo);
  }, [write]);

  /** Stops after the photo being saved now, so nothing arrives while her account is being deleted. */
  const pause = useCallback(async () => {
    stopped.current = true;
    await running.current;
  }, []);
  const resume = useCallback(() => {
    stopped.current = false;
    work();
  }, [work]);

  return { photos, working, said, setSaid, add, retry: work, drop, pause, resume };
}
