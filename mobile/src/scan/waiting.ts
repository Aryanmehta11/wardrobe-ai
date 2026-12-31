import { Directory, File, Paths } from 'expo-file-system';

const FOLDER = 'waiting';

/** Moves a picked photo out of the cache, which Android may empty at any time. Answers with its new address. */
export async function keepPhoto(uri: string, userId: string, id: string): Promise<string> {
  const folder = new Directory(Paths.document, FOLDER, userId);
  folder.create({ intermediates: true, idempotent: true });
  const photo = new File(uri);
  await photo.move(new File(folder, id));
  return photo.uri;
}

export function dropPhoto(uri: string) {
  const photo = new File(uri);
  if (photo.exists) photo.delete();
}

/** Deletes everyone's waiting photos, for signing out. */
export function forgetPhotos() {
  const folder = new Directory(Paths.document, FOLDER);
  if (folder.exists) folder.delete();
}
