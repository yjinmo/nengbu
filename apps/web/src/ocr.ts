/**
 * 조리법 사진 글자 읽기 (Tesseract.js, 한국어).
 * 필요할 때만 불러와서 앱 첫 화면은 무거워지지 않는다.
 * 엔진과 한국어 데이터는 같은 사이트의 ocr/ 폴더에서 받는다 (scripts/copy-ocr.mjs).
 */
export async function readTextFromPhotos(
  blobs: Blob[],
  onProgress?: (ratio: number) => void,
): Promise<string> {
  const { createWorker, OEM } = await import('tesseract.js');
  const base = new URL('ocr/', document.baseURI).href;
  let index = 0;
  const worker = await createWorker('kor', OEM.LSTM_ONLY, {
    workerPath: `${base}worker.min.js`,
    corePath: base,
    langPath: base,
    gzip: true,
    workerBlobURL: false,
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) onProgress((index + m.progress) / blobs.length);
    },
  });
  try {
    const texts: string[] = [];
    for (; index < blobs.length; index++) {
      const { data } = await worker.recognize(blobs[index]!);
      texts.push(tidy(data.text));
    }
    onProgress?.(1);
    return texts.filter(Boolean).join('\n\n');
  } finally {
    await worker.terminate();
  }
}

/** 한글 글자 사이에 끼는 빈칸과 빈 줄을 정리한다 */
export function tidy(text: string): string {
  return text
    .split('\n')
    .map((line) =>
      line
        .replace(/([가-힣])\s(?=[가-힣]\s[가-힣])/g, '$1')
        .replace(/\s{2,}/g, ' ')
        .trim(),
    )
    .filter((line, i, all) => line || (i > 0 && all[i - 1]))
    .join('\n')
    .trim();
}
