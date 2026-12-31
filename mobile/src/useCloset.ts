import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler } from 'react-native';
import {
  canMatch, deleteMyAccount, deleteOldRemovals, deleteOutfit, deletePhotos, deleteWish, fixPiece, listDisliked, listOutfits, listPieces, listWishes, replacePhoto, saveDisliked,
  saveOutfit, savePiece, saveWish, updateOutfits, updatePiece, wearOutfit, type Piece, type Wish,
} from './closet';
import { NOT_SAVED } from './look';
import type { Mood } from './matching/catalog';
import { dayOf } from './matching/days';
import { findSaved, inOrder, type DislikedPair, type Outfit, type SavedOutfit } from './matching/suggest';
import { onAppActive } from './platform';
import { pieceName, startDraft, type Draft } from './scan/draft';
import type { Scan } from './scan/result';
import { loadScanner, scan } from './scan/scanner';
import { phone } from './supabase';
import { useKept } from './useKept';
import { usePhotos, type AddedPhoto } from './usePhotos';

/** Clothes for one mood, on their way to being saved or worn. */
export type Look = { mood: Mood; pieces: Piece[]; /** She chose the pieces herself. */ byHer?: boolean };

/** The screens she goes back to: the tabs, all her clothes, the photos she added, and the wishlist. */
export type List = 'closet' | 'clothes' | 'photos' | 'outfits' | 'wishlist' | 'profile';

// The camera steps carry an id when the photo is for a piece she already has.
export type Step =
  | { at: 'closet' | 'clothes' | 'photos' | 'wishlist' }
  | { at: 'profile'; /** On the way to deleting her account. */ deleting?: 'asking' | 'busy'; said?: string }
  | { at: 'outfits'; said?: string }
  | { at: 'outfit'; start: Look; /** The piece she came from, which stays. */ tapped?: string; /** Set when she is changing an outfit she saved. */ savedId?: string; back: Step }
  | { at: 'camera' | 'scanning'; id?: string }
  | { at: 'problem'; why: NonNullable<Scan['problem']> | 'failed'; id?: string }
  | { at: 'new photo'; id: string; cutout: string; path: string }
  | { at: 'check' }
  | { at: 'saved'; piece: Piece }
  | { at: 'goes with'; id: string; mood?: Mood }
  | { at: 'piece'; id: string; said?: string }
  | { at: 'fix'; id: string; /** She came straight from her photos, and goes back there. */ checking?: boolean };

/** Everything between opening the closet and saving a piece. */
export function useCloset(userId: string) {
  // Named after her, because someone else may sign in on this phone when her session ends.
  const DRAFT_KEY = `draft-${userId}`;
  const PIECES_KEY = `closet-${userId}`;
  const DISLIKED_KEY = `disliked-${userId}`;
  const [pieces, setPieces] = useState<Piece[] | null | 'unavailable'>(null);
  /** Outfits she said "Not for me" to. */
  const [disliked, setDisliked] = useState<DislikedPair[]>([]);
  const { rows: outfits, old: outfitsOld, load: loadOutfits, change: changeOutfits } = useKept(`outfits-${userId}`, listOutfits);
  const { rows: wishes, old: wishesOld, load: loadWishes, change: changeWishes } = useKept(`wishlist-${userId}`, listWishes);
  const [step, setStep] = useState<Step>({ at: 'closet' });
  const stepNow = useRef(step); // for when an answer arrives and she may have moved on
  stepNow.current = step;
  /** Which list of clothes she came from, and goes back to. */
  const [list, setList] = useState<List>('closet');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'failed'>('idle');

  /** One thing to tell her on the closet or a piece; empty when all is well. */
  const [notice, setNotice] = useState('');
  const [removed, setRemoved] = useState<Piece | null>(null);

  const arrived = useRef(0);
  const reload = useCallback(async () => {
    try {
      let latest, before;
      do { // a list asked for before one of her photos was saved would hide that piece again
        before = arrived.current;
        latest = await listPieces();
      } while (before !== arrived.current);
      setPieces(latest);
      setNotice('');
      await phone.setItem(PIECES_KEY, JSON.stringify(latest));
    } catch {
      setPieces((shown) => shown ?? 'unavailable');
      setNotice("Your closet can't be reached, so this is the copy on your phone.");
    }
  }, [PIECES_KEY]);

  const keep = useCallback((next: Draft | null) => {
    setDraft(next);
    void (next ? phone.setItem(DRAFT_KEY, JSON.stringify(next)) : phone.removeItem(DRAFT_KEY)).catch(() => {});
  }, [DRAFT_KEY]);

  /** Only ever adds: the phone's copy, the server's list and a fresh "Not for me" can arrive in any order. */
  const addDisliked = useCallback((more: DislikedPair[]) => {
    setDisliked((known) => [...known, ...more.filter((n) => !known.some((k) => k.mood === n.mood && k.a === n.a && k.b === n.b))]);
  }, []);
  useEffect(() => {
    phone.getItem(DISLIKED_KEY).then((copy) => copy && addDisliked(JSON.parse(copy))).catch(() => {});
    // Her clothes still open when this list can't be read.
    listDisliked().then(addDisliked).catch(() => {});
  }, [addDisliked, DISLIKED_KEY]);
  useEffect(() => {
    if (disliked.length) phone.setItem(DISLIKED_KEY, JSON.stringify(disliked)).catch(() => {});
  }, [disliked, DISLIKED_KEY]);

  // The app can stay open overnight, and "today" must not.
  const [today, setToday] = useState(() => dayOf(new Date()));
  useEffect(() => onAppActive((active) => active && setToday(dayOf(new Date()))), []);
  /** Outfits with all their pieces. Those of a removed piece are hidden, so Undo brings them back. */
  const saved = useMemo(() => {
    const have = new Set(Array.isArray(pieces) ? pieces.map(({ id }) => id) : []);
    return Array.isArray(outfits) ? outfits.filter((o) => o.pieces.every((id) => have.has(id))) : [];
  }, [outfits, pieces, today]);

  useEffect(() => {
    phone.getItem(PIECES_KEY)
      // A copy kept by an older version of the app has no pattern or fit yet.
      .then((copy) => copy && setPieces(JSON.parse(copy).map((p: Piece) => ({ ...p, accents: p.accents ?? [], patterned: p.patterned ?? false, fitsNow: p.fitsNow ?? true }))))
      .catch(() => {})
      .then(reload)
      .then(deleteOldRemovals)
      .catch(() => {});
    // A piece she was still checking when the app closed, or when she had to sign in again.
    phone.getItem(DRAFT_KEY).then((saved) => {
      if (!saved) return;
      setDraft({ patterned: false, accent: null, ...JSON.parse(saved) });
      setStep({ at: 'check' });
    }).catch(() => {});
  }, [reload, DRAFT_KEY, PIECES_KEY]);

  const openCamera = useCallback((id?: string) => {
    setSaving('idle');
    setStep({ at: 'camera', id });
    loadScanner().catch(() => {}); // a head start; scan() tries again and reports what goes wrong
  }, []);

  const scanRun = useRef(0);
  const lastScan = useRef<Promise<unknown>>(Promise.resolve());
  /** Scans one photo at a time, because two at once could use up the phone's memory. */
  const inTurn = useCallback((photo: string) => {
    const seen = lastScan.current.catch(() => {}).then(() => scan(photo));
    lastScan.current = seen;
    return seen;
  }, []);
  const startScan = useCallback((photo: string) => ({ run: ++scanRun.current, seen: inTurn(photo) }), [inTurn]);
  /** Back to the camera. The answer to the photo she left is dropped. */
  const stopScan = useCallback((id?: string) => {
    scanRun.current++;
    openCamera(id);
  }, [openCamera]);

  /** A new photo of a saved piece keeps its details, so only the picture is used. */
  const readAgain = useCallback(async (photo: string, id: string) => {
    setStep({ at: 'scanning', id });
    const { run, seen } = startScan(photo);
    const { problem, cutout } = await seen.catch(() => ({ problem: 'failed' as const, cutout: null }));
    if (run !== scanRun.current) return;
    if (problem || !cutout) setStep({ at: 'problem', why: problem ?? 'nothing', id });
    // A new address each time, because the phone keeps showing the photo it knows at the old one.
    else setStep({ at: 'new photo', id, cutout, path: `${userId}/${id}-${Date.now()}.webp` });
  }, [userId, startScan]);

  /** True once there is a draft of it. */
  const read = useCallback(async (photo: string) => {
    setStep({ at: 'scanning' });
    const { run, seen: answer } = startScan(photo);
    const started = Date.now();
    try {
      const { problem, ...seen } = await answer;
      if (run !== scanRun.current) return false;
      const seconds = (Date.now() - started) / 1000;
      // She can still use an unclear photo, but then the guesses are worth nothing.
      const { kinds, colours, cutout } = seen;
      keep(startDraft(randomUUID(), { cutout, seconds, ...(problem ? { kinds: [], colours: [] } : { kinds, colours }) }));
      setStep(problem ? { at: 'problem', why: problem } : { at: 'check' });
    } catch {
      if (run !== scanRun.current) return false;
      keep(startDraft(randomUUID(), { kinds: [], colours: [], cutout: null, seconds: 0 }));
      setStep({ at: 'problem', why: 'failed' });
    }
    return true;
  }, [keep, startScan]);

  /** Shows a piece the server has just confirmed. */
  const showSaved = useCallback((piece: Piece) => setPieces((shown) => (Array.isArray(shown) ? [piece, ...shown.filter(({ id }) => id !== piece.id)] : shown)), []);
  const photos = usePhotos(userId, {
    scan: inTurn,
    find: (id) => (Array.isArray(pieces) ? pieces.find((p) => p.id === id) : undefined),
    onSaved: (piece) => {
      arrived.current++;
      showSaved(piece);
    },
    onDone: () => void reload(),
  });

  const save = useCallback(async () => {
    if (!draft || saving === 'busy') return;
    setSaving('busy');
    let piece: Piece;
    try {
      piece = await savePiece(userId, draft);
    } catch {
      setSaving('failed');
      return;
    }
    setSaving('idle');
    // Shown at once, so she can open its outfit before the whole closet has loaded again.
    showSaved(piece);
    setStep({ at: 'saved', piece });
    keep(null);
    void reload();
  }, [draft, saving, userId, keep, reload, showSaved]);

  /** Changes a saved piece. True once it is saved. */
  const update = useCallback(async (id: string, changes: Parameters<typeof updatePiece>[1]) => {
    try {
      await updatePiece(id, changes);
    } catch {
      setNotice(NOT_SAVED);
      return false;
    }
    await reload();
    return true;
  }, [reload]);

  /** Says no to the two main pieces of an outfit together, in that mood only. True once it is saved. */
  const dislike = useCallback(async ({ mood, pieces: [a, b] }: Outfit) => {
    const pair = { a: a.id, b: b.id, mood };
    // Her own versions come first whatever she disliked, so they stop counting as her own. They stay saved.
    const hers = saved.filter((o) => o.byHer && o.mood === mood && [a, b].every(({ id }) => o.pieces.includes(id))).map(({ id }) => id);
    try {
      await saveDisliked(pair);
      if (hers.length) await updateOutfits(hers, { made_by: 'app' });
    } catch {
      return false;
    }
    addDisliked([pair]);
    if (hers.length) await changeOutfits((shown) => shown.map((o) => (hers.includes(o.id) ? { ...o, byHer: false } : o)));
    return true;
  }, [addDisliked, saved, changeOutfits]);

  /** Ids given to outfits that may not have reached the server, so trying again can't add a second one. */
  const newIds = useRef<Record<string, string>>({});
  /** Saves these clothes as an outfit: over `old`, or over one with the same clothes and mood, or as a new one. */
  const keepLook = useCallback(async ({ mood, pieces: chosen, byHer }: Look, old?: SavedOutfit, name?: string | null) => {
    const clothes = inOrder(chosen);
    const ids = clothes.map(({ id }) => id);
    const known = old ?? findSaved(saved, { mood, pieces: clothes });
    const key = [mood, ...ids].join();
    if (!newIds.current[key] || saved.some(({ id }) => id === newIds.current[key])) newIds.current[key] = randomUUID();
    const outfit: SavedOutfit = {
      id: known?.id ?? newIds.current[key], name: name === undefined ? known?.name ?? null : name, mood, byHer: byHer || !!known?.byHer,
      favourite: !!known?.favourite, pieces: ids, worn: known?.worn ?? [],
    };
    await saveOutfit(outfit, clothes);
    await changeOutfits((shown) => (shown.some(({ id }) => id === outfit.id) ? shown.map((o) => (o.id === outfit.id ? outfit : o)) : [outfit, ...shown]));
    return outfit;
  }, [saved, changeOutfits]);
  /** Each of these answers with what to tell her when it didn't work, or '' when it did. */
  const saveLook = useCallback((...what: Parameters<typeof keepLook>) => keepLook(...what).then(() => '', () => NOT_SAVED), [keepLook]);
  const wear = useCallback(async (look: Look, known?: SavedOutfit) => {
    const day = dayOf(new Date());
    let outfit: SavedOutfit;
    try {
      outfit = known ?? await keepLook(look);
    } catch {
      return NOT_SAVED;
    }
    try {
      await wearOutfit(outfit, day);
    } catch {
      return "The outfit is saved, but not that you're wearing it today. Check your internet and try again.";
    }
    await changeOutfits((shown) => shown.map((o) => (o.id === outfit.id ? { ...o, worn: [...new Set([day, ...o.worn])] } : o)));
    return '';
  }, [keepLook, changeOutfits]);
  const favouriteOutfit = useCallback(async ({ id, favourite }: SavedOutfit) => {
    try {
      await updateOutfits([id], { is_favourite: !favourite });
    } catch {
      setStep((now) => (now.at === 'outfits' ? { at: 'outfits', said: NOT_SAVED } : now));
      return;
    }
    await changeOutfits((shown) => shown.map((o) => (o.id === id ? { ...o, favourite: !favourite } : o)));
    setStep((now) => (now.at === 'outfits' ? { at: 'outfits' } : now));
  }, [changeOutfits]);
  const removeOutfit = useCallback(async (id: string) => {
    try {
      await deleteOutfit(id);
    } catch {
      return NOT_SAVED;
    }
    await changeOutfits((shown) => shown.filter((o) => o.id !== id));
    if (stepNow.current.at === 'outfit') {
      setList('outfits'); // she may have opened it from a piece
      setStep({ at: 'outfits', said: 'Outfit deleted. The clothes are still in your closet.' });
    }
    return '';
  }, [changeOutfits]);

  /** Puts an idea on her wishlist, or takes it off. Answers with what went wrong, or ''. */
  const setWish = useCallback(async (wish: Wish, on: boolean) => {
    try {
      await (on ? saveWish(wish) : deleteWish(wish));
    } catch {
      return NOT_SAVED;
    }
    const same = ({ kind, colour }: Wish) => kind === wish.kind && colour === wish.colour;
    // Not awaited: it is saved, even when the rest of the list can't be loaded.
    void changeWishes((shown) => (!on ? shown.filter((w) => !same(w)) : shown.some(same) ? shown : [wish, ...shown]));
    return '';
  }, [changeWishes]);

  /** Photos first, then the account, then this phone. If any of it fails she stays signed in and can try again. */
  const deleteAccount = useCallback(async (clearPhone: () => Promise<void>) => {
    setStep({ at: 'profile', deleting: 'busy' });
    await photos.pause();
    let started = false;
    try {
      await deletePhotos(userId, () => (started = true));
      started = true;
      await deleteMyAccount();
    } catch {
      const said = started
        ? "Deleting didn't finish. Some photos may already be gone, but you're still signed in. Check your internet, then tap Delete my account again."
        : 'Nothing is deleted. Check your internet and try again.';
      setStep({ at: 'profile', deleting: 'asking', said });
      photos.resume();
      return;
    }
    await clearPhone().catch(() => setStep({ at: 'profile', said: 'Your account is deleted, but this phone still has a copy of your closet. Tap Sign out to clear it.' }));
  }, [userId, photos.pause, photos.resume]);

  const showDetails = useCallback((id: string) => {
    setRemoved(null);
    setNotice('');
    setStep({ at: 'piece', id });
  }, []);
  /** What goes with a piece, or its details when nothing can. */
  const open = useCallback((piece: Piece) => {
    showDetails(piece.id);
    if (canMatch(piece)) setStep({ at: 'goes with', id: piece.id });
  }, [showDetails]);
  const fix = useCallback((id: string, checking?: boolean) => {
    setSaving('idle');
    setStep({ at: 'fix', id, checking });
  }, []);
  /** Back to the clothes she came from. A piece she was checking waits on Home. */
  const leave = useCallback(() => setStep({ at: list }), [list]);
  /** `scanned` means the draft still holds the scanner's own guesses. */
  const saveFix = useCallback(async (piece: Piece, changed: Draft, scanned: boolean, checking?: boolean) => {
    setSaving('busy');
    try {
      await fixPiece(piece, changed, scanned);
    } catch {
      setSaving('failed');
      return;
    }
    await reload();
    setSaving('idle');
    if (checking) leave();
    else showDetails(piece.id);
  }, [reload, showDetails, leave]);
  const usePhoto = useCallback(async (piece: Piece, path: string, cutout: string) => {
    setSaving('busy');
    try {
      await replacePhoto(piece, path, cutout);
    } catch {
      setSaving('failed');
      return;
    }
    setPieces((shown) => (Array.isArray(shown) ? shown.map((p) => (p.id === piece.id ? { ...p, photoPath: path, photo: cutout } : p)) : shown));
    setSaving('idle');
    setNotice('');
    setStep({ at: 'piece', id: piece.id, said: 'The new photo is saved.' });
    void reload();
  }, [reload]);
  const showList = useCallback((next: List) => {
    setList(next);
    setStep({ at: next });
    if (next !== 'photos') photos.setSaid('');
    if (next === 'outfits') void loadOutfits(); // she may have changed them on another phone
    if (next === 'wishlist') void loadWishes();
  }, [loadOutfits, loadWishes, photos.setSaid]);
  /** One photo is checked straight away. More are added while she does something else. */
  const usePicked = useCallback((picked: string[]) => {
    if (picked.length === 1) return void read(picked[0]);
    showList('photos');
    void photos.add(picked);
  }, [read, showList, photos.add]);
  /** A photo that didn't work, looked at again as a single one, so she can retake it or fill in the details. */
  const openPhoto = useCallback(async ({ id, photo }: AddedPhoto) => {
    if (draft) return photos.setSaid(`Finish adding your ${pieceName(draft).toLowerCase() || 'other piece'} first. It is waiting in Closet.`);
    if (photo && (await read(photo))) await photos.drop(id);
  }, [draft, read, photos.setSaid, photos.drop]);
  /** Trying other pieces in a suggestion, or opening an outfit she saved. Back returns to this screen. */
  const tryPieces = useCallback((outfit: Outfit, tapped?: string) => {
    const back: Step = tapped ? { at: 'goes with', id: tapped, mood: outfit.mood } : { at: 'closet' };
    setStep({ at: 'outfit', start: { mood: outfit.mood, pieces: outfit.pieces as Piece[] }, tapped, back });
  }, []);
  const openOutfit = useCallback(({ id, mood, pieces: ids }: SavedOutfit) => {
    const clothes = Array.isArray(pieces) ? ids.map((one) => pieces.find((p) => p.id === one)!) : [];
    setStep((now) => ({
      at: 'outfit', start: { mood, pieces: clothes }, savedId: id,
      back: now.at === 'outfit' ? now.back : now.at === 'goes with' ? { ...now, mood } : { at: 'outfits' },
    }));
  }, [pieces]);
  const seeAll = useCallback(() => showList('clothes'), [showList]);
  const goHome = useCallback(() => showList('closet'), [showList]);
  const remove = useCallback(async (piece: Piece) => {
    if (!(await update(piece.id, { removed_at: new Date().toISOString() }))) return;
    setRemoved(piece);
    leave();
  }, [update, leave]);
  const undoRemove = useCallback(async () => {
    if (removed && (await update(removed.id, { removed_at: null }))) setRemoved(null);
  }, [removed, update]);

  /** Throws the photo away and starts again. */
  const retake = useCallback((id?: string) => {
    if (!id) keep(null);
    openCamera(id);
  }, [keep, openCamera]);
  const check = useCallback(() => setStep({ at: 'check' }), []);
  /** One screen back from a piece's details. */
  const leaveDetails = useCallback((id: string) => {
    const piece = Array.isArray(pieces) ? pieces.find((p) => p.id === id) : undefined;
    if (piece && canMatch(piece)) open(piece);
    else leave();
  }, [pieces, open, leave]);

  useEffect(() => {
    if (step.at === 'closet') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step.at === 'problem') retake(step.id);
      else if (step.at === 'scanning') stopScan(step.id);
      else if (step.at === 'wishlist') showList('outfits');
      else if (step.at === 'profile' && step.deleting) step.deleting === 'asking' && setStep({ at: 'profile' });
      else if (step.at === 'clothes' || step.at === 'photos' || step.at === 'outfits' || step.at === 'profile') goHome();
      else if (step.at === 'outfit') setStep(step.back);
      else if ((step.at === 'camera' || step.at === 'new photo') && step.id && saving !== 'busy') showDetails(step.id);
      else if (step.at === 'piece') leaveDetails(step.id);
      else if (step.at === 'fix' && !step.checking && saving !== 'busy') showDetails(step.id);
      else if (saving !== 'busy') leave();
      return true;
    });
    return () => back.remove();
  }, [step, saving, retake, stopScan, showList, goHome, leaveDetails, showDetails, leave]);

  return {
    pieces, disliked, outfits, outfitsOld, saved, wishes, wishesOld, step, list, draft, saving, notice, removed,
    photos, usePicked, openPhoto,
    openCamera, stopScan, read, readAgain, usePhoto, change: keep, check, save, retake, leave, leaveDetails, seeAll, goHome, open, showDetails, dislike, update, fix, saveFix, remove, undoRemove,
    showList, setStep, tryPieces, openOutfit, saveLook, wear, favouriteOutfit, removeOutfit, setWish, deleteAccount,
  };
}
