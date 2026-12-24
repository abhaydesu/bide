/** A small PDF with one line of real text for each entry, so tests don't depend on files from elsewhere. */
export function makePdf(pages: string[][], title = 'Field Notes'): Buffer {
  const objects: string[] = [];
  const add = (body: string) => objects.push(body);
  const kids = pages.map((_, i) => `${4 + i * 2} 0 R`).join(' ');
  add('<< /Type /Catalog /Pages 2 0 R >>');
  add(`<< /Type /Pages /Count ${pages.length} /Kids [${kids}] >>`);
  add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
  pages.forEach((lines, i) => {
    add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Contents ${5 + i * 2} 0 R /Resources << /Font << /F1 3 0 R >> >> >>`);
    const text = `BT /F1 16 Tf 24 TL 50 520 Td ${lines.map(l => `(${l}) Tj T*`).join(' ')} ET`;
    add(`<< /Length ${text.length} >>\nstream\n${text}\nendstream`);
  });
  add(`<< /Title (${title}) /Author (Ada Finch) >>`);

  return assemble(objects, `/Info ${objects.length} 0 R`);
}

/** Numbers the objects and writes down where each one is, which is most of what a PDF is. The first is the catalog. */
function assemble(objects: string[], more = ''): Buffer {
  let out = '%PDF-1.4\n';
  const offsets = objects.map((body, i) => {
    const at = out.length;
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
    return at;
  });
  const xref = out.length;
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R ${more} >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(out, 'latin1');
}

const onePage = (contents: string, resources: string, ...rest: string[]) => assemble([
  '<< /Type /Catalog /Pages 2 0 R >>',
  '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
  `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 595] /Contents 4 0 R /Resources << ${resources} >> >>`,
  `<< /Length ${contents.length} >>\nstream\n${contents}\nendstream`,
  ...rest,
]);

/** Japanese, with no font of its own, as many older Japanese PDFs are. "あいうえお" in Shift JIS. */
export const japanesePdf = () => onePage(
  'BT /F1 48 Tf 50 400 Td <82A082A282A482A682A8> Tj ET', '/Font << /F1 5 0 R >>',
  '<< /Type /Font /Subtype /Type0 /BaseFont /MS-Gothic /Encoding /90ms-RKSJ-H /DescendantFonts [6 0 R] >>',
  '<< /Type /Font /Subtype /CIDFontType2 /BaseFont /MS-Gothic /CIDSystemInfo << /Registry (Adobe) /Ordering (Japan1) /Supplement 2 >> /FontDescriptor 7 0 R /DW 1000 >>',
  '<< /Type /FontDescriptor /FontName /MS-Gothic /Flags 4 /FontBBox [0 -137 1000 859] /ItalicAngle 0 /Ascent 859 /Descent -137 /CapHeight 859 /StemV 80 >>',
);

/** A checkerboard, 32 pixels wide, in the format many scanned books use. */
const JPEG_2000 = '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';

export function scannedPdf() {
  const image = Buffer.from(JPEG_2000, 'base64').toString('latin1');
  return onePage(
    'q 320 0 0 320 50 150 cm /Im1 Do Q', '/XObject << /Im1 5 0 R >>',
    `<< /Type /XObject /Subtype /Image /Width 32 /Height 32 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /JPXDecode /Length ${image.length} >>\nstream\n${image}\nendstream`,
  );
}
