import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { canMatch, deleteOldRemovals, fixPiece, listDisliked, listPieces, saveDisliked, savePiece, updatePiece, type Piece } from './closet';
import { NOT_SAVED } from './look';
import type { DislikedPair, Outfit } from './matching/suggest';
import { startDraft, type Draft } from './scan/draft';
import type { Scan } from './scan/result';
import { loadScanner, scan } from './scan/scanner';
import { phone } from './supabase';

export type Step =
  | { at: 'closet' }
  | { at: 'clothes' }
  | { at: 'camera' }
  | { at: 'scanning' }
  | { at: 'problem'; why: NonNullable<Scan['problem']> | 'failed' }
  | { at: 'check' }
  | { at: 'saved'; piece: Piece }
  | { at: 'goes with'; id: string }
  | { at: 'piece'; id: string }
  | { at: 'fix'; id: string };

/** Everything between opening the closet and saving a piece. */
export function useCloset(userId: string) {
  // Named after her, because someone else may sign in on this phone when her session ends.
  const DRAFT_KEY = `draft-${userId}`;
  const PIECES_KEY = `closet-${userId}`;
  const DISLIKED_KEY = `disliked-${userId}`;
  const [pieces, setPieces] = useState<Piece[] | null | 'unavailable'>(null);
  /** Outfits she said "Not for me" to. */
  const [disliked, setDisliked] = useState<DislikedPair[]>([]);
  const [step, setStep] = useState<Step>({ at: 'closet' });
  /** Which list of clothes she came from, and goes back to. */
  const [list, setList] = useState<'closet' | 'clothes'>('closet');
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'failed'>('idle');

  /** One thing to tell her on the closet or a piece; empty when all is well. */
  const [notice, setNotice] = useState('');
  const [removed, setRemoved] = useState<Piece | null>(null);

  const reload = useCallback(async () => {
    try {
      const latest = await listPieces();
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

  const openCamera = useCallback(() => {
    setSaving('idle');
    setStep({ at: 'camera' });
    loadScanner().catch(() => {}); // a head start; scan() tries again and reports what goes wrong
  }, []);

  const read = useCallback(async (photo: string) => {
    setStep({ at: 'scanning' });
    const started = Date.now();
    try {
      const { problem, ...seen } = await scan(photo);
      const seconds = (Date.now() - started) / 1000;
      // She can still use an unclear photo, but then the guesses are worth nothing.
      keep(startDraft(randomUUID(), { ...seen, ...(problem && { kinds: [], colours: [] }), seconds }));
      setStep(problem ? { at: 'problem', why: problem } : { at: 'check' });
    } catch {
      keep(startDraft(randomUUID(), { kinds: [], colours: [], cutout: null, seconds: 0 }));
      setStep({ at: 'problem', why: 'failed' });
    }
  }, [keep]);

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
    setPieces((shown) => (Array.isArray(shown) ? [piece, ...shown.filter(({ id }) => id !== piece.id)] : shown));
    setStep({ at: 'saved', piece });
    keep(null);
    void reload();
  }, [draft, saving, userId, keep, reload]);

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
    try {
      await saveDisliked(pair);
    } catch {
      return false;
    }
    addDisliked([pair]);
    return true;
  }, [addDisliked]);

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
  const fix = useCallback((id: string) => {
    setSaving('idle');
    setStep({ at: 'fix', id });
  }, []);
  const saveFix = useCallback(async (piece: Piece, changed: Draft) => {
    setSaving('busy');
    try {
      await fixPiece(piece, changed);
    } catch {
      setSaving('failed');
      return;
    }
    await reload();
    setSaving('idle');
    showDetails(piece.id);
  }, [reload, showDetails]);
  /** Back to the clothes she came from. A piece she was checking waits on Home. */
  const leave = useCallback(() => setStep({ at: list }), [list]);
  const showList = useCallback((next: 'closet' | 'clothes') => {
    setList(next);
    setStep({ at: next });
  }, []);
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
  const retake = useCallback(() => {
    keep(null);
    openCamera();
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
      if (step.at === 'problem') retake();
      else if (step.at === 'clothes') goHome();
      else if (step.at === 'piece') leaveDetails(step.id);
      else if (step.at === 'fix' && saving !== 'busy') showDetails(step.id);
      else if (step.at !== 'scanning' && saving !== 'busy') leave();
      return true;
    });
    return () => back.remove();
  }, [step, saving, retake, goHome, leaveDetails, showDetails, leave]);

  return {
    pieces, disliked, step, list, draft, saving, notice, removed,
    openCamera, read, change: keep, check, save, retake, leave, leaveDetails, seeAll, goHome, open, showDetails, dislike, update, fix, saveFix, remove, undoRemove,
  };
}
