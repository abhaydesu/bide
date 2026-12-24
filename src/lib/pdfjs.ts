// react-pdf brings its own copy of pdf.js and resets the worker's address when it loads, so both go through here.
import { pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export { pdfjs };

const FILES = `/pdfjs/${pdfjs.version}/`;
/**
 * What PDF.js fetches when a file needs it: character maps for Chinese, Japanese and Korean, the fonts every PDF
 * may assume are there, and decoders for some scans. Without them those pages come out blank. See vite.config.ts.
 */
export const PDF_OPTIONS = {
  cMapUrl: `${FILES}cmaps/`,
  cMapPacked: true,
  standardFontDataUrl: `${FILES}standard_fonts/`,
  wasmUrl: `${FILES}wasm/`,
  iccUrl: `${FILES}iccs/`,
};
