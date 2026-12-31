import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { deleteOldRemovals, listPieces, savePiece, updatePiece, type Piece } from './closet';
import { startDraft, type Draft } from './scan/draft';
import type { Scan } from './scan/result';
import { loadScanner, scan } from './scan/scanner';
import { phone } from './supabase';

export type Step =
  | { at: 'closet' }
  | { at: 'camera' }
  | { at: 'scanning' }
  | { at: 'problem'; why: NonNullable<Scan['problem']> | 'failed' }
  | { at: 'check' }
  | { at: 'saved'; piece: Draft }
  | { at: 'piece'; id: string }
  | { at: 'fix'; id: string };

/** Everything between opening the closet and saving a piece. */
export function useCloset(userId: string) {
  // Named after her, because someone else may sign in on this phone when her session ends.
  const DRAFT_KEY = `draft-${userId}`;
  const PIECES_KEY = `closet-${userId}`;
  const [pieces, setPieces] = useState<Piece[] | null | 'unavailable'>(null);
  const [step, setStep] = useState<Step>({ at: 'closet' });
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

  useEffect(() => {
    phone.getItem(PIECES_KEY)
      .then((copy) => copy && setPieces(JSON.parse(copy)))
      .catch(() => {})
      .then(reload)
      .then(deleteOldRemovals)
      .catch(() => {});
    // A piece she was still checking when the app closed, or when she had to sign in again.
    phone.getItem(DRAFT_KEY).then((saved) => {
      if (!saved) return;
      setDraft(JSON.parse(saved));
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
    try {
      await savePiece(userId, draft);
    } catch {
      setSaving('failed');
      return;
    }
    setSaving('idle');
    setStep({ at: 'saved', piece: draft });
    keep(null);
    void reload();
  }, [draft, saving, userId, keep, reload]);

  /** Changes a saved piece. True once it is saved. */
  const update = useCallback(async (id: string, changes: Parameters<typeof updatePiece>[1]) => {
    try {
      await updatePiece(id, changes);
    } catch {
      setNotice("That isn't saved. Check your internet and try again.");
      return false;
    }
    await reload();
    return true;
  }, [reload]);

  const open = useCallback((id: string) => {
    setRemoved(null);
    setNotice('');
    setStep({ at: 'piece', id });
  }, []);
  const fix = useCallback((id: string) => {
    setSaving('idle');
    setStep({ at: 'fix', id });
  }, []);
  const saveFix = useCallback(async (id: string, { kind, colour, dressiness, moods }: Draft) => {
    setSaving('busy');
    const saved = await update(id, { kind: kind!, main_colour: colour!, dressiness, occasions: moods });
    setSaving(saved ? 'idle' : 'failed');
    if (saved) open(id);
  }, [update, open]);
  const remove = useCallback(async (piece: Piece) => {
    if (!(await update(piece.id, { removed_at: new Date().toISOString() }))) return;
    setRemoved(piece);
    setStep({ at: 'closet' });
  }, [update]);
  const undoRemove = useCallback(async () => {
    if (removed && (await update(removed.id, { removed_at: null }))) setRemoved(null);
  }, [removed, update]);

  /** Throws the photo away and starts again. */
  const retake = useCallback(() => {
    keep(null);
    openCamera();
  }, [keep, openCamera]);
  /** Back to the closet. A piece she was checking waits there. */
  const leave = useCallback(() => setStep({ at: 'closet' }), []);
  const check = useCallback(() => setStep({ at: 'check' }), []);

  useEffect(() => {
    if (step.at === 'closet') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (step.at === 'problem') retake();
      else if (step.at === 'fix' && saving !== 'busy') open(step.id);
      else if (step.at !== 'scanning' && saving !== 'busy') leave();
      return true;
    });
    return () => back.remove();
  }, [step, saving, retake, open, leave]);

  return {
    pieces, step, draft, saving, notice, removed,
    openCamera, read, change: keep, check, save, retake, leave, open, update, fix, saveFix, remove, undoRemove,
  };
}
