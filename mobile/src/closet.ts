import { KINDS, type Colour, type Kind } from './matching/catalog';
import { moodsFor, ORDER, type DislikedPair, type Piece as RulesPiece, type SavedOutfit } from './matching/suggest';
import { correctionsOf, type Draft } from './scan/draft';
import { supabase } from './supabase';

/** What the matching rules know about a piece, and its photo. */
export interface Piece extends RulesPiece {
  /** Where the photo is kept, and an address for it that works for an hour. */
  photoPath: string | null;
  photo: string | null;
}

/** An idea to buy that she wants to find again. */
export interface Wish {
  kind: Kind;
  colour: Colour;
  /** The piece it was first suggested for. */
  matchedId: string | null;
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
    .select('id, kind, main_colour, accent_colour, pattern, dressiness, occasions, is_favourite, fits_now, needs_check, photo_path')
    .is('removed_at', null)
    .order('created_at', { ascending: false });
  if (error) throw error;
  const paths = data.flatMap(({ photo_path }) => photo_path ?? []);
  const signed = paths.length ? await supabase.storage.from(PHOTOS).createSignedUrls(paths, HOUR) : { data: [], error: null };
  if (signed.error) throw signed.error;
  const addresses = new Map(signed.data.map(({ path, signedUrl }) => [path, signedUrl]));
  return data.map(({ id, kind, main_colour, accent_colour, pattern, dressiness, occasions, is_favourite, fits_now, needs_check, photo_path }) => ({
    id, kind, colour: main_colour, accents: accent_colour ? [accent_colour] : [], patterned: pattern === 'patterned', dressiness, moods: occasions,
    favourite: is_favourite, fitsNow: fits_now, needsCheck: needs_check,
    // A file that is gone has no address, so the piece is drawn instead.
    photoPath: addresses.get(photo_path) ? photo_path : null, photo: addresses.get(photo_path) ?? null,
  }));
}

export async function updatePiece(
  id: string,
  changes: { is_favourite?: boolean; fits_now?: boolean; removed_at?: string | null },
) {
  const { error } = await supabase.from('items').update(changes).eq('id', id);
  if (error) throw error;
}

/** Notes where she corrected the scanner. It only helps us improve it, so nothing waits for this. */
async function noteCorrections(draft: Draft) {
  const rows = correctionsOf(draft).map((row) => ({ ...row, item_id: draft.id }));
  if (rows.length) await supabase.from('scan_corrections').upsert(rows, { onConflict: 'user_id,item_id,field' });
}

/** Saves her answers from the Fix screen. `scanned` means the draft still holds the scanner's own guesses. */
export async function fixPiece(piece: Piece, draft: Draft, scanned: boolean): Promise<Piece> {
  const { kind, colour, patterned, accent, dressiness, moods } = draft;
  const forget = kind === 'swimwear' && piece.photoPath;
  if (forget) await removePhoto(forget);
  const changes = { kind, main_colour: colour, ...patternOf(draft), dressiness, occasions: moods, needs_check: false, ...(forget && { photo_path: null }) };
  const { error } = await supabase.from('items').update(changes).eq('id', piece.id);
  if (error) throw error;
  if (scanned) void noteCorrections(draft).catch(() => {});
  return {
    ...piece, kind: kind!, colour: colour!, accents: patterned && accent ? [accent] : [], patterned, dressiness, moods, needsCheck: false,
    ...(forget && { photoPath: null, photo: null }),
  };
}

/** Swimwear photos go before the piece is saved, so nothing is called saved while its photo is still online. */
async function removePhoto(path: string) {
  const { error } = await supabase.storage.from(PHOTOS).remove([path]);
  if (error) throw error;
}

/** Notes a scan that led to no piece. It only helps us improve the scanner, so nothing waits for this. */
export function noteScan(result: 'failed' | 'retaken', seconds: number, reason?: string) {
  void supabase.from('scan_log').insert({ result, seconds, reason }).then(() => {}, () => {});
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

/** Outfits she saved, newest first. */
export async function listOutfits(): Promise<SavedOutfit[]> {
  const { data, error } = await supabase
    .from('outfits')
    .select('id, name, occasion, made_by, is_favourite, outfit_items(item_id, slot), worn_log(worn_on)')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(({ id, name, occasion, made_by, is_favourite, outfit_items, worn_log }) => ({
    id, name, mood: occasion, byHer: made_by === 'her', favourite: is_favourite,
    pieces: outfit_items.sort((x, y) => ORDER.indexOf(x.slot) - ORDER.indexOf(y.slot)).map(({ item_id }) => item_id),
    worn: worn_log.map(({ worn_on }) => worn_on).sort().reverse(),
  }));
}

/** Saves an outfit and its pieces together, or not at all. Safe to repeat. */
export async function saveOutfit({ id, name, mood, byHer }: SavedOutfit, pieces: Piece[]) {
  const p_items = pieces.map((p) => ({ item_id: p.id, slot: KINDS[p.kind].area }));
  const { error } = await supabase.rpc('save_outfit', { p_id: id, p_name: name, p_occasion: mood, p_made_by: byHer ? 'her' : 'app', p_items });
  if (error) throw error;
}

export async function updateOutfits(ids: string[], changes: { is_favourite?: boolean; made_by?: 'app' }) {
  const { error } = await supabase.from('outfits').update(changes).in('id', ids);
  if (error) throw error;
}

/** Notes that she wore an outfit on a day. The same day twice counts once. */
export async function wearOutfit({ id, mood }: SavedOutfit, day: string) {
  const row = { outfit_id: id, worn_on: day, occasion: mood };
  const { error } = await supabase.from('worn_log').upsert(row, { onConflict: 'outfit_id,worn_on', ignoreDuplicates: true });
  if (error) throw error;
}

export async function deleteOutfit(id: string) {
  const { error } = await supabase.from('outfits').delete().eq('id', id);
  if (error) throw error;
}

/** Her wishlist, newest first. */
export async function listWishes(): Promise<Wish[]> {
  const { data, error } = await supabase.from('wishlist').select('kind, colour, matched_item_id').order('created_at', { ascending: false });
  if (error) throw error;
  return data.map(({ kind, colour, matched_item_id }) => ({ kind, colour, matchedId: matched_item_id }));
}

/** Keeps an idea. The same one from another piece counts once. */
export async function saveWish({ kind, colour, matchedId }: Wish) {
  const row = { kind, colour, matched_item_id: matchedId };
  const { error } = await supabase.from('wishlist').upsert(row, { onConflict: 'user_id,kind,colour', ignoreDuplicates: true });
  if (error) throw error;
}

export async function deleteWish({ kind, colour }: Wish) {
  const { error } = await supabase.from('wishlist').delete().eq('kind', kind).eq('colour', colour);
  if (error) throw error;
}

/** Deletes every photo in her folder, including any that no piece points to. `onStart` runs just before the first one goes. */
export async function deletePhotos(userId: string, onStart: () => void) {
  // Without a session the folder would look empty, and her photos would be left behind.
  if (!(await supabase.auth.getSession()).data.session) throw new Error('Not signed in');
  const photos = supabase.storage.from(PHOTOS);
  for (;;) {
    const { data, error } = await photos.list(userId, { limit: 100 });
    if (error) throw error;
    if (!data.length) return;
    onStart();
    const gone = await photos.remove(data.map(({ name }) => `${userId}/${name}`));
    if (gone.error) throw gone.error;
    if (!gone.data.length) throw new Error('The photos were not deleted'); // or this would go on forever
  }
}

/** Deletes her sign-in and everything she saved. Photos go first: afterwards nobody may open her folder. */
export async function deleteMyAccount() {
  const { error } = await supabase.rpc('delete_my_account');
  // P0001 is our own "nobody is signed in": an earlier try worked, but its answer never arrived.
  if (error && error.code !== 'P0001') throw error;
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

async function upload(path: string, cutout: string) {
  const bytes = Uint8Array.from(atob(cutout.split(',')[1]), (c) => c.charCodeAt(0));
  const { error } = await supabase.storage.from(PHOTOS).upload(path, bytes.buffer, { contentType: 'image/webp', upsert: true });
  if (error) throw error;
}

/** Gives a saved piece a new photo at a new address. The old photo goes only once the piece points to the new one. */
export async function replacePhoto({ id, photoPath }: Piece, path: string, cutout: string) {
  await upload(path, cutout);
  const { error } = await supabase.from('items').update({ photo_path: path }).eq('id', id);
  if (error) throw error;
  if (photoPath && photoPath !== path) await supabase.storage.from(PHOTOS).remove([photoPath]);
}

/** Safe to repeat: after a dropped connection, a second try overwrites the first instead of adding a copy. */
export async function savePiece(userId: string, draft: Draft, needsCheck = false): Promise<Piece> {
  const { id, kind, colour, patterned, accent, kinds, dressiness, moods, seconds } = draft;
  const cutout = kind === 'swimwear' ? null : draft.cutout; // private: noted by name and colour only
  const path = `${userId}/${id}.webp`;
  const photo_path = cutout && path;
  if (cutout) await upload(path, cutout);
  else if (draft.cutout) await removePhoto(path); // an earlier try may have sent it, before she chose Swimwear
  const { error } = await supabase.from('items').upsert({ id, kind, main_colour: colour, ...patternOf(draft), dressiness, occasions: moods, photo_path, needs_check: needsCheck });
  if (error) throw error;

  // These only help us improve the scanner, so the piece counts as saved without them.
  void Promise.all([
    noteCorrections(draft),
    supabase.from('scan_log').upsert({ id, result: kinds.length ? 'saved' : 'by hand', seconds }, { ignoreDuplicates: true }),
  ]).catch(() => {});
  return {
    id, kind: kind!, colour: colour!, accents: patterned && accent ? [accent] : [], patterned, dressiness, moods,
    favourite: false, fitsNow: true, needsCheck, photoPath: photo_path, photo: cutout,
  };
}
