import type { Colour, Kind } from './matching/catalog';
import { correctionsOf, type Draft } from './scan/draft';
import { supabase } from './supabase';

export interface Piece {
  id: string;
  kind: Kind;
  colour: Colour;
  photo: string | null;
}

const PHOTOS = 'clothes';
const HOUR = 3600;

/** Her clothes, newest first. */
export async function listPieces(): Promise<Piece[]> {
  const { data, error } = await supabase
    .from('items')
    .select('id, kind, main_colour, photo_path')
    .is('removed_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const paths = data.flatMap(({ photo_path }) => photo_path ?? []);
  const signed = paths.length ? await supabase.storage.from(PHOTOS).createSignedUrls(paths, HOUR) : { data: [], error: null };
  if (signed.error) throw signed.error;
  const addresses = new Map(signed.data.map(({ path, signedUrl }) => [path, signedUrl]));
  return data.map(({ id, kind, main_colour, photo_path }) => ({ id, kind, colour: main_colour, photo: addresses.get(photo_path) ?? null }));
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
