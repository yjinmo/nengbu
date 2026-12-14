// OCR(Tesseract.js)에 필요한 파일을 public/ocr 로 복사한다.
// 외부 CDN 없이 같은 사이트에서 받도록 해서, 처음 한 번 받으면 오프라인에서도 쓸 수 있다.
import { copyFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'ocr');
mkdirSync(out, { recursive: true });

const tess = dirname(require.resolve('tesseract.js/package.json'));
const core = dirname(require.resolve('tesseract.js-core/package.json'));
const kor = dirname(require.resolve('@tesseract.js-data/kor/package.json'));

const files = [
  [join(tess, 'dist', 'worker.min.js'), 'worker.min.js'],
  ...['tesseract-core-lstm', 'tesseract-core-simd-lstm', 'tesseract-core-relaxedsimd-lstm'].map((n) => [
    join(core, `${n}.wasm.js`),
    `${n}.wasm.js`,
  ]),
  [join(kor, '4.0.0_best_int', 'kor.traineddata.gz'), 'kor.traineddata.gz'],
];
for (const [from, name] of files) copyFileSync(from, join(out, name));
console.log(`OCR 파일 ${files.length}개를 public/ocr 에 복사했어요.`);
