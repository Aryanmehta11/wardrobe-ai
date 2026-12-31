import { File, Paths } from 'expo-file-system';
import { Album, Asset, requestPermissionsAsync } from 'expo-media-library';
import { Platform } from 'react-native';

const ALBUM = 'Wardrobe AI';

/** File names this app already put in the gallery, or null when she doesn't allow it. */
export async function namesInGallery(): Promise<string[] | null> {
  // From Android 11 an app may add photos, and see the ones it added, without asking.
  if (Number(Platform.Version) < 30 && !(await requestPermissionsAsync(true)).granted) return null;
  const album = await Album.get(ALBUM);
  const names = album ? await Promise.all((await album.getAssets()).map((asset) => asset.getFilename())) : [];
  // After reinstalling, Android adds (1) to a name that an older copy still has.
  return names.map((name) => name.replace(/ \(\d+\)(?=\.\w+$)/, ''));
}

export async function addToGallery(url: string, name: string) {
  const file = new File(Paths.cache, name);
  try {
    await File.downloadFileAsync(url, file, { idempotent: true });
    const album = await Album.get(ALBUM);
    if (album) await Asset.create(file.uri, album);
    else await Album.create(ALBUM, [file.uri]);
  } finally {
    if (file.exists) file.delete();
  }
}
