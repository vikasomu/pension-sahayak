import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { writeFileSync } from 'node:fs';
import sharp from 'sharp';
import { z } from 'zod';

const db = new PrismaClient();
const labels: Record<string, string> = { AADHAAR: 'आधार नमूना', AGE: 'आयु प्रमाण', INCOME: 'आय प्रमाण', BANK: 'बैंक पासबुक', DEATH: 'मृत्यु प्रमाण' };
const escape = (value: string) => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
async function main() {
  for (const document of await db.document.findMany({ include: { application: true } })) {
    const fields = z.object({ name: z.string(), dob: z.string(), address: z.string(), bankLast4: z.string().nullable(), income: z.number().nullable() }).parse(document.extractedJson);
    const text = [labels[document.type], document.application.refNo, 'नाम: ' + fields.name, 'जन्म: ' + fields.dob, fields.address,
      document.type === 'AADHAAR' ? 'XXXX XXXX 1234' : fields.bankLast4 ? 'बैंक: XXXX ' + fields.bankLast4 : fields.income !== null ? 'वार्षिक आय: ₹' + fields.income : ''];
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="760" height="430"><rect width="760" height="430" rx="24" fill="#f8f5e9"/><rect width="760" height="75" rx="16" fill="#173c3c"/><g font-family="Noto Sans Devanagari,Arial,sans-serif" font-size="26">' +
      text.map((line, i) => '<text x="32" y="' + (48 + i * 49) + '" fill="' + (i === 0 ? '#fff' : '#172d30') + '">' + escape(line) + '</text>').join('') +
      '<text x="32" y="400" fill="#a22d16">काल्पनिक दस्तावेज़ • SYNTHETIC SAMPLE</text></g></svg>\n';
    const file = 'public' + document.fileUrl;
    writeFileSync(file, svg);
    await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(file.replace(/\.svg$/, '.png'));
  }
}
main().finally(() => db.$disconnect());
