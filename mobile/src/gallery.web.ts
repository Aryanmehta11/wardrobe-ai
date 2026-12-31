// The browser version exists only for tests, so its gallery is a list of file names a test can read.
declare global {
  interface Window {
    testGallery?: string[] | 'refused';
  }
}

export async function namesInGallery(): Promise<string[] | null> {
  window.testGallery ??= [];
  return window.testGallery === 'refused' ? null : [...window.testGallery];
}

export async function addToGallery(url: string, name: string) {
  if (!(await fetch(url)).ok) throw new Error('The photo could not be downloaded');
  (window.testGallery as string[]).push(name);
}
