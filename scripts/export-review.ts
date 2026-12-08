import fs from 'node:fs';
import path from 'node:path';
import { BUILTIN_CASES } from '../src/data/cases';
import { exportCasesToMarkdown } from '../src/engine/review';

const outDir = path.resolve(process.cwd(), 'docs');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'cases-review.md');
const md = exportCasesToMarkdown(BUILTIN_CASES);
fs.writeFileSync(outPath, md, 'utf-8');
console.log(`Generated veterinary review document: ${outPath} (${BUILTIN_CASES.length} cases, ${Buffer.byteLength(md, 'utf-8')} bytes)`);
