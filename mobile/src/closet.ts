import type { Colour, Dressiness, Kind, Mood } from './matching/catalog';
import { moodsFor, type DislikedPair, type Piece as RulesPiece } from './matching/suggest';
import { correctionsOf, type Draft } from './scan/draft';
import { supabase } from './supabase';

/** What the matching rules know about a piece, and its photo. */
export interface Piece extends RulesPiece {
  /** Where the photo is kept, and an address for it that works for an hour. */
  photoPath: string | null;
  photo: string | null;
}

const PHOTOS = 'clothes';
const HOUR = 3600;
const DAYS_TO_KEEP_REMOVED = 30;

/** Swimwear and other pieces kept only as a record, or that don't fit right now, are never suggested. */
export const canMatch = (piece: Piece) => piece.fitsNow && moodsFor(piece).length > 0;

const patternOf = ({ patterned, accent }: Pick<Draft, 'patterned' | 'accent'>) =>
  ({ pattern: patterned ? 'patterned' : 'plain', accent_colour: patterned ? accent : null });

/** Her clothes, newest first. */
export async function listPieces(): Promise<Piece[]> {
  const { data, error } = await supabase
    .from('items')
    .select('id, kind, main_colour, accent_colour, pattern, dressiness, occasions, is_favourite, fits_now, photo_path')
    .is('removed_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const paths = data.flatMap(({ photo_path }) => photo_path ?? []);
  const signed = paths.length ? await supabase.storage.from(PHOTOS).createSignedUrls(paths, HOUR) : { data: [], error: null };
  if (signed.error) throw signed.error;
  const addresses = new Map(signed.data.map(({ path, signedUrl }) => [path, signedUrl]));
  return data.map(({ id, kind, main_colour, accent_colour, pattern, dressiness, occasions, is_favourite, fits_now, photo_path }) => ({
    id, kind, colour: main_colour, accents: accent_colour ? [accent_colour] : [], patterned: pattern === 'patterned', dressiness, moods: occasions,
    favourite: is_favourite, fitsNow: fits_now, photoPath: photo_path, photo: addresses.get(photo_path) ?? null,
  }));
}

export async function updatePiece(
  id: string,
  changes: { is_favourite?: boolean; fits_now?: boolean; removed_at?: string | null },
) {
  const { error } = await supabase.from('items').update(changes).eq('id', id);
  if (error) throw error;
}

/** Saves her answers from the Fix screen. */
export async function fixPiece({ id, photoPath }: Piece, draft: Draft) {
  const { kind, colour, dressiness, moods } = draft;
  const forget = kind === 'swimwear' && photoPath;
  const changes = { kind, main_colour: colour, ...patternOf(draft), dressiness, occasions: moods, ...(forget && { photo_path: null }) };
  const { error } = await supabase.from('items').update(changes).eq('id', id);
  if (error) throw error;
  if (forget) await supabase.storage.from(PHOTOS).remove([forget]);
}

/** The pairs she said "Not for me" to, each for one mood. */
export async function listDisliked(): Promise<DislikedPair[]> {
  const { data, error } = await supabase.from('disliked_pairs').select('item_a, item_b, occasion');
  if (error) throw error;
  return data.map(({ item_a, item_b, occasion }) => ({ a: item_a, b: item_b, mood: occasion }));
}

export async function saveDisliked({ a, b, mood }: DislikedPair) {
  const [item_a, item_b] = [a, b].sort(); // the table keeps each pair one way round, so it can't be there twice
  const row = { item_a, item_b, occasion: mood };
  const { error } = await supabase.from('disliked_pairs').upsert(row, { onConflict: 'user_id,item_a,item_b,occasion', ignoreDuplicates: true });
  if (error) throw error;
}

/** Removed pieces can come back for 30 days; after that they and their photos are deleted for good. */
export async function deleteOldRemovals() {
  const limit = new Date(Date.now() - DAYS_TO_KEEP_REMOVED * 24 * HOUR * 1000).toISOString();
  const { data } = await supabase.from('items').select('id, photo_path').lt('removed_at', limit);
  if (!data?.length) return;
  const paths = data.flatMap(({ photo_path }) => photo_path ?? []);
  // Photos first: once the piece is gone, nothing would remember where its photo is.
  if (paths.length && (await supabase.storage.from(PHOTOS).remove(paths)).error) return;
  await supabase.from('items').delete().in('id', data.map(({ id }) => id));
}

/** Safe to repeat: after a dropped connection, a second try overwrites the first instead of adding a copy. */
export async function savePiece(userId: string, draft: Draft): Promise<Piece> {
  const { id, kind, colour, patterned, accent, kinds, dressiness, moods, seconds } = draft;
  const cutout = kind === 'swimwear' ? null : draft.cutout; // private: noted by name and colour only
  let photo_path: string | null = null;
  if (cutout) {
    photo_path = `${userId}/${id}.webp`;
    const bytes = Uint8Array.from(atob(cutout.split(',')[1]), (c) => c.charCodeAt(0));
    const { error } = await supabase.storage.from(PHOTOS).upload(photo_path, bytes.buffer, { contentType: 'image/webp', upsert: true });
    if (error) throw error;
  }
  const { error } = await supabase.from('items').upsert({ id, kind, main_colour: colour, ...patternOf(draft), dressiness, occasions: moods, photo_path });
  if (error) throw error;

  // These only help us improve the scanner, so the piece counts as saved without them.
  const corrections = correctionsOf(draft).map((row) => ({ ...row, item_id: id }));
  void Promise.all([
    corrections.length ? supabase.from('scan_corrections').upsert(corrections, { onConflict: 'user_id,item_id,field' }) : null,
    supabase.from('scan_log').upsert({ id, result: kinds.length ? 'saved' : 'by hand', seconds }, { ignoreDuplicates: true }),
  ]).catch(() => {});
  return {
    id, kind: kind!, colour: colour!, accents: patterned && accent ? [accent] : [], patterned, dressiness, moods,
    favourite: false, fitsNow: true, photoPath: photo_path, photo: cutout,
  };
}
