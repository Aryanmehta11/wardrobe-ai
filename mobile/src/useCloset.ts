import { randomUUID } from 'expo-crypto';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler } from 'react-native';
import { listPieces, savePiece, type Piece } from './closet';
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
  | { at: 'saved'; piece: Draft };

/** Everything between opening the closet and saving a piece. */
export function useCloset(userId: string) {
  // Named after her, because someone else may sign in on this phone when her session ends.
  const DRAFT_KEY = `draft-${userId}`;
  const PIECES_KEY = `pieces-${userId}`;
  const [pieces, setPieces] = useState<Piece[] | null | 'unavailable'>(null);
  const [step, setStep] = useState<Step>({ at: 'closet' });
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState<'idle' | 'busy' | 'failed'>('idle');

  const reload = useCallback(async () => {
    try {
      const latest = await listPieces();
      setPieces(latest);
      await phone.setItem(PIECES_KEY, JSON.stringify(latest));
    } catch {
      setPieces((shown) => shown ?? 'unavailable');
    }
  }, [PIECES_KEY]);

  const keep = useCallback((next: Draft | null) => {
    setDraft(next);
    void (next ? phone.setItem(DRAFT_KEY, JSON.stringify(next)) : phone.removeItem(DRAFT_KEY)).catch(() => {});
  }, [DRAFT_KEY]);

  useEffect(() => {
    // shortcut: the copy's photo links last an hour, so offline photos can be blank; keep the files if that matters.
    phone.getItem(PIECES_KEY)
      .then((copy) => copy && setPieces(JSON.parse(copy)))
      .catch(() => {})
      .then(reload);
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
      else if (step.at !== 'scanning' && saving !== 'busy') leave();
      return true;
    });
    return () => back.remove();
  }, [step.at, saving, retake, leave]);

  return { pieces, step, draft, saving, openCamera, read, change: keep, check, save, retake, leave };
}
