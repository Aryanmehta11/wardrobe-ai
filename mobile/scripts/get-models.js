// Downloads the two scanning models, which are too big to keep in the repository, and checks each one.
const { createHash } = require('node:crypto');
const { existsSync, mkdirSync, readFileSync, writeFileSync } = require('node:fs');
const { join } = require('node:path');

const MODELS = [
  {
    // Marqo FashionSigLIP, the half that reads pictures. Apache 2.0.
    file: 'names.onnx',
    url: 'https://huggingface.co/Marqo/marqo-fashionSigLIP/resolve/c56244cc94f92419e8369fa71efdaf403b124ce8/onnx/vision_model_q4f16.onnx',
    sha256: '988c55937d35228f860bcc90742940ec3efe8d00054518249f6c82b66e1b4a7c',
  },
  {
    // U2-Netp, which cuts the garment out. Apache 2.0.
    file: 'cutout.onnx',
    url: 'https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx',
    sha256: '309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8',
  },
];

const folder = join(__dirname, '..', 'assets', 'models');
const isRight = (bytes, sha256) => createHash('sha256').update(bytes).digest('hex') === sha256;

async function main() {
  mkdirSync(folder, { recursive: true });
  for (const { file, url, sha256 } of MODELS) {
    const path = join(folder, file);
    if (existsSync(path) && isRight(readFileSync(path), sha256)) continue;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${file}: the download answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    if (!isRight(bytes, sha256)) throw new Error(`${file}: the download is not the file we tested`);
    writeFileSync(path, bytes);
    console.log(`${file} ready`);
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
