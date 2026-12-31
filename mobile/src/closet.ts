import type { Colour, Dressiness, Kind, Mood } from './matching/catalog';
import { correctionsOf, type Draft } from './scan/draft';
import { supabase } from './supabase';

export interface Piece {
  id: string;
  kind: Kind;
  colour: Colour;
  dressiness: Dressiness;
  moods: Mood[];
  favourite: boolean;
  /** Where the photo is kept, and an address for it that works for an hour. */
  photoPath: string | null;
  photo: string | null;
}

const PHOTOS = 'clothes';
const HOUR = 3600;
const DAYS_TO_KEEP_REMOVED = 30;

/** Her clothes, newest first. */
export async function listPieces(): Promise<Piece[]> {
  const { data, error } = await supabase
    .from('items')
    .select('id, kind, main_colour, dressiness, occasions, is_favourite, photo_path')
    .is('removed_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const paths = data.flatMap(({ photo_path }) => photo_path ?? []);
  const signed = paths.length ? await supabase.storage.from(PHOTOS).createSignedUrls(paths, HOUR) : { data: [], error: null };
  if (signed.error) throw signed.error;
  const addresses = new Map(signed.data.map(({ path, signedUrl }) => [path, signedUrl]));
  return data.map(({ id, kind, main_colour, dressiness, occasions, is_favourite, photo_path }) => ({
    id, kind, colour: main_colour, dressiness, moods: occasions, favourite: is_favourite, photoPath: photo_path, photo: addresses.get(photo_path) ?? null,
  }));
}

export async function updatePiece(
  id: string,
  changes: { kind?: Kind; main_colour?: Colour; dressiness?: Dressiness; occasions?: Mood[]; is_favourite?: boolean; removed_at?: string | null },
) {
  const { error } = await supabase.from('items').update(changes).eq('id', id);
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
export async function savePiece(userId: string, draft: Draft) {
  const { id, kind, colour, cutout, kinds, dressiness, moods, seconds } = draft;
  let photo_path: string | null = null;
  if (cutout) {
    photo_path = `${userId}/${id}.webp`;
    const bytes = Uint8Array.from(atob(cutout.split(',')[1]), (c) => c.charCodeAt(0));
    const { error } = await supabase.storage.from(PHOTOS).upload(photo_path, bytes.buffer, { contentType: 'image/webp', upsert: true });
    if (error) throw error;
  }
  const { error } = await supabase.from('items').upsert({ id, kind, main_colour: colour, dressiness, occasions: moods, photo_path });
  if (error) throw error;

  // These only help us improve the scanner, so the piece counts as saved without them.
  const corrections = correctionsOf(draft).map((row) => ({ ...row, item_id: id }));
  void Promise.all([
    corrections.length ? supabase.from('scan_corrections').upsert(corrections, { onConflict: 'user_id,item_id,field' }) : null,
    supabase.from('scan_log').upsert({ id, result: kinds.length ? 'saved' : 'by hand', seconds }, { ignoreDuplicates: true }),
  ]).catch(() => {});
}
