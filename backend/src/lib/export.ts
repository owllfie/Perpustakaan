/** Export helpers for report data. Kept dependency-free so Docker builds stay lightweight. */

export function csv(rows: string[][]): string {
  return rows
    .map((row) => row.map((value) => `"${String(value ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/** Excel 2003 XML SpreadsheetML. Excel opens this directly from an .xls attachment. */
export function excelXml(rows: string[][]): string {
  const body = rows
    .map((row, index) => {
      const cells = row
        .map((value) => `<Cell${index === 0 ? ' ss:StyleID="Header"' : ''}><Data ss:Type="String">${escapeXml(value)}</Data></Cell>`)
        .join('');
      return `<Row>${cells}</Row>`;
    })
    .join('');
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<?mso-application progid="Excel.Sheet"?>',
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
    '<Styles><Style ss:ID="Header"><Font ss:Bold="1"/><Interior ss:Color="#DCEAF5" ss:Pattern="Solid"/></Style></Styles>',
    '<Worksheet ss:Name="Laporan"><Table>',
    body,
    '</Table></Worksheet></Workbook>',
  ].join('\n');
}

const pdfReplacements: Record<string, string> = {
  '’': "'",
  '‘': "'",
  '“': '"',
  '”': '"',
  '–': '-',
  '—': '-',
  '…': '...',
  ' ': ' ',
  '≥': '>=',
  '≤': '<=',
  '×': 'x',
};

function pdfText(value: string): string {
  return Array.from(String(value ?? ''))
    .map((character) => pdfReplacements[character] ?? (character.charCodeAt(0) <= 255 ? character : '?'))
    .join('')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

/**
 * Minimal PDF 1.4 writer for tabular reports.
 * Uses built-in Helvetica fonts and ISO-8859-1 (WinAnsi) text, so no PDF package is needed.
 */
export function pdfTable(title: string, rows: string[][]): Buffer {
  const pageWidth = 842;
  const pageHeight = 595;
  const margin = 36;
  const contentWidth = pageWidth - margin * 2;
  const fontSize = 8;
  const leading = 11;
  const padding = 3;
  const headerRow = rows[0] ?? [];
  const columnCount = Math.max(1, ...rows.map((row) => row.length));
  const weights = Array.from({ length: columnCount }, (_, index) => {
    const longest = rows.slice(0, 200).reduce((max, row) => Math.max(max, String(row[index] ?? '').length), 0);
    return Math.max(7, Math.min(55, longest + 2));
  });
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
  const widths = weights.map((weight) => (contentWidth * weight) / totalWeight);
  const safeText = (value: string, width: number) => {
    const maxChars = Math.max(1, Math.floor((width - padding * 2) / (fontSize * 0.52)));
    const text = String(value ?? '');
    return text.length <= maxChars ? text : `${text.slice(0, Math.max(1, maxChars - 3))}...`;
  };
  const drawText = (x: number, y: number, value: string, bold = false) =>
    `BT /${bold ? 'F2' : 'F1'} ${fontSize} Tf 0.12 0.17 0.25 rg ${x.toFixed(1)} ${y.toFixed(1)} Td (${pdfText(value)}) Tj ET`;

  let content: string[] = [];
  const pages: string[] = [];
  let y = pageHeight - margin - 46;

  const startPage = () => {
    if (content.length) pages.push(content.join('\n'));
    const printedAt = new Date().toLocaleString('id-ID');
    content = [
      `BT /F2 14 Tf 0.12 0.17 0.25 rg ${margin} ${pageHeight - margin - 6} Td (${pdfText(title)}) Tj ET`,
      `BT /F1 8 Tf 0.4 0.4 0.4 rg ${margin} ${pageHeight - margin - 21} Td (${pdfText(`Dicetak: ${printedAt}`)}) Tj ET`,
      `0.86 0.90 0.95 rg ${margin} ${pageHeight - margin - 40} ${contentWidth} 14 re f`,
    ];
    y = pageHeight - margin - 54;
    let x = margin;
    headerRow.forEach((value, index) => {
      content.push(drawText(x + padding, y, safeText(value, widths[index]), true));
      x += widths[index];
    });
    content.push('0.78 0.82 0.87 RG 0.5 w');
    content.push(`${margin} ${y - 3} m ${margin + contentWidth} ${y - 3} l S`);
    y -= leading + 2;
  };

  startPage();
  rows.slice(1).forEach((row, rowIndex) => {
    if (y < margin + leading) {
      startPage();
    }
    if (rowIndex % 2 === 1) {
      content.push(`0.97 0.98 0.99 rg ${margin} ${y - 3} ${contentWidth} ${leading} re f`);
    }
    let x = margin;
    for (let index = 0; index < columnCount; index += 1) {
      content.push(drawText(x + padding, y, safeText(row[index] ?? '', widths[index])));
      x += widths[index];
    }
    content.push('0.9 0.9 0.9 RG 0.3 w');
    content.push(`${margin} ${y - 3} m ${margin + contentWidth} ${y - 3} l S`);
    y -= leading;
  });
  pages.push(content.join('\n'));

  const objects: string[] = [];
  const addObject = (body: string) => {
    objects.push(body);
    return objects.length;
  };
  const fontRegular = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const fontBold = addObject('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const pagesId = addObject('');
  const pageIds = pages.map((page) => {
    const streamId = addObject(`<< /Length ${Buffer.byteLength(page, 'latin1')} >>\nstream\n${page}\nendstream`);
    return addObject(`<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 ${fontRegular} 0 R /F2 ${fontBold} 0 R >> >> /Contents ${streamId} 0 R >>`);
  });
  objects[pagesId - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;
  const catalogId = addObject(`<< /Type /Catalog /Pages ${pagesId} 0 R >>`);

  let pdf = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const offsets: number[] = [0];
  objects.forEach((body, index) => {
    offsets.push(Buffer.byteLength(pdf, 'latin1'));
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'latin1');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let index = 1; index <= objects.length; index += 1) {
    pdf += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(pdf, 'latin1');
}
