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
  try {
    const photo = new File(uri);
    if (photo.exists) photo.delete();
  } catch {
    // The leftovers go at the next start, or when she signs out.
  }
}

function clear(...folders: Directory[]) {
  for (const folder of folders) if (folder.exists) folder.delete();
}

/** Deletes photos the camera and the gallery left behind, such as when the app closed during a scan. */
export const clearPicked = () => clear(new Directory(Paths.cache, 'Camera'), new Directory(Paths.cache, 'ImagePicker'));

/** Deletes every photo on this phone, for signing out. */
export function forgetPhotos() {
  clear(new Directory(Paths.document, FOLDER));
  clearPicked();
}
