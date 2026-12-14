export interface CertificatePdfData {
  certificateId: string;
  studentName: string;
  registrationNo: string;
  collegeName: string;
  programmeName: string;
  courseTitle: string;
  batchCode: string;
  institutionName: string;
  signatoryName: string;
  signatoryTitle: string;
  issueDateLabel: string;
  verificationUrl: string;
  attendanceLabel?: string;
}

function pdfEscape(input: string): string {
  return String(input || '')
    .replace(/[^\x20-\x7E]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function centerTextCmd(text: string, y: number, fontSize: number, bold = false): string {
  const clean = pdfEscape(text);
  const avgWidth = fontSize * (bold ? 0.54 : 0.49);
  const approxTextWidth = clean.length * avgWidth;
  const pageWidth = 792;
  const x = Math.max(48, Math.round((pageWidth - approxTextWidth) / 2));
  const fontRef = bold ? '/F2' : '/F1';
  return `BT ${fontRef} ${fontSize} Tf ${x} ${y} Td (${clean}) Tj ET`;
}

export function buildCertificatePdfBuffer(data: CertificatePdfData): Buffer {
  const ops: string[] = [
    // White page background & soft outer frame border (#1A6FE0)
    '0.97 0.99 1 rg 24 24 744 564 re f',
    '1 1 1 rg 36 36 720 540 re f',
    '0.102 0.435 0.878 RG 2.5 w 36 36 720 540 re S',
    '0.812 0.886 1 RG 1 w 44 44 704 524 re S',

    // Header brand text
    `BT /F2 14 Tf 0.102 0.435 0.878 rg 64 522 Td (${pdfEscape(data.institutionName)}) Tj ET`,
    `BT /F1 10 Tf 0.36 0.42 0.45 rg 520 522 Td (${pdfEscape(data.collegeName.slice(0, 38))}) Tj ET`,

    // Divider line under header
    '0.88 0.92 0.95 RG 0.8 w 64 504 m 728 504 l S',

    // Main title & subtitle
    `0.102 0.435 0.878 rg ${centerTextCmd('CERTIFICATE OF COMPLETION', 452, 13, true)}`,
    `0.106 0.129 0.141 rg ${centerTextCmd('THIS IS TO CERTIFY THAT', 420, 10, true)}`,
    `0.106 0.129 0.141 rg ${centerTextCmd(data.studentName, 368, 30, true)}`,
    `0.36 0.42 0.45 rg ${centerTextCmd(
      `${data.programmeName} · Reg. No. ${data.registrationNo} · ${data.collegeName}`,
      334,
      11,
      false,
    )}`,

    // Body copy
    `0.25 0.30 0.33 rg ${centerTextCmd(
      `has successfully completed the ${data.courseTitle}`,
      284,
      13,
      false,
    )}`,
    `0.25 0.30 0.33 rg ${centerTextCmd(
      `conducted by ${data.institutionName} in batch ${data.batchCode}.`,
      262,
      13,
      false,
    )}`,

    // Footer divider
    '0.88 0.92 0.95 RG 0.8 w 64 150 m 728 150 l S',

    // Signatory on left
    `BT /F2 13 Tf 0.106 0.129 0.141 rg 64 118 Td (${pdfEscape(data.signatoryName)}) Tj ET`,
    `BT /F1 10 Tf 0.36 0.42 0.45 rg 64 102 Td (${pdfEscape(data.signatoryTitle)}) Tj ET`,

    // Certificate ID, Date, Verification on right
    `BT /F2 10 Tf 0.106 0.129 0.141 rg 450 120 Td (${pdfEscape(`Certificate ID: ${data.certificateId}`)}) Tj ET`,
    `BT /F1 10 Tf 0.36 0.42 0.45 rg 450 104 Td (${pdfEscape(`Awarded on: ${data.issueDateLabel}${data.attendanceLabel ? ` · ${data.attendanceLabel}` : ''}`)}) Tj ET`,
    `BT /F1 9 Tf 0.102 0.435 0.878 rg 64 62 Td (${pdfEscape(`Verify online: ${data.verificationUrl}`)}) Tj ET`,
  ];

  const streamContent = ops.join('\n');
  const objs = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >> endobj\n',
    '4 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj\n',
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >> endobj\n',
    `6 0 obj << /Length ${Buffer.byteLength(streamContent, 'utf8')} >> stream\n${streamContent}\nendstream endobj\n`,
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objs) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objs.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i <= objs.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;

  return Buffer.from(pdf, 'utf8');
}
