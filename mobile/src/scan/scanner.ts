import { AlphaType, BlendMode, ColorType, FilterMode, ImageFormat, MipmapMode, Skia, type SkImage, type SkRect } from '@shopify/react-native-skia';
import { Asset } from 'expo-asset';
import { InferenceSession, Tensor } from 'onnxruntime-react-native';
import { guess } from './guess';
import type { Scan } from './result';
import words from './words.json';

/** The saved picture's longest side. Big enough for a phone screen, small enough for free storage. */
const PHOTO_SIZE = 1024;

/** Average brightness, 0 to 255, below which colours can't be told apart. */
const TOO_DARK = 40;

let models: Promise<{ names: InferenceSession; cutout: InferenceSession }> | null = null;

async function open(model: number) {
  const asset = await Asset.fromModule(model).downloadAsync();
  if (!asset.localUri) throw new Error('A scanning model is missing');
  // Stronger settings fail on the names model in this version of the engine.
  return InferenceSession.create(asset.localUri.replace('file://', ''), { graphOptimizationLevel: 'basic' });
}

/** Loads both models once. After a failure the next call tries again. */
export function loadScanner() {
  models ??= (async () => ({
    names: await open(require('../../assets/models/names.onnx')),
    cutout: await open(require('../../assets/models/cutout.onnx')),
  }))().catch((error) => {
    models = null;
    throw error;
  });
  return models;
}

const whole = (image: SkImage) => Skia.XYWHRect(0, 0, image.width(), image.height());

/** Draws on a fresh canvas and hands back the picture, so nothing here touches the screen. */
function draw(width: number, height: number, paint: (canvas: ReturnType<NonNullable<ReturnType<typeof Skia.Surface.Make>>['getCanvas']>) => void) {
  const surface = Skia.Surface.Make(width, height);
  if (!surface) throw new Error('No memory for a picture');
  paint(surface.getCanvas());
  surface.flush();
  return surface.makeImageSnapshot();
}

const fit = (image: SkImage, width: number, height: number, into: SkRect, background?: string) =>
  draw(width, height, (canvas) => {
    if (background) canvas.drawColor(Skia.Color(background));
    canvas.drawImageRectOptions(image, whole(image), into, FilterMode.Linear, MipmapMode.Linear);
  });

function pixels(image: SkImage) {
  const info = { width: image.width(), height: image.height(), colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };
  const read = image.readPixels(0, 0, info);
  if (!read) throw new Error('The picture could not be read');
  return read as Uint8Array;
}

/** Pixels in the order the models were trained on: all red, then all green, then all blue. */
function toTensor(image: SkImage, scale: number, mean: readonly number[], spread: readonly number[]) {
  const rgba = pixels(image);
  const size = image.width() * image.height();
  const values = new Float32Array(size * 3);
  for (let c = 0; c < 3; c++) for (let i = 0; i < size; i++) values[c * size + i] = (rgba[i * 4 + c] / scale - mean[c]) / spread[c];
  return new Tensor('float32', values, [1, 3, image.height(), image.width()]);
}

async function nameIt(photo: SkImage, model: InferenceSession) {
  const side = 224;
  const scale = side / Math.max(photo.width(), photo.height());
  const [w, h] = [photo.width() * scale, photo.height() * scale];
  const square = fit(photo, side, side, Skia.XYWHRect((side - w) / 2, (side - h) / 2, w, h), 'white');
  const half = [0.5, 0.5, 0.5];
  const { image_embeds } = await model.run({ pixel_values: toTensor(square, 255, half, half) });
  return guess(image_embeds.data as Float32Array, words);
}

async function cutOut(photo: SkImage, model: InferenceSession): Promise<string | null> {
  const side = 320;
  const small = fit(photo, side, side, Skia.XYWHRect(0, 0, side, side));
  const brightest = pixels(small).reduce((max, v, i) => (i % 4 < 3 && v > max ? v : max), 1);
  const input = toTensor(small, brightest, [0.485, 0.456, 0.406], [0.229, 0.224, 0.225]);
  const [name] = model.outputNames; // the first of its seven answers is the finished one
  const { [name]: answer } = await model.run({ [model.inputNames[0]]: input }, [name]);
  const mask = answer.data as Float32Array;

  let [low, high] = [Infinity, -Infinity];
  for (const v of mask) [low, high] = [Math.min(low, v), Math.max(high, v)];
  const rgba = new Uint8Array(mask.length * 4).fill(255);
  let [left, top, right, bottom] = [side, side, -1, -1];
  for (let i = 0; i < mask.length; i++) {
    const alpha = ((mask[i] - low) / (high - low || 1)) * 255;
    rgba[i * 4 + 3] = alpha;
    if (alpha <= 40) continue;
    const [x, y] = [i % side, Math.floor(i / side)];
    [left, top, right, bottom] = [Math.min(left, x), Math.min(top, y), Math.max(right, x), Math.max(bottom, y)];
  }
  if (right < 0) return null;

  const info = { width: side, height: side, colorType: ColorType.RGBA_8888, alphaType: AlphaType.Unpremul };
  const shape = Skia.Image.MakeImage(info, Skia.Data.fromBytes(rgba), side * 4);
  if (!shape) throw new Error('The cut-out could not be made');
  const [scaleX, scaleY] = [photo.width() / side, photo.height() / side];
  const width = Math.round((right - left + 1) * scaleX);
  const height = Math.round((bottom - top + 1) * scaleY);
  const place = Skia.XYWHRect(-left * scaleX, -top * scaleY, photo.width(), photo.height());
  const keepInside = Skia.Paint();
  keepInside.setBlendMode(BlendMode.DstIn);
  const garment = draw(width, height, (canvas) => {
    canvas.drawImageRectOptions(photo, whole(photo), place, FilterMode.Linear, MipmapMode.None);
    canvas.drawImageRectOptions(shape, whole(shape), place, FilterMode.Linear, MipmapMode.None, keepInside);
  });
  return `data:image/webp;base64,${garment.encodeToBase64(ImageFormat.WEBP, 85)}`;
}

/** Looks at one photo, entirely on the phone. */
export async function scan(uri: string): Promise<Scan> {
  const { names, cutout } = await loadScanner();
  const original = Skia.Image.MakeImageFromEncoded(await Skia.Data.fromURI(uri));
  if (!original) throw new Error('This file is not a photo');
  const scale = Math.min(1, PHOTO_SIZE / Math.max(original.width(), original.height()));
  const [width, height] = [Math.round(original.width() * scale), Math.round(original.height() * scale)];
  const photo = fit(original.makeNonTextureImage() ?? original, width, height, Skia.XYWHRect(0, 0, width, height));
  original.dispose();
  const { clothing, kinds, colours, sure } = await nameIt(photo, names);
  const seen = pixels(fit(photo, 32, 32, Skia.XYWHRect(0, 0, 32, 32)));
  const brightness = seen.reduce((sum, v, i) => (i % 4 < 3 ? sum + v : sum), 0) / (32 * 32 * 3);
  const picture = await cutOut(photo, cutout);
  const problem = brightness < TOO_DARK ? 'dark' : !clothing || !picture ? 'nothing' : null;
  return { problem, kinds, colours, sure, cutout: picture };
}
