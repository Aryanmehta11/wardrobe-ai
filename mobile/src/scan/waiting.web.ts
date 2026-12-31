// The browser version exists only for tests. It has no folder to keep files in, so the address holds the whole photo.
export async function keepPhoto(uri: string, _userId: string, _id: string): Promise<string> {
  const photo = await (await fetch(uri)).blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(photo);
  });
}

declare global {
  interface Window {
    droppedPhotos?: string[];
  }
}

export function dropPhoto(uri: string) {
  window.droppedPhotos = [...(window.droppedPhotos ?? []), uri];
}

export function clearPicked() {}

export function forgetPhotos() {}
